use crate::study_folder::{new_id, StudyFolder};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

pub(crate) struct Scratch(pub(crate) PathBuf);

impl Scratch {
    pub(crate) fn new() -> Scratch {
        let base = std::env::temp_dir()
            .join("wb-core-next-tests")
            .join(new_id("folder"));
        let dir = base.join("study");
        fs::create_dir_all(&dir).unwrap();
        Scratch(dir)
    }

    pub(crate) fn folder(&self) -> StudyFolder {
        StudyFolder::open(&self.0).unwrap()
    }

    pub(crate) fn put(&self, rel: &str, text: &str) {
        let file = self.0.join(rel);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(file, text).unwrap();
    }

    #[cfg(windows)]
    pub(crate) fn hold(&self, rel: &str) -> fs::File {
        use std::os::windows::fs::OpenOptionsExt;
        fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .open(self.0.join(rel))
            .unwrap()
    }

    pub(crate) fn beside(&self) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(self.0.parent().unwrap())
            .unwrap()
            .flatten()
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        names
    }
}

pub(crate) fn snapshot(dir: &Path) -> BTreeMap<String, Vec<u8>> {
    let mut out = BTreeMap::new();
    let mut todo = vec![dir.to_path_buf()];
    while let Some(next) = todo.pop() {
        for entry in fs::read_dir(&next).unwrap().flatten() {
            let path = entry.path();
            if path.is_dir() {
                todo.push(path);
            } else {
                let rel = path.strip_prefix(dir).unwrap().to_string_lossy();
                out.insert(rel.replace('\\', "/"), fs::read(&path).unwrap());
            }
        }
    }
    out
}

impl Drop for Scratch {
    fn drop(&mut self) {
        if let Some(base) = self.0.parent() {
            let _ = fs::remove_dir_all(base);
        }
    }
}
