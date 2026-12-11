use super::*;
use crate::reference::book_by_code;
use crate::study_folder::tests::scratch::Scratch;
use std::path::PathBuf;
use std::time::{Duration, UNIX_EPOCH};

pub(crate) fn bible() -> Option<Bible> {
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

pub(crate) fn at(text: &str) -> Anchor {
    Anchor::parse(text).unwrap()
}

pub(crate) fn minute(n: u64) -> SystemTime {
    UNIX_EPOCH + Duration::from_secs(1_800_000_000 + n * 60)
}

pub(crate) fn style(text: &str) -> Style {
    Style::parse(text).unwrap()
}

pub(crate) fn words(
    bible: &Bible,
    code: &str,
    chapter: u32,
    verse: u32,
    from: u32,
    to: u32,
) -> String {
    let book = book_by_code(code).unwrap();
    let mut joined = String::new();
    for i in from..=to {
        let w = bible.word(book, chapter, verse, i).unwrap();
        joined.push_str(&w.lead);
        joined.push_str(&w.text);
        joined.push_str(&w.trail);
    }
    joined.trim().to_string()
}

pub(crate) fn verse_text(bible: &Bible, code: &str, chapter: u32, verse: u32) -> String {
    let book = book_by_code(code).unwrap();
    let all = bible.chapter(book, chapter).unwrap().verses;
    all[verse as usize - 1].text()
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
    assert_eq!(style("underline:pink").label(), "Unnamed pink underline");
    assert_eq!(
        style("underline:pink:2").label(),
        "Unnamed pink double underline"
    );
    assert_eq!(
        style("underline:pink:3").label(),
        "Unnamed pink triple underline"
    );
    assert_eq!(style("box:green").label(), "Unnamed green box");
}

#[test]
fn a_day_is_year_month_day_and_nothing_else() {
    assert!(Day::parse("2026-12-01").is_ok());
    assert!(Day::parse(" 2026-12-31 ").is_ok());
    assert!(Day::parse("2026-13-01").is_err());
    assert!(Day::parse("2026-12-00").is_err());
    assert!(Day::parse("2026-1-01").is_err());
    assert!(Day::parse("12/01/2026").is_err());
    assert!(Day::parse("").is_err());
    assert!(Day::parse("2026-12-01").unwrap() < Day::parse("2026-12-02").unwrap());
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
    let arrow = notes
        .add(
            style("arrow:blue"),
            &at("GEN.1:1.3"),
            Some(&at("GEN.1:2.1")),
            minute(5),
        )
        .unwrap();
    notes
        .add(style("box:orange"), &at("GEN.2:1"), None, minute(6))
        .unwrap();
    assert_eq!(notes.get(under.id()).unwrap(), under);
    assert_eq!(under.created(), stamp(minute(2)));
    assert_eq!(under.at().ends().unwrap().0.code, "GEN");
    let ids = |list: Vec<Annotation>| -> Vec<String> {
        list.iter().map(|a| a.id().to_string()).collect()
    };
    assert_eq!(
        ids(notes.at(&at("GEN.1:1.3")).unwrap()),
        [
            arrow.id().to_string(),
            under.id().to_string(),
            ring.id().to_string(),
            late.id().to_string(),
            low.id().to_string()
        ]
    );
    assert_eq!(notes.at(&at("GEN.1:1.9")).unwrap().len(), 1);
    assert!(notes.at(&at("H430")).is_err());
    let saved = folder.read("annotations/GEN.json").unwrap().unwrap();
    assert!(saved.contains("\"at\": \"GEN.1:1.2-1:1.4\""));
}

#[test]
fn an_annotation_keeps_the_words_it_covers_as_the_bible_has_them() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let phrase = notes
        .add(
            style("underline:blue:2"),
            &at("GEN.1:1.2-1:1.4"),
            None,
            minute(1),
        )
        .unwrap();
    let verse = notes
        .add(style("highlight:yellow"), &at("GEN.1:2"), None, minute(2))
        .unwrap();
    let two_verses = notes
        .add(style("box:pink"), &at("GEN.1:1-1:2"), None, minute(3))
        .unwrap();
    assert_eq!(phrase.words(), words(&bible, "GEN", 1, 1, 2, 4));
    assert_eq!(verse.words(), verse_text(&bible, "GEN", 1, 2));
    assert_eq!(
        two_verses.words(),
        format!(
            "{} {}",
            verse_text(&bible, "GEN", 1, 1),
            verse_text(&bible, "GEN", 1, 2)
        )
    );
    let saved = folder.read("annotations/GEN.json").unwrap().unwrap();
    assert!(saved.contains(&format!("\"words\": \"{}\"", phrase.words())));
    assert_eq!(notes.get(phrase.id()).unwrap().words(), phrase.words());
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
fn a_stored_annotation_on_a_number_is_refused_not_moved_to_genesis() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    scratch.put(
        "annotations/GEN.json",
        r#"{"annotations":[{"id":"a_1","kind":"highlight","color":"blue","at":"H430","words":"","created":"2027-01-15T08:00:00Z"}]}"#,
    );
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    assert!(notes.get("a_1").unwrap_err().message().contains("a_1"));
    assert!(notes.find(&Filter::default()).is_err());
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
    assert_eq!(made.to(), Some(&at("GEN.1:3.2")));
    let ring = notes
        .add(style("circle:pink"), &at("GEN.1:2"), None, minute(2))
        .unwrap();
    assert!(notes
        .restyle(ring.id(), style("arrow:pink"), minute(3))
        .is_err());
    let plain = notes
        .restyle(made.id(), style("box:pink"), minute(3))
        .unwrap();
    assert_eq!(plain.to(), None);
    assert_eq!(plain.changed(), Some(stamp(minute(3)).as_str()));
    assert_eq!(plain.created(), made.created());
    assert_eq!(notes.get(made.id()).unwrap(), plain);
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
    let trash = notes.delete(gone.id(), minute(3)).unwrap();
    assert!(notes.get(gone.id()).is_err());
    assert_eq!(folder.trashed().unwrap().len(), 1);
    assert_eq!(notes.put_back(&trash).unwrap(), gone);
    assert!(folder.trashed().unwrap().is_empty());
    let all = notes.find(&Filter::default()).unwrap();
    let ids: Vec<&str> = all.iter().map(Annotation::id).collect();
    assert_eq!(ids, [keep.id(), gone.id()]);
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
    let ids = |f: Filter| -> Vec<String> {
        notes
            .find(&f)
            .unwrap()
            .iter()
            .map(|a| a.id().to_string())
            .collect()
    };
    let blue_highlights = Filter {
        style: Some(style("highlight:blue")),
        ..Filter::default()
    };
    assert_eq!(ids(blue_highlights), [first.id(), late.id()]);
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
        since: Some(Day::parse("2027-01-16").unwrap()),
        ..Filter::default()
    };
    assert_eq!(ids(since), [late.id()]);
    let until = Filter {
        until: Some(Day::parse("2027-01-15").unwrap()),
        ..Filter::default()
    };
    assert_eq!(ids(until).len(), 2);
    assert!(!ids(Filter {
        until: Some(Day::parse("2027-01-15").unwrap()),
        ..Filter::default()
    })
    .contains(&late.id().to_string()));
}

