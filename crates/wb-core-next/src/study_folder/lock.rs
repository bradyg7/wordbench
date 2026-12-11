use crate::{Error, Result};
use std::fs::{self, File, OpenOptions};
use std::path::Path;
use std::time::{Duration, Instant};

pub(super) const WAIT: Duration = Duration::from_secs(3);

/// The old core locks the same file, so the two never write at once.
const LOCK_FILE: &str = ".trash/.wb-writer.lock";

pub(super) struct Writer {
    _file: File,
}

pub(super) fn take(root: &Path, wait: Duration) -> Result<Writer> {
    let busy = || {
        Error::new(
            "The study folder is being changed by another window or `wb` command, so nothing was saved. Try again \
             when it finishes.",
        )
    };
    let file = root.join(LOCK_FILE);
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir).map_err(|_| busy())?;
    }
    let file = OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(file)
        .map_err(|_| busy())?;
    let started = Instant::now();
    loop {
        if file.try_lock().is_ok() {
            return Ok(Writer { _file: file });
        }
        if started.elapsed() >= wait {
            return Err(busy());
        }
        std::thread::sleep(Duration::from_millis(25));
    }
}
