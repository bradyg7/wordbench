use crate::annotation_cmd::{anchor_of, id_line, made_line};
use crate::args::Args;
use crate::json::{AnnotationJson, HighlightOut, UndoneOut};
use crate::show::{anchor_text, Labels};
use crate::{output, Ctx, Session};
use serde::Deserialize;
use wb_core_next::legend::Legend;
use wb_core_next::style::Kind;
use wb_core_next::{Error, Result};

#[derive(Deserialize)]
struct Pasted {
    undo: String,
}

pub fn run(rest: &[String], json: bool, ctx: &Ctx) -> Result<String> {
    let Some((sub, tail)) = rest.split_first() else {
        return Err(Error::new(
            "Say what to do with highlights: set, clear or undo.",
        ));
    };
    let mut args = Args::parse(tail);
    match sub.as_str() {
        "set" => set(&mut args, true, json, ctx),
        "clear" => set(&mut args, false, json, ctx),
        "undo" => undo(&args, json, ctx),
        other => Err(Error::new(format!(
            "A highlight is made with set, clear or undo, not “{other}”."
        ))),
    }
}

fn set(args: &mut Args, with_color: bool, json: bool, ctx: &Ctx) -> Result<String> {
    let words = args.take_value("--words")?;
    let color = if with_color {
        Some(args.take_value("--color")?.ok_or_else(|| {
            Error::new("Say the color: --color yellow, or a color written like #e07b39.")
        })?)
    } else {
        None
    };
    let typed = args.typed();
    args.finish()?;
    let session = Session::open(ctx)?;
    let notes = session.annotations();
    let at = anchor_of(&session.bible, &typed, words.as_deref())?;
    let had = notes
        .at(&at)?
        .iter()
        .any(|a| a.style().kind() == Kind::Highlight);
    let (made, record) = notes.highlight(&at, color.as_deref(), session.now)?;
    let labels = Labels::of(&Legend::new(&notes))?;
    let value = HighlightOut {
        annotation: made
            .as_ref()
            .map(|a| AnnotationJson::of(a, &labels))
            .transpose()?,
        undo: record.clone(),
    };
    output(json, &value, || match &made {
        Some(a) => [
            made_line(a, &labels.get(a.style())),
            id_line(a),
            format!("undo {record}"),
        ]
        .join("\n"),
        None if had => [
            format!("Cleared the highlight on {}.", anchor_text(&at)),
            format!("undo {record}"),
        ]
        .join("\n"),
        None => format!("There was no highlight on {}.", anchor_text(&at)),
    })
}

fn undo(args: &Args, json: bool, ctx: &Ctx) -> Result<String> {
    args.finish()?;
    let typed = args.typed();
    let record = serde_json::from_str::<Pasted>(&typed).map_or_else(|_| typed.clone(), |p| p.undo);
    let record = record.strip_prefix("undo ").unwrap_or(&record);
    let session = Session::open(ctx)?;
    session.annotations().undo_highlight(record)?;
    output(json, &UndoneOut { undone: true }, || {
        "Put back what the highlight changed.".to_string()
    })
}
