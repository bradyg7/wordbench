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

fn settle(measured: &[(&str, usize)]) {
    let path = record_path();
    if std::env::var_os("WB_WRITE_PEAKS").is_some() {
        let mut map = Map::new();
        for (name, bytes) in measured {
            map.insert((*name).to_string(), json!(bytes));
        }
        let text = serde_json::to_string_pretty(&Value::Object(map)).unwrap() + "\n";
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
        let (now, was) = (*bytes as u64, was);
        if now * 10 > was * 11 {
            over.push(format!("{name}: {was} -> {now} bytes, more than 10% over"));
        } else if now * 10 < was * 9 {
            println!("{name}: {was} -> {now} bytes, more than 10% under: lower the record with WB_WRITE_PEAKS=1");
        }
    }
    assert!(over.is_empty(), "{}", over.join("\n"));
}
