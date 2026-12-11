use crate::study_folder::{new_id, StudyFolder};
use std::fs;
use std::path::PathBuf;

pub(crate) struct Scratch(pub(crate) PathBuf);

impl Scratch {
    pub(crate) fn new() -> Scratch {
        let dir = std::env::temp_dir()
            .join("wb-core-next-tests")
            .join(new_id("folder"));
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
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}
