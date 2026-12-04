//! The Python app is not named in what the person reads (the manual and the Guide), and the one helper that quotes
//! text for error messages keeps its exact output.

#[expect(
    dead_code,
    reason = "shared test helpers: each test binary uses only some of them"
)]
mod common;

use wb_core::anchors::quote_for_message;
use wb_core::commands::manual;
use wb_core::guide::guide;

#[test]
fn the_manual_does_not_tell_the_person_to_run_the_python_app() {
    let text = manual().to_string().to_lowercase();
    assert!(!text.contains("python"), "the manual still names Python");
}

#[test]
fn the_guide_does_not_name_the_python_app() {
    let text = guide().to_string().to_lowercase();
    assert!(!text.contains("python"), "the Guide still names Python");
}

#[test]
fn quote_for_message_quotes_text_the_way_error_messages_always_did() {
    assert_eq!(quote_for_message("abc"), "'abc'");
    assert_eq!(quote_for_message("it's"), "\"it's\"");
    assert_eq!(quote_for_message("a'b\"c"), r#"'a\'b"c'"#);
    assert_eq!(quote_for_message(r"a\b"), r"'a\\b'");
    assert_eq!(quote_for_message("a\n\t\r"), r"'a\n\t\r'");
}

#[test]
fn not_made_yet_has_one_wording() {
    assert_eq!(
        wb_core::docs::plan::not_made_yet("Pulpit"),
        "This app does not make the Pulpit layout yet."
    );
}

#[test]
fn a_plan_of_a_layout_not_made_here_says_so() {
    let Some(bible) = common::bible() else { return };
    let scratch = common::Scratch::new();
    let store = wb_core::store::Store::open(scratch.path()).unwrap();
    let mut margin = wb_core::docs::plan::Margin::new(&bible, &store).unwrap();
    let said =
        wb_core::docs::plan::plan_of_blocks("word", "dossier", &[], &mut margin).unwrap_err();
    assert!(
        said.0
            .starts_with("This app does not make the Thread Dossier layout yet."),
        "{}",
        said.0
    );
    assert!(!said.0.contains("Python") && !said.0.contains("phase 5"));
}
