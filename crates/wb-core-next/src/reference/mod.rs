//! One parser reads references for the whole app, so a reference means the same thing in the window, in `wb` and in
//! the study files.

mod anchor;
mod books;

pub use anchor::{Anchor, AnchorKind, Spot};

use crate::{Error, Result};
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Testament {
    Old,
    New,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Book {
    /// The Bible database numbers books the same way, so an id passes between them unchanged.
    pub id: u32,
    pub code: &'static str,
    pub name: &'static str,
    pub testament: Testament,
    pub chapters: u32,
}

pub fn books() -> &'static [Book] {
    &books::BOOKS
}

pub fn book_by_code(code: &str) -> Option<&'static Book> {
    books::BOOKS.iter().find(|b| b.code == code)
}

/// A start that fits several books is an error naming them, not a guess, because a wrong book shows the wrong text.
pub fn book(typed: &str) -> Result<&'static Book> {
    let key = letters_and_digits(&arabic_numeral(typed));
    let none = || Error::new(format!("No book called “{}”.", typed.trim()));
    if key.is_empty() {
        return Err(none());
    }
    let exact: Vec<&Book> = books::BOOKS
        .iter()
        .filter(|b| letters_and_digits(b.name) == key || b.code.to_lowercase() == key)
        .collect();
    if let [only] = exact[..] {
        return Ok(only);
    }
    if let Some(b) = books::ALIASES
        .iter()
        .find(|(a, _)| *a == key)
        .and_then(|(_, code)| book_by_code(code))
    {
        return Ok(b);
    }
    let starts: Vec<&Book> = books::BOOKS
        .iter()
        .filter(|b| letters_and_digits(b.name).starts_with(&key))
        .collect();
    match starts[..] {
        [only] => Ok(only),
        [] => Err(none()),
        _ => Err(Error::new(format!(
            "Which book? {}",
            starts.iter().map(|b| b.name).collect::<Vec<_>>().join(", ")
        ))),
    }
}

