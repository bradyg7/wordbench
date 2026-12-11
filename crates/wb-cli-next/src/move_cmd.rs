use crate::args::Args;
use crate::json::{AnnotationJson, BackupJson, MoveOut};
use crate::show::{anchor_text, count, table, thousands, Labels};
use crate::{output, Ctx, Session};
use std::fmt::Write;
use std::path::Path;
use wb_core_next::annotation_move::{self, Report};
use wb_core_next::legend::Legend;
use wb_core_next::study_folder::StudyFolder;
use wb_core_next::{Error, Result};

pub fn run(rest: &[String], json: bool, ctx: &Ctx) -> Result<String> {
    let mut args = Args::parse(rest);
    let rehearse = args.take_flag("--rehearse")?;
    let real = args.take_flag("--run")?;
    let merge = args.take_value("--merge-from")?;
    args.finish()?;
    if rehearse == real || args.first().is_some() {
        return Err(Error::new(
            "Say --rehearse to try the move on a scratch copy, or --run to do it, with --merge-from <folder> to merge a second study folder.",
        ));
    }
    let session = Session::open(ctx)?;
    let other = merge
        .as_deref()
        .map(|p| StudyFolder::open(Path::new(p)))
        .transpose()?;
    let report = if rehearse {
        annotation_move::rehearse(&session.folder, &session.bible, other.as_ref())?
    } else {
        annotation_move::run(&session.folder, &session.bible, other.as_ref(), session.now)?
    };
    let notes = session.annotations();
    let labels = Labels::of(&Legend::new(&notes))?;
    let value = MoveOut {
        rehearsal: rehearse,
        moved: report.moved(),
        merged: report.merged(),
        already_there: report.already_there(),
        books: report.books(),
        changed_words: AnnotationJson::all(report.changed_words(), &labels)?,
        backup: report.backup().map(BackupJson::of),
        trash: report.trash().map(str::to_string),
    };
    output(json, &value, || {
        if rehearse {
            rehearsed(&report, other.is_some())
        } else {
            moved(&report, other.is_some())
        }
    })
}

fn rehearsed(r: &Report, with_other: bool) -> String {
    let mut lines =
        vec!["Rehearsed on a scratch copy. Nothing in your study folder changed.".to_string()];
    let mut would = format!("Would move {} from here", thousands(r.moved()));
    if with_other {
        let _ = write!(
            would,
            " and {} from the other folder",
            thousands(r.merged())
        );
    }
    let _ = write!(would, ", across {}", books(r));
    if r.already_there() > 0 {
        let _ = write!(would, "; {} already there", thousands(r.already_there()));
    }
    lines.push(format!("{would}."));
    lines.extend(changed_lines(r));
    lines.join("\n")
}

fn books(r: &Report) -> String {
    let n = r.books();
    count(n, "book", "books").replacen(&n.to_string(), &thousands(n), 1)
}

fn changed_lines(r: &Report) -> Vec<String> {
    if r.changed_words().is_empty() {
        return vec!["Changed words: none.".to_string()];
    }
    let rows: Vec<Vec<String>> = r
        .changed_words()
        .iter()
        .map(|a| {
            vec![
                anchor_text(a.at()),
                a.id().to_string(),
                format!("kept “{}”", a.words()),
            ]
        })
        .collect();
    let head = format!("Changed words: {}.", r.changed_words().len());
    [vec![head], table(&rows)].concat()
}

fn moved(r: &Report, with_other: bool) -> String {
    let Some(backup) = r.backup() else {
        return "Nothing to move: there are no old annotation files here.".to_string();
    };
    let total = if with_other {
        format!("{} + {}", thousands(r.moved()), thousands(r.merged()))
    } else {
        thousands(r.moved())
    };
    let trashed = match r.trash() {
        Some(_) => " The old files are in the Trash.",
        None => "",
    };
    [
        format!(
            "Backed up to {} ({} files, hashes checked).",
            backup.folder().display(),
            thousands(backup.files())
        ),
        format!("Moved {total} annotations across {}.{trashed}", books(r)),
    ]
    .join("\n")
}
