use super::Bible;
use crate::reference::{Book, Reference};
use crate::{Error, Result};
use rusqlite::types::{FromSql, FromSqlError, FromSqlResult, ValueRef};
use rusqlite::{params, Connection, OptionalExtension, Row};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Word {
    pub index: u32,
    pub lead: String,
    pub text: String,
    pub trail: String,
    pub tag: Option<Tag>,
    pub italic: bool,
    pub divine_name: bool,
    pub words_of_jesus: bool,
    pub starts: Start,
}

/// The words one Strong's tag covers share its phrase number, so a click on one can find the rest.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Tag {
    pub strong: String,
    pub phrase: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Start {
    Within,
    Paragraph,
    Poetry(u8),
    AfterBlank,
}

impl FromSql for Start {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Start> {
        match value.as_str()? {
            "" => Ok(Start::Within),
            "p" => Ok(Start::Paragraph),
            "q1" => Ok(Start::Poetry(1)),
            "q2" => Ok(Start::Poetry(2)),
            "b" => Ok(Start::AfterBlank),
            other => Err(FromSqlError::Other(Box::new(Error::new(format!(
                "a line mark “{other}” this app does not know"
            ))))),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Verse {
    pub number: u32,
    pub words: Vec<Word>,
}

impl Verse {
    pub fn text(&self) -> String {
        let joined: String = self
            .words
            .iter()
            .map(|w| format!("{}{}{}", w.lead, w.text, w.trail))
            .collect();
        joined.trim().to_string()
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Footnote {
    pub verse: u32,
    pub after_word: u32,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Chapter {
    pub book: &'static Book,
    pub number: u32,
    pub title: Option<String>,
    pub verses: Vec<Verse>,
    pub footnotes: Vec<Footnote>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct VerseText {
    pub chapter: u32,
    pub verse: u32,
    pub text: String,
}

const WORD: &str =
    "SELECT verse, idx, lead, text, trail, strong, grp, italic, nd, wj, para FROM words";

impl Bible {
    pub fn chapter(&self, book: &'static Book, number: u32) -> Result<Chapter> {
        in_book(book, number)?;
        let conn = self.db.conn();
        let mut verses: Vec<Verse> = vec![];
        for (verse, word) in self.db.read(words_of(conn, book.id, number))? {
            match verses.last_mut() {
                Some(last) if last.number == verse => last.words.push(word),
                _ => verses.push(Verse {
                    number: verse,
                    words: vec![word],
                }),
            }
        }
        let title = self.db.read(
            conn.query_row(
                "SELECT title FROM chapter_titles WHERE book = ?1 AND chapter = ?2",
                params![book.id, number],
                |r| r.get(0),
            )
            .optional(),
        )?;
        let footnotes = self.db.read(footnotes_of(conn, book.id, number))?;
        Ok(Chapter {
            book,
            number,
            title,
            verses,
            footnotes,
        })
    }

    pub fn word(&self, book: &'static Book, chapter: u32, verse: u32, index: u32) -> Result<Word> {
        in_book(book, chapter)?;
        let found = self.db.read(
            self.db
                .conn()
                .query_row(
                    &format!("{WORD} WHERE book = ?1 AND chapter = ?2 AND verse = ?3 AND idx = ?4"),
                    params![book.id, chapter, verse, index],
                    word,
                )
                .optional(),
        )?;
        found.map(|(_, w)| w).ok_or_else(|| {
            Error::new(format!(
                "{} {chapter}:{verse} has no word {}.",
                book.name,
                index + 1
            ))
        })
    }

    /// A reference with no verses runs from the first verse to the last, so a whole chapter needs no count.
    pub fn verses(&self, reference: &Reference) -> Result<Vec<VerseText>> {
        let book = reference.book;
        in_book(book, reference.from.chapter)?;
        in_book(book, reference.to.chapter)?;
        let from = reference.from.chapter * 1000 + reference.from.verse.unwrap_or(1);
        let to = reference.to.chapter * 1000 + reference.to.verse.unwrap_or(999);
        let found = self.db.read(
            self.db
                .conn()
                .prepare_cached(
                    "SELECT chapter, verse, text FROM verses \
                     WHERE book = ?1 AND chapter * 1000 + verse BETWEEN ?2 AND ?3 ORDER BY chapter, verse",
                )
                .and_then(|mut q| {
                    q.query_map(params![book.id, from, to], |r| {
                        Ok(VerseText {
                            chapter: r.get(0)?,
                            verse: r.get(1)?,
                            text: r.get(2)?,
                        })
                    })?
                    .collect::<rusqlite::Result<Vec<_>>>()
                }),
        )?;
        if found.is_empty() {
            return Err(Error::new(format!(
                "{} is not in the KJV.",
                reference.label()
            )));
        }
        Ok(found)
    }

    pub fn last_verse(&self, book: &'static Book, chapter: u32) -> Result<u32> {
        in_book(book, chapter)?;
        let last: Option<u32> = self.db.read(self.db.conn().query_row(
            "SELECT MAX(verse) FROM verses WHERE book = ?1 AND chapter = ?2",
            params![book.id, chapter],
            |r| r.get(0),
        ))?;
        last.ok_or_else(|| Error::new(format!("{} {chapter} has no verses.", book.name)))
    }
}

fn in_book(book: &Book, chapter: u32) -> Result<()> {
    if (1..=book.chapters).contains(&chapter) {
        return Ok(());
    }
    let plural = if book.chapters == 1 { "" } else { "s" };
    Err(Error::new(format!(
        "{} has {} chapter{plural}.",
        book.name, book.chapters
    )))
}

fn words_of(conn: &Connection, book: u32, chapter: u32) -> rusqlite::Result<Vec<(u32, Word)>> {
    conn.prepare_cached(&format!(
        "{WORD} WHERE book = ?1 AND chapter = ?2 ORDER BY verse, idx"
    ))?
    .query_map(params![book, chapter], word)?
    .collect()
}

fn word(r: &Row) -> rusqlite::Result<(u32, Word)> {
    let strong: Option<String> = r.get(5)?;
    let phrase: u32 = r.get(6)?;
    Ok((
        r.get(0)?,
        Word {
            index: r.get(1)?,
            lead: without_pilcrow(r.get(2)?),
            text: r.get(3)?,
            trail: r.get(4)?,
            tag: strong.map(|strong| Tag { strong, phrase }),
            italic: r.get(7)?,
            divine_name: r.get(8)?,
            words_of_jesus: r.get(9)?,
            starts: r.get(10)?,
        },
    ))
}

/// The paragraph stays in `Start::Paragraph`; the ¶ itself is left out because the database's own verse text has none.
fn without_pilcrow(lead: String) -> String {
    match lead.strip_prefix('¶') {
        Some(rest) => rest.trim_start().to_string(),
        None => lead,
    }
}

fn footnotes_of(conn: &Connection, book: u32, chapter: u32) -> rusqlite::Result<Vec<Footnote>> {
    conn.prepare_cached(
        "SELECT verse, after_idx, text FROM footnotes WHERE book = ?1 AND chapter = ?2 ORDER BY verse, after_idx",
    )?
    .query_map(params![book, chapter], |r| {
        Ok(Footnote {
            verse: r.get(0)?,
            after_word: r.get(1)?,
            text: r.get(2)?,
        })
    })?
    .collect()
}
