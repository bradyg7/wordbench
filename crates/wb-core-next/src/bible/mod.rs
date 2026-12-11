mod strongs;
#[cfg(test)]
mod tests;
mod text;

pub use strongs::{Count, Entry, Language};
pub use text::{Chapter, Footnote, Start, Tag, Verse, VerseText, Word};

use crate::database::{Database, Signature};
use crate::reference::{self, Book, Testament};
use crate::{Error, Result};
use std::path::Path;

pub struct Bible {
    db: Database,
}

impl Bible {
    /// Refuses a database whose books differ from the book list, because a reference would then show the wrong verse.
    pub fn open(path: &Path) -> Result<Bible> {
        let db = Database::open(path, "Bible database", "WB_BIBLE_DB")?;
        let rows = db.read(book_rows(db.conn()))?;
        check_books(&rows)?;
        Ok(Bible { db })
    }

    pub fn books(&self) -> &'static [Book] {
        reference::books()
    }

    pub fn signature(&self) -> Signature {
        self.db.signature()
    }
}

#[derive(Debug, Clone)]
struct BookRow {
    id: u32,
    code: String,
    name: String,
    testament: String,
    chapters: u32,
}

fn book_rows(conn: &rusqlite::Connection) -> rusqlite::Result<Vec<BookRow>> {
    conn.prepare("SELECT id, code, name, testament, chapters FROM books ORDER BY id")?
        .query_map([], |r| {
            Ok(BookRow {
                id: r.get(0)?,
                code: r.get(1)?,
                name: r.get(2)?,
                testament: r.get(3)?,
                chapters: r.get(4)?,
            })
        })?
        .collect()
}

fn check_books(rows: &[BookRow]) -> Result<()> {
    let wrong = |what: String| {
        Error::new(format!(
            "The Bible database does not match the app's list of books ({what}), so it may be a different or damaged file."
        ))
    };
    let books = reference::books();
    if rows.len() != books.len() {
        return Err(wrong(format!(
            "it has {} books, not {}",
            rows.len(),
            books.len()
        )));
    }
    for (row, book) in rows.iter().zip(books) {
        let testament = match book.testament {
            Testament::Old => "OT",
            Testament::New => "NT",
        };
        if row.id != book.id
            || row.code != book.code
            || row.name != book.name
            || row.testament != testament
            || row.chapters != book.chapters
        {
            return Err(wrong(format!(
                "book {} is {} with {} chapters",
                row.id, row.name, row.chapters
            )));
        }
    }
    Ok(())
}
