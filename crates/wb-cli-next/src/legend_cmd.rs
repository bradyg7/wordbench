use crate::args::Args;
use crate::json::{
    AnnotationJson, EntriesOut, EntryJson, EntryOut, LegendOut, ListOut, RemovedOut, RowJson,
};
use crate::show::{annotation_row, count, style_text, table, widths, Labels};
use crate::{output, Ctx, Session};
use std::fmt::Write;
use wb_core_next::legend::{Change, Entry, Legend, Recolor, Row};
use wb_core_next::style::Style;
use wb_core_next::{Error, Result};

pub fn run(rest: &[String], json: bool, ctx: &Ctx) -> Result<String> {
    let session = Session::open(ctx)?;
    let notes = session.annotations();
    let legend = Legend::new(&notes);
    let Some((sub, tail)) = rest.split_first() else {
        return rows(&legend, json);
    };
    let mut args = Args::parse(tail);
    match sub.as_str() {
        "add" => add(&legend, &mut args, json),
        "change" => change(&legend, &mut args, &session, json),
        "move" => move_to(&legend, &mut args, json),
        "remove" => remove(&legend, &args, json),
        "uses" => uses(&legend, &args, json),
        other => Err(Error::new(format!(
            "There is no legend command “{other}”. Run wb-next help to see them."
        ))),
    }
}

fn rows(legend: &Legend, json: bool) -> Result<String> {
    let rows = legend.rows()?;
    let value = LegendOut {
        rows: rows.iter().map(RowJson::of).collect(),
    };
    output(json, &value, || rows_text(&rows))
}

fn amount(n: usize) -> String {
    count(n, "annotation", "annotations")
}

fn rows_text(rows: &[Row]) -> String {
    let cells: Vec<Vec<String>> = rows
        .iter()
        .filter_map(|r| {
            let position = r.position()?;
            let entry = r.entry();
            let quick = [entry.quick().then_some("quick"), entry.key()];
            Some(vec![
                position.to_string(),
                entry.label(),
                style_text(entry.style()),
                quick.into_iter().flatten().collect::<Vec<_>>().join("  "),
                amount(r.count()),
            ])
        })
        .collect();
    let mut named = table(&cells).into_iter();
    let w = widths(&cells);
    let at = |c: usize| w.get(c).copied().unwrap_or(0);
    let lead = " ".repeat(at(0) + 2);
    let reach = at(1) + 2 + at(2) + 2 + at(3) + 2;
    rows.iter()
        .map(|r| match r.position() {
            Some(_) => named.next().unwrap_or_default(),
            None => {
                let label = r.entry().label();
                let width = reach.max(label.chars().count() + 2);
                format!("{lead}{label:<width$}{}", amount(r.count()))
            }
        })
        .collect::<Vec<_>>()
        .join("\n")
}

fn add(legend: &Legend, args: &mut Args, json: bool) -> Result<String> {
    let style = args
        .take_value("--style")?
        .ok_or_else(|| Error::new("Say the style: --style highlight:yellow."))?;
    let name = args
        .take_value("--name")?
        .ok_or_else(|| Error::new("Say the name: --name \"Light\"."))?;
    let meaning = args.take_value("--meaning")?;
    args.finish()?;
    let entry = legend.add(Style::parse(&style)?, Some(&name), meaning.as_deref())?;
    let value = EntryOut {
        entry: EntryJson::of(&entry),
        restyled: 0,
    };
    output(json, &value, || {
        format!(
            "Added {} to the legend: {}.",
            entry.label(),
            style_text(entry.style())
        )
    })
}

fn on_off(typed: &str) -> Result<bool> {
    match typed.trim().to_lowercase().as_str() {
        "on" => Ok(true),
        "off" => Ok(false),
        _ => Err(Error::new("--quick is on or off.")),
    }
}

fn change(legend: &Legend, args: &mut Args, session: &Session, json: bool) -> Result<String> {
    let everything = args.take_flag("--everything")?;
    let entry_only = args.take_flag("--entry-only")?;
    let recolor = match (everything, entry_only) {
        (true, true) => return Err(Error::new("Say --everything or --entry-only, not both.")),
        (true, false) => Some(Recolor::Everything),
        (false, true) => Some(Recolor::EntryOnly),
        (false, false) => None,
    };
    let change = Change {
        name: args.take_value("--name")?,
        meaning: args.take_value("--meaning")?,
        color: args.take_value("--color")?,
        recolor,
        quick: args
            .take_value("--quick")?
            .map(|t| on_off(&t))
            .transpose()?,
        key: args.take_value("--key")?,
        take_key: args.take_flag("--take-key")?,
    };
    let target = args.typed();
    args.finish()?;
    let (entry, restyled) = legend.change(&target, &change, session.now)?;
    let value = EntryOut {
        entry: EntryJson::of(&entry),
        restyled,
    };
    output(json, &value, || {
        let mut details = vec![style_text(entry.style())];
        details.extend(entry.quick().then(|| "quick".to_string()));
        details.extend(entry.key().map(str::to_string));
        let mut text = format!("Changed {}: {}.", entry.label(), details.join(", "));
        if restyled > 0 {
            let _ = write!(text, " {} recolored.", amount(restyled));
        }
        text
    })
}

fn move_to(legend: &Legend, args: &mut Args, json: bool) -> Result<String> {
    let to = args
        .take_value("--to")?
        .ok_or_else(|| Error::new("Say the position: --to 1."))?;
    let target = args.typed();
    args.finish()?;
    let position: usize = to.trim().parse().map_err(|_| {
        Error::new(format!(
            "“{}” is not a position. Write a number, 1 for first.",
            to.trim()
        ))
    })?;
    let entries = legend.move_to(&target, position)?;
    let value = EntriesOut {
        entries: entries.iter().map(EntryJson::of).collect(),
    };
    output(json, &value, || {
        let label = position
            .checked_sub(1)
            .and_then(|i| entries.get(i))
            .map(Entry::label)
            .unwrap_or_default();
        format!("Moved {label} to position {position}.")
    })
}

fn remove(legend: &Legend, args: &Args, json: bool) -> Result<String> {
    let target = args.typed();
    args.finish()?;
    let (entry, kept) = legend.remove(&target)?;
    let value = RemovedOut {
        entry: EntryJson::of(&entry),
        still_used: kept,
    };
    output(json, &value, || {
        let name = entry.label();
        match kept {
            0 => format!("Removed {name}."),
            1 => format!(
                "Removed {name}. Its 1 annotation stays, shown as {}.",
                entry.style().label()
            ),
            n => format!(
                "Removed {name}. Its {n} annotations stay, shown as {}.",
                entry.style().label()
            ),
        }
    })
}

fn uses(legend: &Legend, args: &Args, json: bool) -> Result<String> {
    let target = args.typed();
    args.finish()?;
    let found = legend.uses(&target)?;
    let labels = Labels::of(legend)?;
    let style = legend.style_of(&target)?;
    let value = ListOut {
        count: found.len(),
        annotations: AnnotationJson::all(&found, &labels)?,
    };
    output(json, &value, || {
        let rows: Vec<Vec<String>> = found
            .iter()
            .map(|a| annotation_row(a, true, &labels))
            .collect();
        let head = format!("{}: {}", labels.get(&style), amount(found.len()));
        [vec![head], table(&rows)].concat().join("\n")
    })
}
