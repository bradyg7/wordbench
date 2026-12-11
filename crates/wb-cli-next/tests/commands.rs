use serde_json::Value;
use std::fs;
use std::path::PathBuf;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use wb_cli_next::{run, Ctx};
use wb_core_next::annotation::Annotations;
use wb_core_next::bible::Bible;
use wb_core_next::reference::book_by_code;
use wb_core_next::study_folder::{new_id, StudyFolder};

struct Studio {
    base: PathBuf,
    bible_path: PathBuf,
    bible: Bible,
    minute: std::cell::Cell<u64>,
}

fn studio() -> Option<Studio> {
    let path = std::env::var_os("WB_BIBLE_DB").map(PathBuf::from)?;
    if !path.is_file() {
        eprintln!("SKIPPED: no Bible database at {}", path.display());
        return None;
    }
    let base = std::env::temp_dir()
        .join("wb-cli-next-tests")
        .join(new_id("studio"));
    fs::create_dir_all(base.join("study")).unwrap();
    Some(Studio {
        base,
        bible: Bible::open(&path).unwrap(),
        bible_path: path,
        minute: std::cell::Cell::new(0),
    })
}

impl Drop for Studio {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.base);
    }
}

impl Studio {
    fn study(&self) -> PathBuf {
        self.base.join("study")
    }

    fn ctx(&self) -> Ctx {
        let n = self.minute.get();
        self.minute.set(n + 1);
        Ctx {
            study: Some(self.study()),
            bible: Some(self.bible_path.clone()),
            now: UNIX_EPOCH + Duration::from_secs(1_800_000_000 + n * 60),
        }
    }

    fn try_say(&self, line: &[&str]) -> Result<String, String> {
        let args: Vec<String> = line.iter().map(ToString::to_string).collect();
        run(&args, &self.ctx()).map_err(|e| e.to_string())
    }

    fn say(&self, line: &[&str]) -> String {
        self.try_say(line).unwrap()
    }

    fn line(&self, text: &str) -> String {
        self.say(&text.split_whitespace().collect::<Vec<_>>())
    }

    fn fail(&self, line: &[&str]) -> String {
        self.try_say(line).unwrap_err()
    }

    fn words(&self, code: &str, chapter: u32, verse: u32, first: u32, last: u32) -> String {
        let book = book_by_code(code).unwrap();
        let joined: String = (first - 1..last)
            .map(|i| self.bible.word(book, chapter, verse, i).unwrap())
            .map(|w| format!("{}{}{}", w.lead, w.text, w.trail))
            .collect();
        joined.trim().to_string()
    }

    fn id_of(&self, out: &str) -> String {
        out.lines()
            .find_map(|l| l.strip_prefix("id "))
            .unwrap()
            .to_string()
    }

    fn save(&self, rel: &str, text: &str) {
        let file = self.study().join(rel);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(file, text).unwrap();
    }

    fn notes_say<T>(&self, f: impl FnOnce(&Annotations) -> T) -> T {
        let folder = StudyFolder::open(&self.study()).unwrap();
        f(&Annotations::new(&folder, &self.bible))
    }
}

#[test]
fn adding_a_highlight_on_words_counts_from_the_first_word_and_copies_the_words() {
    let Some(s) = studio() else { return };
    let out = s.say(&[
        "annotation",
        "add",
        "Gen",
        "1:3",
        "--words",
        "4-7",
        "--style",
        "highlight:yellow",
    ]);
    let quoted = s.words("GEN", 1, 3, 4, 7);
    let lines: Vec<&str> = out.lines().collect();
    assert_eq!(
        lines[0],
        format!("Highlighted Gen 1:3, words 4–7, yellow (Unnamed yellow highlight): “{quoted}”")
    );
    assert!(lines[1].starts_with("id a_"));
    let id = s.id_of(&out);
    let kept = s.notes_say(|n| n.get(&id).unwrap());
    assert_eq!(kept.at().to_string(), "GEN.1:3.3-1:3.6");
    assert_eq!(kept.words(), quoted);
    assert!(s.study().join("annotations/GEN.json").is_file());
}

