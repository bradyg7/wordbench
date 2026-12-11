use super::*;
use crate::reference::book_by_code;
use crate::study_folder::tests::scratch::Scratch;
use std::path::{Path, PathBuf};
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

fn at(text: &str) -> Anchor {
    Anchor::parse(text).unwrap()
}

fn minute(n: u64) -> SystemTime {
    UNIX_EPOCH + Duration::from_secs(1_800_000_000 + n * 60)
}

fn style(text: &str) -> Style {
    Style::parse(text).unwrap()
}

fn gen() -> &'static Book {
    book_by_code("GEN").unwrap()
}

#[test]
fn a_style_keeps_the_rules_of_its_kind() {
    assert_eq!(style("underline:Blue").lines(), Some(1));
    assert_eq!(
        style("underline:#AABBCC:3").to_string(),
        "underline:#aabbcc:3"
    );
    assert_eq!(style("highlight:yellow").to_string(), "highlight:yellow");
    assert!(Style::parse("underline:blue:4").is_err());
    assert!(Style::parse("circle:blue:2").is_err());
    assert!(Style::parse("circle:mauve").is_err());
    assert!(Style::parse("circle:#12345").is_err());
    assert!(Style::parse("scribble:blue").is_err());
    assert_eq!(
        style("underline:pink:2").unnamed(),
        "Unnamed pink double underline"
    );
    assert_eq!(style("box:green").unnamed(), "Unnamed green box");
    assert!(Kind::Arrow.layer() < Kind::Underline.layer());
    assert!(Kind::Underline.layer() < Kind::Circle.layer());
    assert_eq!(Kind::Circle.layer(), Kind::Box.layer());
    assert!(Kind::Box.layer() < Kind::Highlight.layer());
}

#[test]
fn an_annotation_saves_reads_back_and_is_found_where_it_sits() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let low = notes
        .add(style("highlight:yellow"), &at("GEN.1:1"), None, minute(1))
        .unwrap();
    let under = notes
        .add(
            style("underline:blue:2"),
            &at("GEN.1:1.2-1:1.4"),
            None,
            minute(2),
        )
        .unwrap();
    let ring = notes
        .add(style("circle:green"), &at("GEN.1:1.3"), None, minute(3))
        .unwrap();
    let late = notes
        .add(style("highlight:pink"), &at("GEN.1:1.3"), None, minute(4))
        .unwrap();
    notes
        .add(style("box:orange"), &at("GEN.2:1"), None, minute(5))
        .unwrap();
    assert_eq!(notes.get(&under.id).unwrap(), under);
    assert_eq!(under.created, stamp(minute(2)));
    let order: Vec<String> = notes
        .at(&at("GEN.1:1.3"))
        .unwrap()
        .into_iter()
        .map(|a| a.id)
        .collect();
    assert_eq!(
        order,
        [
            under.id.clone(),
            ring.id.clone(),
            late.id.clone(),
            low.id.clone()
        ]
    );
    assert_eq!(notes.at(&at("GEN.1:1.9")).unwrap().len(), 1);
    assert_eq!(notes.in_chapter(gen(), 1).unwrap().len(), 4);
    assert_eq!(notes.in_chapter(gen(), 2).unwrap().len(), 1);
    let saved = folder.read("annotations/GEN.json").unwrap().unwrap();
    assert!(!saved.contains("words"));
    assert!(saved.contains("\"at\": \"GEN.1:1.2-1:1.4\""));
}

#[test]
fn an_anchor_must_be_in_the_text_and_never_on_a_lemma() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let add = |s: &str, a: &str| notes.add(style(s), &at(a), None, minute(1));
    assert!(add("highlight:blue", "H7225").is_err());
    assert!(add("highlight:blue", "GEN.51:1").is_err());
    assert!(add("highlight:blue", "GEN.1:99").is_err());
    assert!(add("highlight:blue", "GEN.1:1.999").is_err());
    assert!(folder.read("annotations/GEN.json").unwrap().is_none());
}

