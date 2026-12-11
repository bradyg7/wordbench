use super::*;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

struct Scratch(PathBuf);

impl Scratch {
    fn new() -> Scratch {
        let dir = std::env::temp_dir()
            .join("wb-core-next-tests")
            .join(new_id("folder"));
        fs::create_dir_all(&dir).unwrap();
        Scratch(dir)
    }
    fn folder(&self) -> StudyFolder {
        StudyFolder::open(&self.0).unwrap()
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn day(n: u64) -> SystemTime {
    UNIX_EPOCH + Duration::from_secs(1_800_000_000 + n * clock::DAY)
}

#[test]
fn a_save_reads_back_whole_and_makes_its_folders() {
    let s = Scratch::new();
    let f = s.folder();
    f.save("notes/ROM/n_1.md", "first").unwrap();
    f.save("notes/ROM/n_1.md", "second").unwrap();
    assert_eq!(
        f.read("notes/ROM/n_1.md").unwrap().as_deref(),
        Some("second")
    );
}

#[test]
fn a_save_cut_off_halfway_leaves_the_old_file_whole() {
    let s = Scratch::new();
    let f = s.folder();
    f.save("notes/n_1.md", "what the person wrote").unwrap();
    fs::write(s.0.join("notes/n_1.md.999.0.wbtmp"), "half of a new ver").unwrap();
    assert_eq!(
        f.read("notes/n_1.md").unwrap().as_deref(),
        Some("what the person wrote")
    );
    assert_eq!(f.list("notes", ".md", false).unwrap(), ["notes/n_1.md"]);
}

#[test]
fn a_failed_save_leaves_nothing_behind() {
    let s = Scratch::new();
    let f = s.folder();
    fs::create_dir_all(s.0.join("notes/n_1.md")).unwrap();
    assert!(f.save("notes/n_1.md", "text").is_err());
    let left: Vec<_> = fs::read_dir(s.0.join("notes"))
        .unwrap()
        .flatten()
        .map(|e| e.file_name())
        .collect();
    assert_eq!(left, ["n_1.md"]);
}

#[test]
fn missing_is_none_but_unreadable_is_an_error() {
    let s = Scratch::new();
    let f = s.folder();
    assert_eq!(f.read("notes/none.md").unwrap(), None);
    fs::create_dir_all(s.0.join("marks")).unwrap();
    fs::write(s.0.join("marks/ROM.json"), [0xff, 0xfe, 0x00]).unwrap();
    assert!(f.read("marks/ROM.json").is_err());
    fs::create_dir_all(s.0.join("marks/GEN.json")).unwrap();
    assert!(f.read("marks/GEN.json").is_err());
}

#[test]
fn paths_never_leave_the_folder_or_touch_the_trash() {
    let s = Scratch::new();
    let f = s.folder();
    for bad in [
        "../x.md",
        "/x.md",
        "C:/x.md",
        "notes\\x.md",
        "notes/../../x.md",
        ".trash/x.md",
    ] {
        assert!(f.save(bad, "text").is_err(), "{bad} was saved");
    }
}

#[test]
fn lines_are_only_added() {
    let s = Scratch::new();
    let f = s.folder();
    f.add_line("history/day.jsonl", "one").unwrap();
    f.add_line("history/day.jsonl", "two").unwrap();
    assert!(f.add_line("history/day.jsonl", "three\nfour").is_err());
    assert_eq!(
        f.read("history/day.jsonl").unwrap().as_deref(),
        Some("one\ntwo\n")
    );
}

#[test]
fn listing_is_sorted_and_skips_the_apps_own_files() {
    let s = Scratch::new();
    let f = s.folder();
    for rel in ["notes/b.md", "notes/a.md", "notes/ROM/c.md", "notes/x.json"] {
        f.save(rel, "").unwrap();
    }
    f.trash(&["notes/x.json"], day(0)).unwrap();
    assert_eq!(
        f.list("notes", ".md", false).unwrap(),
        ["notes/a.md", "notes/b.md"]
    );
    assert_eq!(
        f.list("notes", ".md", true).unwrap(),
        ["notes/ROM/c.md", "notes/a.md", "notes/b.md"]
    );
    assert_eq!(f.list("", ".md", true).unwrap().len(), 3);
}

#[test]
fn a_stamp_changes_when_the_file_does() {
    let s = Scratch::new();
    let f = s.folder();
    f.save("a.md", "one").unwrap();
    let before = f.stamp("a.md");
    f.save("a.md", "longer").unwrap();
    assert_ne!(before, f.stamp("a.md"));
    assert_eq!(f.stamp("none.md"), None);
}

#[test]
fn one_writer_at_a_time() {
    let s = Scratch::new();
    let f = s.folder();
    let held = lock::take(&s.0, Duration::ZERO).unwrap();
    assert!(lock::take(&s.0, Duration::ZERO).is_err());
    drop(held);
    f.save("a.md", "now it can").unwrap();
}

#[test]
fn the_real_study_folder_is_refused() {
    let s = Scratch::new();
    let real = [s.0.clone()];
    assert!(guard::refuse_real(&s.0, &real, false).is_err());
    assert!(guard::refuse_real(&s.0.join("notes"), &real, false).is_err());
    assert!(guard::refuse_real(&s.0, &real, true).is_ok());
    assert!(guard::refuse_real(&std::env::temp_dir(), &real, false).is_ok());
}

#[test]
fn a_deletion_goes_to_the_trash_and_comes_back_together() {
    let s = Scratch::new();
    let f = s.folder();
    f.save("notes/n_1.md", "page").unwrap();
    f.save("notes/n_2.md", "its child").unwrap();
    let id = f.trash(&["notes/n_1.md", "notes/n_2.md"], day(0)).unwrap();
    assert_eq!(f.read("notes/n_1.md").unwrap(), None);
    let trashed = f.trashed().unwrap();
    assert_eq!(trashed[0].from, ["notes/n_1.md", "notes/n_2.md"]);
    assert_eq!(f.put_back(&id).unwrap().len(), 2);
    assert_eq!(
        f.read("notes/n_2.md").unwrap().as_deref(),
        Some("its child")
    );
    assert!(f.trashed().unwrap().is_empty());
}

#[test]
fn putting_back_never_writes_over_what_is_there() {
    let s = Scratch::new();
    let f = s.folder();
    f.save("notes/n_1.md", "old").unwrap();
    let id = f.trash(&["notes/n_1.md"], day(0)).unwrap();
    f.save("notes/n_1.md", "written since").unwrap();
    assert!(f.put_back(&id).is_err());
    assert_eq!(
        f.read("notes/n_1.md").unwrap().as_deref(),
        Some("written since")
    );
}

#[test]
fn the_trash_keeps_thirty_days() {
    let s = Scratch::new();
    let f = s.folder();
    f.save("notes/n_1.md", "page").unwrap();
    f.trash(&["notes/n_1.md"], day(0)).unwrap();
    assert!(f.empty_trash(day(29)).unwrap().is_empty());
    assert_eq!(f.empty_trash(day(30)).unwrap().len(), 1);
    assert!(f.trashed().unwrap().is_empty());
}

#[test]
fn old_trash_files_keep_their_old_promises() {
    let s = Scratch::new();
    let f = s.folder();
    fs::create_dir_all(s.0.join(".trash")).unwrap();
    for name in [
        "20200101-120000-n_old.md",
        "20200101-120000-plan-my-plan.json",
        "20200101-120000-2020-01-01.md",
    ] {
        fs::write(s.0.join(".trash").join(name), "kept").unwrap();
    }
    let erased = f.empty_trash(SystemTime::now()).unwrap();
    assert_eq!(
        erased,
        ["20200101-120000-2020-01-01.md", "20200101-120000-n_old.md"]
    );
    assert!(f.erase("20200101-120000-plan-my-plan.json").is_err());
    assert_eq!(
        f.trashed().unwrap()[0].id,
        "20200101-120000-plan-my-plan.json"
    );
}

#[test]
fn an_old_trash_file_goes_back_where_its_module_says() {
    let s = Scratch::new();
    let f = s.folder();
    fs::create_dir_all(s.0.join(".trash")).unwrap();
    fs::write(s.0.join(".trash/20200101-120000-n_old.md"), "kept").unwrap();
    assert!(f.put_back("20200101-120000-n_old.md").is_err());
    f.put_back_old("20200101-120000-n_old.md", "notes/ROM/n_old.md")
        .unwrap();
    assert_eq!(
        f.read("notes/ROM/n_old.md").unwrap().as_deref(),
        Some("kept")
    );
}

#[test]
fn old_trash_names_read_as_utc() {
    assert_eq!(
        clock::from_trash_name("19700102-000001-x"),
        Some(clock::DAY + 1)
    );
    assert_eq!(
        clock::from_trash_name("20240229-235959-x"),
        Some(1_709_251_199)
    );
    assert_eq!(clock::from_trash_name("20230229-000000-x"), None);
    assert!(clock::is_day("2024-02-29") && !clock::is_day("2023-02-29"));
}

#[test]
fn ids_never_repeat() {
    let ids: std::collections::HashSet<_> = (0..1000).map(|_| new_id("n")).collect();
    assert_eq!(ids.len(), 1000);
    assert!(ids
        .iter()
        .all(|id| id.starts_with("n_") && id.len() == "n_20260101000000_0000abcdabcd".len()));
}
