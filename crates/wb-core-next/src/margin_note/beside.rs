use crate::bible::Bible;
use crate::reference::{book_by_code, Book, Point, Reference};
use crate::{Error, Result};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Beside {
    pub book: &'static Book,
    pub chapter: u32,
    pub verses: Option<(u32, u32)>,
}

impl Beside {
    pub fn of(bible: &Bible, reference: &Reference) -> Result<Beside> {
        if reference.from.chapter != reference.to.chapter {
            return Err(Error::new(
                "A margin note sits beside a verse, verses of one chapter, or a chapter (Num 25:11, Num 25:10-13, Num 25).",
            ));
        }
        let verses = reference
            .from
            .verse
            .map(|first| (first, reference.to.verse.unwrap_or(first)));
        let beside = Beside {
            book: reference.book,
            chapter: reference.from.chapter,
            verses,
        };
        beside.check(bible)?;
        Ok(beside)
    }

    pub fn parse_id(text: &str) -> Option<Beside> {
        let (code, rest) = text.trim().split_once('.')?;
        let book = book_by_code(code)?;
        let (chapter, verses) = match rest.split_once(':') {
            Some((c, v)) => (c, Some(v)),
            None => (rest, None),
        };
        let chapter: u32 = chapter.parse().ok()?;
        let verses = match verses {
            None => None,
            Some(v) => {
                let (a, b) = v.split_once('-').unwrap_or((v, v));
                Some((a.parse().ok()?, b.parse().ok()?))
            }
        };
        let fits = chapter >= 1
            && chapter <= book.chapters
            && verses.is_none_or(|(a, b): (u32, u32)| a >= 1 && a <= b);
        fits.then_some(Beside {
            book,
            chapter,
            verses,
        })
    }

    pub fn id(&self) -> String {
        let head = format!("{}.{}", self.book.code, self.chapter);
        match self.verses {
            None => head,
            Some((a, b)) if a == b => format!("{head}:{a}"),
            Some((a, b)) => format!("{head}:{a}-{b}"),
        }
    }

    pub fn reference(&self) -> Reference {
        let (from, to) = match self.verses {
            None => (None, None),
            Some((a, b)) => (Some(a), Some(b)),
        };
        Reference {
            book: self.book,
            from: Point {
                chapter: self.chapter,
                verse: from,
            },
            to: Point {
                chapter: self.chapter,
                verse: to,
            },
        }
    }

    pub fn label(&self) -> String {
        self.reference().label()
    }

    pub fn is_chapter(&self) -> bool {
        self.verses.is_none()
    }

    pub(super) fn overlaps(&self, first: u32, last: u32) -> bool {
        self.verses.is_some_and(|(a, b)| a <= last && first <= b)
    }

    pub(super) fn order(&self) -> (u32, u32, u32, u32) {
        let (a, b) = self.verses.unwrap_or((0, 0));
        (self.book.id, self.chapter, a, b)
    }

    fn check(&self, bible: &Bible) -> Result<()> {
        if let Some((_, last)) = self.verses {
            let most = bible.last_verse(self.book, self.chapter)?;
            if last > most {
                return Err(Error::new(format!(
                    "{} {} has {most} verses.",
                    self.book.name, self.chapter
                )));
            }
        }
        Ok(())
    }
}
