mod backup;
mod clock;
mod day;
mod guard;
mod lock;
mod path;
mod trash;

#[cfg(test)]
pub(crate) mod tests;

pub use backup::{Backup, ScratchCopy};
pub use clock::{new_id, stamp};
pub use day::Day;
pub use trash::{Trashed, TRASH_DAYS};

use crate::{Error, Result};
use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

const IN_PROGRESS: &str = ".wbtmp";

pub struct StudyFolder {
    root: PathBuf,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Stamp {
    modified_ns: u128,
    len: u64,
}

impl StudyFolder {
    pub fn open(root: &Path) -> Result<StudyFolder> {
        guard::check(root)?;
        Ok(StudyFolder {
            root: root.to_path_buf(),
        })
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn read(&self, rel: &str) -> Result<Option<String>> {
        let file = path::inside(&self.root, rel)?;
        match fs::read(&file) {
            Ok(bytes) => String::from_utf8(bytes)
                .map(Some)
                .map_err(|_| unreadable(rel)),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
            Err(_) => Err(unreadable(rel)),
        }
    }

    pub fn save(&self, rel: &str, text: &str) -> Result<()> {
        path::not_trash(rel)?;
        let file = path::inside(&self.root, rel)?;
        let _writer = lock::take(&self.root, lock::WAIT)?;
        write_whole(&file, text).map_err(|e| not_saved(rel, &e))
    }

    pub fn add_line(&self, rel: &str, line: &str) -> Result<()> {
        path::not_trash(rel)?;
        if line.contains('\n') {
            return Err(Error::new(format!(
                "A line added to {rel} held a line break, so nothing was saved."
            )));
        }
        let file = path::inside(&self.root, rel)?;
        let _writer = lock::take(&self.root, lock::WAIT)?;
        append(&file, line).map_err(|e| not_saved(rel, &e))
    }

    pub fn list(&self, dir: &str, ending: &str, deep: bool) -> Result<Vec<String>> {
        let start = path::inside(&self.root, dir)?;
        let mut out = vec![];
        walk(&start, dir.trim_end_matches('/'), ending, deep, &mut out);
        Ok(out)
    }

    pub fn stamp(&self, rel: &str) -> Option<Stamp> {
        let meta = fs::metadata(path::inside(&self.root, rel).ok()?).ok()?;
        let modified_ns = meta
            .modified()
            .ok()?
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |d| d.as_nanos());
        Some(Stamp {
            modified_ns,
            len: meta.len(),
        })
    }
}

fn unreadable(rel: &str) -> Error {
    Error::new(format!(
        "The file {rel} cannot be read, so nothing was saved and the file is as it was. If your study folder is still \
         syncing, wait for it to finish; if not, repair the file or move it out of the folder."
    ))
}

fn not_saved(rel: &str, e: &io::Error) -> Error {
    Error::new(format!(
        "{rel} could not be saved ({e}), so it is as it was."
    ))
}

fn write_whole(file: &Path, text: &str) -> io::Result<()> {
    static SAVES: AtomicU64 = AtomicU64::new(0);
    let dir = file.parent().ok_or(io::ErrorKind::InvalidInput)?;
    let name = file.file_name().ok_or(io::ErrorKind::InvalidInput)?;
    fs::create_dir_all(dir)?;
    let temp = dir.join(format!(
        "{}.{}.{}{IN_PROGRESS}",
        name.to_string_lossy(),
        std::process::id(),
        SAVES.fetch_add(1, Ordering::Relaxed)
    ));
    let written = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&temp)
        .and_then(|mut f| {
            f.write_all(text.as_bytes())?;
            f.sync_all()
        })
        .and_then(|()| fs::rename(&temp, file));
    if written.is_err() {
        let _ = fs::remove_file(&temp);
    }
    written?;
    sync_dir(dir)
}

fn append(file: &Path, line: &str) -> io::Result<()> {
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir)?;
    }
    let mut f = OpenOptions::new().create(true).append(true).open(file)?;
    f.write_all(format!("{line}\n").as_bytes())?;
    f.sync_all()
}

#[cfg(unix)]
fn sync_dir(dir: &Path) -> io::Result<()> {
    fs::File::open(dir)?.sync_all()
}

#[cfg(not(unix))]
#[expect(
    clippy::unnecessary_wraps,
    reason = "one signature on every platform; only unix has a directory to sync"
)]
fn sync_dir(_dir: &Path) -> io::Result<()> {
    Ok(())
}

fn walk(dir: &Path, rel: &str, ending: &str, deep: bool, out: &mut Vec<String>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let mut entries: Vec<_> = entries.flatten().collect();
    entries.sort_by_key(fs::DirEntry::file_name);
    for entry in entries {
        let name = entry.file_name().to_string_lossy().into_owned();
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        if name.starts_with('.') || name.ends_with(IN_PROGRESS) || kind.is_symlink() {
            continue;
        }
        let child = if rel.is_empty() {
            name.clone()
        } else {
            format!("{rel}/{name}")
        };
        if kind.is_dir() {
            if deep {
                walk(&entry.path(), &child, ending, deep, out);
            }
        } else if name.ends_with(ending) {
            out.push(child);
        }
    }
}
