use super::*;
use serde_json::Value;

fn cases() -> Value {
    serde_json::from_str(include_str!("../../tests/refs-cases.json")).unwrap()
}

/// Every reference in tests/refs-cases.json (written for the old core) reads the same here: book, ends, label, anchor
/// and error message.
#[test]
fn references_match_the_saved_cases() {
    let cases = cases();
    for c in cases["spans"].as_array().unwrap() {
        let typed = c["in"].as_str().unwrap();
        match Reference::parse(typed) {
            Ok(p) => {
                assert!(
                    c.get("error").is_none(),
                    "{typed:?} should fail with {}",
                    c["error"]
                );
                let n = |k: &str| c[k].as_u64().unwrap() as u32;
                let verse = |v: u32| Some(v).filter(|v| *v != 0);
                assert_eq!(p.book.name, c["book"].as_str().unwrap(), "{typed:?}");
                assert_eq!(
                    p.from,
                    Point {
                        chapter: n("c1"),
                        verse: verse(n("v1"))
                    },
                    "{typed:?}"
                );
                assert_eq!(
                    p.to,
                    Point {
                        chapter: n("c2"),
                        verse: verse(n("v2"))
                    },
                    "{typed:?}"
                );
                assert_eq!(p.label(), c["label"].as_str().unwrap(), "{typed:?}");
                assert_eq!(
                    p.anchor().map(|a| a.to_string()).as_deref(),
                    c["anchor"].as_str(),
                    "{typed:?}"
                );
            }
            Err(e) => assert_eq!(Some(e.message()), c["error"].as_str(), "{typed:?}"),
        }
    }
    for (typed, want) in cases["scopes"].as_object().unwrap() {
        assert_eq!(
            Scope::parse(typed).unwrap().to_string(),
            want.as_str().unwrap(),
            "{typed}"
        );
    }
    for (name, short) in cases["short_names"].as_object().unwrap() {
        assert_eq!(book(short.as_str().unwrap()).unwrap().name, name);
    }
}

#[test]
fn books_as_people_type_them() {
    for (typed, code) in [
        ("num", "NUM"),
        ("Numbers", "NUM"),
        ("1 cor", "1CO"),
        ("jhn", "JHN"),
        ("Jn", "JHN"),
        ("1 Kgs", "1KI"),
        ("II Cor", "2CO"),
        ("III John", "3JN"),
        ("Isaiah", "ISA"),
        ("Song of Songs", "SNG"),
        ("Ps", "PSA"),
    ] {
        assert_eq!(book(typed).unwrap().code, code, "{typed}");
    }
    assert!(book("J")
        .unwrap_err()
        .message()
        .starts_with("Which book? Joshua, Judges"));
    assert_eq!(
        book("Hezekiah").unwrap_err().message(),
        "No book called “Hezekiah”."
    );
}

#[test]
fn every_book_once_in_canon_order() {
    let all = books();
    assert_eq!(all.len(), 66);
    for (i, b) in all.iter().enumerate() {
        assert_eq!(b.id as usize, i + 1);
        assert_eq!(book(b.code).unwrap(), b);
        assert_eq!(book(b.name).unwrap(), b);
    }
    assert_eq!(
        all.iter().filter(|b| b.testament == Testament::Old).count(),
        39
    );
}

#[test]
fn anchors_read_and_write_the_same_text() {
    for (text, kind) in [
        ("NUM.25:11", AnchorKind::Verse),
        ("NUM.25:11.12", AnchorKind::Word),
        ("NUM.25:11.3-25:12.5", AnchorKind::Phrase),
        ("NUM.25:7-25:13", AnchorKind::Verses),
        ("H7065", AnchorKind::Lemma),
        ("G25", AnchorKind::Lemma),
    ] {
        let a = Anchor::parse(text).unwrap();
        assert_eq!(a.kind(), kind, "{text}");
        assert_eq!(a.to_string(), text);
    }
    assert_eq!(
        Anchor::parse(" NUM.25:11-25:11 ").unwrap().to_string(),
        "NUM.25:11"
    );
    assert_eq!(
        Anchor::parse("NUM.25:11.4-25:11.4").unwrap().kind(),
        AnchorKind::Word
    );
    assert_eq!(
        Anchor::parse("NUM.25:11.4-25:12").unwrap_err().message(),
        "A phrase needs a word position at both ends."
    );
    assert_eq!(
        Anchor::parse("NUM.25:11-24:2").unwrap_err().message(),
        "The end of the anchor comes before its start."
    );
    for bad in ["", "NUM", "XYZ.1:1", "NUM.25", "NUM.a:1", "H", "H123456"] {
        assert!(
            Anchor::parse(bad)
                .unwrap_err()
                .message()
                .starts_with("That is not an anchor"),
            "{bad:?}"
        );
    }
}

#[test]
fn scopes_cover_their_books() {
    let num = book("num").unwrap();
    let mat = book("mat").unwrap();
    assert!(Scope::All.covers(num));
    assert!(Scope::parse("OT").unwrap().covers(num) && !Scope::parse("OT").unwrap().covers(mat));
    assert!(Scope::parse("new testament").unwrap().covers(mat));
    assert_eq!(Scope::parse("40, 41").unwrap(), Scope::Books(vec![40, 41]));
    assert!(Scope::parse("Hezekiah").is_err());
}

/// Named groups judge authorship or tradition; only the KJV's own two testaments are scopes.
#[test]
fn groups_that_judge_are_not_scopes() {
    for typed in [
        "general",
        "catholic",
        "moses",
        "twelve",
        "paul",
        "pauline",
        "gospels",
        "epistles",
        "pentateuch",
        "torah",
        "law",
        "history",
        "wisdom",
        "poetry",
        "prophets",
        "major",
        "minor",
    ] {
        assert!(Scope::parse(typed).is_err(), "{typed} is still a scope");
    }
}

#[test]
fn scopes_join_ranges_and_books_with_commas() {
    let ids = |typed: &str| match Scope::parse(typed).unwrap() {
        Scope::Books(ids) => ids,
        other => panic!("{other:?}"),
    };
    let romans_to_philemon: Vec<u32> = (45..=57).collect();
    assert_eq!(ids("Romans to Philemon"), romans_to_philemon);
    assert_eq!(ids("ROM-PHM"), romans_to_philemon);
    assert_eq!(ids("Rom–Phm, Rev"), [romans_to_philemon, vec![66]].concat());
    assert_eq!(ids("Rev, Gen, Gen"), [1, 66]);
    assert!(Scope::parse("Phm to Rom").is_err());
    assert!(Scope::parse("Rom, Hezekiah").is_err());
}
