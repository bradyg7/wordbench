use crate::{Error, Result};
use serde::Deserialize;
use std::fs;
use std::path::{Path, PathBuf};

pub(super) fn check(root: &Path) -> Result<()> {
    if !root.is_dir() {
        return Err(Error::new(format!(
            "No study folder at {} (make a scratch copy with scripts/scratch-study.ps1, or set WB_STUDY_DIR)",
            root.display()
        )));
    }
    let allowed =
        cfg!(feature = "installed") || std::env::var("WB_ALLOW_REAL_STUDY").as_deref() == Ok("1");
    refuse_real(root, &real_folders(), allowed)
}

pub(super) fn refuse_real(root: &Path, real: &[PathBuf], allowed: bool) -> Result<()> {
    if allowed {
        return Ok(());
    }
    let here = comparable(root);
    match real.iter().find(|r| here.starts_with(comparable(r))) {
        Some(r) if here == comparable(r) => Err(Error::new(format!(
            "{} is the person's real study folder; use a scratch copy (scripts/scratch-study.ps1)",
            root.display()
        ))),
        Some(r) => Err(Error::new(format!(
            "{} is inside the person's real study folder {}; use a scratch copy (scripts/scratch-study.ps1)",
            root.display(),
            r.display()
        ))),
        None => Ok(()),
    }
}

fn real_folders() -> Vec<PathBuf> {
    let home = std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
        .unwrap_or_default();
    let mut real = vec![
        home.join("github").join("bible-study-data"),
        home.join("Documents").join("wordbench-study-data"),
    ];
    real.extend(chosen_in_installed_app());
    // A scratch copy in the temp folder is never real work, even when the installed app points at it.
    let temp = comparable(&std::env::temp_dir());
    real.retain(|r| !comparable(r).starts_with(&temp));
    real
}

#[derive(Deserialize)]
struct InstalledSettings {
    study_dir: Option<String>,
}

fn chosen_in_installed_app() -> Option<PathBuf> {
    let file = installed_app_dir()?.join("settings.json");
    let settings: InstalledSettings = serde_json::from_str(&fs::read_to_string(file).ok()?).ok()?;
    let dir = settings.study_dir?.trim().to_string();
    (!dir.is_empty()).then(|| PathBuf::from(dir))
}

fn installed_app_dir() -> Option<PathBuf> {
    if cfg!(windows) {
        std::env::var_os("APPDATA").map(|base| PathBuf::from(base).join("Bible Workbench"))
    } else if cfg!(target_os = "macos") {
        std::env::var_os("HOME").map(|home| {
            PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("Bible Workbench")
        })
    } else {
        std::env::var_os("XDG_CONFIG_HOME")
            .map(|base| PathBuf::from(base).join("bible-workbench"))
            .or_else(|| {
                std::env::var_os("HOME")
                    .map(|home| PathBuf::from(home).join(".config").join("bible-workbench"))
            })
    }
}

/// Windows names ignore case, and a folder not made yet is resolved through the nearest one that exists.
fn comparable(p: &Path) -> PathBuf {
    let mut existing = p;
    let mut rest = vec![];
    let resolved = loop {
        if let Ok(found) = fs::canonicalize(existing) {
            break rest
                .iter()
                .rev()
                .fold(found, |path: PathBuf, part| path.join(part));
        }
        match (existing.parent(), existing.file_name()) {
            (Some(parent), Some(part)) => {
                rest.push(part);
                existing = parent;
            }
            _ => break p.to_path_buf(),
        }
    };
    if cfg!(windows) {
        PathBuf::from(resolved.to_string_lossy().to_lowercase())
    } else {
        resolved
    }
}
