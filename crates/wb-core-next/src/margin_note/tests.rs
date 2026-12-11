use super::*;
use crate::reference::book_by_code;
use crate::study_folder::tests::scratch::Scratch;
use std::path::PathBuf;
use std::time::{Duration, UNIX_EPOCH};

fn bible() -> Option<Bible> {
    let path = std::env::var_os("WB_BIBLE_DB").map(PathBuf::from)?;
    if path.is_file() {
        return Some(Bible::open(&path).unwrap());
    }
    assert!(
        std::env::var_os("WB_REQUIRE_DB").is_none(),
        "WB_REQUIRE_DB is set but there is no database at {}",
        path.display()
    );
    eprintln!("SKIPPED: no Bible database at {}", path.display());
    None
}

fn at(text: &str) -> Reference {
    Reference::parse(text).unwrap()
}

fn minute(n: u64) -> SystemTime {
    UNIX_EPOCH + Duration::from_secs(1_800_000_000 + n * 60)
}

fn num() -> &'static Book {
    book_by_code("NUM").unwrap()
}

const OLD: &str = "---\r\nbook: \"NUM\"\r\nchapter: 25\r\n---\r\n\r\n# Numbers 25\r\n\r\nWhy here?\r\n\r\n## Numbers 25:11\r\n<!-- margin id=m_1 at=NUM.25:11 written=2026-11-18 changed=2026-11-19 grew=n_a,n_b words=[\"Phinehas\"] -->\r\nZeal for his God.\r\n\r\nA second line.\r\n\r\n<!-- margin id=m_2 at=NUM.25 created=2026-11-17 -->\r\nThe whole chapter.\r\n<!-- margin at=NUM.25:1 created=2026-11-17 -->\r\nNo id, so not a note.\r\n";

#[test]
fn an_old_chapter_file_reads_with_its_preface_and_every_key() {
    let read = file::read(OLD);
    assert_eq!(read.preface, "Why here?");
    assert_eq!(read.notes.len(), 2);
    let first = &read.notes[0];
    assert_eq!(first.id, "m_1");
    assert_eq!(first.beside.id(), "NUM.25:11");
    assert_eq!(first.created, "2026-11-18");
    assert_eq!(first.changed.as_deref(), Some("2026-11-19"));
    assert_eq!(first.grew, ["n_a", "n_b"]);
    assert_eq!(first.text, "Zeal for his God.\n\nA second line.");
    assert!(read.notes[1].beside.is_chapter());
    assert_eq!(
        read.notes[1].text,
        "The whole chapter.\n<!-- margin at=NUM.25:1 created=2026-11-17 -->\nNo id, so not a note."
    );
}

#[test]
fn a_note_sits_beside_a_verse_verses_of_one_chapter_or_a_chapter() {
    let Some(bible) = bible() else { return };
    let id = |t: &str| Beside::of(&bible, &at(t)).map(|b| b.id());
    assert_eq!(id("Num 25:11").unwrap(), "NUM.25:11");
    assert_eq!(id("Num 25:10-13").unwrap(), "NUM.25:10-13");
    assert_eq!(id("Num 25").unwrap(), "NUM.25");
    assert!(id("Num 25:10-26:4").is_err());
    assert!(id("Num 25-26").is_err());
    assert!(id("Num 25:99").is_err());
    assert_eq!(
        Beside::parse_id("NUM.25:10-13").unwrap().label(),
        "Numbers 25:10–13"
    );
    assert!(Beside::parse_id("NUM.99:1").is_none());
    assert!(Beside::parse_id("NUM.25:13-10").is_none());
    assert!(Beside::parse_id("XYZ.1").is_none());
}

#[test]
fn a_note_saves_reads_back_and_is_found_beside_its_verses() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    let verse = margin.add(&at("Num 25:11"), "Zeal.", minute(1)).unwrap();
    let span = margin
        .add(&at("Num 25:10-13"), "The covenant.", minute(2))
        .unwrap();
    let chapter = margin.add(&at("Num 25"), "Baal-peor.", minute(3)).unwrap();
    let other = margin
        .add(&at("Gen 1:1"), "In the beginning.", minute(4))
        .unwrap();
    assert!(verse.id.starts_with("m_"));
    let ids = |notes: Vec<MarginNote>| {
        notes
            .into_iter()
            .map(|n| n.id)
            .collect::<Vec<_>>()
            .join(" ")
    };
    assert_eq!(
        ids(margin.in_chapter(num(), 25).unwrap()),
        [chapter.id.as_str(), span.id.as_str(), verse.id.as_str()].join(" ")
    );
    assert_eq!(
        ids(margin.covering(&at("Num 25:12")).unwrap()),
        [span.id.as_str()].join(" ")
    );
    assert_eq!(
        ids(margin.covering(&at("Num 25:11-26:2")).unwrap()),
        [span.id.as_str(), verse.id.as_str()].join(" ")
    );
    assert_eq!(
        ids(margin.all().unwrap()),
        [
            other.id.as_str(),
            chapter.id.as_str(),
            span.id.as_str(),
            verse.id.as_str()
        ]
        .join(" ")
    );
    assert_eq!(margin.get(&verse.id).unwrap(), verse);
    assert!(margin.get("m_none").is_err());
    let saved = folder.read("margin/NUM/25.md").unwrap().unwrap();
    assert!(saved
        .starts_with("---\nbook: \"NUM\"\nchapter: 25\n---\n\n# Numbers 25\n\n## Numbers 25\n"));
    assert!(saved.contains(&format!(
        "## Numbers 25:11\n<!-- margin id={} at=NUM.25:11 created=",
        verse.id
    )));
}

