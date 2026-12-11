mod legend;
mod moving;
mod span;
mod style;

#[cfg(test)]
mod tests;

pub use legend::{Entry, EntryChange, Legend, LegendRow, QUICK_MAX};
pub use moving::{move_old, Mismatch, Moved, Step};
pub use style::{Kind, Style, NAMED_COLORS};

use crate::bible::Bible;
use crate::reference::{Anchor, Book, Reference};
use crate::study_folder::{new_id, stamp, StudyFolder};
use crate::{Error, Result};
use serde::{Deserialize, Serialize};
use std::time::SystemTime;

const FOLDER: &str = "annotations";
const DELETED: &str = "annotations/deleted";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Annotation {
    pub id: String,
    pub style: Style,
    pub at: Anchor,
    pub to: Option<Anchor>,
    pub created: String,
    pub changed: Option<String>,
}

impl Annotation {
    pub fn book(&self) -> &'static Book {
        span::span(&self.at).map_or(&crate::reference::books()[0], |(b, _, _)| b)
    }
}

#[derive(Debug, Default, Clone)]
pub struct Filter {
    pub style: Option<Style>,
    pub kind: Option<Kind>,
    pub color: Option<String>,
    pub book: Option<&'static Book>,
    pub since: Option<String>,
    pub until: Option<String>,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct BookFile {
    annotations: Vec<Stored>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Stored {
    id: String,
    kind: String,
    color: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    lines: Option<u8>,
    at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    to: Option<String>,
    created: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    changed: Option<String>,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Deleted {
    book: String,
    annotation: Stored,
}

pub struct Annotations<'a> {
    folder: &'a StudyFolder,
    bible: &'a Bible,
}

impl<'a> Annotations<'a> {
    pub fn new(folder: &'a StudyFolder, bible: &'a Bible) -> Annotations<'a> {
        Annotations { folder, bible }
    }

    pub fn add(
        &self,
        style: Style,
        at: &Anchor,
        to: Option<&Anchor>,
        now: SystemTime,
    ) -> Result<Annotation> {
        let made = Annotation {
            id: new_id("a"),
            style,
            at: at.clone(),
            to: to.cloned(),
            created: stamp(now),
            changed: None,
        };
        self.check(&made)?;
        let book = made.book();
        let mut all = self.book(book)?;
        all.push(made.clone());
        self.save_book(book, &all)?;
        Ok(made)
    }

    pub fn get(&self, id: &str) -> Result<Annotation> {
        self.all()?
            .into_iter()
            .find(|a| a.id == id)
            .ok_or_else(|| no_such(id))
    }

    pub fn in_chapter(&self, book: &'static Book, chapter: u32) -> Result<Vec<Annotation>> {
        let mut out: Vec<Annotation> = self
            .book(book)?
            .into_iter()
            .filter(|a| span::span(&a.at).is_some_and(|(_, s, e)| s.0 <= chapter && chapter <= e.0))
            .collect();
        out.sort_by(|a, b| a.created.cmp(&b.created));
        Ok(out)
    }

    pub fn at(&self, spot: &Anchor) -> Result<Vec<Annotation>> {
        let (book, _, _) = span::on_text(spot)?;
        let mut out: Vec<Annotation> = self
            .book(book)?
            .into_iter()
            .filter(|a| span::overlaps(&a.at, spot))
            .collect();
        out.reverse();
        out.sort_by(|a, b| {
            a.style
                .kind()
                .layer()
                .cmp(&b.style.kind().layer())
                .then_with(|| b.created.cmp(&a.created))
        });
        Ok(out)
    }

    pub fn in_passage(&self, passage: &Reference) -> Result<Vec<Annotation>> {
        let last = match passage.to.verse {
            Some(v) => v,
            None => self.bible.last_verse(passage.book, passage.to.chapter)?,
        };
        let whole = Anchor::parse(&format!(
            "{}.{}:{}-{}:{last}",
            passage.book.code,
            passage.from.chapter,
            passage.from.verse.unwrap_or(1),
            passage.to.chapter
        ))?;
        let mut out: Vec<Annotation> = self
            .book(passage.book)?
            .into_iter()
            .filter(|a| span::overlaps(&a.at, &whole))
            .collect();
        in_bible_order(&mut out);
        Ok(out)
    }

    pub fn find(&self, filter: &Filter) -> Result<Vec<Annotation>> {
        let day = |a: &Annotation| a.created.get(..10).unwrap_or("").to_string();
        let mut out: Vec<Annotation> = self
            .all()?
            .into_iter()
            .filter(|a| {
                filter.style.as_ref().is_none_or(|s| a.style == *s)
                    && filter.kind.is_none_or(|k| a.style.kind() == k)
                    && filter
                        .color
                        .as_ref()
                        .is_none_or(|c| a.style.color() == c.trim().to_lowercase())
                    && filter.book.is_none_or(|b| a.book().code == b.code)
                    && filter.since.as_ref().is_none_or(|d| day(a) >= *d)
                    && filter.until.as_ref().is_none_or(|d| day(a) <= *d)
            })
            .collect();
        in_bible_order(&mut out);
        Ok(out)
    }

    pub fn restyle(&self, id: &str, style: Style, now: SystemTime) -> Result<Annotation> {
        let old = self.get(id)?;
        if style.kind() == Kind::Arrow && old.to.is_none() {
            return Err(Error::new(
                "An arrow needs where it points, so draw a new arrow instead.",
            ));
        }
        let to = if style.kind() == Kind::Arrow {
            old.to.clone()
        } else {
            None
        };
        let new = Annotation {
            style,
            to,
            changed: Some(stamp(now)),
            ..old
        };
        let book = new.book();
        let all: Vec<Annotation> = self
            .book(book)?
            .into_iter()
            .map(|a| if a.id == id { new.clone() } else { a })
            .collect();
        self.save_book(book, &all)?;
        Ok(new)
    }

    pub fn delete(&self, id: &str, now: SystemTime) -> Result<String> {
        let gone = self.get(id)?;
        let book = gone.book();
        let record = Deleted {
            book: book.code.to_string(),
            annotation: stored(&gone),
        };
        let rel = format!("{DELETED}/{id}.json");
        self.folder.save(&rel, &to_json(&record)?)?;
        let trash = self.folder.trash(&[&rel], now)?;
        let rest: Vec<Annotation> = self
            .book(book)?
            .into_iter()
            .filter(|a| a.id != id)
            .collect();
        self.save_book(book, &rest)?;
        Ok(trash)
    }

    pub fn put_back(&self, trash: &str) -> Result<Annotation> {
        let held = self.folder.held(trash)?;
        let not_one = || Error::new(format!("{trash} in the Trash is not a deleted annotation."));
        let [(_, text)] = &held[..] else {
            return Err(not_one());
        };
        let back = match serde_json::from_str::<Deleted>(text) {
            Ok(d) => from_stored(d.annotation)?,
            Err(_) => moving::old_trash(text).ok_or_else(not_one)?,
        };
        if self.all()?.iter().any(|a| a.id == back.id) {
            return Err(Error::new("That annotation is already there."));
        }
        let book = back.book();
        let mut all = self.book(book)?;
        all.push(back.clone());
        all.sort_by(|a, b| a.created.cmp(&b.created));
        self.save_book(book, &all)?;
        self.folder.erase(trash)?;
        Ok(back)
    }

    pub fn all(&self) -> Result<Vec<Annotation>> {
        let mut out = vec![];
        for rel in self.folder.list(FOLDER, ".json", false)? {
            out.extend(read_book_file(self.folder, &rel)?);
        }
        Ok(out)
    }

    fn restyle_all(&self, old: &Style, new: &Style, now: SystemTime) -> Result<usize> {
        let mut books = vec![];
        for rel in self.folder.list(FOLDER, ".json", false)? {
            books.push(read_book_file(self.folder, &rel)?);
        }
        let mut count = 0;
        for mut all in books {
            let hit = all.iter().filter(|a| a.style == *old).count();
            let Some(book) = all.first().map(Annotation::book).filter(|_| hit > 0) else {
                continue;
            };
            for a in all.iter_mut().filter(|a| a.style == *old) {
                a.style = new.clone();
                a.changed = Some(stamp(now));
            }
            self.save_book(book, &all)?;
            count += hit;
        }
        Ok(count)
    }

    fn check(&self, a: &Annotation) -> Result<()> {
        span::check(self.bible, &a.at)?;
        match (a.style.kind(), &a.to) {
            (Kind::Arrow, None) => Err(Error::new("An arrow needs where it points.")),
            (Kind::Arrow, Some(to)) => {
                span::check(self.bible, to)?;
                let chapter = |x: &Anchor| {
                    span::span(x).and_then(|(b, s, e)| (s.0 == e.0).then_some((b.code, s.0)))
                };
                match (chapter(&a.at), chapter(to)) {
                    (Some(from), Some(end)) if from == end => Ok(()),
                    _ => Err(Error::new(
                        "An arrow stays in one chapter: both ends must be in it.",
                    )),
                }
            }
            (_, Some(_)) => Err(Error::new("Only an arrow points somewhere.")),
            (_, None) => Ok(()),
        }
    }

    fn book(&self, book: &'static Book) -> Result<Vec<Annotation>> {
        read_book_file(self.folder, &book_file(book))
    }

    fn save_book(&self, book: &'static Book, all: &[Annotation]) -> Result<()> {
        save_book_file(self.folder, book, all)
    }
}

fn book_file(book: &Book) -> String {
    format!("{FOLDER}/{}.json", book.code)
}

fn read_book_file(folder: &StudyFolder, rel: &str) -> Result<Vec<Annotation>> {
    let Some(text) = folder.read(rel)? else {
        return Ok(vec![]);
    };
    let file: BookFile = serde_json::from_str(&text).map_err(|e| {
        Error::new(format!(
            "{rel} is not an annotations file this app can read ({e}), so nothing was changed."
        ))
    })?;
    file.annotations.into_iter().map(from_stored).collect()
}

fn save_book_file(folder: &StudyFolder, book: &Book, all: &[Annotation]) -> Result<()> {
    let file = BookFile {
        annotations: all.iter().map(stored).collect(),
    };
    folder.save(&book_file(book), &to_json(&file)?)
}

fn to_json<T: Serialize>(value: &T) -> Result<String> {
    serde_json::to_string_pretty(value)
        .map(|t| t + "\n")
        .map_err(|e| Error::new(e.to_string()))
}

fn stored(a: &Annotation) -> Stored {
    Stored {
        id: a.id.clone(),
        kind: a.style.kind().name().to_string(),
        color: a.style.color().to_string(),
        lines: a.style.lines(),
        at: a.at.to_string(),
        to: a.to.as_ref().map(ToString::to_string),
        created: a.created.clone(),
        changed: a.changed.clone(),
    }
}

fn from_stored(s: Stored) -> Result<Annotation> {
    let bad = |why: String| Error::new(format!("The annotation {} cannot be read: {why}", s.id));
    let style = Style::new(
        Kind::parse(&s.kind).map_err(|e| bad(e.to_string()))?,
        &s.color,
        s.lines,
    )
    .map_err(|e| bad(e.to_string()))?;
    let at = Anchor::parse(&s.at).map_err(|e| bad(e.to_string()))?;
    let to =
        s.to.as_deref()
            .map(Anchor::parse)
            .transpose()
            .map_err(|e| bad(e.to_string()))?;
    span::on_text(&at).map_err(|e| bad(e.to_string()))?;
    Ok(Annotation {
        id: s.id,
        style,
        at,
        to,
        created: s.created,
        changed: s.changed,
    })
}

fn in_bible_order(list: &mut [Annotation]) {
    list.sort_by_key(|a| {
        let (book, start, _) =
            span::span(&a.at).map_or((0, (0, 0, 0), (0, 0, 0)), |(b, s, e)| (b.id, s, e));
        (book, start, a.created.clone())
    });
}

fn no_such(id: &str) -> Error {
    Error::new(format!("There is no annotation {id}."))
}
