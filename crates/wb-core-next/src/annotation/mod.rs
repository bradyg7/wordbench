#[cfg(test)]
pub(crate) mod tests;
mod words;

pub use crate::study_folder::Day;
use words::{in_text, same_words, words_under};

use crate::bible::Bible;
use crate::reference::{Anchor, Book, Reference};
use crate::study_folder::{new_id, stamp, StudyFolder};
use crate::style::{self, Kind, Style};
use crate::{Error, Result};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::time::SystemTime;

const FOLDER: &str = "annotations";
const DELETED: &str = "annotations/deleted";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Annotation {
    id: String,
    style: Style,
    at: Anchor,
    to: Option<Anchor>,
    words: String,
    created: String,
    changed: Option<String>,
}

impl Annotation {
    pub fn id(&self) -> &str {
        &self.id
    }

    pub fn style(&self) -> &Style {
        &self.style
    }

    pub fn at(&self) -> &Anchor {
        &self.at
    }

    pub fn to(&self) -> Option<&Anchor> {
        self.to.as_ref()
    }

    pub fn words(&self) -> &str {
        &self.words
    }

    pub fn created(&self) -> &str {
        &self.created
    }

    pub fn changed(&self) -> Option<&str> {
        self.changed.as_deref()
    }

    pub fn book(&self) -> Result<&'static Book> {
        self.at.ends().map(|(book, _, _)| book)
    }

    pub(crate) fn words_now(&self, bible: &Bible) -> Result<String> {
        in_text(bible, &self.at)?;
        if let Some(to) = &self.to {
            in_text(bible, to)?;
        }
        words_under(bible, &self.at)
    }

    pub(crate) fn words_differ(&self, bible: &Bible) -> bool {
        !self
            .words_now(bible)
            .is_ok_and(|now| same_words(&self.words, &now))
    }
}

pub(crate) struct Moved {
    pub(crate) id: String,
    pub(crate) style: style::Stored,
    pub(crate) at: String,
    pub(crate) to: Option<String>,
    pub(crate) words: Option<String>,
    pub(crate) created: String,
    pub(crate) changed: Option<String>,
}

impl Moved {
    pub(crate) fn into_annotation(self, bible: &Bible) -> Result<Annotation> {
        let words = self.words.unwrap_or_else(|| {
            Anchor::parse(&self.at)
                .and_then(|at| words_under(bible, &at))
                .unwrap_or_default()
        });
        from_stored(Stored {
            id: self.id,
            style: self.style,
            at: self.at,
            to: self.to,
            words,
            created: self.created,
            changed: self.changed,
        })
    }
}

pub(crate) fn existing_ids(folder: &StudyFolder) -> Result<BTreeSet<String>> {
    let mut ids = BTreeSet::new();
    for rel in folder.list(FOLDER, ".json", false)? {
        ids.extend(read_book_file(folder, &rel)?.into_iter().map(|a| a.id));
    }
    Ok(ids)
}

pub(crate) fn add_moved(folder: &StudyFolder, moved: Vec<Annotation>) -> Result<()> {
    let mut by_book: BTreeMap<&'static str, (&'static Book, Vec<Annotation>)> = BTreeMap::new();
    for a in moved {
        let book = a.book()?;
        by_book.entry(book.code).or_insert((book, vec![])).1.push(a);
    }
    for (book, fresh) in by_book.into_values() {
        let mut all = read_book_file(folder, &book_file(book))?;
        all.extend(fresh);
        all.sort_by(|a, b| a.created.cmp(&b.created).then_with(|| a.id.cmp(&b.id)));
        save_book_file(folder, book, &all)?;
    }
    Ok(())
}

pub(crate) fn trash_record(
    folder: &StudyFolder,
    gone: &Annotation,
    at: SystemTime,
) -> Result<String> {
    let rel = format!("{DELETED}/{}.json", gone.id);
    let record = Deleted {
        book: gone.book()?.code.to_string(),
        annotation: stored(gone),
    };
    folder.save(&rel, &to_json(&record)?)?;
    folder.trash(&[&rel], at)
}