#[test]
fn a_passage_lists_what_overlaps_it_in_bible_order() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let add = |s: &str, a: &str, n: u64| notes.add(style(s), &at(a), None, minute(n)).unwrap();
    let third = add("box:pink", "GEN.1:3", 1);
    let first = add("highlight:blue", "GEN.1:1", 2);
    let word = add("circle:green", "GEN.1:1.4", 3);
    let next = add("box:orange", "GEN.2:1", 4);
    let list = |passage: &str| -> Vec<String> {
        notes
            .in_passage(&Reference::parse(passage).unwrap())
            .unwrap()
            .iter()
            .map(|a| a.id().to_string())
            .collect()
    };
    assert_eq!(list("Gen 1"), [first.id(), word.id(), third.id()]);
    assert_eq!(list("Gen 2"), [next.id()]);
    assert_eq!(list("Gen 1:3-2:1"), [third.id(), next.id()]);
    assert_eq!(list("Gen 1-2").len(), 4);
    assert!(list("Exo 1").is_empty());
}

#[test]
fn changed_words_lists_annotations_the_bible_no_longer_matches() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let kept = notes
        .add(style("highlight:blue"), &at("GEN.1:1"), None, minute(1))
        .unwrap();
    let edited = notes
        .add(style("box:pink"), &at("GEN.1:2"), None, minute(2))
        .unwrap();
    assert!(notes.changed_words().unwrap().is_empty());
    let saved = folder.read("annotations/GEN.json").unwrap().unwrap();
    let verse = verse_text(&bible, "GEN", 1, 2);
    folder
        .save(
            "annotations/GEN.json",
            &saved.replace(&verse, "other words"),
        )
        .unwrap();
    let changed = notes.changed_words().unwrap();
    assert_eq!(changed.len(), 1);
    assert_eq!(changed[0].id(), edited.id());
    assert_eq!(changed[0].words(), "other words");
    assert_ne!(changed[0].id(), kept.id());
}

