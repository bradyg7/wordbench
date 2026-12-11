use crate::bible::Bible;
use crate::reference::Anchor;
use crate::{Error, Result};

pub(crate) fn in_text(bible: &Bible, anchor: &Anchor) -> Result<()> {
    let (book, start, end) = anchor.ends()?;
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

pub(crate) fn words_under(bible: &Bible, anchor: &Anchor) -> Result<String> {
    let (book, start, end) = anchor.ends()?;
    let mut out = String::new();
    for number in start.chapter..=end.chapter {
        for verse in bible.chapter(book, number)?.verses {
            for word in verse.words {
                if anchor.covers(number, verse.number, word.index) {
                    out.push_str(&word.lead);
                    out.push_str(&word.text);
                    out.push_str(&word.trail);
                }
            }
        }
    }
    Ok(out.trim().to_string())
}

pub(crate) fn same_words(a: &str, b: &str) -> bool {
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