fn squash(line: &str) -> String {
    line.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn squashed(out: &str) -> Vec<String> {
    out.lines().map(squash).collect()
}

fn trash_of(out: &str) -> String {
    out.rsplit("put-back ").next().unwrap().trim().to_string()
}

fn draw_three(s: &Studio) -> (String, String, String) {
    s.say(&[
        "legend",
        "add",
        "--style",
        "underline:blue:2",
        "--name",
        "Promise",
    ]);
    let under = s.id_of(&s.line("annotation add Gen 1:1 --style Promise"));
    let arrow = s.id_of(
        &s.line("annotation add Gen 1:1 --words 4 --style arrow:blue --to Gen 1:3 --words 2"),
    );
    let light = s.id_of(&s.line("annotation add Gen 1:3 --words 4-7 --style highlight:yellow"));
    (under, arrow, light)
}

#[test]
fn words_are_counted_from_one_and_refused_at_zero_past_the_verse_and_backwards() {
    let Some(s) = studio() else { return };
    let total = s
        .bible
        .chapter(book_by_code("GEN").unwrap(), 1)
        .unwrap()
        .verses[2]
        .words
        .len();
    let add = |words: &str| {
        s.fail(&[
            "annotation",
            "add",
            "Gen",
            "1:3",
            "--words",
            words,
            "--style",
            "highlight:yellow",
        ])
    };
    assert_eq!(
        add("0"),
        "Words are counted from 1, the first word of the verse."
    );
    assert_eq!(
        add("0-3"),
        "Words are counted from 1, the first word of the verse."
    );
    assert_eq!(
        add(&format!("4-{}", total + 1)),
        format!("Gen 1:3 has {total} words, so words are 1 to {total}.")
    );
    assert!(add("7-4").starts_with("The first word comes after the last."));
    assert!(add("four").contains("“four” is not words."));
    assert!(s
        .fail(&[
            "annotation",
            "add",
            "Gen",
            "1:1-3",
            "--words",
            "1-2",
            "--style",
            "highlight:yellow"
        ])
        .starts_with("Words go with one verse."));
    assert!(s
        .fail(&[
            "annotation",
            "add",
            "Gen",
            "1",
            "--style",
            "highlight:yellow"
        ])
        .contains("needs a verse"));
    assert!(s
        .fail(&[
            "annotation",
            "add",
            "Gen",
            "1:99",
            "--style",
            "highlight:yellow"
        ])
        .starts_with("Genesis 1 has "));
    assert!(!s.study().join("annotations").exists());
    let one = s.line("annotation add Gen 1:3 --words 4 --style highlight:yellow");
    assert!(one.starts_with("Highlighted Gen 1:3, word 4, yellow"));
    let last = s.line(&format!(
        "annotation add Gen 1:3 --words {total} --style highlight:green"
    ));
    assert!(last.contains(&format!("word {total}, green")));
}

#[test]
fn a_legend_name_stands_for_its_style_and_a_whole_verse_has_no_quote() {
    let Some(s) = studio() else { return };
    let added = s.say(&[
        "legend",
        "add",
        "--style",
        "underline:blue:2",
        "--name",
        "Promise",
        "--meaning",
        "What God says",
    ]);
    assert_eq!(
        added,
        "Added Promise to the legend: blue underline, 2 lines."
    );
    let out = s.line("annotation add Gen 1:1 --style Promise");
    assert_eq!(
        out.lines().next().unwrap(),
        "Underlined Gen 1:1, blue, 2 lines (Promise)"
    );
    assert!(s
        .fail(&["annotation", "add", "Gen", "1:1", "--style", "Nobody"])
        .starts_with("There is no legend entry “Nobody”."));
    assert!(s
        .fail(&["annotation", "add", "Gen", "1:1"])
        .starts_with("Say the style"));
}

#[test]
fn an_arrow_keeps_its_own_words_and_the_words_after_to_belong_to_the_arrow_end() {
    let Some(s) = studio() else { return };
    let out = s.line("annotation add Gen 1:1 --words 4 --style arrow:blue --to Gen 1:3 --words 2");
    assert_eq!(
        out.lines().next().unwrap(),
        "Arrow from Gen 1:1, word 4, to Gen 1:3, word 2, blue (Unnamed blue arrow)"
    );
    let id = s.id_of(&out);
    let kept = s.notes_say(|n| n.get(&id).unwrap());
    assert_eq!(kept.at().to_string(), "GEN.1:1.3");
    assert_eq!(kept.to().unwrap().to_string(), "GEN.1:3.1");
    let later = s.line("annotation add Gen 1:1 --style arrow:blue --to Gen 1:3 --words 2");
    let later = s.notes_say(|n| n.get(&s.id_of(&later)).unwrap());
    assert_eq!(later.at().to_string(), "GEN.1:1");
    assert_eq!(later.to().unwrap().to_string(), "GEN.1:3.1");
    assert!(s
        .fail(&[
            "annotation",
            "add",
            "Gen",
            "1:1",
            "--style",
            "arrow:blue",
            "--to",
            "Gen",
            "2:1"
        ])
        .starts_with("An arrow stays in one chapter"));
    assert_eq!(
        s.fail(&["annotation", "add", "Gen", "1:1", "--style", "arrow:blue"]),
        "An arrow needs where it points."
    );
    assert_eq!(
        s.fail(&[
            "annotation",
            "add",
            "Gen",
            "1:1",
            "--style",
            "box:blue",
            "--to",
            "Gen",
            "1:2"
        ]),
        "Only an arrow points somewhere."
    );
    assert!(s
        .fail(&[
            "annotation",
            "add",
            "Gen",
            "1:1",
            "--words",
            "1",
            "--words",
            "2",
            "--style",
            "box:blue"
        ])
        .starts_with("--words is written twice"));
}

#[test]
fn at_lists_what_is_on_a_verse_with_arrows_that_point_to_it_first() {
    let Some(s) = studio() else { return };
    let (under, arrow, light) = draw_three(&s);
    let out = s.line("annotation at Gen 1:3");
    let lines = squashed(&out);
    assert_eq!(lines[0], "Gen 1:3");
    assert_eq!(
        lines[1],
        format!("arrow blue Unnamed blue arrow from Gen 1:1 {arrow}")
    );
    assert_eq!(
        lines[2],
        format!("highlight yellow Unnamed yellow highlight words 4–7 {light}")
    );
    assert_eq!(lines.len(), 3);
    let first = squashed(&s.line("annotation at Gen 1:1"));
    assert_eq!(
        first[1],
        format!("arrow blue Unnamed blue arrow to Gen 1:3, word 2 {arrow}")
    );
    assert_eq!(first[2], format!("underline blue, 2 lines Promise {under}"));
    assert_eq!(s.line("annotation at Gen 1:2"), "Gen 1:2: no annotations.");
}

#[test]
fn in_lists_a_passage_in_bible_order_under_its_count() {
    let Some(s) = studio() else { return };
    draw_three(&s);
    let out = s.line("annotation in Gen 1");
    let lines = squashed(&out);
    assert_eq!(lines[0], "Genesis 1: 3 annotations");
    assert_eq!(lines[1], "1:1 underline blue, 2 lines Promise");
    assert_eq!(lines[2], "1:1 → 1:3 arrow blue Unnamed blue arrow");
    assert_eq!(lines[3], "1:3 highlight yellow Unnamed yellow highlight");
    assert_eq!(s.line("annotation in Gen 2"), "Genesis 2: 0 annotations");
    assert!(s
        .line("annotation in Gen 1:3")
        .starts_with("Genesis 1:3: 1 annotation"));
}

#[test]
fn find_narrows_by_kind_color_style_book_and_days() {
    let Some(s) = studio() else { return };
    let (under, _, light) = draw_three(&s);
    let ids = |text: &str| -> Vec<String> {
        s.line(text)
            .lines()
            .skip(1)
            .map(|l| l.split_whitespace().last().unwrap().to_string())
            .collect()
    };
    assert_eq!(
        ids("annotation find --kind underline --since 2027-01-01"),
        vec![under.clone()]
    );
    assert_eq!(ids("annotation find --color yellow"), vec![light.clone()]);
    assert_eq!(ids("annotation find --style Promise --book Gen"), [under]);
    assert_eq!(ids("annotation find --until 2026-12-31").len(), 0);
    assert_eq!(ids("annotation find --book Exodus").len(), 0);
    assert_eq!(ids("annotation find").len(), 3);
    assert_eq!(s.line("annotation find --book Exodus"), "0 annotations");
    assert!(s
        .line("annotation find --color yellow")
        .starts_with("1 annotation\n"));
    assert!(s
        .fail(&["annotation", "find", "--since", "yesterday"])
        .contains("“yesterday” is not a day."));
    assert!(s
        .fail(&["annotation", "find", "--kind", "scribble"])
        .starts_with("An annotation is a highlight"));
    assert!(s
        .fail(&["annotation", "find", "Gen"])
        .starts_with("annotation find takes options only"));
}

#[test]
fn show_restyle_delete_and_put_back_keep_the_one_annotation_by_its_id() {
    let Some(s) = studio() else { return };
    let quoted = s.words("GEN", 1, 3, 4, 7);
    let id = s.id_of(&s.line("annotation add Gen 1:3 --words 4-7 --style highlight:yellow"));
    let shown = s.say(&["annotation", "show", &id]);
    let lines: Vec<&str> = shown.lines().collect();
    assert_eq!(lines[1], format!("Words: “{quoted}”"));
    assert!(lines[2].starts_with("Drawn 20") && lines[2].ends_with('.'));
    assert_eq!(lines[3], format!("id {id}"));
    let restyled = s.say(&["annotation", "restyle", &id, "--style", "highlight:green"]);
    assert_eq!(
        restyled.lines().next().unwrap(),
        "Restyled the yellow highlight on Gen 1:3 to green highlight (Unnamed green highlight)."
    );
    let now = s.notes_say(|n| n.get(&id).unwrap());
    assert_eq!(now.style().to_string(), "highlight:green");
    assert!(s.say(&["annotation", "show", &id]).contains(" Changed 20"));
    let deleted = s.say(&["annotation", "delete", &id]);
    assert!(deleted.starts_with(
        "Deleted the green highlight on Gen 1:3. It is in the Trash: wb-next annotation put-back "
    ));
    assert_eq!(s.line("annotation in Gen 1"), "Genesis 1: 0 annotations");
    assert!(s
        .fail(&["annotation", "show", &id])
        .starts_with("There is no annotation"));
    let back = s.say(&["annotation", "put-back", &trash_of(&deleted)]);
    assert_eq!(
        back.lines().next().unwrap(),
        "Put back the green highlight on Gen 1:3."
    );
    assert_eq!(s.notes_say(|n| n.get(&id).unwrap()).words(), quoted);
    assert!(s
        .fail(&["annotation", "restyle", &id])
        .starts_with("Say the new style"));
}

#[test]
fn changed_words_says_all_match_or_lists_what_the_bible_no_longer_says() {
    let Some(s) = studio() else { return };
    assert_eq!(
        s.line("annotation changed-words"),
        "All annotations still match the Bible's words."
    );
    let quoted = s.words("GEN", 1, 3, 4, 7);
    let id = s.id_of(&s.line("annotation add Gen 1:3 --words 4-7 --style highlight:yellow"));
    assert_eq!(
        s.line("annotation changed-words"),
        "All annotations still match the Bible's words."
    );
    let file = fs::read_to_string(s.study().join("annotations/GEN.json")).unwrap();
    s.save(
        "annotations/GEN.json",
        &file.replace(&quoted, "Other words"),
    );
    let out = s.line("annotation changed-words");
    let lines = squashed(&out);
    assert_eq!(lines[0], "The Bible's words changed under 1 annotation:");
    assert_eq!(
        lines[1],
        format!("Gen 1:3, words 4–7 {id} kept “Other words”")
    );
}

#[test]
fn the_legend_lists_entries_in_order_with_quick_keys_and_unnamed_styles_after() {
    let Some(s) = studio() else { return };
    s.say(&[
        "legend",
        "add",
        "--style",
        "underline:blue:2",
        "--name",
        "Promise",
    ]);
    s.say(&[
        "legend",
        "add",
        "--style",
        "box:orange",
        "--name",
        "Warning",
    ]);
    s.line("legend change Promise --quick on --key Ctrl+1");
    s.line("annotation add Gen 1:1 --style Promise");
    s.line("annotation add Gen 1:2 --style Promise");
    s.line("annotation add Gen 1:2 --style Warning");
    s.line("annotation add Gen 1:3 --style highlight:yellow");
    s.line("annotation add Gen 1:4 --style highlight:yellow");
    let out = s.line("legend");
    let lines = squashed(&out);
    assert_eq!(
        lines[0],
        "1 Promise blue underline, 2 lines quick Ctrl+1 2 annotations"
    );
    assert_eq!(lines[1], "2 Warning orange box 1 annotation");
    assert_eq!(lines[2], "Unnamed yellow highlight 2 annotations");
    assert!(out.lines().next().unwrap().contains("quick  Ctrl+1"));
    assert!(out.lines().nth(2).unwrap().starts_with("   Unnamed"));
}

#[test]
fn a_new_color_asks_whether_the_annotations_change_too_or_only_the_entry() {
    let Some(s) = studio() else { return };
    s.say(&[
        "legend",
        "add",
        "--style",
        "underline:blue:2",
        "--name",
        "Promise",
    ]);
    s.say(&[
        "legend",
        "add",
        "--style",
        "box:orange",
        "--name",
        "Warning",
    ]);
    s.line("annotation add Gen 1:1 --style Promise");
    s.line("annotation add Gen 1:2 --style Warning");
    assert_eq!(
        s.fail(&["legend", "change", "Promise", "--color", "pink"]),
        "Annotations use this style. Say whether to recolor them too, or change the entry only."
    );
    assert_eq!(
        s.line("legend change Promise --color pink --everything"),
        "Changed Promise: pink underline, 2 lines. 1 annotation recolored."
    );
    assert_eq!(
        squashed(&s.line("annotation in Gen 1"))[1],
        "1:1 underline pink, 2 lines Promise"
    );
    assert_eq!(
        s.line("legend change Warning --color green --entry-only"),
        "Changed Warning: green box."
    );
    let rows = squashed(&s.line("legend"));
    assert_eq!(rows[1], "2 Warning green box 0 annotations");
    assert_eq!(rows[2], "Unnamed orange box 1 annotation");
    assert_eq!(
        s.fail(&[
            "legend",
            "change",
            "Warning",
            "--color",
            "blue",
            "--everything",
            "--entry-only"
        ]),
        "Say --everything or --entry-only, not both."
    );
    assert_eq!(
        s.fail(&["legend", "change", "Warning", "--everything"]),
        "Say what to change: the name, meaning, color, quick or key."
    );
}

#[test]
fn keys_quick_order_removal_and_uses_each_say_what_they_did() {
    let Some(s) = studio() else { return };
    s.say(&[
        "legend",
        "add",
        "--style",
        "underline:blue:2",
        "--name",
        "Promise",
    ]);
    s.say(&[
        "legend",
        "add",
        "--style",
        "box:orange",
        "--name",
        "Warning",
    ]);
    s.say(&[
        "legend",
        "add",
        "--style",
        "highlight:yellow",
        "--name",
        "Light",
        "--meaning",
        "What God makes",
    ]);
    s.line("legend change Promise --quick on --key Ctrl+1");
    assert_eq!(
        s.fail(&["legend", "change", "Light", "--key", "Ctrl+1"]),
        "Ctrl+1 is already used by “Promise”. Say to take it for this entry."
    );
    assert_eq!(
        s.line("legend change Light --key Ctrl+1 --take-key"),
        "Changed Light: yellow highlight, Ctrl+1."
    );
    assert_eq!(
        s.line("legend change Promise --quick off --key none"),
        "Changed Promise: blue underline, 2 lines."
    );
    assert_eq!(
        s.fail(&["legend", "change", "Promise", "--quick", "maybe"]),
        "--quick is on or off."
    );
    assert_eq!(
        s.line("legend move Warning --to 1"),
        "Moved Warning to position 1."
    );
    assert!(squashed(&s.line("legend"))[0].starts_with("1 Warning orange box"));
    assert!(s
        .fail(&["legend", "move", "Warning", "--to", "9"])
        .starts_with("The legend has 3 entries"));
    s.line("annotation add Gen 1:2 --style Warning");
    s.line("annotation add Gen 1:3 --style Warning");
    assert_eq!(s.line("legend remove Light"), "Removed Light.");
    let uses = squashed(&s.line("legend uses Warning"));
    assert_eq!(uses[0], "Warning: 2 annotations");
    assert!(uses[1].starts_with("Gen 1:2 box orange Warning a_"));
    assert_eq!(
        s.line("legend remove Warning"),
        "Removed Warning. Its 2 annotations stay, shown as Unnamed orange box."
    );
    assert!(s
        .fail(&["legend", "remove", "Warning"])
        .starts_with("There is no legend entry"));
}

#[test]
fn removing_an_entry_with_one_annotation_says_its_one_annotation_stays() {
    let Some(s) = studio() else { return };
    s.say(&[
        "legend",
        "add",
        "--style",
        "box:orange",
        "--name",
        "Warning",
    ]);
    s.line("annotation add Gen 1:2 --style Warning");
    assert_eq!(
        s.line("legend remove Warning"),
        "Removed Warning. Its 1 annotation stays, shown as Unnamed orange box."
    );
}

#[test]
fn json_gives_the_same_facts_for_programs_from_any_position() {
    let Some(s) = studio() else { return };
    let quoted = s.words("GEN", 1, 3, 4, 7);
    let out = s.say(&[
        "--json",
        "annotation",
        "add",
        "Gen",
        "1:3",
        "--words",
        "4-7",
        "--style",
        "highlight:yellow",
    ]);
    let v: Value = serde_json::from_str(&out).unwrap();
    let a = &v["annotation"];
    assert_eq!(a["kind"], "highlight");
    assert_eq!(a["color"], "yellow");
    assert_eq!(a["label"], "Unnamed yellow highlight");
    assert_eq!(a["words"], quoted.as_str());
    assert_eq!(a["at"]["from"]["word"], 4);
    assert_eq!(a["at"]["to"]["word"], 7);
    assert_eq!(a["at"]["text"], "Gen 1:3, words 4–7");
    assert!(a["id"].as_str().unwrap().starts_with("a_"));
    let listed: Value =
        serde_json::from_str(&s.say(&["annotation", "in", "Gen", "1", "--json"])).unwrap();
    assert_eq!(listed["count"], 1);
    assert_eq!(listed["annotations"][0]["id"], a["id"]);
    let legend: Value = serde_json::from_str(&s.say(&["legend", "--json"])).unwrap();
    assert_eq!(legend["rows"][0]["count"], 1);
    assert_eq!(legend["rows"][0]["position"], Value::Null);
    assert_eq!(legend["rows"][0]["entry"]["style"], "highlight:yellow");
    let id = a["id"].as_str().unwrap();
    let deleted: Value =
        serde_json::from_str(&s.say(&["annotation", "delete", id, "--json"])).unwrap();
    assert!(deleted["trash"].as_str().unwrap().len() > 5);
    assert!(s
        .fail(&["annotation", "show", id, "--json"])
        .starts_with("There is no annotation"));
}

#[test]
fn unknown_commands_and_options_are_plain_words_and_help_lists_the_commands() {
    let Some(s) = studio() else { return };
    assert!(s
        .say(&["help"])
        .contains("annotation add <ref> [--words A-B] --style"));
    assert!(s.say(&[]).contains("move-old-annotations --rehearse"));
    assert!(s
        .fail(&["xyzzy"])
        .starts_with("wb-next has no command “xyzzy”."));
    assert!(s
        .fail(&["annotation", "scribble"])
        .starts_with("There is no annotation command “scribble”."));
    assert!(s
        .fail(&["legend", "scribble"])
        .starts_with("There is no legend command “scribble”."));
    assert!(s
        .fail(&[
            "annotation",
            "add",
            "Gen",
            "1:1",
            "--style",
            "box:blue",
            "--loud"
        ])
        .starts_with("--loud is not an option of this command."));
    assert!(s
        .fail(&["legend", "change", "X", "--take-key", "now"])
        .contains("--take-key takes no value"));
    assert!(s
        .fail(&["annotation"])
        .starts_with("Say what to do with annotations"));
    assert!(s
        .fail(&["annotation", "add", "--style", "box:blue"])
        .starts_with("Say where"));
}

#[test]
fn without_a_study_folder_or_database_it_says_which_setting_to_make() {
    let Some(s) = studio() else { return };
    let ctx = |study: Option<PathBuf>, bible: Option<PathBuf>| Ctx {
        study,
        bible,
        now: SystemTime::now(),
    };
    let args = vec!["legend".to_string()];
    let no_study = run(&args, &ctx(None, Some(s.bible_path.clone())))
        .unwrap_err()
        .to_string();
    assert!(no_study.starts_with("There is no study folder to use. Set WB_STUDY_DIR"));
    let no_bible = run(&args, &ctx(Some(s.study()), None))
        .unwrap_err()
        .to_string();
    assert!(no_bible.starts_with("There is no Bible database to use. Set WB_BIBLE_DB"));
    let missing = run(
        &args,
        &ctx(Some(s.base.join("nowhere")), Some(s.bible_path.clone())),
    )
    .unwrap_err()
    .to_string();
    assert!(missing.starts_with("No study folder at"));
}

fn snapshot(dir: &std::path::Path) -> std::collections::BTreeMap<String, Vec<u8>> {
    let mut out = std::collections::BTreeMap::new();
    let mut todo = vec![dir.to_path_buf()];
    while let Some(next) = todo.pop() {
        for entry in fs::read_dir(&next).unwrap().flatten() {
            let path = entry.path();
            if path.is_dir() {
                todo.push(path);
            } else {
                let rel = path
                    .strip_prefix(dir)
                    .unwrap()
                    .to_string_lossy()
                    .replace('\\', "/");
                out.insert(rel, fs::read(&path).unwrap());
            }
        }
    }
    out
}

fn put(dir: &std::path::Path, rel: &str, value: &Value) {
    let file = dir.join(rel);
    fs::create_dir_all(file.parent().unwrap()).unwrap();
    fs::write(file, value.to_string()).unwrap();
}

fn old_here(s: &Studio, kept_words: &str) {
    let old_file = serde_json::json!({"marks": [
        {"id": "m_1", "kind": "underline", "color": "blue", "lines": 2, "at": "GEN.1:1.2-1:1.4", "created": "2026-12-01T00:00:00Z", "words": kept_words},
        {"id": "m_2", "kind": "arrow", "color": "pink", "at": "GEN.1:2", "to": "GEN.1:3", "created": "2026-12-02T00:00:00Z"}
    ]});
    put(&s.study(), "marks/GEN.json", &old_file);
    let highlights = serde_json::json!({"highlights": [
        {"id": "h_1", "anchor": "EXO.1:1", "color": "yellow", "created": "2026-11-01T00:00:00Z"}
    ]});
    put(&s.study(), "highlights/EXO.json", &highlights);
}

fn old_there(s: &Studio) -> PathBuf {
    let other = s.base.join("other");
    let old_file = serde_json::json!({"marks": [
        {"id": "h_9", "kind": "highlight", "color": "green", "at": "GEN.2:1", "created": "2026-11-02T00:00:00Z"},
        {"id": "m_1", "kind": "box", "color": "pink", "at": "GEN.2:2", "created": "2026-11-02T00:00:00Z"}
    ]});
    put(&other, "marks/GEN.json", &old_file);
    other
}

fn say_merging(s: &Studio, flag: &str, other: &std::path::Path) -> Result<String, String> {
    s.try_say(&[
        "move-old-annotations",
        flag,
        "--merge-from",
        other.to_str().unwrap(),
    ])
}

#[test]
fn a_rehearsal_reports_the_move_and_changes_nothing_in_either_folder() {
    let Some(s) = studio() else { return };
    old_here(&s, &s.words("GEN", 1, 1, 3, 5));
    let other = old_there(&s);
    let (here, there) = (snapshot(&s.study()), snapshot(&other));
    let out = say_merging(&s, "--rehearse", &other).unwrap();
    assert_eq!(
        out,
        "Rehearsed on a scratch copy. Nothing in your study folder changed.\n\
         Would move 3 from here and 1 from the other folder, across 2 books; 1 already there.\n\
         Changed words: none."
    );
    assert_eq!(snapshot(&s.study()), here);
    assert_eq!(snapshot(&other), there);
    let alone = s.say(&["move-old-annotations", "--rehearse"]);
    assert_eq!(
        alone.lines().nth(1).unwrap(),
        "Would move 3 from here, across 2 books."
    );
    let v: Value =
        serde_json::from_str(&s.say(&["move-old-annotations", "--rehearse", "--json"])).unwrap();
    assert_eq!(v["rehearsal"], true);
    assert_eq!(v["moved"], 3);
    assert_eq!(v["books"], 2);
    assert_eq!(v["backup"], Value::Null);
    assert_eq!(v["changed_words"].as_array().unwrap().len(), 0);
}

#[test]
fn a_run_backs_up_beside_the_folder_then_moves_and_says_so() {
    let Some(s) = studio() else { return };
    old_here(&s, &s.words("GEN", 1, 1, 3, 5));
    let other = old_there(&s);
    let out = say_merging(&s, "--run", &other).unwrap();
    let lines: Vec<&str> = out.lines().collect();
    let backups: Vec<_> = fs::read_dir(&s.base)
        .unwrap()
        .flatten()
        .filter(|e| e.file_name().to_string_lossy().starts_with("study-backup-"))
        .collect();
    assert_eq!(backups.len(), 1);
    let files = snapshot(&backups[0].path()).len() - 1;
    assert_eq!(
        lines[0],
        format!(
            "Backed up to {} ({files} files, hashes checked).",
            backups[0].path().display()
        )
    );
    assert_eq!(
        lines[1],
        "Moved 3 + 1 annotations across 2 books. The old files are in the Trash."
    );
    assert!(!s.study().join("marks/GEN.json").exists());
    assert_eq!(
        s.say(&["annotation", "show", "h_9"])
            .lines()
            .next()
            .unwrap(),
        "Highlighted Gen 2:1, green (Unnamed green highlight)"
    );
    assert_eq!(
        squashed(&s.line("annotation in Gen 1"))[0],
        "Genesis 1: 2 annotations"
    );
    assert_eq!(
        s.line("move-old-annotations --run"),
        "Nothing to move: there are no old annotation files here."
    );
}

#[test]
fn a_run_without_another_folder_counts_only_this_one_and_json_names_the_backup() {
    let Some(s) = studio() else { return };
    old_here(&s, &s.words("GEN", 1, 1, 3, 5));
    let v: Value =
        serde_json::from_str(&s.say(&["move-old-annotations", "--run", "--json"])).unwrap();
    assert_eq!(v["rehearsal"], false);
    assert_eq!(v["moved"], 3);
    assert_eq!(v["merged"], 0);
    assert!(v["backup"]["folder"]
        .as_str()
        .unwrap()
        .contains("study-backup-"));
    assert!(v["backup"]["files"].as_u64().unwrap() > 0);
    assert!(v["trash"].is_string());
}

#[test]
fn changed_words_stop_the_move_and_the_rehearsal_lists_them() {
    let Some(s) = studio() else { return };
    old_here(&s, "Other words");
    let out = s.say(&["move-old-annotations", "--rehearse"]);
    let lines: Vec<String> = squashed(&out);
    assert_eq!(lines[2], "Changed words: 1.");
    assert_eq!(lines[3], "Gen 1:1, words 3–5 m_1 kept “Other words”");
    assert!(s
        .fail(&["move-old-annotations", "--run"])
        .starts_with("Nothing was moved: 1 annotations do not match"));
    assert!(s.study().join("marks/GEN.json").is_file());
}

#[test]
fn the_move_wants_one_of_rehearse_or_run() {
    let Some(s) = studio() else { return };
    assert!(s
        .fail(&["move-old-annotations"])
        .starts_with("Say --rehearse to try the move"));
    assert!(s
        .fail(&["move-old-annotations", "--rehearse", "--run"])
        .starts_with("Say --rehearse to try the move"));
}

#[test]
fn the_built_program_prints_the_same_lines_and_fails_with_plain_words() {
    let Some(s) = studio() else { return };
    let exe = env!("CARGO_BIN_EXE_wb-next");
    let go = |args: &[&str]| {
        std::process::Command::new(exe)
            .args(args)
            .env("WB_STUDY_DIR", s.study())
            .env("WB_BIBLE_DB", &s.bible_path)
            .output()
            .unwrap()
    };
    let quoted = s.words("GEN", 1, 3, 4, 7);
    let added = go(&[
        "annotation",
        "add",
        "Gen",
        "1:3",
        "--words",
        "4-7",
        "--style",
        "highlight:yellow",
    ]);
    assert!(added.status.success());
    let text = String::from_utf8(added.stdout).unwrap();
    assert_eq!(
        text.lines().next().unwrap(),
        format!("Highlighted Gen 1:3, words 4–7, yellow (Unnamed yellow highlight): “{quoted}”")
    );
    let shown = go(&["annotation", "in", "Gen", "1"]);
    assert!(String::from_utf8(shown.stdout)
        .unwrap()
        .starts_with("Genesis 1: 1 annotation\n"));
    let bad = go(&[
        "annotation",
        "add",
        "Gen",
        "1:3",
        "--words",
        "0",
        "--style",
        "highlight:yellow",
    ]);
    assert!(!bad.status.success());
    assert!(bad.stdout.is_empty());
    let message = String::from_utf8(bad.stderr).unwrap();
    assert_eq!(
        message,
        "Words are counted from 1, the first word of the verse.\n"
    );
    let lonely = std::process::Command::new(exe)
        .args(["legend"])
        .env_remove("WB_STUDY_DIR")
        .output()
        .unwrap();
    assert!(!lonely.status.success());
    assert!(String::from_utf8(lonely.stderr)
        .unwrap()
        .contains("Set WB_STUDY_DIR"));
}

#[test]
fn a_real_looking_study_folder_is_refused_even_when_it_exists() {
    let home = PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join(new_id("home"));
    let real = home.join("github").join("bible-study-data");
    fs::create_dir_all(&real).unwrap();
    let out = std::process::Command::new(env!("CARGO_BIN_EXE_wb-next"))
        .args(["legend"])
        .env("USERPROFILE", &home)
        .env("HOME", &home)
        .env("WB_STUDY_DIR", &real)
        .env("WB_BIBLE_DB", home.join("none.db"))
        .env_remove("WB_ALLOW_REAL_STUDY")
        .output()
        .unwrap();
    let _ = fs::remove_dir_all(&home);
    assert!(!out.status.success());
    let message = String::from_utf8(out.stderr).unwrap();
    assert!(message.contains("is the person's real study folder; use a scratch copy"));
}

#[test]
fn another_folder_alone_is_moved_in_even_when_this_one_has_no_old_files() {
    let Some(s) = studio() else { return };
    let other = old_there(&s);
    let out = say_merging(&s, "--run", &other).unwrap();
    assert_eq!(
        out.lines().nth(1).unwrap(),
        "Moved 0 + 2 annotations across 1 book."
    );
    assert_eq!(
        squashed(&s.line("annotation in Gen 2"))[0],
        "Genesis 2: 2 annotations"
    );
}

#[test]
fn a_run_that_only_merges_does_not_say_the_old_files_went_to_the_trash() {
    let Some(s) = studio() else { return };
    let other = old_there(&s);
    let out = say_merging(&s, "--run", &other).unwrap();
    let lines: Vec<&str> = out.lines().collect();
    assert_eq!(lines[1], "Moved 0 + 2 annotations across 1 book.");
    assert!(!out.contains("Trash"), "{out}");
}
