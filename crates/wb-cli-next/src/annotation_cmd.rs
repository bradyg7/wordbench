use crate::args::Args;
use crate::json::{
    AnnotationJson, AnnotationOut, CellJson, CellStyleJson, DeletedOut, FilterJson, ListOut,
    MapBookJson, MapOut, MapStyleJson,
};
use crate::show::{
    anchor_text, annotation_row as row, color_text, count, style_text, table, verb, verses_text,
    what, words_detail, Labels,
};
use crate::{output, Ctx, Session};
use std::collections::HashMap;
use std::fmt::Write;
use wb_core_next::annotation::{Annotation, Annotations, Filter};
use wb_core_next::bible::Bible;
use wb_core_next::legend::Legend;
use wb_core_next::reference::{self, Anchor, Reference};
use wb_core_next::study_folder::Day;
use wb_core_next::style::{Kind, Style};
use wb_core_next::{Error, Result};

pub fn run(rest: &[String], json: bool, ctx: &Ctx) -> Result<String> {
    let Some((sub, tail)) = rest.split_first() else {
        return Err(Error::new(
            "Say what to do with annotations: add, at, in, chapter, map, find, show, restyle, delete, put-back or changed-words.",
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
        "in" => job.within(&args),
        "find" => job.find(&mut args),
        "chapter" => job.chapter(&args),
        "map" => job.map(&mut args),
        "show" => job.show(&args),
        "restyle" => job.restyle(&mut args),
        "delete" => job.delete(&args),
        "put-back" => job.put_back(&args),
        "changed-words" => job.changed_words(&args),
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

    fn within(&self, args: &Args) -> Result<String> {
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
        let text = args.take_value("--text")?.unwrap_or_default();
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
        let terms: Vec<String> = text.split_whitespace().map(str::to_lowercase).collect();
        let found: Vec<Annotation> = self
            .notes
            .find(&filter)?
            .into_iter()
            .filter(|a| {
                let haystack = self.searchable(a);
                terms.iter().all(|t| haystack.contains(t.as_str()))
            })
            .collect();
        let rows: Vec<Vec<String>> = found.iter().map(|a| row(a, true, &self.labels)).collect();
        self.list(&found, || {
            let head = count(found.len(), "annotation", "annotations");
            [vec![head], table(&rows)].concat().join("\n")
        })
    }

    fn searchable(&self, a: &Annotation) -> String {
        let book = a.at().ends().map(|(b, _, _)| b.name).unwrap_or_default();
        [
            book.to_string(),
            verses_text(a.at(), false),
            a.words().to_string(),
            self.labels.get(a.style()),
            a.style().kind().name().to_string(),
            a.style().color().to_string(),
        ]
        .join(" ")
        .to_lowercase()
    }

    fn chapter(&self, args: &Args) -> Result<String> {
        let typed = args.typed();
        args.finish()?;
        let passage = Reference::parse(&typed)?;
        let one = passage.from.chapter > 0
            && passage.from.chapter == passage.to.chapter
            && passage.from.verse.is_none()
            && passage.to.verse.is_none();
        if !one {
            return Err(Error::new("Say one chapter, such as Gen 1."));
        }
        let mut found = self.notes.in_passage(&passage)?;
        found.sort_by(|a, b| a.created().cmp(b.created()));
        let rows: Vec<Vec<String>> = found.iter().map(|a| row(a, false, &self.labels)).collect();
        self.list(&found, || {
            let head = format!(
                "{}: {}, oldest first",
                passage.label(),
                count(found.len(), "annotation", "annotations")
            );
            [vec![head], table(&rows)].concat().join("\n")
        })
    }

    fn map(&self, args: &mut Args) -> Result<String> {
        let mut filter = Filter::default();
        if let Some(t) = args.take_value("--style")? {
            filter.style = Some(self.legend.style_of(&t)?);
        }
        if let Some(t) = args.take_value("--book")? {
            filter.book = Some(reference::book(&t)?);
        }
        args.finish()?;
        let mut per: HashMap<(u32, u32), HashMap<Style, usize>> = HashMap::new();
        for a in self.notes.find(&filter)? {
            let (book, from, to) = a.at().ends()?;
            for chapter in from.chapter..=to.chapter {
                *per.entry((book.id, chapter))
                    .or_default()
                    .entry(a.style().clone())
                    .or_default() += 1;
            }
        }
        let rows = self.legend.rows()?;
        let order = |style: &Style| {
            rows.iter()
                .position(|r| r.entry().style() == style)
                .unwrap_or(usize::MAX)
        };
        let mut totals: HashMap<Style, usize> = HashMap::new();
        for styles in per.values() {
            for (style, n) in styles {
                *totals.entry(style.clone()).or_default() += n;
            }
        }
        let mut used: Vec<Style> = totals.keys().cloned().collect();
        used.sort_by_key(|s| (order(s), s.to_string()));
        let styles: Vec<MapStyleJson> = used
            .iter()
            .map(|s| MapStyleJson {
                style: s.to_string(),
                label: self.labels.get(s),
                count: totals[s],
                listed: rows
                    .iter()
                    .any(|r| r.entry().style() == s && r.position().is_some()),
            })
            .collect();
        let books: Vec<MapBookJson> = reference::books()
            .iter()
            .filter(|b| filter.book.is_none_or(|only| only.id == b.id))
            .map(|b| MapBookJson {
                code: b.code.to_string(),
                name: b.name.to_string(),
                chapters: b.chapters,
                cells: (1..=b.chapters)
                    .map(|chapter| {
                        let here = per.get(&(b.id, chapter));
                        let styles: Vec<CellStyleJson> = used
                            .iter()
                            .filter_map(|s| {
                                here.and_then(|h| h.get(s)).map(|n| CellStyleJson {
                                    style: s.to_string(),
                                    count: *n,
                                })
                            })
                            .collect();
                        CellJson {
                            chapter,
                            count: styles.iter().map(|s| s.count).sum(),
                            styles,
                        }
                    })
                    .collect(),
            })
            .collect();
        let total = totals.values().sum();
        let chapters_with = per.len();
        let value = MapOut {
            total,
            chapters_with,
            filter: filter.style.as_ref().map(|s| FilterJson {
                label: self.labels.get(s),
            }),
            styles,
            books,
        };
        output(self.json, &value, || {
            let mut lines = vec![format!(
                "{} on {}",
                count(total, "annotation", "annotations"),
                count(chapters_with, "chapter", "chapters")
            )];
            for b in &value.books {
                let filled: Vec<String> = b
                    .cells
                    .iter()
                    .filter(|c| c.count > 0)
                    .map(|c| format!("{}: {}", c.chapter, c.count))
                    .collect();
                if !filled.is_empty() {
                    lines.push(format!("{} {}", b.name, filled.join(", ")));
                }
            }
            lines.join("\n")
        })
    }

    fn show(&self, args: &Args) -> Result<String> {
        let id = args.typed();
        args.finish()?;
        let a = self.notes.get(&id)?;
        self.one(&a, &self.labels, |a| {
            let mut drawn = format!("Drawn {}.", Day::of(a.created()));
            if let Some(changed) = a.changed() {
                let _ = write!(drawn, " Changed {}.", Day::of(changed));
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

    fn delete(&self, args: &Args) -> Result<String> {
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

    fn put_back(&self, args: &Args) -> Result<String> {
        let trash = args.typed();
        args.finish()?;
        let back = self.notes.put_back(&trash)?;
        let labels = Labels::of(self.legend)?;
        self.one(&back, &labels, |a| {
            [format!("Put back {}.", what(a)), id_line(a)].join("\n")
        })
    }

    fn changed_words(&self, args: &Args) -> Result<String> {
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

pub(crate) fn id_line(a: &Annotation) -> String {
    format!("id {}", a.id())
}

pub(crate) fn made_line(a: &Annotation, label: &str) -> String {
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

pub(crate) fn anchor_of(bible: &Bible, typed: &str, words: Option<&str>) -> Result<Anchor> {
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
    let total = verse.map_or(0, |v| u32::try_from(v.words.len()).unwrap_or(u32::MAX));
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