#[test]
fn changed_words_lists_an_arrow_whose_end_is_no_longer_in_the_text() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let arrow = notes
        .add(
            style("arrow:blue"),
            &at("GEN.1:1"),
            Some(&at("GEN.1:3")),
            minute(1),
        )
        .unwrap();
    assert!(notes.changed_words().unwrap().is_empty());
    let saved = folder.read("annotations/GEN.json").unwrap().unwrap();
    assert!(saved.contains("\"GEN.1:3\""));
    folder
        .save(
            "annotations/GEN.json",
            &saved.replace("\"GEN.1:3\"", "\"GEN.1:999\""),
        )
        .unwrap();
    let changed = notes.changed_words().unwrap();
    assert_eq!(changed.len(), 1);
    assert_eq!(changed[0].id(), arrow.id());
}

fn word_count(bible: &Bible, code: &str, chapter: u32, verse: u32) -> u32 {
    let book = book_by_code(code).unwrap();
    let all = bible.chapter(book, chapter).unwrap().verses;
    u32::try_from(all[verse as usize - 1].words.len()).unwrap()
}

fn drawn(notes: &Annotations) -> Vec<String> {
    notes
        .find(&Filter::default())
        .unwrap()
        .iter()
        .map(|a| format!("{} {}", a.style(), a.at()))
        .collect()
}

#[test]
fn a_highlight_over_part_of_another_cuts_it_back_to_what_is_outside() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let last = word_count(&bible, "GEN", 1, 3) - 1;
    let old = notes
        .add(
            style("highlight:yellow"),
            &at(&format!("GEN.1:3.0-1:3.{last}")),
            None,
            minute(1),
        )
        .unwrap();
    let (made, _) = notes
        .highlight(&at("GEN.1:3.2-1:3.4"), Some("pink"), minute(2))
        .unwrap();
    let made = made.unwrap();
    assert_eq!(made.style(), &style("highlight:pink"));
    assert_eq!(made.words(), words(&bible, "GEN", 1, 3, 2, 4));
    assert_eq!(
        drawn(&notes),
        [
            "highlight:yellow GEN.1:3.0-1:3.1".to_string(),
            "highlight:pink GEN.1:3.2-1:3.4".to_string(),
            format!("highlight:yellow GEN.1:3.5-1:3.{last}"),
        ]
    );
    let found = notes.find(&Filter::default()).unwrap();
    let left = found.iter().find(|a| a.id() == old.id()).unwrap();
    assert_eq!(left.created(), old.created());
    assert_eq!(left.words(), words(&bible, "GEN", 1, 3, 0, 1));
    let right = found
        .iter()
        .find(|a| a.at().to_string().starts_with("GEN.1:3.5"))
        .unwrap();
    assert_ne!(right.id(), old.id());
    assert_eq!(right.created(), old.created());
    assert_eq!(right.words(), words(&bible, "GEN", 1, 3, 5, last));
}

