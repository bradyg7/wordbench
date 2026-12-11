use super::*;
use crate::annotation::tests::{at, bible, minute, style, verse_text, words};
use crate::annotation::{Annotation, Annotations, Filter};
use crate::study_folder::tests::scratch::Scratch;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

fn old_files(folder: &StudyFolder, bible: &Bible) -> String {
    let words = words(bible, "GEN", 1, 1, 2, 4);
    folder
        .save(
            "marks/GEN.json",
            &format!(
                r#"{{"marks":[{{"id":"m_1","kind":"underline","color":"blue","lines":2,"at":"GEN.1:1.2-1:1.4","created":"2026-12-01T00:00:00Z","words":"{words}"}},{{"id":"m_2","kind":"arrow","color":"pink","at":"GEN.1:2","to":"GEN.1:3","created":"2026-12-02T00:00:00Z"}}]}}"#
            ),
        )
        .unwrap();
    folder
        .save(
            "highlights/EXO.json",
            r#"{"highlights":[{"id":"h_1","anchor":"EXO.1:1","color":"yellow","created":"2026-11-01T00:00:00Z"}]}"#,
        )
        .unwrap();
    words
}

#[test]
fn the_move_brings_old_files_into_annotations_and_trashes_them() {
    let Some(bible) = bible() else { return };
    let (scratch, other) = (Scratch::new(), Scratch::new());
    let (folder, old) = (scratch.folder(), other.folder());
    old_files(&folder, &bible);
    old.save(
        "marks/GEN.json",
        r#"{"marks":[{"id":"h_9","kind":"highlight","color":"green","at":"GEN.2:1","created":"2026-11-02T00:00:00Z"},{"id":"m_1","kind":"box","color":"pink","at":"GEN.2:2","created":"2026-11-02T00:00:00Z"}]}"#,
    )
    .unwrap();
    let checked = move_old(&folder, &bible, Some(&old), Step::Check, minute(1)).unwrap();
    assert!(folder.read("annotations/GEN.json").unwrap().is_none());
    let moved = move_old(&folder, &bible, Some(&old), Step::Run, minute(1)).unwrap();
    assert_eq!(
        checked,
        Moved {
            trash: None,
            ..moved.clone()
        }
    );
    assert_eq!((moved.from_here, moved.from_other, moved.books), (3, 1, 2));
    assert_eq!(moved.already, ["m_1"]);
    let notes = Annotations::new(&folder, &bible);
    let all = notes.find(&Filter::default()).unwrap();
    let ids: Vec<&str> = all.iter().map(Annotation::id).collect();
    assert_eq!(ids, ["m_1", "m_2", "h_9", "h_1"]);
    assert_eq!(
        notes.get("m_1").unwrap().style(),
        &style("underline:blue:2")
    );
    assert_eq!(notes.get("m_2").unwrap().to(), Some(&at("GEN.1:3")));
    assert_eq!(
        notes.get("m_1").unwrap().words(),
        words(&bible, "GEN", 1, 1, 2, 4)
    );
    assert_eq!(
        notes.get("h_1").unwrap().words(),
        verse_text(&bible, "EXO", 1, 1)
    );
    assert!(folder.read("marks/GEN.json").unwrap().is_none());
    assert!(folder.read("highlights/EXO.json").unwrap().is_none());
    assert!(old.read("marks/GEN.json").unwrap().is_some());
    assert!(folder
        .read("annotations/GEN.json")
        .unwrap()
        .unwrap()
        .contains("\"words\""));
    let again = move_old(&folder, &bible, None, Step::Run, minute(2)).unwrap();
    assert_eq!((again.from_here, again.trash), (0, None));
}

#[test]
fn the_move_refuses_while_a_copy_differs_from_the_bible() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let words = old_files(&folder, &bible);
    let text = folder.read("marks/GEN.json").unwrap().unwrap();
    folder
        .save("marks/GEN.json", &text.replace(&words, "not these words"))
        .unwrap();
    let checked = move_old(&folder, &bible, None, Step::Check, minute(1)).unwrap();
    assert_eq!(checked.mismatches.len(), 1);
    assert_eq!(checked.mismatches[0].bible.as_deref(), Some(words.as_str()));
    let refused = move_old(&folder, &bible, None, Step::Run, minute(1)).unwrap_err();
    assert!(refused.message().contains("not these words"));
    assert!(folder.read("annotations/GEN.json").unwrap().is_none());
    assert!(folder.read("marks/GEN.json").unwrap().is_some());
    assert!(folder.trashed().unwrap().is_empty());
}

#[test]
fn an_old_trashed_annotation_comes_back_with_its_words() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let record = r#"{"book":"GEN","old_highlight":false,"mark":{"id":"m_7","kind":"highlight","color":"blue","at":"GEN.1:1.2-1:1.3","created":"2026-12-05T15:08:24Z"}}"#;
    scratch.put(".trash/20261205-150833-m_7.json", record);
    let moved = move_old(&folder, &bible, None, Step::Run, minute(1)).unwrap();
    let [trash] = &moved.old_trash[..] else {
        panic!("expected one moved trash record, got {:?}", moved.old_trash);
    };
    let notes = Annotations::new(&folder, &bible);
    let back = notes.put_back(trash).unwrap();
    assert_eq!(back.id(), "m_7");
    assert_eq!(back.style(), &style("highlight:blue"));
    assert_eq!(back.created(), "2026-12-05T15:08:24Z");
    assert_eq!(notes.get("m_7").unwrap().at(), &at("GEN.1:1.2-1:1.3"));
    assert_eq!(back.words(), words(&bible, "GEN", 1, 1, 2, 3));
    assert!(folder
        .trashed()
        .unwrap()
        .iter()
        .all(|t| t.id != "20261205-150833-m_7.json"));
}

#[test]
#[ignore = "tries the move on the scratch copies that WB_MOVE_HERE and WB_MOVE_OTHER name"]
fn try_the_move_on_scratch_copies() {
    let bible = bible().unwrap();
    let dir = |name: &str| std::env::var_os(name).map(PathBuf::from);
    let here = StudyFolder::open(&dir("WB_MOVE_HERE").unwrap()).unwrap();
    let other = dir("WB_MOVE_OTHER").map(|p: PathBuf| StudyFolder::open(Path::new(&p)).unwrap());
    let checked = move_old(
        &here,
        &bible,
        other.as_ref(),
        Step::Check,
        SystemTime::now(),
    )
    .unwrap();
    println!("{checked:#?}");
    if checked.mismatches.is_empty() {
        let moved = move_old(&here, &bible, other.as_ref(), Step::Run, SystemTime::now()).unwrap();
        let notes = Annotations::new(&here, &bible);
        println!(
            "moved {moved:#?}\nannotations now {}",
            notes.find(&Filter::default()).unwrap().len()
        );
    }
}