#[derive(Debug, Default, Clone)]
pub struct Filter {
    pub style: Option<Style>,
    pub kind: Option<Kind>,
    pub color: Option<String>,
    pub book: Option<&'static Book>,
    pub since: Option<Day>,
    pub until: Option<Day>,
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
    #[serde(flatten)]
    style: style::Stored,
    at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    to: Option<String>,
    words: String,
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
        self.check(&style, at, to)?;
        let made = Annotation {
            id: new_id("a"),
            style,
            at: at.clone(),
            to: to.cloned(),
            words: words_under(self.bible, at)?,
            created: stamp(now),
            changed: None,
        };
        let book = made.book()?;
        let mut all = self.of_book(book)?;
        all.push(made.clone());
        self.save(book, &all)?;
        Ok(made)
    }

    pub fn get(&self, id: &str) -> Result<Annotation> {
        self.all()?
            .into_iter()
            .find(|a| a.id == id)
            .ok_or_else(|| Error::new(format!("There is no annotation {id}.")))
    }

    pub fn at(&self, anchor: &Anchor) -> Result<Vec<Annotation>> {
        let (book, _, _) = anchor.ends()?;
        let mut out: Vec<Annotation> = self
            .of_book(book)?
            .into_iter()
            .filter(|a| a.at.overlaps(anchor))
            .collect();
        out.reverse();
        out.sort_by(|a, b| {
            let layer = |x: &Annotation| layer(x.style.kind());
            layer(a)
                .cmp(&layer(b))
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
            .of_book(passage.book)?
            .into_iter()
            .filter(|a| a.at.overlaps(&whole))
            .collect();
        in_bible_order(&mut out);
        Ok(out)
    }

    pub fn find(&self, filter: &Filter) -> Result<Vec<Annotation>> {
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
                    && filter
                        .book
                        .is_none_or(|b| a.book().is_ok_and(|x| x.code == b.code))
                    && filter
                        .since
                        .as_ref()
                        .is_none_or(|d| Day::of(&a.created) >= *d)
                    && filter
                        .until
                        .as_ref()
                        .is_none_or(|d| Day::of(&a.created) <= *d)
            })
            .collect();
        in_bible_order(&mut out);
        Ok(out)
    }

    pub fn restyle(&self, id: &str, style: Style, now: SystemTime) -> Result<Annotation> {
        let old = self.get(id)?;
        let arrow = style.kind() == Kind::Arrow;
        if arrow && old.to.is_none() {
            return Err(Error::new(
                "An arrow needs where it points, so draw a new arrow instead.",
            ));
        }
        let new = Annotation {
            style,
            to: old.to.clone().filter(|_| arrow),
            changed: Some(stamp(now)),
            ..old
        };
        let book = new.book()?;
        let all: Vec<Annotation> = self
            .of_book(book)?
            .into_iter()
            .map(|a| if a.id == id { new.clone() } else { a })
            .collect();
        self.save(book, &all)?;
        Ok(new)
    }

    pub fn delete(&self, id: &str, now: SystemTime) -> Result<String> {
        let gone = self.get(id)?;
        let book = gone.book()?;
        let trash = trash_record(self.folder, &gone, now)?;
        let rest: Vec<Annotation> = self
            .of_book(book)?
            .into_iter()
            .filter(|a| a.id != id)
            .collect();
        self.save(book, &rest)?;
        Ok(trash)
    }

    pub fn put_back(&self, trash: &str) -> Result<Annotation> {
        let held = self.folder.held(trash)?;
        let not_one = || Error::new(format!("{trash} in the Trash is not a deleted annotation."));
        let [(_, text)] = &held[..] else {
            return Err(not_one());
        };
        let back = from_stored(
            serde_json::from_str::<Deleted>(text)
                .map_err(|_| not_one())?
                .annotation,
        )?;
        if self.all()?.iter().any(|a| a.id == back.id) {
            return Err(Error::new("That annotation is already there."));
        }
        let book = back.book()?;
        let mut all = self.of_book(book)?;
        all.push(back.clone());
        all.sort_by(|a, b| a.created.cmp(&b.created));
        self.save(book, &all)?;
        self.folder.erase(trash)?;
        Ok(back)
    }

    pub fn changed_words(&self) -> Result<Vec<Annotation>> {
        Ok(self
            .all()?
            .into_iter()
            .filter(|a| a.words_differ(self.bible))
            .collect())
    }

    pub(crate) fn folder(&self) -> &'a StudyFolder {
        self.folder
    }

    pub(crate) fn counts(&self) -> Result<BTreeMap<Style, usize>> {
        let mut counts = BTreeMap::new();
        for a in self.all()? {
            *counts.entry(a.style).or_insert(0) += 1;
        }
        Ok(counts)
    }

    pub(crate) fn restyle_all(&self, old: &Style, new: &Style, now: SystemTime) -> Result<usize> {
        let files = self
            .folder
            .list(FOLDER, ".json", false)?
            .iter()
            .map(|rel| read_book_file(self.folder, rel))
            .collect::<Result<Vec<_>>>()?;
        let mut count = 0;
        for mut all in files {
            let hit = all.iter().filter(|a| a.style == *old).count();
            let Some(book) = all.first().filter(|_| hit > 0).map(Annotation::book) else {
                continue;
            };
            for a in all.iter_mut().filter(|a| a.style == *old) {
                a.style = new.clone();
                a.changed = Some(stamp(now));
            }
            self.save(book?, &all)?;
            count += hit;
        }
        Ok(count)
    }

    fn all(&self) -> Result<Vec<Annotation>> {
        let mut out = vec![];
        for rel in self.folder.list(FOLDER, ".json", false)? {
            out.extend(read_book_file(self.folder, &rel)?);
        }
        Ok(out)
    }

    fn check(&self, style: &Style, at: &Anchor, to: Option<&Anchor>) -> Result<()> {
        in_text(self.bible, at)?;
        match (style.kind(), to) {
            (Kind::Arrow, None) => Err(Error::new("An arrow needs where it points.")),
            (Kind::Arrow, Some(to)) => {
                in_text(self.bible, to)?;
                let chapter = |x: &Anchor| {
                    x.ends()
                        .ok()
                        .filter(|(_, s, e)| s.chapter == e.chapter)
                        .map(|(b, s, _)| (b.code, s.chapter))
                };
                if chapter(at).is_some() && chapter(at) == chapter(to) {
                    Ok(())
                } else {
                    Err(Error::new(
                        "An arrow stays in one chapter: both ends must be in it.",
                    ))
                }
            }
            (_, Some(_)) => Err(Error::new("Only an arrow points somewhere.")),
            (_, None) => Ok(()),
        }
    }

    fn of_book(&self, book: &'static Book) -> Result<Vec<Annotation>> {
        read_book_file(self.folder, &book_file(book))
    }

    fn save(&self, book: &'static Book, all: &[Annotation]) -> Result<()> {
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
        style: a.style.stored(),
        at: a.at.to_string(),
        to: a.to.as_ref().map(ToString::to_string),
        words: a.words.clone(),
        created: a.created.clone(),
        changed: a.changed.clone(),
    }
}

fn from_stored(s: Stored) -> Result<Annotation> {
    let bad = |why: Error| Error::new(format!("The annotation {} cannot be read: {why}", s.id));
    let style = Style::from_stored(&s.style).map_err(bad)?;
    let at = Anchor::parse(&s.at).map_err(bad)?;
    let to =
        s.to.as_deref()
            .map(Anchor::parse)
            .transpose()
            .map_err(bad)?;
    at.ends().map_err(bad)?;
    Ok(Annotation {
        id: s.id,
        style,
        at,
        to,
        words: s.words,
        created: s.created,
        changed: s.changed,
    })
}

fn layer(kind: Kind) -> u8 {
    match kind {
        Kind::Arrow => 0,
        Kind::Underline => 1,
        Kind::Circle | Kind::Box => 2,
        Kind::Highlight => 3,
    }
}

fn in_bible_order(list: &mut [Annotation]) {
    list.sort_by_key(|a| {
        let start = a.at.ends().ok().map(|(book, start, _)| (book.id, start));
        (start, a.created.clone())
    });
}