#[test]
fn a_highlight_over_a_whole_one_replaces_it_and_clearing_leaves_nothing_there() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    notes
        .add(style("highlight:yellow"), &at("GEN.1:2"), None, minute(1))
        .unwrap();
    notes
        .add(
            style("highlight:blue"),
            &at("GEN.1:3.1-1:3.2"),
            None,
            minute(2),
        )
        .unwrap();
    notes
        .highlight(&at("GEN.1:1-1:4"), Some("green"), minute(3))
        .unwrap();
    assert_eq!(drawn(&notes), ["highlight:green GEN.1:1-1:4"]);
    let (none, _) = notes.highlight(&at("GEN.1:2"), None, minute(4)).unwrap();
    assert!(none.is_none());
    assert_eq!(
        drawn(&notes),
        ["highlight:green GEN.1:1", "highlight:green GEN.1:3-1:4"]
    );
}

#[test]
fn what_is_cut_from_whole_verses_stays_whole_verses_where_it_can() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    notes
        .add(
            style("highlight:yellow"),
            &at("GEN.1:1-1:5"),
            None,
            minute(1),
        )
        .unwrap();
    notes
        .highlight(&at("GEN.1:3"), Some("pink"), minute(2))
        .unwrap();
    assert_eq!(
        drawn(&notes),
        [
            "highlight:yellow GEN.1:1-1:2",
            "highlight:pink GEN.1:3",
            "highlight:yellow GEN.1:4-1:5"
        ]
    );
    let last = word_count(&bible, "GEN", 1, 2) - 1;
    notes
        .highlight(&at("GEN.1:2.1-1:2.2"), Some("blue"), minute(3))
        .unwrap();
    assert_eq!(
        drawn(&notes),
        [
            "highlight:yellow GEN.1:1.0-1:2.0".to_string(),
            "highlight:blue GEN.1:2.1-1:2.2".to_string(),
            format!("highlight:yellow GEN.1:2.3-1:2.{last}"),
            "highlight:pink GEN.1:3".to_string(),
            "highlight:yellow GEN.1:4-1:5".to_string(),
        ]
    );
}

#[test]
fn a_highlight_cuts_across_a_chapter_boundary_and_only_highlights_of_its_own_book() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    notes
        .add(
            style("highlight:yellow"),
            &at("GEN.1:31-2:2"),
            None,
            minute(1),
        )
        .unwrap();
    notes
        .add(style("underline:pink"), &at("GEN.2:1"), None, minute(2))
        .unwrap();
    notes
        .add(style("highlight:yellow"), &at("EXO.2:1"), None, minute(3))
        .unwrap();
    notes
        .highlight(&at("GEN.2:1"), Some("pink"), minute(4))
        .unwrap();
    assert_eq!(
        drawn(&notes),
        [
            "highlight:yellow GEN.1:31",
            "underline:pink:1 GEN.2:1",
            "highlight:pink GEN.2:1",
            "highlight:yellow GEN.2:2",
            "highlight:yellow EXO.2:1",
        ]
    );
}

#[test]
fn undoing_a_highlight_puts_back_exactly_what_it_changed() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    notes
        .add(
            style("highlight:yellow"),
            &at("GEN.1:1-1:5"),
            None,
            minute(1),
        )
        .unwrap();
    let before = folder.read("annotations/GEN.json").unwrap().unwrap();
    let (_, set) = notes
        .highlight(&at("GEN.1:3.1-1:3.2"), Some("pink"), minute(2))
        .unwrap();
    assert_ne!(
        folder.read("annotations/GEN.json").unwrap().unwrap(),
        before
    );
    notes.undo_highlight(&set).unwrap();
    assert_eq!(
        folder.read("annotations/GEN.json").unwrap().unwrap(),
        before
    );
    let (_, cleared) = notes.highlight(&at("GEN.1:2"), None, minute(3)).unwrap();
    assert_eq!(
        drawn(&notes),
        ["highlight:yellow GEN.1:1", "highlight:yellow GEN.1:3-1:5"]
    );
    notes.undo_highlight(&cleared).unwrap();
    assert_eq!(
        folder.read("annotations/GEN.json").unwrap().unwrap(),
        before
    );
}

#[test]
fn a_highlight_that_changes_nothing_writes_nothing() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let (none, record) = notes.highlight(&at("GEN.1:2"), None, minute(1)).unwrap();
    assert!(none.is_none());
    assert_eq!(folder.read("annotations/GEN.json").unwrap(), None);
    notes.undo_highlight(&record).unwrap();
    assert_eq!(folder.read("annotations/GEN.json").unwrap(), None);
}

