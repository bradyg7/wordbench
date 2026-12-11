mod beside;
mod file;

#[cfg(test)]
mod tests;

pub use beside::Beside;

use crate::bible::Bible;
use crate::reference::{Book, Reference};
use crate::study_folder::{new_id, stamp, StudyFolder};
use crate::{Error, Result};
use file::ChapterFile;
use std::time::SystemTime;

const FOLDER: &str = "margin";
const DELETED: &str = "margin/deleted";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MarginNote {
    pub id: String,
    pub beside: Beside,
    pub text: String,
    pub created: String,
    pub changed: Option<String>,
    pub grew: Vec<String>,
    pub words: Option<String>,
}

pub struct Margin<'a> {
    folder: &'a StudyFolder,
    bible: &'a Bible,
}

impl<'a> Margin<'a> {
    pub fn new(folder: &'a StudyFolder, bible: &'a Bible) -> Margin<'a> {
        Margin { folder, bible }
    }

    pub fn add(&self, at: &Reference, text: &str, now: SystemTime) -> Result<MarginNote> {
        let text = checked(text)?;
        let note = MarginNote {
            id: new_id("m"),
            beside: Beside::of(self.bible, at)?,
            text,
            created: stamp(now),
            changed: None,
            grew: vec![],
            words: None,
        };
        let mut chapter = self.chapter_file(note.beside.book, note.beside.chapter)?;
        chapter.notes.push(note.clone());
        self.save(note.beside.book, note.beside.chapter, chapter)?;
        Ok(note)
    }

    pub fn get(&self, id: &str) -> Result<MarginNote> {
        let id = id.trim();
        self.all()?
            .into_iter()
            .find(|n| n.id == id)
            .ok_or_else(|| Error::new(format!("There is no margin note {id}.")))
    }

    pub fn in_chapter(&self, book: &'static Book, chapter: u32) -> Result<Vec<MarginNote>> {
        let mut notes = self.chapter_file(book, chapter)?.notes;
        in_order(&mut notes);
        Ok(notes)
    }

    pub fn covering(&self, passage: &Reference) -> Result<Vec<MarginNote>> {
        let mut out = vec![];
        for chapter in passage.from.chapter..=passage.to.chapter {
            let first = match passage.from.verse {
                Some(v) if chapter == passage.from.chapter => v,
                _ => 1,
            };
            let last = match passage.to.verse {
                Some(v) if chapter == passage.to.chapter => v,
                _ => u32::MAX,
            };
            out.extend(
                self.chapter_file(passage.book, chapter)?
                    .notes
                    .into_iter()
                    .filter(|n| n.beside.overlaps(first, last)),
            );
        }
        in_order(&mut out);
        Ok(out)
    }

    pub fn all(&self) -> Result<Vec<MarginNote>> {
        let mut out = vec![];
        for rel in self.folder.list(FOLDER, ".md", true)? {
            if rel.starts_with(&format!("{DELETED}/")) {
                continue;
            }
            if let Some(text) = self.folder.read(&rel)? {
                out.extend(file::read(&text).notes);
            }
        }
        in_order(&mut out);
        Ok(out)
    }

    pub fn rewrite(&self, id: &str, text: &str, now: SystemTime) -> Result<MarginNote> {
        let text = checked(text)?;
        self.change(id, |n| {
            n.text = text.clone();
            n.changed = Some(stamp(now));
        })
    }

    pub fn grew_into(&self, id: &str, page: &str) -> Result<MarginNote> {
        let page = page.trim().to_string();
        if page.is_empty() || page.contains([',', ' ']) {
            return Err(Error::new(format!("“{page}” is not a page id.")));
        }
        self.change(id, |n| {
            if !n.grew.contains(&page) {
                n.grew.push(page.clone());
            }
        })
    }

    pub fn delete(&self, id: &str, now: SystemTime) -> Result<String> {
        let gone = self.get(id)?;
        let (book, chapter) = (gone.beside.book, gone.beside.chapter);
        let mut file = self.chapter_file(book, chapter)?;
        file.notes.retain(|n| n.id != gone.id);
        if file.notes.is_empty() && file.preface.is_empty() {
            return self.folder.trash(&[&file::rel(book, chapter)], now);
        }
        let rel = format!("{DELETED}/{}.md", gone.id);
        self.folder.save(&rel, &file::note_block(&gone))?;
        let trash = self.folder.trash(&[&rel], now)?;
        self.save(book, chapter, file)?;
        Ok(trash)
    }

    pub fn put_back(&self, trash: &str) -> Result<MarginNote> {
        let held = self.folder.held(trash)?;
        let not_one = || {
            Error::new(format!(
                "{trash} in the Trash is not a deleted margin note."
            ))
        };
        let [(_, text)] = &held[..] else {
            return Err(not_one());
        };
        let mut found = file::read(text).notes;
        let (Some(back), true) = (found.pop(), found.is_empty()) else {
            return Err(not_one());
        };
        if self.all()?.iter().any(|n| n.id == back.id) {
            return Err(Error::new("That margin note is already there."));
        }
        let (book, chapter) = (back.beside.book, back.beside.chapter);
        let mut file = self.chapter_file(book, chapter)?;
        file.notes.push(back.clone());
        self.save(book, chapter, file)?;
        self.folder.erase(trash)?;
        Ok(back)
    }

    fn change(&self, id: &str, edit: impl Fn(&mut MarginNote)) -> Result<MarginNote> {
        let found = self.get(id)?;
        let (book, chapter) = (found.beside.book, found.beside.chapter);
        let mut file = self.chapter_file(book, chapter)?;
        let note = file
            .notes
            .iter_mut()
            .find(|n| n.id == found.id)
            .ok_or_else(|| Error::new(format!("There is no margin note {id}.")))?;
        edit(note);
        let after = note.clone();
        self.save(book, chapter, file)?;
        Ok(after)
    }

    fn chapter_file(&self, book: &'static Book, chapter: u32) -> Result<ChapterFile> {
        Ok(self.folder.read(&file::rel(book, chapter))?.map_or(
            ChapterFile {
                preface: String::new(),
                notes: vec![],
            },
            |text| file::read(&text),
        ))
    }

    fn save(&self, book: &'static Book, chapter: u32, mut file: ChapterFile) -> Result<()> {
        in_order(&mut file.notes);
        self.folder.save(
            &file::rel(book, chapter),
            &file::write(book, chapter, &file),
        )
    }
}

fn in_order(notes: &mut [MarginNote]) {
    notes.sort_by(|a, b| {
        (a.beside.order(), &a.created, &a.id).cmp(&(b.beside.order(), &b.created, &b.id))
    });
}

fn checked(text: &str) -> Result<String> {
    let text = text
        .replace("\r\n", "\n")
        .trim_matches('\n')
        .trim_end()
        .to_string();
    if text.trim().is_empty() {
        return Err(Error::new("Write the note."));
    }
    for line in text.lines() {
        let t = line.trim_start();
        if t.starts_with(file::MARKER) {
            return Err(Error::new(
                "A margin note cannot hold a line that starts with <!-- margin.",
            ));
        }
        let hashes = t.bytes().take_while(|b| *b == b'#').count();
        let heading = (1..=6).contains(&hashes)
            && (t.len() == hashes || t[hashes..].starts_with([' ', '\t']));
        if heading {
            return Err(Error::new(
                "A margin note is text, with no headings. Anything bigger grows into a page.",
            ));
        }
        if t.starts_with("```") || t.starts_with("~~~") {
            return Err(Error::new(
                "A margin note is text, with no blocks. Anything bigger grows into a page.",
            ));
        }
    }
    Ok(text)
}
