use super::*;
use crate::reference::{book_by_code, Point, Reference};
use rusqlite::Connection;
use std::path::PathBuf;

/// CI sets WB_REQUIRE_DB, so a missing database fails there instead of quietly skipping.
fn database() -> Option<PathBuf> {
    let path = std::env::var_os("WB_BIBLE_DB").map(PathBuf::from)?;
    if path.is_file() {
        return Some(path);
    }
    assert!(
        std::env::var_os("WB_REQUIRE_DB").is_none(),
        "WB_REQUIRE_DB is set but there is no database at {}",
        path.display()
    );
    eprintln!("SKIPPED: no Bible database at {}", path.display());
    None
}

fn bible() -> Option<Bible> {
    Some(Bible::open(&database()?).unwrap())
}

fn count(raw: &Connection, sql: &str) -> u32 {
    raw.query_row(sql, [], |r| r.get(0)).unwrap()
}

#[test]
fn every_verse_reads_back_from_its_words() {
    let Some(bible) = bible() else { return };
    let raw = bible.db.conn();
    let mut checked = 0;
    for book in bible.books() {
        for number in 1..=book.chapters {
            let chapter = bible.chapter(book, number).unwrap();
            let stored = bible.verses(&chapter_ref(book, number)).unwrap();
            assert_eq!(chapter.verses.len(), stored.len(), "{} {number}", book.name);
            for (verse, text) in chapter.verses.iter().zip(&stored) {
                assert_eq!(verse.number, text.verse);
                assert_eq!(
                    verse.text(),
                    text.text,
                    "{} {number}:{}",
                    book.name,
                    verse.number
                );
                checked += 1;
            }
        }
    }
    assert_eq!(checked, count(raw, "SELECT count(*) FROM verses"));
}

#[test]
fn the_pilcrow_is_the_only_thing_left_out() {
    let Some(bible) = bible() else { return };
    let raw = bible.db.conn();
    let mut q = raw
        .prepare(
            "SELECT book, chapter, verse, idx, lead, text, trail FROM words WHERE lead LIKE '%¶%'",
        )
        .unwrap();
    let rows: Vec<(u32, u32, u32, u32, String, String, String)> = q
        .query_map([], |r| {
            Ok((
                r.get(0)?,
                r.get(1)?,
                r.get(2)?,
                r.get(3)?,
                r.get(4)?,
                r.get(5)?,
                r.get(6)?,
            ))
        })
        .unwrap()
        .map(|r| r.unwrap())
        .collect();
    assert!(!rows.is_empty());
    for (book, chapter, verse, idx, lead, text, trail) in rows {
        let word = bible
            .word(&reference::books()[book as usize - 1], chapter, verse, idx)
            .unwrap();
        assert_eq!(word.starts, Start::Paragraph);
        assert_eq!(word.lead, lead.trim_start_matches('¶').trim_start());
        assert_eq!((word.text, word.trail), (text, trail));
    }
}

#[test]
fn italic_lord_red_letters_and_tags_come_through_unchanged() {
    let Some(bible) = bible() else { return };
    let raw = bible.db.conn();
    let (mut italic, mut lord, mut red, mut tagged, mut paragraphs, mut poetry) =
        (0, 0, 0, 0, 0, 0);
    for book in bible.books() {
        for number in 1..=book.chapters {
            for verse in bible.chapter(book, number).unwrap().verses {
                for w in verse.words {
                    italic += u32::from(w.italic);
                    lord += u32::from(w.divine_name);
                    red += u32::from(w.words_of_jesus);
                    tagged += u32::from(w.tag.is_some());
                    paragraphs += u32::from(w.starts == Start::Paragraph);
                    poetry += u32::from(w.starts == Start::Poetry(1));
                }
            }
        }
    }
    assert_eq!(
        italic,
        count(raw, "SELECT count(*) FROM words WHERE italic")
    );
    assert_eq!(lord, count(raw, "SELECT count(*) FROM words WHERE nd"));
    assert_eq!(red, count(raw, "SELECT count(*) FROM words WHERE wj"));
    assert_eq!(
        tagged,
        count(raw, "SELECT count(*) FROM words WHERE strong IS NOT NULL")
    );
    assert_eq!(
        paragraphs,
        count(raw, "SELECT count(*) FROM words WHERE para = 'p'")
    );
    assert_eq!(
        poetry,
        count(raw, "SELECT count(*) FROM words WHERE para = 'q1'")
    );
    assert_eq!(
        count(
            raw,
            "SELECT count(*) FROM words WHERE (strong IS NULL) <> (grp = 0)"
        ),
        0
    );
}

