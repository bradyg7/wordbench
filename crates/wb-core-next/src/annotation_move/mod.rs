use crate::annotation::{
    deleted_record, from_stored, in_text, read_book_file, same_words, save_book_file, stored,
    words_under, Annotation, Stored, FOLDER,
};
use crate::bible::Bible;
use crate::reference::Anchor;
use crate::study_folder::StudyFolder;
use crate::style;
use crate::{Error, Result};
#[cfg(test)]
mod tests;

use serde::Deserialize;
use std::collections::{BTreeMap, BTreeSet};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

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
    pub old_trash: Vec<String>,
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
#[serde(deny_unknown_fields)]
struct OldTrash {
    #[serde(rename = "book")]
    _book: String,
    #[serde(rename = "old_highlight", default)]
    _old_highlight: bool,
    mark: Old,
}

impl Old {
    fn into_annotation(self, bible: &Bible) -> Result<Annotation> {
        let words = self.words.unwrap_or_else(|| {
            Anchor::parse(&self.at)
                .and_then(|at| words_under(bible, &at))
                .unwrap_or_default()
        });
        from_stored(Stored {
            id: self.id,
            style: style::Stored::new(
                self.kind.as_deref().unwrap_or("highlight"),
                &self.color,
                self.lines,
            ),
            at: self.at,
            to: self.to,
            words,
            created: self.created,
            changed: self.changed,
        })
    }
}

#[derive(Deserialize)]
struct OldFile {
    #[serde(default)]
    marks: Vec<Old>,
    #[serde(default)]
    highlights: Vec<Old>,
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
            seen.insert(a.id().to_string());
            books.entry(a.book()?.code).or_default().push(a);
        }
    }
    for (found, from_other) in mine
        .into_iter()
        .map(|f| (f, false))
        .chain(there.into_iter().map(|f| (f, true)))
    {
        let file = found.file.clone();
        let made = found
            .old
            .into_annotation(bible)
            .map_err(|e| Error::new(format!("{file}: {e}")))?;
        if let Some(m) = mismatch(bible, &file, &made) {
            moved.mismatches.push(m);
            continue;
        }
        if !seen.insert(made.id().to_string()) {
            moved.already.push(made.id().to_string());
            continue;
        }
        if from_other {
            moved.from_other += 1;
        } else {
            moved.from_here += 1;
        }
        books.entry(made.book()?.code).or_default().push(made);
    }
    moved.books = books.len();
    let trashed = old_trash(folder, bible)?;
    if step == Step::Check {
        return Ok(moved);
    }
    if !moved.mismatches.is_empty() {
        return Err(refusal(&moved.mismatches));
    }
    for all in books.values_mut() {
        all.sort_by(|a, b| {
            a.created()
                .cmp(b.created())
                .then_with(|| a.id().cmp(b.id()))
        });
        if let Some(book) = all.first().map(Annotation::book).transpose()? {
            save_book_file(folder, book, all)?;
        }
    }
    for (name, deleted_at, made) in trashed {
        let (rel, text) = deleted_record(stored(&made), made.book()?)?;
        folder.save(&rel, &text)?;
        moved.old_trash.push(folder.trash(&[&rel], deleted_at)?);
        folder.erase(&name)?;
    }
    if !here.is_empty() {
        let rels: Vec<&str> = here.iter().map(String::as_str).collect();
        moved.trash = Some(folder.trash(&rels, now)?);
    }
    Ok(moved)
}

fn old_trash(folder: &StudyFolder, bible: &Bible) -> Result<Vec<(String, SystemTime, Annotation)>> {
    let mut out = vec![];
    for item in folder.trashed()? {
        let (Some(at), true) = (item.deleted_at, is_old_annotation(&item.id)) else {
            continue;
        };
        let [(_, text)] = &folder.held(&item.id)?[..] else {
            continue;
        };
        let record: OldTrash = serde_json::from_str(text).map_err(|e| {
            Error::new(format!(
                "The Trash record {} cannot be read ({e}), so nothing was moved.",
                item.id
            ))
        })?;
        let made = record
            .mark
            .into_annotation(bible)
            .map_err(|e| Error::new(format!("The Trash record {}: {e}", item.id)))?;
        out.push((item.id, UNIX_EPOCH + Duration::from_secs(at), made));
    }
    Ok(out)
}

fn is_old_annotation(name: &str) -> bool {
    name.ends_with(".json")
        && name
            .get(16..)
            .is_some_and(|rest| rest.starts_with("m_") || rest.starts_with("h_"))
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

fn mismatch(bible: &Bible, file: &str, made: &Annotation) -> Option<Mismatch> {
    let wrong = |there: Option<String>| Mismatch {
        file: file.to_string(),
        id: made.id().to_string(),
        at: made.at().to_string(),
        copied: made.words().to_string(),
        bible: there,
    };
    let ends = std::iter::once(made.at()).chain(made.to());
    if ends.into_iter().any(|p| in_text(bible, p).is_err()) {
        return Some(wrong(None));
    }
    match words_under(bible, made.at()) {
        Ok(there) if same_words(made.words(), &there) => None,
        Ok(there) => Some(wrong(Some(there))),
        Err(_) => Some(wrong(None)),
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
