use super::{Beside, MarginNote};
use crate::reference::Book;
use std::fmt::Write;

pub(super) const MARKER: &str = "<!-- margin ";

pub(super) struct ChapterFile {
    pub preface: String,
    pub notes: Vec<MarginNote>,
}

pub(super) fn rel(book: &Book, chapter: u32) -> String {
    format!("{}/{}/{chapter}.md", super::FOLDER, book.code)
}

fn marker(line: &str) -> Option<MarginNote> {
    let inner = line
        .trim()
        .strip_prefix(MARKER)?
        .strip_suffix("-->")?
        .trim();
    let (head, words) = match inner.split_once(" words=") {
        Some((h, w)) => (h, Some(w.trim().to_string())),
        None => (inner, None),
    };
    let (mut id, mut beside, mut created, mut changed, mut grew) =
        (String::new(), None, String::new(), None, vec![]);
    for pair in head.split_whitespace() {
        let Some((key, value)) = pair.split_once('=') else {
            continue;
        };
        match key {
            "id" => id = value.to_string(),
            "at" => beside = Beside::parse_id(value),
            "created" | "written" => created = value.to_string(),
            "changed" => changed = Some(value.to_string()),
            "grew" => {
                grew = value
                    .split(',')
                    .filter(|x| !x.is_empty())
                    .map(String::from)
                    .collect();
            }
            _ => {}
        }
    }
    Some(MarginNote {
        beside: beside?,
        id: Some(id).filter(|i| !i.is_empty())?,
        text: String::new(),
        created,
        changed,
        grew,
        words,
    })
}

pub(super) fn read(text: &str) -> ChapterFile {
    let text = text.replace("\r\n", "\n");
    let lines: Vec<&str> = text.lines().collect();
    let found: Vec<(usize, MarginNote)> = lines
        .iter()
        .enumerate()
        .filter(|(_, l)| l.trim_start().starts_with(MARKER))
        .filter_map(|(i, l)| marker(l).map(|n| (i, n)))
        .collect();
    let heading_above = |i: usize| i > 0 && lines[i - 1].starts_with("## ");
    let top_of = |i: usize| if heading_above(i) { i - 1 } else { i };
    let mut notes = vec![];
    for (k, (i, note)) in found.iter().enumerate() {
        let end = found
            .get(k + 1)
            .map_or(lines.len(), |(next, _)| top_of(*next));
        let words = lines.get(i + 1..end.max(i + 1)).unwrap_or(&[]);
        notes.push(MarginNote {
            text: words.join("\n").trim_matches('\n').trim_end().to_string(),
            ..note.clone()
        });
    }
    let top = found.first().map_or(lines.len(), |(i, _)| top_of(*i));
    let mut head: Vec<&str> = lines.get(..top).unwrap_or(&[]).to_vec();
    if head.first().is_some_and(|l| l.trim() == "---") {
        if let Some(close) = head.iter().skip(1).position(|l| l.trim() == "---") {
            head.drain(..=close + 1);
        }
    }
    if let Some(t) = head.iter().position(|l| !l.trim().is_empty()) {
        if head[t].starts_with("# ") {
            head.remove(t);
        }
    }
    ChapterFile {
        preface: head.join("\n").trim_matches('\n').trim_end().to_string(),
        notes,
    }
}

pub(super) fn note_block(note: &MarginNote) -> String {
    let mut line = format!(
        "{MARKER}id={} at={} created={}",
        note.id,
        note.beside.id(),
        note.created
    );
    if let Some(changed) = &note.changed {
        let _ = write!(line, " changed={changed}");
    }
    if !note.grew.is_empty() {
        let _ = write!(line, " grew={}", note.grew.join(","));
    }
    if let Some(words) = &note.words {
        let _ = write!(line, " words={words}");
    }
    format!("## {}\n{line} -->\n{}\n", note.beside.label(), note.text)
}

pub(super) fn write(book: &Book, chapter: u32, file: &ChapterFile) -> String {
    let mut out = format!(
        "---\nbook: \"{}\"\nchapter: {chapter}\n---\n\n# {} {chapter}\n\n",
        book.code, book.name
    );
    if !file.preface.is_empty() {
        let _ = write!(out, "{}\n\n", file.preface);
    }
    for note in &file.notes {
        out += &note_block(note);
        out.push('\n');
    }
    out.trim_end_matches('\n').to_string() + "\n"
}
