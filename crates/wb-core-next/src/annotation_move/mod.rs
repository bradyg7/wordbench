use crate::annotation::{
    deleted_record, from_stored, in_text, read_book_file, same_words, save_book_file, stored,
    words_under, Annotation, Stored, FOLDER,
};
use crate::bible::Bible;
use crate::reference::Anchor;
use crate::study_folder::{Backup, ScratchCopy, StudyFolder};
use crate::style;
use crate::{Error, Result};
#[cfg(test)]
mod tests;

use serde::Deserialize;
use std::collections::{BTreeMap, BTreeSet};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

const OLD_GREY: &str = "#888888";
const TRASH_STAMP_AND_DASH: usize = 16;
const OLD_FOLDERS: [&str; 3] = ["marks", "highlights", "pencil"];

#[derive(Debug, Clone, Default)]
pub struct Report {
    moved: usize,
    merged: usize,
    already_there: usize,
    books: usize,
    changed_words: Vec<Annotation>,
    backup: Option<Backup>,
    trash: Option<String>,
}

impl Report {
    pub fn moved(&self) -> usize {
        self.moved
    }

    pub fn merged(&self) -> usize {
        self.merged
    }

    pub fn already_there(&self) -> usize {
        self.already_there
    }

    pub fn books(&self) -> usize {
        self.books
    }

    pub fn changed_words(&self) -> &[Annotation] {
        &self.changed_words
    }

    pub fn backup(&self) -> Option<&Backup> {
        self.backup.as_ref()
    }

    pub fn trash(&self) -> Option<&str> {
        self.trash.as_deref()
    }
}

pub fn rehearse(
    folder: &StudyFolder,
    bible: &Bible,
    other: Option<&StudyFolder>,
) -> Result<Report> {
    let copy = folder.scratch_copy().map_err(nothing_moved)?;
    let other_copy = other
        .map(StudyFolder::scratch_copy)
        .transpose()
        .map_err(nothing_moved)?;
    let plan = Plan::read(
        copy.folder(),
        bible,
        other_copy.as_ref().map(ScratchCopy::folder),
    )?;
    let report = plan.report.clone();
    plan.write(copy.folder(), SystemTime::now())?;
    Ok(report)
}

