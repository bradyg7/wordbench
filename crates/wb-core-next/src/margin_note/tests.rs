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

fn gen() -> &'static Book {
    book_by_code("GEN").unwrap()
}

const FOLDER: &str = "margin";

const OLD: &str = "---\r\nbook: \"GEN\"\r\nchapter: 1\r\n---\r\n\r\n# Genesis 1\r\n\r\nWhy here?\r\n\r\n## Genesis 1:2\r\n<!-- margin id=m_1 at=GEN.1:2 written=2026-11-18 changed=2026-11-19 grew=n_a,n_b words=[\"face\"] -->\r\nWithout form.\r\n\r\nA second line.\r\n\r\n<!-- margin id=m_2 at=GEN.1 created=2026-11-17 -->\r\nThe whole chapter.\r\n<!-- margin at=GEN.1:1 created=2026-11-17 -->\r\nNo id, so not a note.\r\n";

#[test]
fn an_old_chapter_file_reads_with_its_preface_and_every_key() {
    let read = file::read(OLD);
    assert_eq!(read.preface, "Why here?");
    assert_eq!(read.notes.len(), 2);
    let first = &read.notes[0];
    assert_eq!(first.id, "m_1");
    assert_eq!(first.beside.id(), "GEN.1:2");
    assert_eq!(first.created, "2026-11-18");
    assert_eq!(first.changed.as_deref(), Some("2026-11-19"));
    assert_eq!(first.grew, ["n_a", "n_b"]);
    assert_eq!(first.text, "Without form.\n\nA second line.");
    assert!(read.notes[1].beside.verses.is_none());
    assert_eq!(
        read.notes[1].text,
        "The whole chapter.\n<!-- margin at=GEN.1:1 created=2026-11-17 -->\nNo id, so not a note."
    );
}

#[test]
fn a_note_sits_beside_a_verse_verses_of_one_chapter_or_a_chapter() {
    let Some(bible) = bible() else { return };
    let id = |t: &str| Beside::of(&bible, &at(t)).map(|b| b.id());
    assert_eq!(id("Gen 1:2").unwrap(), "GEN.1:2");
    assert_eq!(id("Gen 1:1-3").unwrap(), "GEN.1:1-3");
    assert_eq!(id("Gen 1").unwrap(), "GEN.1");
    assert!(id("Gen 1:26-2:3").is_err());
    assert!(id("Gen 1-2").is_err());
    assert!(id("Gen 1:32").is_err());
    assert_eq!(
        Beside::parse_id("GEN.1:1-3").unwrap().label(),
        "Genesis 1:1–3"
    );
    assert!(Beside::parse_id("GEN.51:1").is_none());
    assert!(Beside::parse_id("GEN.1:3-1").is_none());
    assert!(Beside::parse_id("XYZ.1").is_none());
}

#[test]
fn a_note_saves_reads_back_and_is_found_beside_its_verses() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    let verse = margin
        .add(&at("Gen 1:2"), "Without form.", minute(1))
        .unwrap();
    let verses = margin
        .add(&at("Gen 1:1-3"), "The first day.", minute(2))
        .unwrap();
    let chapter = margin.add(&at("Gen 1"), "Creation.", minute(3)).unwrap();
    let other = margin
        .add(&at("John 1:1"), "The beginning again.", minute(4))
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
        ids(margin.in_chapter(gen(), 1).unwrap()),
        [chapter.id.as_str(), verses.id.as_str(), verse.id.as_str()].join(" ")
    );
    assert_eq!(
        ids(margin.covering(&at("Gen 1:3")).unwrap()),
        [verses.id.as_str()].join(" ")
    );
    assert_eq!(
        ids(margin.covering(&at("Gen 1:2-2:1")).unwrap()),
        [verses.id.as_str(), verse.id.as_str()].join(" ")
    );
    assert_eq!(
        ids(margin.all().unwrap()),
        [
            chapter.id.as_str(),
            verses.id.as_str(),
            verse.id.as_str(),
            other.id.as_str()
        ]
        .join(" ")
    );
    assert_eq!(margin.get(&verse.id).unwrap(), verse);
    assert!(margin.get("m_none").is_err());
    let saved = folder.read("margin/GEN/1.md").unwrap().unwrap();
    assert!(
        saved.starts_with("---\nbook: \"GEN\"\nchapter: 1\n---\n\n# Genesis 1\n\n## Genesis 1\n")
    );
    assert!(saved.contains(&format!(
        "## Genesis 1:2\n<!-- margin id={} at=GEN.1:2 created=",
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
        assert!(margin.add(&at("Gen 1:2"), bad, minute(1)).is_err(), "{bad}");
    }
    assert!(margin
        .add(&at("Gen 1:2"), "#hashtag and #1", minute(1))
        .is_ok());
}

#[test]
fn rewriting_keeps_the_rest_of_the_file_as_it_was() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    scratch.put("margin/GEN/1.md", OLD);
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    let changed = margin
        .rewrite("m_1", "Without form, rewritten.", minute(1))
        .unwrap();
    assert_eq!(changed.text, "Without form, rewritten.");
    assert_eq!(changed.changed, Some(stamp(minute(1))));
    let grown = margin.grew_into("m_2", "n_c").unwrap();
    assert_eq!(grown.grew, ["n_c"]);
    assert!(margin.grew_into("m_2", "two words").is_err());
    let read = file::read(&folder.read("margin/GEN/1.md").unwrap().unwrap());
    assert_eq!(read.preface, "Why here?");
    assert_eq!(read.notes[0].id, "m_2");
    assert_eq!(read.notes[1].grew, ["n_a", "n_b"]);
    assert_eq!(read.notes[1].created, "2026-11-18");
    assert_eq!(read.notes[1].words.as_deref(), Some("[\"face\"]"));
}

#[test]
fn a_deleted_note_waits_in_the_trash_and_comes_back() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    let note = margin
        .add(&at("Gen 1:2"), "Without form.", minute(1))
        .unwrap();
    let trash = margin.delete(&note.id, minute(2)).unwrap();
    assert!(margin.all().unwrap().is_empty());
    let left = file::read(&folder.read("margin/GEN/1.md").unwrap().unwrap());
    assert!(left.notes.is_empty());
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
        "## Genesis 1:2\n<!-- margin id=m_1 at=GEN.1:2 created=2026-11-18 words=[\"x\"] -->\nWithout form.\n",
    );
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    let back = margin.put_back(name).unwrap();
    assert_eq!(
        (back.id.as_str(), back.text.as_str()),
        ("m_1", "Without form.")
    );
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
    scratch.put("margin/GEN/1.md", OLD);
    let folder = scratch.folder();
    let margin = Margin::new(&folder, &bible);
    let gone = margin.get("m_1").unwrap();
    let trash = margin.delete("m_1", minute(1)).unwrap();
    let left = file::read(&folder.read("margin/GEN/1.md").unwrap().unwrap());
    assert_eq!(left.preface, "Why here?");
    assert_eq!(left.notes.len(), 1);
    assert_eq!(margin.put_back(&trash).unwrap(), gone);
    assert_eq!(margin.in_chapter(gen(), 1).unwrap().len(), 2);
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
