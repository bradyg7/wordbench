use crate::args::Args;
use crate::json::{AnnotationJson, AnnotationOut, DeletedOut, ListOut};
use crate::show::{
    anchor_text, annotation_row as row, color_text, count, style_text, table, verb, verses_text,
    what, words_detail, Labels,
};
use crate::{output, Ctx, Session};
use wb_core_next::annotation::{Annotation, Annotations, Day, Filter};
use wb_core_next::bible::Bible;
use wb_core_next::legend::Legend;
use wb_core_next::reference::{self, Anchor, Reference};
use wb_core_next::style::{Kind, Style};
use wb_core_next::{Error, Result};

pub fn run(rest: &[String], json: bool, ctx: &Ctx) -> Result<String> {
    let Some((sub, tail)) = rest.split_first() else {
        return Err(Error::new(
            "Say what to do with annotations: add, at, in, find, show, restyle, delete, put-back or changed-words.",
        ));
    };
    let mut args = Args::parse(tail);
    let session = Session::open(ctx)?;
    let notes = session.annotations();
    let legend = Legend::new(&notes);
    let labels = Labels::of(&legend)?;
    let job = Job {
        session: &session,
        notes: &notes,
        legend: &legend,
        labels,
        json,
    };
    match sub.as_str() {
        "add" => job.add(&mut args),
        "at" => job.at(&mut args),
        "in" => job.within(&mut args),
        "find" => job.find(&mut args),
        "show" => job.show(&mut args),
        "restyle" => job.restyle(&mut args),
        "delete" => job.delete(&mut args),
        "put-back" => job.put_back(&mut args),
        "changed-words" => job.changed_words(&mut args),
        other => Err(Error::new(format!(
            "There is no annotation command “{other}”. Run wb-next help to see them."
        ))),
    }
}

struct Job<'a> {
    session: &'a Session,
    notes: &'a Annotations<'a>,
    legend: &'a Legend<'a>,
    labels: Labels,
    json: bool,
}

