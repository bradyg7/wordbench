use serde_json::{json, Map, Value};
use std::alloc::{GlobalAlloc, Layout, System};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::SystemTime;
use wb_core_next::annotation::Annotations;
use wb_core_next::bible::Bible;
use wb_core_next::reference::{book_by_code, Anchor, Reference};
use wb_core_next::study_folder::StudyFolder;
use wb_core_next::style::Style;

const FLOOR_BYTES: u64 = 16384;

struct Counting;

static LIVE: AtomicUsize = AtomicUsize::new(0);
static PEAK: AtomicUsize = AtomicUsize::new(0);

#[expect(
    clippy::undocumented_unsafe_blocks,
    reason = "every call is forwarded unchanged to System"
)]
unsafe impl GlobalAlloc for Counting {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        let p = System.alloc(layout);
        if !p.is_null() {
            let now = LIVE.fetch_add(layout.size(), Ordering::SeqCst) + layout.size();
            PEAK.fetch_max(now, Ordering::SeqCst);
        }
        p
    }

    unsafe fn dealloc(&self, p: *mut u8, layout: Layout) {
        System.dealloc(p, layout);
        LIVE.fetch_sub(layout.size(), Ordering::SeqCst);
    }

    unsafe fn realloc(&self, p: *mut u8, layout: Layout, new: usize) -> *mut u8 {
        let q = System.realloc(p, layout, new);
        if !q.is_null() {
            if new >= layout.size() {
                let now =
                    LIVE.fetch_add(new - layout.size(), Ordering::SeqCst) + new - layout.size();
                PEAK.fetch_max(now, Ordering::SeqCst);
            } else {
                LIVE.fetch_sub(layout.size() - new, Ordering::SeqCst);
            }
        }
        q
    }
}

#[global_allocator]
static ALLOCATOR: Counting = Counting;

fn peak_of<T>(operation: impl FnOnce() -> T) -> (usize, T) {
    let before = LIVE.load(Ordering::SeqCst);
    PEAK.store(before, Ordering::SeqCst);
    let out = operation();
    (PEAK.load(Ordering::SeqCst).saturating_sub(before), out)
}

fn record_path() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/peak-bytes.json")
}

fn database() -> Option<PathBuf> {
    let path = std::env::var_os("WB_BIBLE_DB").map(PathBuf::from)?;
    if path.is_file() {
        return Some(path);
    }
    assert!(
        std::env::var_os("WB_REQUIRE_DB").is_none(),
        "WB_REQUIRE_DB is set but there is no database at {}",
        path.display()
    );
    eprintln!("SKIPPED: no Bible database at {}", path.display());
    None
}

fn scratch_folder() -> PathBuf {
    let dir = std::env::temp_dir()
        .join("wb-core-next-peak")
        .join(format!("{}", std::process::id()))
        .join("study");
    std::fs::create_dir_all(&dir).unwrap();
    dir
}

#[test]
fn peak_bytes_of_the_core_operations_stay_within_their_record() {
    let Some(path) = database() else { return };
    let bible = Bible::open(&path).unwrap();
    let psalms = book_by_code("PSA").unwrap();
    let dir = scratch_folder();
    let folder = StudyFolder::open(&dir).unwrap();
    let annotations = Annotations::new(&folder, &bible);
    let highlight = Style::parse("highlight:yellow").unwrap();
    let underline = Style::parse("underline:blue").unwrap();
    for verse in 1..=176 {
        let at = Anchor::parse(&format!("PSA.119:{verse}")).unwrap();
        annotations
            .add(highlight.clone(), &at, None, SystemTime::now())
            .unwrap();
        annotations
            .add(underline.clone(), &at, None, SystemTime::now())
            .unwrap();
    }
    let passage = Reference::parse("Psa 119").unwrap();

    let mut measured: Vec<(&str, usize)> = Vec::new();
    let (bytes, chapter) = peak_of(|| bible.chapter(psalms, 119).unwrap());
    assert_eq!(chapter.verses.len(), 176);
    measured.push(("chapter_psalm119", bytes));
    drop(chapter);

    let (bytes, verses) = peak_of(|| bible.verses(&passage).unwrap());
    assert_eq!(verses.len(), 176);
    measured.push(("verses_psalm119", bytes));
    drop(verses);

    let (bytes, marks) = peak_of(|| annotations.in_passage(&passage).unwrap());
    assert_eq!(marks.len(), 352);
    measured.push(("annotations_psalm119", bytes));
    drop(marks);

    let (bytes, entry) = peak_of(|| bible.entry("H430").unwrap());
    assert!(entry.is_some());
    measured.push(("strongs_entry", bytes));

    let (bytes, count) = peak_of(|| bible.count("H430").unwrap());
    assert!(count.times > 0);
    measured.push(("strongs_count", bytes));

    std::fs::remove_dir_all(dir.parent().unwrap()).ok();

    for (name, bytes) in &measured {
        println!("peak {name}: {bytes} bytes");
    }
    settle(&measured);
}

