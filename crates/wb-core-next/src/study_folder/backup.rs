use super::{clock, lock, Day, StudyFolder, IN_PROGRESS};
use crate::{Error, Result};
use sha2::{Digest, Sha256};
use std::fmt::Write;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

const HASH_LIST: &str = "hashes.sha256";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Backup {
    folder: PathBuf,
    files: usize,
}

impl Backup {
    pub fn folder(&self) -> &Path {
        &self.folder
    }

    pub fn files(&self) -> usize {
        self.files
    }
}

pub struct ScratchCopy {
    folder: StudyFolder,
    base: PathBuf,
}

impl ScratchCopy {
    pub fn folder(&self) -> &StudyFolder {
        &self.folder
    }
}

impl Drop for ScratchCopy {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.base);
    }
}

impl StudyFolder {
    pub fn backup(&self, now: SystemTime) -> Result<Backup> {
        self.backup_with(now, &copy_file)
    }

    pub(super) fn backup_with(&self, now: SystemTime, copier: &Copier) -> Result<Backup> {
        let parent = self.root.parent().ok_or_else(|| {
            Error::new("The study folder has no folder beside it to keep a backup in.")
        })?;
        let day = Day::of(&clock::stamp(now));
        let mut n = 1;
        loop {
            let name = match n {
                1 => format!("study-backup-{day}"),
                _ => format!("study-backup-{day}-{n}"),
            };
            let folder = parent.join(name);
            match fs::create_dir(&folder) {
                Ok(()) => {
                    let copied = copy_whole(&self.root, &folder, copier)
                        .and_then(|hashes| write_hashes(&folder, &hashes));
                    return match copied {
                        Ok(files) => Ok(Backup { folder, files }),
                        Err(e) => {
                            let _ = fs::remove_dir_all(&folder);
                            Err(e)
                        }
                    };
                }
                Err(e) if e.kind() == io::ErrorKind::AlreadyExists => n += 1,
                Err(e) => return Err(not_backed_up(&e)),
            }
        }
    }

    pub fn scratch_copy(&self) -> Result<ScratchCopy> {
        self.scratch_copy_with(&copy_file)
    }

    pub(super) fn scratch_copy_with(&self, copier: &Copier) -> Result<ScratchCopy> {
        let base = std::env::temp_dir()
            .join("wb-core-next-rehearsals")
            .join(clock::new_id("copy"));
        let root = base.join("study");
        let made = fs::create_dir_all(&root)
            .map_err(|e| not_backed_up(&e))
            .and_then(|()| copy_whole(&self.root, &root, copier))
            .and_then(|_| StudyFolder::open(&root));
        match made {
            Ok(folder) => Ok(ScratchCopy { folder, base }),
            Err(e) => {
                let _ = fs::remove_dir_all(&base);
                Err(e)
            }
        }
    }
}

fn not_backed_up(e: &io::Error) -> Error {
    Error::new(format!("The study folder could not be copied ({e})."))
}

pub(super) type Copier = dyn Fn(&Path, &Path) -> io::Result<u64>;

fn copy_whole(from: &Path, to: &Path, copier: &Copier) -> Result<Vec<(String, String)>> {
    let mut rels = vec![];
    list_all(from, "", &mut rels).map_err(|e| not_backed_up(&e))?;
    let mut hashes = vec![];
    for rel in &rels {
        hashes.push((
            rel.clone(),
            hash_of(&from.join(rel)).map_err(|e| unreadable(rel, &e))?,
        ));
    }
    for rel in &rels {
        let target = to.join(rel);
        if let Some(dir) = target.parent() {
            fs::create_dir_all(dir).map_err(|e| not_backed_up(&e))?;
        }
        copier(&from.join(rel), &target).map_err(|e| not_backed_up(&e))?;
    }
    verify(to, &hashes)?;
    Ok(hashes)
}

fn verify(to: &Path, hashes: &[(String, String)]) -> Result<()> {
    for (rel, hash) in hashes {
        let same = hash_of(&to.join(rel)).is_ok_and(|copied| &copied == hash);
        if !same {
            return Err(Error::new(format!(
                "The copy of {rel} did not match the original; it was removed."
            )));
        }
    }
    Ok(())
}

fn write_hashes(folder: &Path, hashes: &[(String, String)]) -> Result<usize> {
    let mut sorted: Vec<&(String, String)> = hashes.iter().collect();
    sorted.sort_by(|a, b| a.0.cmp(&b.0));
    let mut list = String::new();
    for (rel, hash) in sorted {
        let _ = writeln!(list, "{hash}  {rel}");
    }
    fs::write(folder.join(HASH_LIST), list).map_err(|e| not_backed_up(&e))?;
    Ok(hashes.len())
}

fn unreadable(rel: &str, e: &io::Error) -> Error {
    Error::new(format!("{rel} could not be read to copy it ({e})."))
}

fn hash_of(file: &Path) -> io::Result<String> {
    let bytes = fs::read(file)?;
    Ok(hex(&Sha256::digest(bytes)))
}

fn hex(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        let _ = write!(out, "{b:02x}");
    }
    out
}

fn list_all(dir: &Path, rel: &str, out: &mut Vec<String>) -> io::Result<()> {
    let mut entries: Vec<_> = fs::read_dir(dir)?.collect::<io::Result<_>>()?;
    entries.sort_by_key(fs::DirEntry::file_name);
    for entry in entries {
        let name = entry.file_name().to_string_lossy().into_owned();
        let child = if rel.is_empty() {
            name.clone()
        } else {
            format!("{rel}/{name}")
        };
        let kind = entry.file_type()?;
        if kind.is_symlink() || name.ends_with(IN_PROGRESS) || child == lock::LOCK_FILE {
            continue;
        }
        if kind.is_dir() {
            list_all(&entry.path(), &child, out)?;
        } else {
            out.push(child);
        }
    }
    Ok(())
}

pub(super) fn copy_file(from: &Path, to: &Path) -> io::Result<u64> {
    fs::copy(from, to)
}
