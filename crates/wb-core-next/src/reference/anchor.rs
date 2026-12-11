//! The study files keep anchors in this form, so it cannot change without moving the person's files:
//!
//! ```text
//! NUM.25:11              a verse
//! NUM.25:11.12           one word (its position in the verse, from 0)
//! NUM.25:11.3-25:12.5    a phrase: its first word to its last, which may be in a later verse
//! NUM.25:7-25:13         a run of whole verses
//! H7065 / G25            an original-language word, wherever it is used (a Strong's number)
//! ```

use super::{book_by_code, Book};
use crate::{Error, Result};
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct Spot {
    pub chapter: u32,
    pub verse: u32,
    /// A word's position in the verse, from 0; none for the whole verse.
    pub word: Option<u32>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Anchor {
    Lemma(String),
    Text {
        book: &'static Book,
        start: Spot,
        /// Only when the anchor runs past its start: a one-word phrase is a word, a one-verse run a verse.
        end: Option<Spot>,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AnchorKind {
    Word,
    Verse,
    Phrase,
    Verses,
    Lemma,
}

impl Anchor {
    pub fn parse(text: &str) -> Result<Anchor> {
        let a = text.trim();
        let not_one = || {
            Error::new(format!(
                "That is not an anchor: “{}”.",
                a.chars().take(60).collect::<String>()
            ))
        };
        if is_lemma(a) {
            return Ok(Anchor::Lemma(a.to_string()));
        }
        let (code, rest) = a.split_once('.').ok_or_else(not_one)?;
        let book = book_by_code(code).ok_or_else(not_one)?;
        let (start, end) = match rest.split_once('-') {
            Some((s, e)) => (
                spot(s).ok_or_else(not_one)?,
                Some(spot(e).ok_or_else(not_one)?),
            ),
            None => (spot(rest).ok_or_else(not_one)?, None),
        };
        if let Some(e) = end {
            if e.word.is_some() != start.word.is_some() {
                return Err(Error::new("A phrase needs a word position at both ends."));
            }
            if e < start {
                return Err(Error::new("The end of the anchor comes before its start."));
            }
        }
        Anchor::of_text(book, start, end).ok_or_else(not_one)
    }

    /// Collapsing here means one place has one text form, so two notes on the same word find each other.
    pub(super) fn of_text(book: &'static Book, start: Spot, end: Option<Spot>) -> Option<Anchor> {
        let end = end.filter(|e| {
            *e != start && !(start.word.is_none() && e.word.is_none() && same_verse(*e, start))
        });
        if end.is_some_and(|e| e.word.is_some() != start.word.is_some()) {
            return None;
        }
        Some(Anchor::Text { book, start, end })
    }

    pub fn kind(&self) -> AnchorKind {
        match self {
            Anchor::Lemma(_) => AnchorKind::Lemma,
            Anchor::Text { start, end, .. } => match (end.is_some(), start.word.is_some()) {
                (false, true) => AnchorKind::Word,
                (false, false) => AnchorKind::Verse,
                (true, true) => AnchorKind::Phrase,
                (true, false) => AnchorKind::Verses,
            },
        }
    }
}

fn same_verse(a: Spot, b: Spot) -> bool {
    (a.chapter, a.verse) == (b.chapter, b.verse)
}

impl fmt::Display for Anchor {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Anchor::Lemma(strong) => f.write_str(strong),
            Anchor::Text { book, start, end } => {
                write!(f, "{}.{}", book.code, show(*start))?;
                match end {
                    Some(e) => write!(f, "-{}", show(*e)),
                    None => Ok(()),
                }
            }
        }
    }
}

fn show(s: Spot) -> String {
    match s.word {
        Some(w) => format!("{}:{}.{w}", s.chapter, s.verse),
        None => format!("{}:{}", s.chapter, s.verse),
    }
}

fn is_lemma(s: &str) -> bool {
    let b = s.as_bytes();
    (2..=5).contains(&b.len())
        && (b[0] == b'H' || b[0] == b'G')
        && b[1..].iter().all(u8::is_ascii_digit)
}

fn spot(s: &str) -> Option<Spot> {
    let (chapter, rest) = s.split_once(':')?;
    let (verse, word) = match rest.split_once('.') {
        Some((v, w)) => (v, Some(w.parse().ok()?)),
        None => (rest, None),
    };
    Some(Spot {
        chapter: chapter.parse().ok()?,
        verse: verse.parse().ok()?,
        word,
    })
}