#[test]
fn an_arrow_points_within_one_chapter_and_nothing_else_points() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let arrow = style("arrow:blue");
    assert!(notes
        .add(arrow.clone(), &at("GEN.1:1"), None, minute(1))
        .is_err());
    assert!(notes
        .add(
            arrow.clone(),
            &at("GEN.1:1"),
            Some(&at("GEN.2:1")),
            minute(1)
        )
        .is_err());
    assert!(notes
        .add(
            style("circle:blue"),
            &at("GEN.1:1"),
            Some(&at("GEN.1:2")),
            minute(1)
        )
        .is_err());
    let made = notes
        .add(arrow, &at("GEN.1:1.1"), Some(&at("GEN.1:3.2")), minute(1))
        .unwrap();
    assert_eq!(made.to, Some(at("GEN.1:3.2")));
    let ring = notes
        .add(style("circle:pink"), &at("GEN.1:2"), None, minute(2))
        .unwrap();
    assert!(notes
        .restyle(&ring.id, style("arrow:pink"), minute(3))
        .is_err());
    let plain = notes
        .restyle(&made.id, style("box:pink"), minute(3))
        .unwrap();
    assert_eq!(plain.to, None);
    assert_eq!(plain.changed, Some(stamp(minute(3))));
    assert_eq!(notes.get(&made.id).unwrap(), plain);
}

#[test]
fn a_deleted_annotation_waits_in_the_trash_and_comes_back() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let keep = notes
        .add(style("highlight:blue"), &at("GEN.1:1"), None, minute(1))
        .unwrap();
    let gone = notes
        .add(style("box:pink"), &at("GEN.1:2"), None, minute(2))
        .unwrap();
    let trash = notes.delete(&gone.id, minute(3)).unwrap();
    assert!(notes.get(&gone.id).is_err());
    assert_eq!(folder.trashed().unwrap().len(), 1);
    assert_eq!(notes.put_back(&trash).unwrap(), gone);
    assert!(folder.trashed().unwrap().is_empty());
    let ids: Vec<String> = notes.all().unwrap().into_iter().map(|a| a.id).collect();
    assert_eq!(ids, [keep.id, gone.id]);
    assert!(notes.put_back(&trash).is_err());
}

#[test]
fn find_filters_by_style_kind_color_book_and_day_in_bible_order() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let late = notes
        .add(style("highlight:blue"), &at("EXO.1:1"), None, minute(2000))
        .unwrap();
    let first = notes
        .add(style("highlight:blue"), &at("GEN.3:1"), None, minute(1))
        .unwrap();
    notes
        .add(style("underline:blue"), &at("GEN.1:1"), None, minute(2))
        .unwrap();
    let ids =
        |f: Filter| -> Vec<String> { notes.find(&f).unwrap().into_iter().map(|a| a.id).collect() };
    let blue_highlights = Filter {
        style: Some(style("highlight:blue")),
        ..Filter::default()
    };
    assert_eq!(ids(blue_highlights), [first.id.clone(), late.id.clone()]);
    let by_kind = Filter {
        kind: Some(Kind::Underline),
        ..Filter::default()
    };
    assert_eq!(ids(by_kind).len(), 1);
    let in_gen = Filter {
        color: Some("BLUE".into()),
        book: Some(gen()),
        ..Filter::default()
    };
    assert_eq!(ids(in_gen).len(), 2);
    let since = Filter {
        since: Some(stamp(minute(2000))[..10].to_string()),
        ..Filter::default()
    };
    assert_eq!(ids(since), [late.id]);
    let passage = notes
        .in_passage(&Reference::parse("Gen 1-2").unwrap())
        .unwrap();
    assert_eq!(passage.len(), 1);
}

#[test]
fn the_legend_names_styles_and_keeps_its_rules() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let legend = notes.legend();
    let made = notes
        .add(style("highlight:yellow"), &at("GEN.1:1"), None, minute(1))
        .unwrap();
    notes
        .add(style("box:pink"), &at("GEN.1:2"), None, minute(2))
        .unwrap();
    legend
        .add(
            style("highlight:yellow"),
            Some(" Promise "),
            Some("a promise"),
        )
        .unwrap();
    assert!(legend.add(style("highlight:yellow"), None, None).is_err());
    assert!(legend
        .add(style("circle:blue"), Some("promise"), None)
        .is_err());
    legend.add(style("underline:pink:2"), None, None).unwrap();
    let rows = legend.rows().unwrap();
    let labels: Vec<(Option<usize>, String, usize)> = rows
        .iter()
        .map(|r| (r.position, r.entry.label(), r.count))
        .collect();
    assert_eq!(
        labels,
        [
            (Some(1), "Promise".to_string(), 1),
            (Some(2), "Unnamed pink double underline".to_string(), 0),
            (None, "Unnamed pink box".to_string(), 1),
        ]
    );
    assert_eq!(
        legend.style_of("promise").unwrap(),
        style("highlight:yellow")
    );
    assert_eq!(
        legend.style_of("Unnamed pink double underline").unwrap(),
        style("underline:pink:2")
    );
    assert_eq!(legend.uses("PROMISE").unwrap().len(), 1);
    let recolor = EntryChange {
        color: Some("green".into()),
        ..EntryChange::default()
    };
    assert!(legend.set("promise", &recolor, minute(5)).is_err());
    let restyle = EntryChange {
        restyle: Some(true),
        ..recolor
    };
    let (entry, restyled) = legend.set("promise", &restyle, minute(5)).unwrap();
    assert_eq!(
        (entry.style.to_string(), restyled),
        ("highlight:green".to_string(), 1)
    );
    assert_eq!(notes.get(&made.id).unwrap().changed, Some(stamp(minute(5))));
    assert!(legend
        .set("promise", &EntryChange::default(), minute(5))
        .is_err());
    legend.move_to("Unnamed pink double underline", 1).unwrap();
    assert!(legend.move_to("promise", 3).is_err());
    assert_eq!(legend.entries().unwrap()[1].label(), "Promise");
    let (gone, kept) = legend.remove("promise").unwrap();
    assert_eq!((gone.label(), kept), ("Promise".to_string(), 1));
    assert!(legend
        .rows()
        .unwrap()
        .iter()
        .any(|r| r.entry.label() == "Unnamed green highlight"));
}

