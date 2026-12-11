use super::*;
use crate::annotation::tests::{at, bible, minute, style};
use crate::study_folder::stamp;
use crate::study_folder::tests::scratch::Scratch;

#[test]
fn the_legend_names_styles_and_keeps_its_rules() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let legend = Legend::new(&notes);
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
        .map(|r| (r.position(), r.entry().label(), r.count()))
        .collect();
    assert_eq!(
        labels,
        [
            (Some(1), "Promise".to_string(), 1),
            (Some(2), "Unnamed pink double underline".to_string(), 0),
            (None, "Unnamed pink box".to_string(), 1),
        ]
    );
    assert_eq!(rows[0].entry().meaning(), Some("a promise"));
    assert_eq!(
        legend.style_of("promise").unwrap(),
        style("highlight:yellow")
    );
    assert_eq!(
        legend.style_of("Unnamed pink double underline").unwrap(),
        style("underline:pink:2")
    );
    assert_eq!(legend.uses("PROMISE").unwrap().len(), 1);
    let recolor = Change {
        color: Some("green".into()),
        ..Change::default()
    };
    assert!(legend.change("promise", &recolor, minute(5)).is_err());
    let everything = Change {
        recolor: Some(Recolor::Everything),
        ..recolor
    };
    let (entry, recolored) = legend.change("promise", &everything, minute(5)).unwrap();
    assert_eq!(
        (entry.style().to_string(), recolored),
        ("highlight:green".to_string(), 1)
    );
    assert_eq!(
        notes.get(made.id()).unwrap().changed(),
        Some(stamp(minute(5)).as_str())
    );
    assert!(legend
        .change("promise", &Change::default(), minute(5))
        .is_err());
    legend.move_to("Unnamed pink double underline", 1).unwrap();
    let error = legend.move_to("promise", 3).unwrap_err();
    assert_eq!(
        error.message(),
        "The legend has 2 entries, so a position is 1 to 2."
    );
    assert_eq!(legend.rows().unwrap()[1].entry().label(), "Promise");
    let (gone, kept) = legend.remove("promise").unwrap();
    assert_eq!((gone.label(), kept), ("Promise".to_string(), 1));
    assert!(legend
        .rows()
        .unwrap()
        .iter()
        .any(|r| r.entry().label() == "Unnamed green highlight"));
}

#[test]
fn a_new_color_changes_the_entry_only_when_asked_to() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let legend = Legend::new(&notes);
    let made = notes
        .add(style("box:pink"), &at("GEN.1:2"), None, minute(1))
        .unwrap();
    legend
        .add(style("box:pink"), Some("Warning"), None)
        .unwrap();
    let alone = Change {
        color: Some("blue".into()),
        recolor: Some(Recolor::EntryOnly),
        ..Change::default()
    };
    let (entry, recolored) = legend.change("Warning", &alone, minute(2)).unwrap();
    assert_eq!(
        (entry.style().to_string(), recolored),
        ("box:blue".to_string(), 0)
    );
    assert_eq!(notes.get(made.id()).unwrap().style(), &style("box:pink"));
    assert_eq!(notes.get(made.id()).unwrap().changed(), None);
    let rows = legend.rows().unwrap();
    assert_eq!(
        rows.iter()
            .map(|r| (r.position(), r.entry().label(), r.count()))
            .collect::<Vec<_>>(),
        [
            (Some(1), "Warning".to_string(), 0),
            (None, "Unnamed pink box".to_string(), 1),
        ]
    );
    let alone_without_color = Change {
        recolor: Some(Recolor::EntryOnly),
        name: Some("Danger".into()),
        ..Change::default()
    };
    assert!(legend
        .change("Warning", &alone_without_color, minute(3))
        .is_err());
}

#[test]
fn the_legend_holds_five_quick_styles_and_one_entry_per_key() {
    let Some(bible) = bible() else { return };
    let scratch = Scratch::new();
    let folder = scratch.folder();
    let notes = Annotations::new(&folder, &bible);
    let legend = Legend::new(&notes);
    let quick = Change {
        quick: Some(true),
        ..Change::default()
    };
    for color in ["yellow", "green", "blue", "pink", "orange"] {
        legend
            .add(style(&format!("circle:{color}")), None, None)
            .unwrap();
        legend
            .change(&format!("circle:{color}"), &quick, minute(1))
            .unwrap();
    }
    legend.add(style("box:blue"), Some("sixth"), None).unwrap();
    assert!(legend.change("sixth", &quick, minute(1)).is_err());
    let key = |k: &str, take_key: bool| Change {
        key: Some(k.into()),
        take_key,
        ..Change::default()
    };
    assert!(legend
        .change("sixth", &key("Ctrl+0", false), minute(1))
        .is_err());
    legend
        .change("circle:blue", &key("ctrl+3", false), minute(1))
        .unwrap();
    assert!(legend
        .change("sixth", &key("Ctrl+3", false), minute(1))
        .is_err());
    let (entry, _) = legend
        .change("sixth", &key("Ctrl+3", true), minute(1))
        .unwrap();
    assert_eq!(entry.key(), Some("Ctrl+3"));
    let rows = legend.rows().unwrap();
    assert_eq!(rows.iter().filter(|r| r.entry().key().is_some()).count(), 1);
    assert_eq!(rows.iter().filter(|r| r.entry().quick()).count(), 5);
}
