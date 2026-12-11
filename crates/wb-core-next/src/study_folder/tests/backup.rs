use super::scratch::{snapshot, Scratch};
use super::*;
use crate::study_folder::backup::{copy_whole, hash_of, verify};

fn filled(s: &Scratch) {
    s.put("notes/ROM/n_1.md", "first");
    s.put("annotations/GEN.json", "{}");
    s.put(".trash/items/trash_1/entry.json", "{}");
    s.put(".trash/items/trash_1/files/marks/GEN.json", "old");
}

#[test]
fn a_backup_copies_every_file_beside_the_folder_and_changes_nothing() {
    let s = Scratch::new();
    filled(&s);
    let before = snapshot(&s.0);
    let made = s.folder().backup(day(0)).unwrap();
    let name = format!("study-backup-{}", &stamp(day(0))[..10]);
    assert_eq!(made.folder(), s.0.parent().unwrap().join(&name));
    assert_eq!(made.files(), 4);
    assert_eq!(snapshot(made.folder()), before);
    assert_eq!(snapshot(&s.0), before);
    assert_eq!(s.beside(), ["study".to_string(), name]);
}

#[test]
fn a_backup_never_takes_a_name_that_is_taken() {
    let s = Scratch::new();
    filled(&s);
    let f = s.folder();
    let first = f.backup(day(0)).unwrap();
    let kept = snapshot(first.folder());
    s.put("notes/ROM/n_2.md", "later");
    let second = f.backup(day(0)).unwrap();
    let third = f.backup(day(0)).unwrap();
    let base = first.folder().to_string_lossy().into_owned();
    assert_eq!(second.folder().to_string_lossy(), format!("{base}-2"));
    assert_eq!(third.folder().to_string_lossy(), format!("{base}-3"));
    assert_eq!(snapshot(first.folder()), kept);
    assert_eq!(second.files(), 5);
}

#[test]
fn a_backup_leaves_out_the_lock_and_half_written_files() {
    let s = Scratch::new();
    filled(&s);
    s.put(".trash/.wb-writer.lock", "");
    s.put("notes/n_1.md.99.0.wbtmp", "half");
    let made = s.folder().backup(day(0)).unwrap();
    assert_eq!(made.files(), 4);
    assert!(!snapshot(made.folder()).contains_key("notes/n_1.md.99.0.wbtmp"));
}

#[test]
fn a_copy_that_differs_from_the_original_is_an_error_naming_the_file() {
    let s = Scratch::new();
    filled(&s);
    let to = s.0.parent().unwrap().join("copy");
    fs::create_dir_all(&to).unwrap();
    copy_whole(&s.0, &to, &super::super::backup::copy_file).unwrap();
    let hashes = vec![(
        "notes/ROM/n_1.md".to_string(),
        hash_of(&s.0.join("notes/ROM/n_1.md")).unwrap(),
    )];
    verify(&to, &hashes).unwrap();
    fs::write(to.join("notes/ROM/n_1.md"), "firsT").unwrap();
    let err = verify(&to, &hashes).unwrap_err();
    assert!(err.message().contains("notes/ROM/n_1.md"), "{err}");
    fs::remove_file(to.join("notes/ROM/n_1.md")).unwrap();
    assert!(verify(&to, &hashes).is_err());
}

#[test]
fn a_scratch_copy_holds_the_same_files_and_is_removed_when_dropped() {
    let s = Scratch::new();
    filled(&s);
    let copy = s.folder().scratch_copy().unwrap();
    let root = copy.folder().root().to_path_buf();
    assert_eq!(snapshot(&root), snapshot(&s.0));
    copy.folder().save("notes/ROM/n_1.md", "changed").unwrap();
    assert_eq!(
        s.folder().read("notes/ROM/n_1.md").unwrap().as_deref(),
        Some("first")
    );
    drop(copy);
    assert!(!root.exists());
}

fn spoil(from: &std::path::Path, to: &std::path::Path) -> std::io::Result<u64> {
    fs::write(to, "not the same")?;
    Ok(from.metadata()?.len())
}

#[test]
fn a_backup_that_does_not_match_stops_the_move_and_leaves_no_folder() {
    let s = Scratch::new();
    filled(&s);
    let err = s.folder().backup_with(day(0), &spoil).unwrap_err();
    assert!(err.message().contains("does not match"), "{err}");
    assert_eq!(s.beside(), ["study"]);
}

#[test]
fn a_scratch_copy_that_does_not_match_leaves_nothing_behind() {
    let s = Scratch::new();
    filled(&s);
    let seen = std::rc::Rc::new(std::cell::RefCell::new(None));
    let noted = seen.clone();
    let spoil_and_note = move |from: &std::path::Path, to: &std::path::Path| {
        *noted.borrow_mut() = Some(to.to_path_buf());
        spoil(from, to)
    };
    assert!(s.folder().scratch_copy_with(&spoil_and_note).is_err());
    let target = seen.borrow().clone().unwrap();
    let study = target.ancestors().find(|p| p.ends_with("study")).unwrap();
    assert!(!study.parent().unwrap().exists());
}
