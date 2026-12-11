use super::*;
use crate::annotation::tests::{at, bible, minute, style, verse_text, words};
use crate::annotation::{Annotation, Annotations, Filter};
use crate::study_folder::tests::scratch::{snapshot, Scratch};
use std::collections::BTreeMap;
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

fn other_files(other: &StudyFolder) {
    other
        .save(
            "marks/GEN.json",
            r#"{"marks":[{"id":"h_9","kind":"highlight","color":"green","at":"GEN.2:1","created":"2026-11-02T00:00:00Z"},{"id":"m_1","kind":"box","color":"pink","at":"GEN.2:2","created":"2026-11-02T00:00:00Z"}]}"#,
        )
        .unwrap();
}

fn rough(report: &Report) -> (usize, usize, usize, usize, usize) {
    (
        report.moved(),
        report.merged(),
        report.already_there(),
        report.books(),
        report.changed_words().len(),
    )
}

#[test]
fn a_rehearsal_reports_the_move_and_changes_nothing_in_either_folder() {
    let Some(bible) = bible() else { return };
    let (scratch, other) = (Scratch::new(), Scratch::new());
    let (folder, old) = (scratch.folder(), other.folder());
    old_files(&folder, &bible);
    other_files(&old);
    scratch.put(
        ".trash/20261205-150833-m_7.json",
        r#"{"book":"GEN","old_highlight":false,"mark":{"id":"m_7","kind":"highlight","color":"blue","at":"GEN.1:1.2-1:1.3","created":"2026-12-05T15:08:24Z"}}"#,
    );
    let (here_before, there_before) = (snapshot(&scratch.0), snapshot(&other.0));
    let report = rehearse(&folder, &bible, Some(&old)).unwrap();
    assert_eq!(rough(&report), (3, 1, 1, 2, 0));
    assert!(report.backup().is_none() && report.trash().is_none());
    assert_eq!(snapshot(&scratch.0), here_before);
    assert_eq!(snapshot(&other.0), there_before);
    assert_eq!(scratch.beside(), ["study"]);
}

#[test]
fn a_run_backs_up_then_moves_and_the_old_files_go_to_the_trash() {
    let Some(bible) = bible() else { return };
    let (scratch, other) = (Scratch::new(), Scratch::new());
    let (folder, old) = (scratch.folder(), other.folder());
    old_files(&folder, &bible);
    other_files(&old);
    let (mut here_before, there_before) = (snapshot(&scratch.0), snapshot(&other.0));
    here_before.remove(".trash/.wb-writer.lock");
    let rehearsed = rehearse(&folder, &bible, Some(&old)).unwrap();
    let report = run(&folder, &bible, Some(&old), minute(1)).unwrap();
    assert_eq!(rough(&report), rough(&rehearsed));
    assert_eq!(rough(&report), (3, 1, 1, 2, 0));
    let backup = report.backup().unwrap();
    assert_eq!(backup.files(), here_before.len());
    let mut kept = snapshot(backup.folder());
    assert!(kept.remove("hashes.sha256").is_some());
    assert_eq!(kept, here_before);
    assert_eq!(snapshot(&other.0), there_before);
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
    let trash = report.trash().unwrap();
    let held = folder.trashed().unwrap();
    let item = held.iter().find(|t| t.id == trash).unwrap();
    assert_eq!(item.from, ["marks/GEN.json", "highlights/EXO.json"]);
    assert!(folder
        .read("annotations/GEN.json")
        .unwrap()
        .unwrap()
        .contains("\"words\""));
}

#[test]
fn a_second_run_finds_nothing_to_move_and_makes_no_second_backup() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    old_files(&folder, &bible);
    run(&folder, &bible, None, minute(1)).unwrap();
    let again = run(&folder, &bible, None, minute(2)).unwrap();
    assert_eq!(rough(&again), (0, 0, 0, 0, 0));
    assert!(again.backup().is_none() && again.trash().is_none());
    assert_eq!(scratch.beside().len(), 2);
}