#[test]
fn a_highlight_goes_on_text_in_a_real_color_and_an_undo_must_be_a_real_record() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let put = |place: &str, color: &str| notes.highlight(&at(place), Some(color), minute(1));
    assert_eq!(
        put("H7225", "pink").unwrap_err().message(),
        "Highlights go on words, phrases or verses."
    );
    assert!(put("GEN.1:99", "pink").is_err());
    assert!(put("GEN.1:1.999", "pink").is_err());
    assert!(put("GEN.1:1", "mauve").is_err());
    assert!(put("GEN.1:1", "").is_err());
    assert!(put("GEN.1:1", "pink:2").is_err());
    assert_eq!(folder.read("annotations/GEN.json").unwrap(), None);
    for record in [
        "",
        "not json",
        "{}",
        r#"{"book":"ZZZ","drop":[],"add":[]}"#,
        r#"{"book":"GEN","drop":[],"add":[],"more":1}"#,
        r#"{"book":"GEN","drop":[],"add":[{"id":"x","kind":"underline","color":"pink","lines":1,"at":"GEN.1:1","words":"w","created":"2026-12-01T00:00:00Z"}]}"#,
        r#"{"book":"EXO","drop":[],"add":[{"id":"x","kind":"highlight","color":"pink","at":"GEN.1:1","words":"w","created":"2026-12-01T00:00:00Z"}]}"#,
        r#"{"book":"GEN","drop":[],"add":[{"id":"","kind":"highlight","color":"pink","at":"GEN.1:1","words":"w","created":"2026-12-01T00:00:00Z"}]}"#,
    ] {
        assert_eq!(
            notes.undo_highlight(record).unwrap_err().message(),
            "Nothing to undo.",
            "{record}"
        );
    }
    assert_eq!(folder.read("annotations/GEN.json").unwrap(), None);
}

#[test]
fn undoing_twice_does_not_double_what_came_back() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    notes
        .add(style("highlight:yellow"), &at("GEN.1:3"), None, minute(1))
        .unwrap();
    let before = folder.read("annotations/GEN.json").unwrap().unwrap();
    let (_, set) = notes
        .highlight(&at("GEN.1:3"), Some("pink"), minute(2))
        .unwrap();
    notes.undo_highlight(&set).unwrap();
    notes.undo_highlight(&set).unwrap();
    assert_eq!(
        folder.read("annotations/GEN.json").unwrap().unwrap(),
        before
    );
}

#[test]
fn undoing_keeps_the_annotations_in_the_order_they_were_drawn() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    notes
        .add(style("highlight:yellow"), &at("GEN.1:1"), None, minute(1))
        .unwrap();
    notes
        .add(style("highlight:blue"), &at("GEN.1:3"), None, minute(2))
        .unwrap();
    let before = folder.read("annotations/GEN.json").unwrap().unwrap();
    let (_, set) = notes
        .highlight(&at("GEN.1:1"), Some("pink"), minute(3))
        .unwrap();
    notes.undo_highlight(&set).unwrap();
    assert_eq!(
        folder.read("annotations/GEN.json").unwrap().unwrap(),
        before
    );
}

#[test]
fn an_undo_record_cannot_drop_anything_but_a_highlight_of_its_own_book() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let under = notes
        .add(style("underline:blue"), &at("GEN.1:2"), None, minute(1))
        .unwrap();
    notes
        .add(style("highlight:yellow"), &at("GEN.1:3"), None, minute(2))
        .unwrap();
    let before = folder.read("annotations/GEN.json").unwrap().unwrap();
    let forged = format!(r#"{{"book":"GEN","drop":["{}"],"add":[]}}"#, under.id());
    assert_eq!(
        notes.undo_highlight(&forged).unwrap_err().to_string(),
        "Nothing to undo."
    );
    assert_eq!(
        folder.read("annotations/GEN.json").unwrap().unwrap(),
        before
    );
    assert!(notes.get(under.id()).is_ok());
}