impl Job<'_> {
    fn add(&self, args: &mut Args) -> Result<String> {
        let to_at = args.position("--to");
        let (mut at_words, mut to_words) = (None, None);
        for (position, typed) in args.take_all("--words")? {
            let slot = if to_at.is_some_and(|t| position > t) {
                &mut to_words
            } else {
                &mut at_words
            };
            if slot.replace(typed).is_some() {
                return Err(Error::new(
                    "--words is written twice for one reference. Write it once after each reference.",
                ));
            }
        }
        let style = args.take_value("--style")?.ok_or_else(|| {
            Error::new("Say the style: --style highlight:yellow, or the name of a legend entry.")
        })?;
        let to_text = args.take_value("--to")?;
        let at_text = args.typed();
        args.finish()?;
        let bible = &self.session.bible;
        let at = anchor_of(bible, &at_text, at_words.as_deref())?;
        let to = to_text
            .map(|t| anchor_of(bible, &t, to_words.as_deref()))
            .transpose()?;
        let style = self.legend.style_of(&style)?;
        let made = self.notes.add(style, &at, to.as_ref(), self.session.now)?;
        let labels = Labels::of(self.legend)?;
        self.one(&made, &labels, |a| {
            [made_line(a, &labels.get(a.style())), id_line(a)].join("\n")
        })
    }

    fn at(&self, args: &mut Args) -> Result<String> {
        let words = args.take_value("--words")?;
        let typed = args.typed();
        args.finish()?;
        let anchor = anchor_of(&self.session.bible, &typed, words.as_deref())?;
        let (book, from, to) = anchor.ends()?;
        let chapters = if from.chapter == to.chapter {
            format!("{} {}", book.name, from.chapter)
        } else {
            format!("{} {}-{}", book.name, from.chapter, to.chapter)
        };
        let mut found = self.notes.at(&anchor)?;
        for pointing in self.notes.in_passage(&Reference::parse(&chapters)?)? {
            let arrives = pointing.to().is_some_and(|t| t.overlaps(&anchor));
            if arrives && !found.iter().any(|f| f.id() == pointing.id()) {
                found.push(pointing);
            }
        }
        found.sort_by(|a, b| {
            let flat = |x: &Annotation| x.style().kind() != Kind::Arrow;
            flat(a).cmp(&flat(b)).then_with(|| {
                if flat(a) {
                    std::cmp::Ordering::Equal
                } else {
                    b.created().cmp(a.created())
                }
            })
        });
        let head = anchor_text(&anchor);
        let rows: Vec<Vec<String>> = found
            .iter()
            .map(|a| {
                let detail = match a.to() {
                    Some(to) if a.at().overlaps(&anchor) => format!("to {}", anchor_text(to)),
                    Some(_) => format!("from {}", verses_text(a.at(), true)),
                    None => words_detail(a.at()),
                };
                vec![
                    a.style().kind().name().to_string(),
                    color_text(a.style()),
                    self.labels.get(a.style()),
                    detail,
                    a.id().to_string(),
                ]
            })
            .collect();
        self.list(&found, || match rows.is_empty() {
            true => format!("{head}: no annotations."),
            false => [vec![head.clone()], table(&rows)].concat().join("\n"),
        })
    }

    fn within(&self, args: &mut Args) -> Result<String> {
        let typed = args.typed();
        args.finish()?;
        let passage = Reference::parse(&typed)?;
        let found = self.notes.in_passage(&passage)?;
        let rows: Vec<Vec<String>> = found.iter().map(|a| row(a, false, &self.labels)).collect();
        self.list(&found, || {
            let head = format!(
                "{}: {}",
                passage.label(),
                count(found.len(), "annotation", "annotations")
            );
            [vec![head], table(&rows)].concat().join("\n")
        })
    }

    fn find(&self, args: &mut Args) -> Result<String> {
        let mut filter = Filter::default();
        if let Some(t) = args.take_value("--kind")? {
            filter.kind = Some(Kind::parse(&t)?);
        }
        filter.color = args.take_value("--color")?;
        if let Some(t) = args.take_value("--style")? {
            filter.style = Some(self.legend.style_of(&t)?);
        }
        if let Some(t) = args.take_value("--book")? {
            filter.book = Some(reference::book(&t)?);
        }
        if let Some(t) = args.take_value("--since")? {
            filter.since = Some(Day::parse(&t)?);
        }
        if let Some(t) = args.take_value("--until")? {
            filter.until = Some(Day::parse(&t)?);
        }
        if args.first().is_some() {
            return Err(Error::new(
                "annotation find takes options only, such as --kind underline or --since 2026-12-01.",
            ));
        }
        args.finish()?;
        let found = self.notes.find(&filter)?;
        let rows: Vec<Vec<String>> = found.iter().map(|a| row(a, true, &self.labels)).collect();
        self.list(&found, || {
            let head = count(found.len(), "annotation", "annotations");
            [vec![head], table(&rows)].concat().join("\n")
        })
    }

    fn show(&self, args: &mut Args) -> Result<String> {
        let id = args.typed();
        args.finish()?;
        let a = self.notes.get(&id)?;
        self.one(&a, &self.labels, |a| {
            let mut drawn = format!("Drawn {}.", day(a.created()));
            if let Some(changed) = a.changed() {
                drawn.push_str(&format!(" Changed {}.", day(changed)));
            }
            [
                made_line(a, &self.labels.get(a.style())),
                format!("Words: “{}”", a.words()),
                drawn,
                id_line(a),
            ]
            .join("\n")
        })
    }

    fn restyle(&self, args: &mut Args) -> Result<String> {
        let typed = args.take_value("--style")?.ok_or_else(|| {
            Error::new("Say the new style: --style highlight:green, or the name of a legend entry.")
        })?;
        let id = args.typed();
        args.finish()?;
        let before = what(&self.notes.get(&id)?);
        let style: Style = self.legend.style_of(&typed)?;
        let changed = self.notes.restyle(&id, style, self.session.now)?;
        let labels = Labels::of(self.legend)?;
        self.one(&changed, &labels, |a| {
            let now = format!("{} ({})", style_text(a.style()), labels.get(a.style()));
            [format!("Restyled {before} to {now}."), id_line(a)].join("\n")
        })
    }

    fn delete(&self, args: &mut Args) -> Result<String> {
        let id = args.typed();
        args.finish()?;
        let gone = self.notes.get(&id)?;
        let trash = self.notes.delete(&id, self.session.now)?;
        let value = DeletedOut {
            annotation: AnnotationJson::of(&gone, &self.labels)?,
            trash: trash.clone(),
        };
        output(self.json, &value, || {
            format!(
                "Deleted {}. It is in the Trash: wb-next annotation put-back {trash}",
                what(&gone)
            )
        })
    }

    fn put_back(&self, args: &mut Args) -> Result<String> {
        let trash = args.typed();
        args.finish()?;
        let back = self.notes.put_back(&trash)?;
        let labels = Labels::of(self.legend)?;
        self.one(&back, &labels, |a| {
            [format!("Put back {}.", what(a)), id_line(a)].join("\n")
        })
    }

    fn changed_words(&self, args: &mut Args) -> Result<String> {
        args.finish()?;
        let found = self.notes.changed_words()?;
        self.list(&found, || {
            if found.is_empty() {
                return "All annotations still match the Bible's words.".to_string();
            }
            let head = format!(
                "The Bible's words changed under {}:",
                count(found.len(), "annotation", "annotations")
            );
            let rows: Vec<Vec<String>> = found
                .iter()
                .map(|a| {
                    vec![
                        anchor_text(a.at()),
                        a.id().to_string(),
                        format!("kept “{}”", a.words()),
                    ]
                })
                .collect();
            [vec![head], table(&rows)].concat().join("\n")
        })
    }

    fn one(
        &self,
        a: &Annotation,
        labels: &Labels,
        text: impl FnOnce(&Annotation) -> String,
    ) -> Result<String> {
        let value = AnnotationOut {
            annotation: AnnotationJson::of(a, labels)?,
        };
        output(self.json, &value, || text(a))
    }

    fn list(&self, found: &[Annotation], text: impl FnOnce() -> String) -> Result<String> {
        let value = ListOut {
            count: found.len(),
            annotations: AnnotationJson::all(found, &self.labels)?,
        };
        output(self.json, &value, text)
    }
}

