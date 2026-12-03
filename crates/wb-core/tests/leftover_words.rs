//! The Python app is not named in what the person reads (the manual and the Guide), and the one helper that quotes
//! text for error messages keeps its exact output.

use wb_core::anchors::quote_for_message;
use wb_core::commands::manual;
use wb_core::guide::guide;

#[test]
fn the_manual_does_not_tell_the_person_to_run_the_python_app() {
    let text = manual().to_string();
    assert!(
        !text.contains("python wb.py"),
        "the manual still names python wb.py"
    );
    assert!(!text.to_lowercase().contains("python app"));
}

#[test]
fn the_guide_does_not_name_the_python_app() {
    let text = guide().to_string();
    assert!(
        !text.contains("Python"),
        "the Guide still names the Python app"
    );
}

#[test]
fn quote_for_message_quotes_text_the_way_error_messages_always_did() {
    assert_eq!(quote_for_message("abc"), "'abc'");
    assert_eq!(quote_for_message("it's"), "\"it's\"");
    assert_eq!(quote_for_message("a'b\"c"), r#"'a\'b"c'"#);
    assert_eq!(quote_for_message(r"a\b"), r"'a\\b'");
    assert_eq!(quote_for_message("a\n\t\r"), r"'a\n\t\r'");
}