#[test]
fn a_note_is_text_with_no_headings_or_blocks() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    for bad in [
        "",
        "  \n ",
        "# Big",
        "ok\n## Part",
        "```\ncode\n```",
        "~~~",
        "<!-- margin id=x -->",
    ] {
        assert!(
            margin.add(&at("Num 25:11"), bad, minute(1)).is_err(),
            "{bad}"
        );
    }
    assert!(margin
        .add(&at("Num 25:11"), "#hashtag and #1", minute(1))
        .is_ok());
}

#[test]
fn rewriting_keeps_the_rest_of_the_file_as_it_was() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    scratch.put("margin/NUM/25.md", OLD);
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    let changed = margin
        .rewrite("m_1", "Zeal, rewritten.", minute(1))
        .unwrap();
    assert_eq!(changed.text, "Zeal, rewritten.");
    assert_eq!(changed.changed, Some(stamp(minute(1))));
    let grown = margin.grew_into("m_2", "n_c").unwrap();
    assert_eq!(grown.grew, ["n_c"]);
    assert!(margin.grew_into("m_2", "two words").is_err());
    let read = file::read(&folder.read("margin/NUM/25.md").unwrap().unwrap());
    assert_eq!(read.preface, "Why here?");
    assert_eq!(read.notes[0].id, "m_2");
    assert_eq!(read.notes[1].grew, ["n_a", "n_b"]);
    assert_eq!(read.notes[1].created, "2026-11-18");
    assert_eq!(read.notes[1].words.as_deref(), Some("[\"Phinehas\"]"));
}

#[test]
fn a_deleted_note_waits_in_the_trash_and_comes_back() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    let note = margin.add(&at("Num 25:11"), "Zeal.", minute(1)).unwrap();
    let trash = margin.delete(&note.id, minute(2)).unwrap();
    assert!(margin.all().unwrap().is_empty());
    assert!(folder.read("margin/NUM/25.md").unwrap().is_none());
    assert_eq!(margin.put_back(&trash).unwrap(), note);
    assert_eq!(margin.all().unwrap(), std::slice::from_ref(&note));
    assert!(margin.put_back(&trash).is_err());
}

#[test]
fn an_old_trashed_note_comes_back() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let name = "20261120-101500-m_1.md";
    scratch.put(
        &format!(".trash/{name}"),
        "## Numbers 25:11\n<!-- margin id=m_1 at=NUM.25:11 created=2026-11-18 words=[\"x\"] -->\nZeal.\n",
    );
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    let back = margin.put_back(name).unwrap();
    assert_eq!((back.id.as_str(), back.text.as_str()), ("m_1", "Zeal."));
    assert_eq!(margin.all().unwrap(), [back]);
    assert!(margin.put_back(name).is_err());
}

#[test]
#[ignore = "reads every chapter file in the scratch copy that WB_STUDY_DIR names"]
fn try_on_the_scratch_copy() {
    let bible = bible().unwrap();
    let folder = StudyFolder::open(&PathBuf::from(std::env::var("WB_STUDY_DIR").unwrap())).unwrap();
    let margin = Margin::new(&folder, &bible);
    let files = folder.list(FOLDER, ".md", true).unwrap();
    let mut count = 0;
    for rel in &files {
        let text = folder.read(rel).unwrap().unwrap();
        let markers = text.matches(file::MARKER).count();
        let notes = file::read(&text).notes.len();
        assert_eq!(markers, notes, "{rel}");
        count += notes;
    }
    assert_eq!(margin.all().unwrap().len(), count);
    eprintln!("{} files, {count} margin notes, all read", files.len());
}

#[test]
fn deleting_one_of_several_keeps_the_others_and_comes_back() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    scratch.put("margin/NUM/25.md", OLD);
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    let gone = margin.get("m_1").unwrap();
    let trash = margin.delete("m_1", minute(1)).unwrap();
    let left = file::read(&folder.read("margin/NUM/25.md").unwrap().unwrap());
    assert_eq!(left.preface, "Why here?");
    assert_eq!(left.notes.len(), 1);
    assert_eq!(margin.put_back(&trash).unwrap(), gone);
    assert_eq!(margin.in_chapter(num(), 25).unwrap().len(), 2);
    assert!(folder.read("margin/deleted/m_1.md").unwrap().is_none());
}

#[test]
#[ignore = "saves each chapter of the scratch copy that WB_STUDY_DIR names as it reads, and compares"]
fn try_saving_the_scratch_copy_unchanged() {
    let folder = StudyFolder::open(&PathBuf::from(std::env::var("WB_STUDY_DIR").unwrap())).unwrap();
    let mut differ = vec![];
    for rel in folder.list(FOLDER, ".md", true).unwrap() {
        let text = folder.read(&rel).unwrap().unwrap();
        let Some(first) = file::read(&text).notes.first().map(|n| n.beside) else {
            continue;
        };
        let again = file::write(first.book, first.chapter, &file::read(&text));
        if again != text.replace("\r\n", "\n") {
            differ.push(rel);
        }
    }
    assert!(differ.is_empty(), "these would change: {differ:?}");
}