fn id_line(a: &Annotation) -> String {
    format!("id {}", a.id())
}

fn day(stamp: &str) -> &str {
    stamp.get(..10).unwrap_or(stamp)
}

fn made_line(a: &Annotation, label: &str) -> String {
    let kind = a.style().kind();
    match a.to() {
        Some(to) => format!(
            "{} {}, to {}, {} ({label})",
            verb(kind),
            anchor_text(a.at()),
            anchor_text(to),
            a.style().color()
        ),
        None => {
            let quote = if words_detail(a.at()).is_empty() {
                String::new()
            } else {
                format!(": “{}”", a.words())
            };
            format!(
                "{} {}, {} ({label}){quote}",
                verb(kind),
                anchor_text(a.at()),
                color_text(a.style())
            )
        }
    }
}

fn anchor_of(bible: &Bible, typed: &str, words: Option<&str>) -> Result<Anchor> {
    if typed.trim().is_empty() {
        return Err(Error::new("Say where, with a reference such as Gen 1:3."));
    }
    let reference = Reference::parse(typed)?;
    let whole = reference.anchor().ok_or_else(|| {
        Error::new(format!(
            "{} needs a verse, such as Gen 1:3.",
            reference.label()
        ))
    })?;
    let (book, from, to) = whole.ends()?;
    for spot in [from, to] {
        let last = bible.last_verse(book, spot.chapter)?;
        if spot.verse > last {
            return Err(Error::new(format!(
                "{} {} has {last} verses.",
                book.name, spot.chapter
            )));
        }
    }
    let Some(typed_words) = words else {
        return Ok(whole);
    };
    if (from.chapter, from.verse) != (to.chapter, to.verse) {
        return Err(Error::new(
            "Words go with one verse. Write one verse, such as Gen 1:3, with --words.",
        ));
    }
    let (first, last) = parse_words(typed_words)?;
    let verse = bible
        .chapter(book, from.chapter)?
        .verses
        .into_iter()
        .find(|v| v.number == from.verse);
    let total = verse.map_or(0, |v| v.words.len()) as u32;
    if last > total {
        return Err(Error::new(format!(
            "{} has {total} words, so words are 1 to {total}.",
            verses_text(&whole, true)
        )));
    }
    Anchor::parse(&format!(
        "{}.{}:{}.{}-{}:{}.{}",
        book.code,
        from.chapter,
        from.verse,
        first - 1,
        from.chapter,
        from.verse,
        last - 1
    ))
}

fn parse_words(typed: &str) -> Result<(u32, u32)> {
    let how = || {
        Error::new(format!(
            "“{}” is not words. Write the first and last word, such as 4-7, or one word, such as 4.",
            typed.trim()
        ))
    };
    let t = typed.trim();
    let (first, last) = match t.split_once(['-', '–']) {
        Some((a, b)) => (a.trim(), b.trim()),
        None => (t, t),
    };
    let first: u32 = first.parse().map_err(|_| how())?;
    let last: u32 = last.parse().map_err(|_| how())?;
    if first == 0 || last == 0 {
        return Err(Error::new(
            "Words are counted from 1, the first word of the verse.",
        ));
    }
    if last < first {
        return Err(Error::new(
            "The first word comes after the last. Write the earlier word first, such as 4-7.",
        ));
    }
    Ok((first, last))
}