#[test]
fn a_word_keeps_its_own_tag() {
    let Some(bible) = bible() else { return };
    let raw = bible.db.conn();
    let (book, chapter, verse, idx, strong, grp): (u32, u32, u32, u32, String, u32) = raw
        .query_row(
            "SELECT book, chapter, verse, idx, strong, grp FROM words WHERE strong IS NOT NULL ORDER BY random() LIMIT 1",
            [],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?)),
        )
        .unwrap();
    let word = bible
        .word(&reference::books()[book as usize - 1], chapter, verse, idx)
        .unwrap();
    assert_eq!(
        word.tag,
        Some(Tag {
            strong: strong.clone(),
            phrase: grp
        })
    );
    let entry = bible.entry(&strong).unwrap().unwrap();
    assert_eq!(entry.strong, strong);
    let times = count(
        raw,
        &format!("SELECT count(*) FROM words WHERE strong = '{strong}'"),
    );
    assert_eq!(bible.count(&strong).unwrap().times, times);
    assert!(bible.entry("H0").unwrap().is_none());
}

#[test]
fn a_reference_brings_its_verses_from_the_database() {
    let Some(bible) = bible() else { return };
    let raw = bible.db.conn();
    let john = book_by_code("JHN").unwrap();
    let stored: String = raw
        .query_row(
            "SELECT text FROM verses WHERE book = 43 AND chapter = 3 AND verse = 16",
            [],
            |r| r.get(0),
        )
        .unwrap();
    let one = bible
        .verses(&Reference::parse("John 3:16").unwrap())
        .unwrap();
    assert_eq!(one.len(), 1);
    assert_eq!(one[0].text, stored);
    let run = bible
        .verses(&Reference::parse("John 3:36-4:2").unwrap())
        .unwrap();
    assert_eq!(
        run.iter().map(|v| (v.chapter, v.verse)).collect::<Vec<_>>(),
        [(3, 36), (4, 1), (4, 2)]
    );
    assert_eq!(bible.last_verse(john, 3).unwrap(), 36);
    assert!(bible
        .verses(&Reference::parse("John 3:99").unwrap())
        .is_err());
    assert!(bible.chapter(john, 22).is_err());
    let psalm = bible.chapter(book_by_code("PSA").unwrap(), 3).unwrap();
    assert!(psalm.title.is_some());
}

#[test]
fn a_write_is_refused() {
    let Some(bible) = bible() else { return };
    for sql in [
        "UPDATE verses SET text = '' WHERE book = 1",
        "CREATE TEMP TABLE scratch (x)",
        "DELETE FROM lexicon",
    ] {
        assert!(bible.db.conn().execute(sql, []).is_err(), "{sql}");
    }
}

#[test]
fn a_database_with_other_books_is_refused() {
    let Some(bible) = bible() else { return };
    let rows = book_rows(bible.db.conn()).unwrap();
    assert!(check_books(&rows).is_ok());
    let mut swapped = rows.clone();
    swapped.swap(0, 1);
    let mut renamed = rows.clone();
    renamed[42].name = "Johnn".into();
    let mut short = rows.clone();
    short[18].chapters = 151;
    for wrong in [swapped, renamed, short, rows[..65].to_vec()] {
        let error = check_books(&wrong).unwrap_err();
        assert!(error.message().contains("does not match"), "{error}");
    }
}

#[test]
fn a_missing_database_says_where_to_point() {
    let error = Bible::open(std::path::Path::new("nowhere/workbench.db"))
        .err()
        .unwrap();
    assert!(error.message().contains("WB_BIBLE_DB"), "{error}");
}

fn chapter_ref(book: &'static reference::Book, chapter: u32) -> Reference {
    let point = Point {
        chapter,
        verse: None,
    };
    Reference {
        book,
        from: point,
        to: point,
    }
}
