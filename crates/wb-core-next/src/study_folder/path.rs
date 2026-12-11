use crate::{Error, Result};
use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};

pub(super) fn inside(root: &Path, rel: &str) -> Result<PathBuf> {
    let refused = || {
        Error::new(format!(
            "{rel} is not a path inside the study folder, so nothing was read or saved."
        ))
    };
    let parts = Path::new(rel);
    if rel.contains(['\\', ':'])
        || parts
            .components()
            .any(|c| !matches!(c, Component::Normal(_)))
    {
        return Err(refused());
    }
    let mut full = root.to_path_buf();
    for part in parts.components() {
        full.push(part);
        match fs::symlink_metadata(&full) {
            Ok(meta) if is_link(&meta) => return Err(refused()),
            Ok(_) => {}
            Err(e) if e.kind() == io::ErrorKind::NotFound => break,
            Err(_) => return Err(refused()),
        }
    }
    Ok(root.join(parts))
}

pub(super) fn not_trash(rel: &str) -> Result<()> {
    if rel == ".trash" || rel.starts_with(".trash/") {
        return Err(Error::new(format!(
            "{rel} is in the Trash; it changes only by deleting, putting back or erasing."
        )));
    }
    Ok(())
}

/// A Windows junction is a link that `is_symlink` does not report.
fn is_link(meta: &fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const REPARSE_POINT: u32 = 0x400;
        if meta.file_attributes() & REPARSE_POINT != 0 {
            return true;
        }
    }
    meta.file_type().is_symlink()
}
