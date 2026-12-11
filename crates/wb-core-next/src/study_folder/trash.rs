use super::{clock, lock, path, sync_dir, StudyFolder};
use crate::{Error, Result};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::time::SystemTime;

pub const TRASH_DAYS: u64 = 30;

const ENTRIES: &str = ".trash/items";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Trashed {
    pub id: String,
    pub deleted_at: Option<u64>,
    pub from: Vec<String>,
    pub erased_in_time: bool,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Entry {
    deleted_at: u64,
    files: Vec<String>,
}

impl StudyFolder {
    pub fn trash(&self, rels: &[&str], now: SystemTime) -> Result<String> {
        if rels.is_empty() {
            return Err(Error::new("Nothing was named to delete."));
        }
        let mut from = vec![];
        for rel in rels {
            path::not_trash(rel)?;
            let file = path::inside(&self.root, rel)?;
            if !file.is_file() {
                return Err(Error::new(format!(
                    "{rel} is not there, so nothing was deleted."
                )));
            }
            from.push((rel.to_string(), file));
        }
        let _writer = lock::take(&self.root, lock::WAIT)?;
        let id = clock::new_id("trash");
        let entry = Entry {
            deleted_at: clock::secs(now),
            files: from.iter().map(|(rel, _)| rel.clone()).collect(),
        };
        let text = serde_json::to_string_pretty(&entry).map_err(|e| Error::new(e.to_string()))?;
        let dir = path::inside(&self.root, &format!("{ENTRIES}/{id}"))?;
        super::write_whole(&dir.join("entry.json"), &text)
            .map_err(|e| super::not_saved(rels[0], &e))?;
        let mut moved = vec![];
        for (rel, file) in &from {
            let to = dir.join("files").join(rel);
            let done = to
                .parent()
                .map_or(Ok(()), fs::create_dir_all)
                .and_then(|()| fs::rename(file, &to));
            if let Err(e) = done {
                for (back_from, back_to) in moved.iter().rev() {
                    let _ = fs::rename(back_from, back_to);
                }
                let _ = fs::remove_dir_all(&dir);
                return Err(Error::new(format!(
                    "{rel} could not be deleted ({e}), so nothing was."
                )));
            }
            moved.push((to, file.clone()));
        }
        sync_dir(&dir).map_err(|e| Error::new(e.to_string()))?;
        Ok(id)
    }

    pub fn trashed(&self) -> Result<Vec<Trashed>> {
        let mut out = vec![];
        if let Ok(dirs) = fs::read_dir(self.root.join(ENTRIES)) {
            for dir in dirs.flatten() {
                let id = dir.file_name().to_string_lossy().into_owned();
                if !is_entry_id(&id) {
                    continue;
                }
                match self.entry(&id) {
                    Ok(entry) => out.push(Trashed {
                        id,
                        deleted_at: Some(entry.deleted_at),
                        from: entry.files,
                        erased_in_time: true,
                    }),
                    Err(_) => out.push(Trashed {
                        id,
                        deleted_at: None,
                        from: vec![],
                        erased_in_time: false,
                    }),
                }
            }
        }
        if let Ok(files) = fs::read_dir(self.root.join(".trash")) {
            for file in files.flatten() {
                let name = file.file_name().to_string_lossy().into_owned();
                let (Some(at), Ok(true)) = (
                    clock::from_trash_name(&name),
                    file.file_type().map(|t| t.is_file()),
                ) else {
                    continue;
                };
                out.push(Trashed {
                    erased_in_time: old_kind_erased(&name),
                    id: name,
                    deleted_at: Some(at),
                    from: vec![],
                });
            }
        }
        out.sort_by(|a, b| {
            b.deleted_at
                .cmp(&a.deleted_at)
                .then_with(|| b.id.cmp(&a.id))
        });
        Ok(out)
    }

    pub fn put_back(&self, id: &str) -> Result<Vec<String>> {
        if !is_entry_id(id) {
            return Err(Error::new(format!(
                "{id} is an older deletion; the part of the app that made it says where it goes back."
            )));
        }
        let _writer = lock::take(&self.root, lock::WAIT)?;
        let entry = self.entry(id)?;
        let dir = path::inside(&self.root, &format!("{ENTRIES}/{id}"))?;
        let mut moves = vec![];
        for rel in &entry.files {
            let held = dir.join("files").join(rel);
            if !held.is_file() {
                continue;
            }
            let to = path::inside(&self.root, rel)?;
            if to.exists() {
                return Err(Error::new(format!(
                    "{rel} is already there, so nothing was put back."
                )));
            }
            moves.push((held, to));
        }
        for (held, to) in &moves {
            if let Some(parent) = to.parent() {
                fs::create_dir_all(parent).map_err(|e| Error::new(e.to_string()))?;
            }
            fs::rename(held, to)
                .map_err(|e| Error::new(format!("A file could not be put back ({e}).")))?;
        }
        fs::remove_dir_all(&dir).map_err(|e| Error::new(e.to_string()))?;
        Ok(entry.files)
    }

    pub fn held(&self, id: &str) -> Result<Vec<(String, String)>> {
        let read = |file: std::path::PathBuf, rel: String| {
            fs::read(&file)
                .ok()
                .and_then(|bytes| String::from_utf8(bytes).ok())
                .map(|text| (rel.clone(), text))
                .ok_or_else(|| super::unreadable(&rel))
        };
        if !is_entry_id(id) {
            return Ok(vec![read(self.old_file(id)?, id.to_string())?]);
        }
        let entry = self.entry(id)?;
        let dir = path::inside(&self.root, &format!("{ENTRIES}/{id}/files"))?;
        entry
            .files
            .into_iter()
            .filter(|rel| dir.join(rel).is_file())
            .map(|rel| read(dir.join(&rel), rel))
            .collect()
    }

    pub fn put_back_old(&self, name: &str, to_rel: &str) -> Result<()> {
        path::not_trash(to_rel)?;
        let held = self.old_file(name)?;
        let to = path::inside(&self.root, to_rel)?;
        let _writer = lock::take(&self.root, lock::WAIT)?;
        if to.exists() {
            return Err(Error::new(format!(
                "{to_rel} is already there, so nothing was put back."
            )));
        }
        if let Some(parent) = to.parent() {
            fs::create_dir_all(parent).map_err(|e| Error::new(e.to_string()))?;
        }
        fs::rename(held, to).map_err(|e| Error::new(format!("{name} could not be put back ({e}).")))
    }

    pub fn erase(&self, id: &str) -> Result<()> {
        let _writer = lock::take(&self.root, lock::WAIT)?;
        if is_entry_id(id) {
            let dir = path::inside(&self.root, &format!("{ENTRIES}/{id}"))?;
            if !dir.is_dir() {
                return Err(Error::new(format!("{id} is not in the Trash.")));
            }
            return fs::remove_dir_all(dir)
                .map_err(|e| Error::new(format!("{id} could not be erased ({e}).")));
        }
        if !old_kind_erased(id) {
            return Err(Error::new(format!(
                "{id} is kept in the Trash; it is never erased."
            )));
        }
        fs::remove_file(self.old_file(id)?)
            .map_err(|e| Error::new(format!("{id} could not be erased ({e}).")))
    }

    pub fn empty_trash(&self, now: SystemTime) -> Result<Vec<String>> {
        let due = clock::secs(now).saturating_sub(TRASH_DAYS * clock::DAY);
        let mut erased = vec![];
        for item in self.trashed()? {
            if item.erased_in_time && item.deleted_at.is_some_and(|at| at <= due) {
                self.erase(&item.id)?;
                erased.push(item.id);
            }
        }
        erased.sort();
        Ok(erased)
    }

    fn entry(&self, id: &str) -> Result<Entry> {
        let text = self
            .read(&format!("{ENTRIES}/{id}/entry.json"))?
            .ok_or_else(|| Error::new(format!("{id} is not in the Trash.")))?;
        serde_json::from_str(&text)
            .map_err(|_| super::unreadable(&format!("{ENTRIES}/{id}/entry.json")))
    }

    fn old_file(&self, name: &str) -> Result<std::path::PathBuf> {
        let file = path::inside(&self.root, &format!(".trash/{name}"))?;
        if name.contains('/') || clock::from_trash_name(name).is_none() || !file.is_file() {
            return Err(Error::new(format!("{name} is not in the Trash.")));
        }
        Ok(file)
    }
}

fn is_entry_id(id: &str) -> bool {
    id.starts_with("trash_") && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_')
}

fn old_kind_erased(name: &str) -> bool {
    let rest = name.get(16..).unwrap_or("");
    let page = rest.strip_suffix(".md");
    page.is_some_and(|stem| {
        stem.starts_with("n_")
            || stem.starts_with("q_")
            || stem.starts_with("m_")
            || clock::is_day(stem)
    }) || (Path::new(rest)
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
        && (rest.starts_with("m_") || rest.starts_with("h_")))
}