#[test]
fn another_folder_alone_is_merged_in_with_a_backup_of_this_one() {
    let Some(bible) = bible() else { return };
    let (scratch, other) = (Scratch::new(), Scratch::new());
    let (folder, old) = (scratch.folder(), other.folder());
    other_files(&old);
    let report = run(&folder, &bible, Some(&old), minute(1)).unwrap();
    assert_eq!(rough(&report), (0, 2, 0, 1, 0));
    assert!(report.backup().is_some());
    let notes = Annotations::new(&folder, &bible);
    assert_eq!(notes.find(&Filter::default()).unwrap().len(), 2);
}

#[test]
fn an_annotation_already_in_annotations_is_counted_and_not_doubled() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    old_files(&folder, &bible);
    run(&folder, &bible, None, minute(1)).unwrap();
    old_files(&folder, &bible);
    let report = run(&folder, &bible, None, minute(2)).unwrap();
    assert_eq!((report.moved(), report.already_there()), (0, 3));
    let notes = Annotations::new(&folder, &bible);
    assert_eq!(notes.find(&Filter::default()).unwrap().len(), 3);
}

#[test]
fn old_grey_lines_become_grey_underlines_with_their_words() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    folder
        .save(
            "pencil/GEN.json",
            r#"{"pencil":[{"id":"p_1","anchor":"GEN.1:1.2-1:1.4","created":"2026-12-03T00:00:00Z"}]}"#,
        )
        .unwrap();
    let report = rehearse(&folder, &bible, None).unwrap();
    assert_eq!(report.moved(), 1);
    let report = run(&folder, &bible, None, minute(1)).unwrap();
    assert_eq!(report.moved(), 1);
    let notes = Annotations::new(&folder, &bible);
    let line = notes.get("p_1").unwrap();
    assert_eq!(line.style(), &style("underline:#888888:1"));
    assert_eq!(line.at(), &at("GEN.1:1.2-1:1.4"));
    assert_eq!(line.words(), words(&bible, "GEN", 1, 1, 2, 4));
    assert_eq!(line.created(), "2026-12-03T00:00:00Z");
    assert!(folder.read("pencil/GEN.json").unwrap().is_none());
}

#[test]
fn an_unknown_field_stops_the_move_names_the_file_and_changes_nothing() {
    let Some(bible) = bible() else { return };
    for (rel, text) in [
        (
            "marks/GEN.json",
            r#"{"marks":[{"id":"m_1","kind":"highlight","color":"blue","at":"GEN.1:1","created":"2026-12-01T00:00:00Z","mood":"calm"}]}"#,
        ),
        (
            "pencil/EXO.json",
            r#"{"pencil":[{"id":"p_1","anchor":"EXO.1:1","created":"2026-12-01T00:00:00Z","mood":"calm"}]}"#,
        ),
    ] {
        let scratch = Scratch::new();
        let folder = scratch.folder();
        old_files(&folder, &bible);
        scratch.put(rel, text);
        let before = snapshot(&scratch.0);
        let stopped = rehearse(&folder, &bible, None).unwrap_err();
        assert!(stopped.message().contains(rel), "{stopped}");
        let stopped = run(&folder, &bible, None, minute(1)).unwrap_err();
        assert!(stopped.message().contains(rel), "{stopped}");
        assert!(stopped.message().contains("mood"), "{stopped}");
        assert_eq!(snapshot(&scratch.0), before);
        assert_eq!(scratch.beside(), ["study"]);
    }
}

#[test]
fn a_run_refuses_while_a_copy_differs_from_the_bible() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let words = old_files(&folder, &bible);
    let text = folder.read("marks/GEN.json").unwrap().unwrap();
    folder
        .save("marks/GEN.json", &text.replace(&words, "not these words"))
        .unwrap();
    let before = snapshot(&scratch.0);
    let checked = rehearse(&folder, &bible, None).unwrap();
    let [wrong] = checked.changed_words() else {
        panic!("expected one changed annotation");
    };
    assert_eq!(wrong.id(), "m_1");
    let refused = run(&folder, &bible, None, minute(1)).unwrap_err();
    assert!(refused.message().contains("not these words"));
    assert!(refused.message().contains(&words));
    assert_eq!(snapshot(&scratch.0), before);
    assert_eq!(scratch.beside(), ["study"]);
}

#[test]
fn a_reference_that_is_not_in_the_text_counts_as_changed_words() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    scratch.put(
        "highlights/GEN.json",
        r#"{"highlights":[{"id":"h_1","anchor":"GEN.1:999","color":"yellow","created":"2026-11-01T00:00:00Z"}]}"#,
    );
    let checked = rehearse(&folder, &bible, None).unwrap();
    assert_eq!(checked.changed_words().len(), 1);
    let refused = run(&folder, &bible, None, minute(1)).unwrap_err();
    assert!(refused.message().contains("not in the text"));
}

