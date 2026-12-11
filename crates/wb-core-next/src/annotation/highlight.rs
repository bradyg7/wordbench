use super::words::{in_text, words_under};
use super::{from_stored, stored, Annotation, Annotations, Stored};
use crate::bible::Bible;
use crate::reference::{book_by_code, Anchor, AnchorKind, Book};
use crate::study_folder::{new_id, stamp};
use crate::style::{Kind, Style};
use crate::{Error, Result};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::time::SystemTime;

type Slot = (u32, u32, u32);

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Undo {
    book: String,
    drop: Vec<String>,
    add: Vec<Stored>,
}

impl Annotations<'_> {
    pub fn highlight(
        &self,
        at: &Anchor,
        color: Option<&str>,
        now: SystemTime,
    ) -> Result<(Option<Annotation>, String)> {
        let (book, start, end) = at
            .ends()
            .map_err(|_| Error::new("Highlights go on words, phrases or verses."))?;
        in_text(self.bible, at)?;
        let style = color
            .map(|c| Style::parse(&format!("highlight:{c}")))
            .transpose()?;
        let all = self.of_book(book)?;
        let cuts = |a: &Annotation| a.style.kind() == Kind::Highlight && a.at.overlaps(at);
        let reach = all
            .iter()
            .filter(|a| cuts(a))
            .filter_map(|a| a.at.ends().ok())
            .fold((start.chapter, end.chapter), |(low, high), (_, s, e)| {
                (low.min(s.chapter), high.max(e.chapter))
            });
        let slots = slots(self.bible, book, reach)?;
        let target =
            span(&slots, at).ok_or_else(|| Error::new(format!("{at} is not in the text.")))?;
        let (mut kept, mut before, mut fresh) = (vec![], vec![], vec![]);
        for a in all {
            let Some((first, last)) = span(&slots, &a.at).filter(|_| cuts(&a)) else {
                kept.push(a);
                continue;
            };
            before.push(stored(&a));
            let whole = matches!(a.at.kind(), AnchorKind::Verse | AnchorKind::Verses);
            let outside = [
                (first < target.0).then(|| (first, target.0 - 1)),
                (last > target.1).then(|| (target.1 + 1, last)),
            ];
            for (k, (from, to)) in outside.into_iter().flatten().enumerate() {
                let piece_at = anchor_of(book, &slots, (from, to), whole)?;
                let piece = Annotation {
                    id: if k == 0 { a.id.clone() } else { new_id("a") },
                    words: words_under(self.bible, &piece_at)?,
                    at: piece_at,
                    changed: Some(stamp(now)),
                    ..a.clone()
                };
                fresh.push(piece.id.clone());
                kept.push(piece);
            }
        }
        let made = style
            .map(|style| -> Result<Annotation> {
                Ok(Annotation {
                    id: new_id("a"),
                    style,
                    at: at.clone(),
                    to: None,
                    words: words_under(self.bible, at)?,
                    created: stamp(now),
                    changed: None,
                })
            })
            .transpose()?;
        if let Some(made) = &made {
            fresh.push(made.id.clone());
            kept.push(made.clone());
        }
        let touched = !before.is_empty() || made.is_some();
        let record = serde_json::to_string(&Undo {
            book: book.code.to_string(),
            drop: fresh,
            add: before,
        })
        .map_err(|e| Error::new(e.to_string()))?;
        if touched {
            self.save(book, &kept)?;
        }
        Ok((made, record))
    }

    pub fn undo_highlight(&self, record: &str) -> Result<()> {
        let nothing = || Error::new("Nothing to undo.");
        let undo: Undo = serde_json::from_str(record).map_err(|_| nothing())?;
        let book = book_by_code(&undo.book).ok_or_else(nothing)?;
        let restored = undo
            .add
            .into_iter()
            .map(from_stored)
            .collect::<Result<Vec<_>>>()
            .map_err(|_| nothing())?;
        let sound = |a: &Annotation| {
            a.style.kind() == Kind::Highlight
                && !a.id.is_empty()
                && a.book().is_ok_and(|b| b.id == book.id)
        };
        if !restored.iter().all(sound) {
            return Err(nothing());
        }
        let gone: BTreeSet<&str> = undo
            .drop
            .iter()
            .map(String::as_str)
            .chain(restored.iter().map(|a| a.id.as_str()))
            .collect();
        let before = self.of_book(book)?;
        if before
            .iter()
            .any(|a| a.style.kind() != Kind::Highlight && gone.contains(a.id.as_str()))
        {
            return Err(nothing());
        }
        let mut all: Vec<Annotation> = before
            .iter()
            .filter(|a| !gone.contains(a.id.as_str()))
            .cloned()
            .collect();
        all.extend(restored);
        all.sort_by(|a, b| a.created.cmp(&b.created));
        if all != before {
            self.save(book, &all)?;
        }
        Ok(())
    }
}

fn slots(bible: &Bible, book: &'static Book, (from, to): (u32, u32)) -> Result<Vec<Slot>> {
    let mut out = vec![];
    for number in from.max(1)..=to.min(book.chapters) {
        for verse in bible.chapter(book, number)?.verses {
            out.extend(verse.words.iter().map(|w| (number, verse.number, w.index)));
        }
    }
    out.sort_unstable();
    Ok(out)
}

fn span(slots: &[Slot], anchor: &Anchor) -> Option<(usize, usize)> {
    let (_, start, end) = anchor.ends().ok()?;
    let from = (start.chapter, start.verse, start.word.unwrap_or(0));
    let to = (end.chapter, end.verse, end.word.unwrap_or(u32::MAX));
    let first = slots.partition_point(|p| *p < from);
    let after = slots.partition_point(|p| *p <= to);
    (first < after).then_some((first, after - 1))
}

fn anchor_of(
    book: &Book,
    slots: &[Slot],
    (first, last): (usize, usize),
    whole_verses: bool,
) -> Result<Anchor> {
    let (a, b) = (slots[first], slots[last]);
    let verse_of = |p: Slot| (p.0, p.1);
    let opens = first == 0 || verse_of(slots[first - 1]) != verse_of(a);
    let closes = last + 1 == slots.len() || verse_of(slots[last + 1]) != verse_of(b);
    let text = match (
        whole_verses && opens && closes,
        a == b,
        verse_of(a) == verse_of(b),
    ) {
        (true, _, true) => format!("{}.{}:{}", book.code, a.0, a.1),
        (true, _, false) => format!("{}.{}:{}-{}:{}", book.code, a.0, a.1, b.0, b.1),
        (false, true, _) => format!("{}.{}:{}.{}", book.code, a.0, a.1, a.2),
        (false, false, _) => format!(
            "{}.{}:{}.{}-{}:{}.{}",
            book.code, a.0, a.1, a.2, b.0, b.1, b.2
        ),
    };
    Anchor::parse(&text)
}
