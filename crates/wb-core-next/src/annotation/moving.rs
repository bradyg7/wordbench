use super::{from_stored, read_book_file, save_book_file, span, Annotation, Stored, FOLDER};
use crate::bible::Bible;
use crate::study_folder::StudyFolder;
use crate::{Error, Result};
use serde::Deserialize;
use std::collections::{BTreeMap, BTreeSet};
use std::time::SystemTime;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Step {
    Check,
    Run,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Mismatch {
    pub file: String,
    pub id: String,
    pub at: String,
    pub copied: String,
    pub bible: Option<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Moved {
    pub from_here: usize,
    pub from_other: usize,
    pub already: Vec<String>,
    pub books: usize,
    pub mismatches: Vec<Mismatch>,
    pub trash: Option<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Old {
    id: String,
    #[serde(default)]
    kind: Option<String>,
    color: String,
    #[serde(default)]
    lines: Option<u8>,
    #[serde(alias = "anchor")]
    at: String,
    #[serde(default)]
    to: Option<String>,
    created: String,
    #[serde(default)]
    changed: Option<String>,
    #[serde(default, alias = "quote")]
    words: Option<String>,
}

#[derive(Deserialize)]
struct OldFile {
    #[serde(default)]
    marks: Vec<Old>,
    #[serde(default)]
    highlights: Vec<Old>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct OldTrash {
    #[serde(rename = "book")]
    _book: String,
    #[serde(rename = "old_highlight", default)]
    _old_highlight: bool,
    mark: Old,
}

struct Found {
    file: String,
    old: Old,
}

pub fn move_old(
    folder: &StudyFolder,
    bible: &Bible,
    other: Option<&StudyFolder>,
    step: Step,
    now: SystemTime,
) -> Result<Moved> {
    let here = old_files(folder)?;
    let there = match other {
        Some(o) => read_all(o, &old_files(o)?)?,
        None => vec![],
    };
    let mine = read_all(folder, &here)?;
    let mut moved = Moved::default();
    let mut books: BTreeMap<&'static str, Vec<Annotation>> = BTreeMap::new();
    let mut seen = BTreeSet::new();
    for rel in folder.list(FOLDER, ".json", false)? {
        for a in read_book_file(folder, &rel)? {
            seen.insert(a.id.clone());
            books.entry(a.book().code).or_default().push(a);
        }
    }
    for (found, from_other) in mine
        .into_iter()
        .map(|f| (f, false))
        .chain(there.into_iter().map(|f| (f, true)))
    {
        let id = found.old.id.clone();
        let words = found.old.words.clone();
        let file = found.file.clone();
        let made = into_annotation(found.old).map_err(|e| Error::new(format!("{file}: {e}")))?;
        if let Some(m) = mismatch(bible, &file, &made, words) {
            moved.mismatches.push(m);
            continue;
        }
        if !seen.insert(id.clone()) {
            moved.already.push(id);
            continue;
        }
        if from_other {
            moved.from_other += 1;
        } else {
            moved.from_here += 1;
        }
        books.entry(made.book().code).or_default().push(made);
    }
    moved.books = books.len();
    if step == Step::Check {
        return Ok(moved);
    }
    if !moved.mismatches.is_empty() {
        return Err(refusal(&moved.mismatches));
    }
    for all in books.values_mut() {
        all.sort_by(|a, b| a.created.cmp(&b.created).then_with(|| a.id.cmp(&b.id)));
        if let Some(book) = all.first().map(Annotation::book) {
            save_book_file(folder, book, all)?;
        }
    }
    if !here.is_empty() {
        let rels: Vec<&str> = here.iter().map(String::as_str).collect();
        moved.trash = Some(folder.trash(&rels, now)?);
    }
    Ok(moved)
}

pub(super) fn old_trash(text: &str) -> Option<Annotation> {
    let record: OldTrash = serde_json::from_str(text).ok()?;
    into_annotation(record.mark).ok()
}

fn old_files(folder: &StudyFolder) -> Result<Vec<String>> {
    let mut rels = folder.list("marks", ".json", false)?;
    rels.extend(folder.list("highlights", ".json", false)?);
    Ok(rels)
}

fn read_all(folder: &StudyFolder, rels: &[String]) -> Result<Vec<Found>> {
    let mut out = vec![];
    for rel in rels {
        let Some(text) = folder.read(rel)? else {
            continue;
        };
        let file: OldFile = serde_json::from_str(&text).map_err(|e| {
            Error::new(format!("{rel} cannot be read ({e}), so nothing was moved."))
        })?;
        out.extend(
            file.marks
                .into_iter()
                .chain(file.highlights)
                .map(|old| Found {
                    file: rel.clone(),
                    old,
                }),
        );
    }
    Ok(out)
}

fn into_annotation(old: Old) -> Result<Annotation> {
    from_stored(Stored {
        id: old.id,
        kind: old.kind.unwrap_or_else(|| "highlight".to_string()),
        color: old.color,
        lines: old.lines,
        at: old.at,
        to: old.to,
        created: old.created,
        changed: old.changed,
    })
}

fn mismatch(
    bible: &Bible,
    file: &str,
    made: &Annotation,
    words: Option<String>,
) -> Option<Mismatch> {
    let wrong = |copied: String, there: Option<String>| Mismatch {
        file: file.to_string(),
        id: made.id.clone(),
        at: made.at.to_string(),
        copied,
        bible: there,
    };
    let ends = std::iter::once(&made.at).chain(made.to.as_ref());
    if ends.into_iter().any(|p| span::check(bible, p).is_err()) {
        return Some(wrong(words.unwrap_or_default(), None));
    }
    let copied = words?;
    match span::words_under(bible, &made.at) {
        Ok(there) if span::same_words(&copied, &there) => None,
        Ok(there) => Some(wrong(copied, Some(there))),
        Err(_) => Some(wrong(copied, None)),
    }
}

fn refusal(list: &[Mismatch]) -> Error {
    let lines: Vec<String> = list
        .iter()
        .map(|m| match &m.bible {
            Some(b) => format!(
                "{} {} at {}: kept “{}”, the Bible has “{b}”",
                m.file, m.id, m.at, m.copied
            ),
            None => format!(
                "{} {} at {}: that place is not in the text",
                m.file, m.id, m.at
            ),
        })
        .collect();
    Error::new(format!(
        "Nothing was moved: {} annotations do not match the Bible words at their place.\n{}",
        list.len(),
        lines.join("\n")
    ))
}