#[test]
fn the_legend_holds_five_quick_styles_and_one_entry_per_key() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let legend = notes.legend();
    let quick = EntryChange {
        quick: Some(true),
        ..EntryChange::default()
    };
    for color in NAMED_COLORS {
        legend
            .add(style(&format!("circle:{color}")), None, None)
            .unwrap();
        legend
            .set(&format!("circle:{color}"), &quick, minute(1))
            .unwrap();
    }
    legend.add(style("box:blue"), Some("sixth"), None).unwrap();
    assert!(legend.set("sixth", &quick, minute(1)).is_err());
    let key = |k: &str, move_key: bool| EntryChange {
        key: Some(k.into()),
        move_key,
        ..EntryChange::default()
    };
    assert!(legend
        .set("sixth", &key("Ctrl+0", false), minute(1))
        .is_err());
    legend
        .set("circle:blue", &key("ctrl+3", false), minute(1))
        .unwrap();
    assert!(legend
        .set("sixth", &key("Ctrl+3", false), minute(1))
        .is_err());
    let (entry, _) = legend
        .set("sixth", &key("Ctrl+3", true), minute(1))
        .unwrap();
    assert_eq!(entry.key.as_deref(), Some("Ctrl+3"));
    assert_eq!(
        legend
            .entries()
            .unwrap()
            .iter()
            .filter(|e| e.key.is_some())
            .count(),
        1
    );
}

fn old_files(folder: &StudyFolder, bible: &Bible) -> String {
    let words = span::words_under(bible, &at("GEN.1:1.2-1:1.4")).unwrap();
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
    let all: Vec<String> = notes.all().unwrap().into_iter().map(|a| a.id).collect();
    assert_eq!(all, ["h_1", "h_9", "m_1", "m_2"]);
    assert_eq!(notes.get("m_1").unwrap().style, style("underline:blue:2"));
    assert_eq!(notes.get("m_2").unwrap().to, Some(at("GEN.1:3")));
    assert!(folder.read("marks/GEN.json").unwrap().is_none());
    assert!(folder.read("highlights/EXO.json").unwrap().is_none());
    assert!(old.read("marks/GEN.json").unwrap().is_some());
    assert!(!folder
        .read("annotations/GEN.json")
        .unwrap()
        .unwrap()
        .contains("words"));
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
fn an_old_trashed_annotation_comes_back() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let record = r#"{"book":"GEN","old_highlight":false,"mark":{"id":"m_7","kind":"highlight","color":"blue","at":"GEN.1:1.2-1:1.3","created":"2026-12-05T15:08:24Z"}}"#;
    scratch.put(".trash/20261205-150833-m_7.json", record);
    let notes = Annotations::new(&folder, &bible);
    let back = notes.put_back("20261205-150833-m_7.json").unwrap();
    assert_eq!(back.id, "m_7");
    assert_eq!(notes.get("m_7").unwrap().at, at("GEN.1:1.2-1:1.3"));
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
            notes.all().unwrap().len()
        );
        for row in notes.legend().rows().unwrap() {
            println!(
                "{:?} {} {} {}",
                row.position,
                row.entry.label(),
                row.entry.style,
                row.count
            );
        }
    }
}