fn letters_and_digits(text: &str) -> String {
    text.to_lowercase()
        .chars()
        .filter(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
        .collect()
}

fn arabic_numeral(typed: &str) -> String {
    let t = typed.trim_start();
    let n = t.chars().take_while(|c| *c == 'i' || *c == 'I').count();
    if (1..=3).contains(&n) {
        let rest = &t[n..];
        let name = rest.trim_start();
        if name.len() < rest.len() && name.starts_with(|c: char| c.is_ascii_alphabetic()) {
            return format!("{n}{name}");
        }
    }
    typed.to_string()
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Point {
    pub chapter: u32,
    pub verse: Option<u32>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Reference {
    pub book: &'static Book,
    pub from: Point,
    pub to: Point,
}

const HOW_TO_TYPE: &str = "Give a reference like John 3:16, John 3-5, Num 25:10-26:4 or Jude.";

impl Reference {
    pub fn parse(typed: &str) -> Result<Reference> {
        let t = typed.trim();
        let Some((name, numbers)) = split_name_and_numbers(t) else {
            return match book(t) {
                Ok(b) => Ok(Reference::whole(b)),
                Err(_) if t.chars().any(|c| c.is_ascii_digit()) => Err(Error::new(HOW_TO_TYPE)),
                Err(e) => Err(e),
            };
        };
        let book = book(name)?;
        let [chapter, verse, then, then_verse] = numbers;
        let chapter = chapter.unwrap_or(0);
        let verse = verse.filter(|v| *v != 0);
        let from = Point { chapter, verse };
        let to = match (then, then_verse) {
            (None, _) => from,
            (Some(c), None) if numbers[1].is_none() => Point {
                chapter: c,
                verse: None,
            },
            (Some(v), None) => Point {
                chapter,
                verse: Some(v).filter(|v| *v != 0),
            },
            (Some(c), Some(v)) if numbers[1].is_some() => Point {
                chapter: c,
                verse: Some(v).filter(|v| *v != 0),
            },
            (Some(_), Some(_)) => return Err(Error::new(HOW_TO_TYPE)),
        };
        for c in [from.chapter, to.chapter] {
            if c < 1 || c > book.chapters {
                let s = if book.chapters == 1 { "" } else { "s" };
                return Err(Error::new(format!(
                    "{} has {} chapter{s}.",
                    book.name, book.chapters
                )));
            }
        }
        let backwards = to.chapter < from.chapter
            || (to.chapter == from.chapter && to.verse.is_some() && to.verse < from.verse);
        if backwards {
            return Err(Error::new(
                "A range runs upward, like John 3:16-18 or Num 25:10-26:4.",
            ));
        }
        Ok(Reference { book, from, to })
    }

    pub fn parse_list(typed: &str) -> Result<Vec<Reference>> {
        let parts: Vec<&str> = typed
            .split(';')
            .map(str::trim)
            .filter(|p| !p.is_empty())
            .collect();
        if parts.is_empty() {
            return Err(Error::new("Give a reference like John 3:16."));
        }
        parts.into_iter().map(Reference::parse).collect()
    }

    pub fn whole(book: &'static Book) -> Reference {
        Reference {
            book,
            from: Point {
                chapter: 1,
                verse: None,
            },
            to: Point {
                chapter: book.chapters,
                verse: None,
            },
        }
    }

    pub fn label(&self) -> String {
        let b = self.book;
        if *self == Reference::whole(b) && b.chapters > 1 {
            return b.name.to_string();
        }
        let verse = |v: Option<u32>| v.map(|v| format!(":{v}")).unwrap_or_default();
        let head = format!("{} {}{}", b.name, self.from.chapter, verse(self.from.verse));
        if self.to.chapter != self.from.chapter {
            return format!("{head}–{}{}", self.to.chapter, verse(self.to.verse));
        }
        match self.to.verse {
            Some(v) if self.to.verse != self.from.verse => format!("{head}–{v}"),
            _ => head,
        }
    }

    /// Whole chapters and books have none: their last verse is in the Bible database, which this layer cannot read.
    pub fn anchor(&self) -> Option<Anchor> {
        let start = Spot {
            chapter: self.from.chapter,
            verse: self.from.verse?,
            word: None,
        };
        let end = match self.to.verse {
            Some(verse) => Some(Spot {
                chapter: self.to.chapter,
                verse,
                word: None,
            }),
            None if self.to.chapter == self.from.chapter => None,
            None => return None,
        };
        Anchor::of_text(self.book, start, end)
    }
}

impl fmt::Display for Reference {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.label())
    }
}

/// The shortest name wins, so the name never swallows the chapter's digits ("1 cor 13" is not "1 cor 1", chapter 3).
fn split_name_and_numbers(t: &str) -> Option<(&str, [Option<u32>; 4])> {
    t.char_indices()
        .skip(1)
        .find_map(|(i, _)| Some((&t[..i], numbers(&t[i..])?)))
}

fn numbers(text: &str) -> Option<[Option<u32>; 4]> {
    let mut rest = text.trim_start();
    let mut out = [None; 4];
    let (c, r) = number(rest)?;
    (out[0], rest) = (Some(c), r);
    if let Some(r) = rest.strip_prefix(':') {
        let (v, r) = number(r)?;
        (out[1], rest) = (Some(v), r);
    }
    let r = rest.trim_start();
    if let Some(r) = r.strip_prefix('-').or_else(|| r.strip_prefix('–')) {
        let (c, r) = number(r.trim_start())?;
        (out[2], rest) = (Some(c), r);
        if let Some(r) = rest.strip_prefix(':') {
            let (v, r) = number(r)?;
            (out[3], rest) = (Some(v), r);
        }
    }
    rest.is_empty().then_some(out)
}

/// Too many digits become a chapter no book has, so the person reads "Numbers has 36 chapters." and not an error
/// about numbers.
fn number(text: &str) -> Option<(u32, &str)> {
    let n = text.bytes().take_while(u8::is_ascii_digit).count();
    (n > 0).then(|| (text[..n].parse().unwrap_or(u32::MAX), &text[n..]))
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Scope {
    All,
    Testament(Testament),
    Books(Vec<u32>),
}

impl Scope {
    /// Book ids joined by commas are read too, because the window sends a scope that way.
    pub fn parse(typed: &str) -> Result<Scope> {
        match letters_and_digits(typed).as_str() {
            "" | "all" => return Ok(Scope::All),
            "ot" | "oldtestament" => return Ok(Scope::Testament(Testament::Old)),
            "nt" | "newtestament" => return Ok(Scope::Testament(Testament::New)),
            _ => {}
        }
        let mut ids = vec![];
        for part in typed.split(',').map(str::trim).filter(|p| !p.is_empty()) {
            ids.extend(book_ids(part)?);
        }
        ids.sort_unstable();
        ids.dedup();
        Ok(Scope::Books(ids))
    }

    pub fn covers(&self, book: &Book) -> bool {
        match self {
            Scope::All => true,
            Scope::Testament(t) => book.testament == *t,
            Scope::Books(ids) => ids.contains(&book.id),
        }
    }
}

fn book_ids(part: &str) -> Result<Vec<u32>> {
    if let Ok(n) = part.parse::<u32>() {
        return books::BOOKS
            .iter()
            .find(|b| b.id == n)
            .map(|b| vec![b.id])
            .ok_or_else(|| Error::new(format!("No book number {n}.")));
    }
    let Some((first, last)) = part.split_once(['-', '–']).or_else(|| split_at_to(part)) else {
        return Ok(vec![book(part)?.id]);
    };
    let (first, last) = (book(first)?.id, book(last)?.id);
    if last < first {
        return Err(Error::new(format!("“{part}” ends before it starts.")));
    }
    Ok((first..=last).collect())
}

fn split_at_to(part: &str) -> Option<(&str, &str)> {
    let at = part.to_ascii_lowercase().find(" to ")?;
    Some((&part[..at], &part[at + 4..]))
}

/// Written in the form the window and the old lookups read, so both can take a scope from here.
impl fmt::Display for Scope {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Scope::All => f.write_str("all"),
            Scope::Testament(Testament::Old) => f.write_str("OT"),
            Scope::Testament(Testament::New) => f.write_str("NT"),
            Scope::Books(ids) => {
                f.write_str(&ids.iter().map(u32::to_string).collect::<Vec<_>>().join(","))
            }
        }
    }
}

#[cfg(test)]
mod tests;