#[test]
fn an_old_trashed_annotation_comes_back_with_its_words() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let record = r#"{"book":"GEN","old_highlight":false,"mark":{"id":"m_7","kind":"highlight","color":"blue","at":"GEN.1:1.2-1:1.3","created":"2026-12-05T15:08:24Z"}}"#;
    scratch.put(".trash/20261205-150833-m_7.json", record);
    let report = run(&folder, &bible, None, minute(1)).unwrap();
    assert!(report.trash().is_none());
    let held = folder.trashed().unwrap();
    let [item] = &held[..] else {
        panic!("expected one record in the Trash, got {held:?}");
    };
    assert_eq!(item.from, ["annotations/deleted/m_7.json"]);
    let notes = Annotations::new(&folder, &bible);
    let back = notes.put_back(&item.id).unwrap();
    assert_eq!(back.id(), "m_7");
    assert_eq!(back.style(), &style("highlight:blue"));
    assert_eq!(back.created(), "2026-12-05T15:08:24Z");
    assert_eq!(notes.get("m_7").unwrap().at(), &at("GEN.1:1.2-1:1.3"));
    assert_eq!(back.words(), words(&bible, "GEN", 1, 1, 2, 3));
}

#[test]
#[ignore = "tries the move on the scratch copies that WB_MOVE_HERE and WB_MOVE_OTHER name"]
fn try_the_move_on_scratch_copies() {
    let bible = bible().unwrap();
    let dir = |name: &str| std::env::var_os(name).map(PathBuf::from);
    let here = StudyFolder::open(&dir("WB_MOVE_HERE").unwrap()).unwrap();
    let other = dir("WB_MOVE_OTHER").map(|p: PathBuf| StudyFolder::open(Path::new(&p)).unwrap());
    let rehearsed = rehearse(&here, &bible, other.as_ref()).unwrap();
    println!("{rehearsed:#?}");
    if rehearsed.changed_words().is_empty() {
        let report = run(&here, &bible, other.as_ref(), SystemTime::now()).unwrap();
        println!("{report:#?}");
        let notes = Annotations::new(&here, &bible);
        let mut rows: BTreeMap<String, usize> = BTreeMap::new();
        for a in notes.find(&Filter::default()).unwrap() {
            *rows.entry(a.style().label()).or_default() += 1;
        }
        for (label, count) in rows {
            println!("{count:>6}  {label}");
        }
    }
}

#[test]
fn an_unknown_key_at_the_top_of_an_old_file_stops_the_move_and_names_the_file() {
    let Some(bible) = bible() else { return };
    for (rel, text) in [
        (
            "marks/GEN.json",
            r#"{"marks":[],"notes":[{"id":"n_1","text":"kept nowhere"}]}"#,
        ),
        ("highlights/EXO.json", r#"{"highlights":[],"colors":{}}"#),
        ("pencil/EXO.json", r#"{"pencil":[],"colors":{}}"#),
    ] {
        let scratch = Scratch::new();
        let folder = scratch.folder();
        old_files(&folder, &bible);
        scratch.put(rel, text);
        let before = snapshot(&scratch.0);
        let stopped = run(&folder, &bible, None, minute(1)).unwrap_err();
        assert!(stopped.message().contains(rel), "{stopped}");
        assert!(stopped.message().contains("unknown field"), "{stopped}");
        assert_eq!(snapshot(&scratch.0), before);
        assert_eq!(scratch.beside(), ["study"]);
    }
}

#[cfg(windows)]
#[test]
fn a_copy_that_cannot_be_made_says_nothing_was_moved() {
    use std::os::windows::fs::OpenOptionsExt;
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    old_files(&folder, &bible);
    let _held = std::fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(scratch.0.join("marks/GEN.json"))
        .unwrap();
    let stopped = rehearse(&folder, &bible, None).unwrap_err();
    assert!(stopped.message().contains("marks/GEN.json"), "{stopped}");
    assert!(
        stopped.message().ends_with("Nothing was moved."),
        "{stopped}"
    );
}
