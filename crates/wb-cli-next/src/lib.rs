#![warn(
    clippy::format_push_string,
    clippy::format_collect,
    clippy::needless_pass_by_ref_mut,
    clippy::needless_pass_by_value,
    clippy::redundant_clone,
    clippy::assigning_clones,
    clippy::implicit_clone,
    clippy::inefficient_to_string,
    clippy::trivially_copy_pass_by_ref,
    clippy::large_types_passed_by_value,
    clippy::large_enum_variant,
    clippy::large_stack_arrays,
    clippy::needless_collect,
    clippy::cast_possible_truncation,
    clippy::cast_possible_wrap,
    clippy::cast_sign_loss,
    clippy::unnecessary_wraps,
    clippy::unused_self,
    clippy::redundant_closure_for_method_calls,
    clippy::map_unwrap_or,
    clippy::case_sensitive_file_extension_comparisons
)]

mod annotation_cmd;
mod args;
mod highlight_cmd;
mod json;
mod legend_cmd;
mod move_cmd;
mod show;

use serde::Serialize;
use std::path::PathBuf;
use std::time::SystemTime;
use wb_core_next::annotation::Annotations;
use wb_core_next::bible::Bible;
use wb_core_next::study_folder::StudyFolder;
use wb_core_next::{Error, Result};

pub struct Ctx {
    pub study: Option<PathBuf>,
    pub bible: Option<PathBuf>,
    pub now: SystemTime,
}

impl Ctx {
    pub fn from_env() -> Ctx {
        Ctx {
            study: std::env::var_os("WB_STUDY_DIR").map(PathBuf::from),
            bible: std::env::var_os("WB_BIBLE_DB").map(PathBuf::from),
            now: SystemTime::now(),
        }
    }
}

pub(crate) struct Session {
    pub(crate) folder: StudyFolder,
    pub(crate) bible: Bible,
    pub(crate) now: SystemTime,
}

impl Session {
    pub(crate) fn open(ctx: &Ctx) -> Result<Session> {
        let study = ctx.study.as_ref().ok_or_else(|| {
            Error::new(
                "There is no study folder to use. Set WB_STUDY_DIR to a scratch copy (scripts/scratch-study.ps1).",
            )
        })?;
        let bible = ctx.bible.as_ref().ok_or_else(|| {
            Error::new("There is no Bible database to use. Set WB_BIBLE_DB to where the file is.")
        })?;
        Ok(Session {
            folder: StudyFolder::open(study)?,
            bible: Bible::open(bible)?,
            now: ctx.now,
        })
    }

    pub(crate) fn annotations(&self) -> Annotations<'_> {
        Annotations::new(&self.folder, &self.bible)
    }
}

pub(crate) fn output<T: Serialize>(
    json: bool,
    value: &T,
    text: impl FnOnce() -> String,
) -> Result<String> {
    if json {
        json::render(value)
    } else {
        Ok(text())
    }
}

pub fn run(args: &[String], ctx: &Ctx) -> Result<String> {
    let json = args.iter().any(|a| a == "--json");
    let tokens: Vec<String> = args.iter().filter(|a| *a != "--json").cloned().collect();
    let Some((first, rest)) = tokens.split_first() else {
        return Ok(usage());
    };
    match first.as_str() {
        "help" | "--help" => Ok(usage()),
        "annotation" => annotation_cmd::run(rest, json, ctx),
        "highlight" => highlight_cmd::run(rest, json, ctx),
        "legend" => legend_cmd::run(rest, json, ctx),
        "move-old-annotations" => move_cmd::run(rest, json, ctx),
        other => Err(Error::new(format!(
            "wb-next has no command “{other}”. Run wb-next help to see the commands."
        ))),
    }
}

pub fn usage() -> String {
    [
        "wb-next works on a scratch copy of the study folder (WB_STUDY_DIR) and the Bible database (WB_BIBLE_DB).",
        "Add --json to any command for the same facts as JSON.",
        "",
        "annotation add <ref> [--words A-B] --style <style or legend entry> [--to <ref> [--words N]]",
        "annotation at <ref> [--words A-B]",
        "annotation in <passage>",
        "annotation find [--text WORDS] [--kind K] [--color C] [--style S] [--book B] [--since DAY] [--until DAY]",
        "annotation chapter <book chapter>",
        "annotation map [--style S] [--book B]",
        "annotation show <id>",
        "annotation restyle <id> --style <style or legend entry>",
        "annotation delete <id>",
        "annotation put-back <trash id>",
        "annotation changed-words",
        "",
        "highlight set <ref> [--words A-B] --color <color>",
        "highlight clear <ref> [--words A-B]",
        "highlight undo <record>",
        "",
        "legend",
        "legend add --style <style> --name <name> [--meaning <text>]",
        "legend change <entry> [--name N] [--meaning M] [--color C --everything|--entry-only] [--quick on|off] [--key K|none] [--take-key]",
        "legend move <entry> --to <position>",
        "legend remove <entry>",
        "legend uses <entry>",
        "",
        "move-old-annotations --rehearse [--merge-from <folder>]",
        "move-old-annotations --run [--merge-from <folder>]",
    ]
    .join("\n")
}