fn exceeds(was: u64, now: u64) -> bool {
    now * 10 > was * 11 && now > was + FLOOR_BYTES
}

fn merged(
    record: &Map<String, Value>,
    measured: &[(&str, usize)],
    raised: &[String],
) -> Result<Map<String, Value>, Vec<String>> {
    let mut out = record.clone();
    let mut refused = Vec::new();
    for (name, bytes) in measured {
        let now = *bytes as u64;
        match record.get(*name).and_then(Value::as_u64) {
            None => {
                out.insert((*name).to_string(), json!(now));
            }
            Some(was) if now <= was => {
                out.insert((*name).to_string(), json!(now));
            }
            Some(_) if raised.iter().any(|r| r == name) => {
                out.insert((*name).to_string(), json!(now));
            }
            Some(was) if exceeds(was, now) => refused.push((*name).to_string()),
            Some(_) => {}
        }
    }
    if refused.is_empty() {
        Ok(out)
    } else {
        Err(refused)
    }
}

fn settle(measured: &[(&str, usize)]) {
    let path = record_path();
    if std::env::var_os("WB_WRITE_PEAKS").is_some() {
        let record = match std::fs::read_to_string(&path) {
            Ok(text) => match serde_json::from_str::<Value>(&text).unwrap() {
                Value::Object(map) => map,
                _ => Map::new(),
            },
            Err(_) => Map::new(),
        };
        let raised: Vec<String> = std::env::var("WB_RAISE")
            .unwrap_or_default()
            .split(',')
            .filter(|n| !n.is_empty())
            .map(str::to_string)
            .collect();
        let next = merged(&record, measured, &raised).unwrap_or_else(|refused| {
            panic!(
                "the record only goes down; refused to raise {}: name them in WB_RAISE to raise them. Nothing was written.",
                refused.join(", ")
            )
        });
        let text = serde_json::to_string_pretty(&Value::Object(next)).unwrap() + "\n";
        std::fs::write(&path, text).unwrap();
        println!("wrote {}", path.display());
        return;
    }
    let record: Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
    let mut over = Vec::new();
    for (name, bytes) in measured {
        let Some(was) = record[*name].as_u64() else {
            over.push(format!("{name}: no record, run with WB_WRITE_PEAKS=1"));
            continue;
        };
        let now = *bytes as u64;
        if exceeds(was, now) {
            over.push(format!(
                "{name}: {was} -> {now} bytes, more than 10% and {FLOOR_BYTES} bytes over"
            ));
        } else if now * 10 < was * 9 {
            println!("{name}: {was} -> {now} bytes, more than 10% under: lower the record with WB_WRITE_PEAKS=1");
        }
    }
    assert!(over.is_empty(), "{}", over.join("\n"));
}

#[test]
fn a_zero_record_and_a_run_of_100_bytes_pass() {
    assert!(!exceeds(0, 100));
}

#[test]
fn a_run_over_by_10_percent_and_the_floor_and_one_fails() {
    let was = 1_000_000;
    assert!(exceeds(was, was + was / 10 + FLOOR_BYTES + 1));
    assert!(!exceeds(was, was + was / 10));
    assert!(!exceeds(1000, 1000 + FLOOR_BYTES));
    assert!(exceeds(1000, 1000 + FLOOR_BYTES + 1));
}

fn record_of(pairs: &[(&str, u64)]) -> Map<String, Value> {
    pairs
        .iter()
        .map(|(k, v)| ((*k).to_string(), json!(v)))
        .collect()
}

#[test]
fn a_write_lowers_numbers_and_adds_new_ones() {
    let old = record_of(&[("a", 1_000_000), ("b", 500)]);
    let next = merged(&old, &[("a", 900_000), ("c", 7)], &[]).unwrap();
    assert_eq!(next, record_of(&[("a", 900_000), ("b", 500), ("c", 7)]));
}

#[test]
fn a_write_refuses_a_raise_and_names_it() {
    let old = record_of(&[("a", 1_000_000), ("b", 1_000_000)]);
    let refused = merged(&old, &[("a", 2_000_000), ("b", 10)], &[]).unwrap_err();
    assert_eq!(refused, vec!["a".to_string()]);
}

#[test]
fn a_raise_the_environment_names_goes_through() {
    let old = record_of(&[("a", 1_000_000), ("b", 1_000_000)]);
    let next = merged(
        &old,
        &[("a", 2_000_000), ("b", 1_000_001)],
        &["a".to_string()],
    )
    .unwrap();
    assert_eq!(next, record_of(&[("a", 2_000_000), ("b", 1_000_000)]));
}
