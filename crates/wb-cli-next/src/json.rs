use crate::show::{anchor_text, short, Labels};
use serde::Serialize;
use wb_core_next::annotation::Annotation;
use wb_core_next::legend::{Entry, Row};
use wb_core_next::reference::{Anchor, Spot};
use wb_core_next::study_folder::Backup;
use wb_core_next::{Error, Result};

#[derive(Serialize)]
pub struct SpotJson {
    pub book: String,
    pub chapter: u32,
    pub verse: u32,
    pub word: Option<u32>,
}

#[derive(Serialize)]
pub struct AnchorJson {
    pub text: String,
    pub from: SpotJson,
    pub to: SpotJson,
}

#[derive(Serialize)]
pub struct AnnotationJson {
    pub id: String,
    pub kind: String,
    pub color: String,
    pub lines: Option<u8>,
    pub style: String,
    pub label: String,
    pub at: AnchorJson,
    pub to: Option<AnchorJson>,
    pub words: String,
    pub created: String,
    pub changed: Option<String>,
}

#[derive(Serialize)]
pub struct EntryJson {
    pub name: Option<String>,
    pub label: String,
    pub meaning: Option<String>,
    pub style: String,
    pub quick: bool,
    pub key: Option<String>,
}

#[derive(Serialize)]
pub struct RowJson {
    pub position: Option<usize>,
    pub entry: EntryJson,
    pub count: usize,
}

#[derive(Serialize)]
pub struct BackupJson {
    pub folder: String,
    pub files: usize,
}

#[derive(Serialize)]
pub struct AnnotationOut {
    pub annotation: AnnotationJson,
}

#[derive(Serialize)]
pub struct DeletedOut {
    pub annotation: AnnotationJson,
    pub trash: String,
}

#[derive(Serialize)]
pub struct ListOut {
    pub count: usize,
    pub annotations: Vec<AnnotationJson>,
}

#[derive(Serialize)]
pub struct HighlightOut {
    pub annotation: Option<AnnotationJson>,
    pub undo: String,
}

#[derive(Serialize)]
pub struct UndoneOut {
    pub undone: bool,
}

#[derive(Serialize)]
pub struct FilterJson {
    pub label: String,
}

#[derive(Serialize)]
pub struct MapStyleJson {
    pub style: String,
    pub label: String,
    pub count: usize,
    pub listed: bool,
}

#[derive(Serialize)]
pub struct CellStyleJson {
    pub style: String,
    pub count: usize,
}

#[derive(Serialize)]
pub struct CellJson {
    pub chapter: u32,
    pub count: usize,
    pub styles: Vec<CellStyleJson>,
}

#[derive(Serialize)]
pub struct MapBookJson {
    pub code: String,
    pub name: String,
    pub chapters: u32,
    pub cells: Vec<CellJson>,
}

#[derive(Serialize)]
pub struct MapOut {
    pub total: usize,
    pub chapters_with: usize,
    pub filter: Option<FilterJson>,
    pub styles: Vec<MapStyleJson>,
    pub books: Vec<MapBookJson>,
}

#[derive(Serialize)]
pub struct LegendOut {
    pub rows: Vec<RowJson>,
}

#[derive(Serialize)]
pub struct EntryOut {
    pub entry: EntryJson,
    pub restyled: usize,
}

#[derive(Serialize)]
pub struct EntriesOut {
    pub entries: Vec<EntryJson>,
}

#[derive(Serialize)]
pub struct RemovedOut {
    pub entry: EntryJson,
    pub still_used: usize,
}

#[derive(Serialize)]
pub struct MoveOut {
    pub rehearsal: bool,
    pub moved: usize,
    pub merged: usize,
    pub already_there: usize,
    pub books: usize,
    pub changed_words: Vec<AnnotationJson>,
    pub backup: Option<BackupJson>,
    pub trash: Option<String>,
}

fn spot(code: &str, s: Spot) -> SpotJson {
    SpotJson {
        book: code.to_string(),
        chapter: s.chapter,
        verse: s.verse,
        word: s.word.map(|w| w + 1),
    }
}

impl AnchorJson {
    pub fn of(anchor: &Anchor) -> Result<AnchorJson> {
        let (book, from, to) = anchor.ends()?;
        Ok(AnchorJson {
            text: anchor_text(anchor),
            from: spot(&short(book), from),
            to: spot(&short(book), to),
        })
    }
}

impl AnnotationJson {
    pub fn of(a: &Annotation, labels: &Labels) -> Result<AnnotationJson> {
        Ok(AnnotationJson {
            id: a.id().to_string(),
            kind: a.style().kind().name().to_string(),
            color: a.style().color().to_string(),
            lines: a.style().lines(),
            style: a.style().to_string(),
            label: labels.get(a.style()),
            at: AnchorJson::of(a.at())?,
            to: a.to().map(AnchorJson::of).transpose()?,
            words: a.words().to_string(),
            created: a.created().to_string(),
            changed: a.changed().map(str::to_string),
        })
    }

    pub fn all(list: &[Annotation], labels: &Labels) -> Result<Vec<AnnotationJson>> {
        list.iter().map(|a| AnnotationJson::of(a, labels)).collect()
    }
}

impl EntryJson {
    pub fn of(e: &Entry) -> EntryJson {
        EntryJson {
            name: e.name().map(str::to_string),
            label: e.label(),
            meaning: e.meaning().map(str::to_string),
            style: e.style().to_string(),
            quick: e.quick(),
            key: e.key().map(str::to_string),
        }
    }
}

impl RowJson {
    pub fn of(r: &Row) -> RowJson {
        RowJson {
            position: r.position(),
            entry: EntryJson::of(r.entry()),
            count: r.count(),
        }
    }
}

impl BackupJson {
    pub fn of(b: &Backup) -> BackupJson {
        BackupJson {
            folder: b.folder().display().to_string(),
            files: b.files(),
        }
    }
}

pub fn render<T: Serialize>(value: &T) -> Result<String> {
    serde_json::to_string_pretty(value).map_err(|e| Error::new(e.to_string()))
}
