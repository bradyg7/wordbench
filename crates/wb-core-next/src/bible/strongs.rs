use super::Bible;
use crate::{Error, Result};
use rusqlite::types::{FromSql, FromSqlError, FromSqlResult, ValueRef};
use rusqlite::{params, OptionalExtension};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Language {
    Hebrew,
    Aramaic,
    Greek,
    Other,
}

impl FromSql for Language {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Language> {
        match value.as_str()? {
            "heb" => Ok(Language::Hebrew),
            "arc" => Ok(Language::Aramaic),
            "grk" => Ok(Language::Greek),
            "other" => Ok(Language::Other),
            other => Err(FromSqlError::Other(Box::new(Error::new(format!(
                "a language “{other}” this app does not know"
            ))))),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub strong: String,
    pub language: Language,
    pub lemma: String,
    pub transliteration: Option<String>,
    pub pronunciation: Option<String>,
    pub part_of_speech: Option<String>,
    pub derivation: Option<String>,
    pub definition: Option<String>,
    pub usage: Option<String>,
    pub extra: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Count {
    pub times: u32,
    pub verses: u32,
    pub books: u32,
}

impl Bible {
    pub fn entry(&self, strong: &str) -> Result<Option<Entry>> {
        self.db.read(
            self.db
                .conn()
                .query_row(
                    "SELECT strong, lang, lemma, translit, pron, pos, derivation, definition, usage, extra \
                     FROM lexicon WHERE strong = ?1",
                    [strong],
                    |r| {
                        Ok(Entry {
                            strong: r.get(0)?,
                            language: r.get(1)?,
                            lemma: r.get(2)?,
                            transliteration: r.get(3)?,
                            pronunciation: r.get(4)?,
                            part_of_speech: r.get(5)?,
                            derivation: r.get(6)?,
                            definition: r.get(7)?,
                            usage: r.get(8)?,
                            extra: r.get(9)?,
                        })
                    },
                )
                .optional(),
        )
    }

    pub fn count(&self, strong: &str) -> Result<Count> {
        self.db.read(self.db.conn().query_row(
            "SELECT count(*), count(DISTINCT book * 1000000 + chapter * 1000 + verse), count(DISTINCT book) \
             FROM words WHERE strong = ?1",
            params![strong],
            |r| {
                Ok(Count {
                    times: r.get(0)?,
                    verses: r.get(1)?,
                    books: r.get(2)?,
                })
            },
        ))
    }
}
