use crate::bible::Bible;
use crate::reference::{Anchor, Book, Spot};
use crate::{Error, Result};

pub(super) type Point = (u32, u32, u32);

pub(super) fn on_text(anchor: &Anchor) -> Result<(&'static Book, Spot, Spot)> {
    match anchor {
        Anchor::Lemma(_) => Err(Error::new(
            "An annotation goes on words, a phrase or verses, not on a Strong's number.",
        )),
        Anchor::Text { book, start, end } => Ok((book, *start, end.unwrap_or(*start))),
    }
}

pub(super) fn check(bible: &Bible, anchor: &Anchor) -> Result<()> {
    let (book, start, end) = on_text(anchor)?;
    for spot in [start, end] {
        let missing = || Error::new(format!("{anchor} is not in the text."));
        if spot.chapter < 1 || spot.chapter > book.chapters {
            return Err(missing());
        }
        if spot.verse < 1 || spot.verse > bible.last_verse(book, spot.chapter)? {
            return Err(missing());
        }
        if let Some(word) = spot.word {
            bible
                .word(book, spot.chapter, spot.verse, word)
                .map_err(|_| missing())?;
        }
    }
    Ok(())
}

pub(super) fn span(anchor: &Anchor) -> Option<(&'static Book, Point, Point)> {
    let (book, start, end) = on_text(anchor).ok()?;
    Some((
        book,
        (start.chapter, start.verse, start.word.unwrap_or(0)),
        (end.chapter, end.verse, end.word.unwrap_or(u32::MAX)),
    ))
}

pub(super) fn overlaps(a: &Anchor, b: &Anchor) -> bool {
    match (span(a), span(b)) {
        (Some((book_a, s0, e0)), Some((book_b, s1, e1))) => {
            book_a.code == book_b.code && s0 <= e1 && s1 <= e0
        }
        _ => false,
    }
}

pub(super) fn words_under(bible: &Bible, anchor: &Anchor) -> Result<String> {
    let (book, from, to) =
        span(anchor).ok_or_else(|| Error::new(format!("{anchor} is not in the text.")))?;
    let mut out = String::new();
    for number in from.0..=to.0 {
        for verse in bible.chapter(book, number)?.verses {
            for word in verse.words {
                let at = (number, verse.number, word.index);
                if from <= at && at <= to {
                    out.push_str(&word.lead);
                    out.push_str(&word.text);
                    out.push_str(&word.trail);
                }
            }
        }
    }
    Ok(out.trim().to_string())
}

pub(super) fn same_words(a: &str, b: &str) -> bool {
    let plain = |s: &str| -> Vec<String> {
        s.replace('¶', " ")
            .split_whitespace()
            .map(|w| {
                w.chars()
                    .filter(|c| c.is_alphanumeric())
                    .flat_map(char::to_lowercase)
                    .collect::<String>()
            })
            .filter(|w| !w.is_empty())
            .collect()
    };
    plain(a) == plain(b)
}