pub fn run(
    folder: &StudyFolder,
    bible: &Bible,
    other: Option<&StudyFolder>,
    now: SystemTime,
) -> Result<Report> {
    let rehearsal = rehearse(folder, bible, other)?;
    if !rehearsal.changed_words.is_empty() {
        return Err(refusal(bible, &rehearsal.changed_words));
    }
    let plan = Plan::read(folder, bible, other)?;
    let mut report = plan.report.clone();
    if plan.is_empty() {
        return Ok(report);
    }
    report.backup = Some(folder.backup(now).map_err(nothing_moved)?);
    report.trash = plan.write(folder, now)?;
    Ok(report)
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
struct OldGrey {
    id: String,
    anchor: String,
    created: String,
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

impl From<OldGrey> for Old {
    fn from(p: OldGrey) -> Old {
        Old {
            id: p.id,
            kind: Some("underline".to_string()),
            color: OLD_GREY.to_string(),
            lines: Some(1),
            at: p.anchor,
            to: None,
            created: p.created,
            changed: None,
            words: None,
        }
    }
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
#[serde(deny_unknown_fields)]
struct OldFile {
    #[serde(default)]
    marks: Vec<Old>,
    #[serde(default)]
    highlights: Vec<Old>,
    #[serde(default, rename = "pencil")]
    grey: Vec<OldGrey>,
}

struct Found {
    file: String,
    old: Old,
}

struct Plan {
    report: Report,
    books: BTreeMap<&'static str, Vec<Annotation>>,
    touched: BTreeSet<&'static str>,
    to_trash: Vec<String>,
    old_trash: Vec<(String, SystemTime, Annotation)>,
}

impl Plan {
    fn read(folder: &StudyFolder, bible: &Bible, other: Option<&StudyFolder>) -> Result<Plan> {
        let to_trash = old_files(folder)?;
        let there = match other {
            Some(o) => read_all(o, &old_files(o)?)?,
            None => vec![],
        };
        let mine = read_all(folder, &to_trash)?;
        let mut report = Report::default();
        let mut books: BTreeMap<&'static str, Vec<Annotation>> = BTreeMap::new();
        let mut seen = BTreeSet::new();
        let mut touched = BTreeSet::new();
        for rel in folder.list(FOLDER, ".json", false)? {
            for a in read_book_file(folder, &rel)? {
                seen.insert(a.id().to_string());
                books.entry(a.book()?.code).or_default().push(a);
            }
        }
        let found = mine
            .into_iter()
            .map(|f| (f, false))
            .chain(there.into_iter().map(|f| (f, true)));
        for (found, from_other) in found {
            let file = found.file.clone();
            let made = found
                .old
                .into_annotation(bible)
                .map_err(|e| Error::new(format!("{file}: {e}")))?;
            if !seen.insert(made.id().to_string()) {
                report.already_there += 1;
                continue;
            }
            if changed(bible, &made) {
                report.changed_words.push(made.clone());
            }
            if from_other {
                report.merged += 1;
            } else {
                report.moved += 1;
            }
            touched.insert(made.book()?.code);
            books.entry(made.book()?.code).or_default().push(made);
        }
        report.books = touched.len();
        let old_trash = old_trash(folder, bible)?;
        Ok(Plan {
            report,
            books,
            touched,
            to_trash,
            old_trash,
        })
    }

    fn is_empty(&self) -> bool {
        self.to_trash.is_empty() && self.old_trash.is_empty() && self.report.merged == 0
    }

    fn write(mut self, folder: &StudyFolder, now: SystemTime) -> Result<Option<String>> {
        for (_, all) in self
            .books
            .iter_mut()
            .filter(|(code, _)| self.touched.contains(*code))
        {
            all.sort_by(|a, b| {
                a.created()
                    .cmp(b.created())
                    .then_with(|| a.id().cmp(b.id()))
            });
            if let Some(book) = all.first().map(Annotation::book).transpose()? {
                save_book_file(folder, book, all)?;
            }
        }
        for (name, deleted_at, made) in self.old_trash {
            let (rel, text) = deleted_record(stored(&made), made.book()?)?;
            folder.save(&rel, &text)?;
            folder.trash(&[&rel], deleted_at)?;
            folder.erase(&name)?;
        }
        if self.to_trash.is_empty() {
            return Ok(None);
        }
        let rels: Vec<&str> = self.to_trash.iter().map(String::as_str).collect();
        folder.trash(&rels, now).map(Some)
    }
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

fn nothing_moved(e: Error) -> Error {
    Error::new(format!("{e} Nothing was moved."))
}

fn is_old_annotation(name: &str) -> bool {
    name.ends_with(".json")
        && name
            .get(TRASH_STAMP_AND_DASH..)
            .is_some_and(|rest| rest.starts_with("m_") || rest.starts_with("h_"))
}

fn old_files(folder: &StudyFolder) -> Result<Vec<String>> {
    let mut rels = vec![];
    for dir in OLD_FOLDERS {
        rels.extend(folder.list(dir, ".json", false)?);
    }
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
        let olds = file
            .marks
            .into_iter()
            .chain(file.highlights)
            .chain(file.grey.into_iter().map(Old::from));
        out.extend(olds.map(|old| Found {
            file: rel.clone(),
            old,
        }));
    }
    Ok(out)
}

fn changed(bible: &Bible, made: &Annotation) -> bool {
    let mut ends = std::iter::once(made.at()).chain(made.to());
    if ends.any(|p| in_text(bible, p).is_err()) {
        return true;
    }
    !words_under(bible, made.at()).is_ok_and(|there| same_words(made.words(), &there))
}

fn refusal(bible: &Bible, list: &[Annotation]) -> Error {
    let lines: Vec<String> = list
        .iter()
        .map(|a| match words_under(bible, a.at()) {
            Ok(there) if in_text(bible, a.at()).is_ok() => format!(
                "{} at {}: kept “{}”, the Bible has “{there}”",
                a.id(),
                a.at(),
                a.words()
            ),
            _ => format!(
                "{} at {}: that reference is not in the text",
                a.id(),
                a.at()
            ),
        })
        .collect();
    Error::new(format!(
        "Nothing was moved: {} annotations do not match the Bible words at their reference.\n{}",
        list.len(),
        lines.join("\n")
    ))
}
