use super::{to_json, Annotations, Filter, Kind, Style};
use crate::{Error, Result};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::time::SystemTime;

pub const QUICK_MAX: usize = 5;
const FILE: &str = "settings/legend.json";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub style: Style,
    pub name: Option<String>,
    pub meaning: Option<String>,
    pub quick: bool,
    pub key: Option<String>,
}

impl Entry {
    pub fn label(&self) -> String {
        self.name.clone().unwrap_or_else(|| self.style.unnamed())
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LegendRow {
    pub position: Option<usize>,
    pub entry: Entry,
    pub count: usize,
}

#[derive(Debug, Default, Clone)]
pub struct EntryChange {
    pub name: Option<String>,
    pub meaning: Option<String>,
    pub color: Option<String>,
    pub restyle: Option<bool>,
    pub quick: Option<bool>,
    pub key: Option<String>,
    pub move_key: bool,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Stored {
    kind: String,
    color: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    lines: Option<u8>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    meaning: Option<String>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    quick: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    key: Option<String>,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct LegendFile {
    entries: Vec<Stored>,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum AnyForm {
    File(LegendFile),
    List(Vec<Stored>),
}

pub struct Legend<'a> {
    notes: &'a Annotations<'a>,
}

impl<'a> Annotations<'a> {
    pub fn legend(&'a self) -> Legend<'a> {
        Legend { notes: self }
    }
}

impl Legend<'_> {
    pub fn entries(&self) -> Result<Vec<Entry>> {
        let Some(text) = self.notes.folder.read(FILE)? else {
            return Ok(vec![]);
        };
        let list = match serde_json::from_str::<AnyForm>(&text) {
            Ok(AnyForm::File(f)) => f.entries,
            Ok(AnyForm::List(l)) => l,
            Err(e) => {
                return Err(Error::new(format!(
                    "{FILE} is not a legend this app can read ({e}), so nothing was changed."
                )))
            }
        };
        list.into_iter().map(from_stored).collect()
    }

    pub fn rows(&self) -> Result<Vec<LegendRow>> {
        let mut counts = self.counts()?;
        let mut rows: Vec<LegendRow> = self
            .entries()?
            .into_iter()
            .enumerate()
            .map(|(i, entry)| LegendRow {
                position: Some(i + 1),
                count: counts.remove(&entry.style).unwrap_or(0),
                entry,
            })
            .collect();
        let mut rest: Vec<(Style, usize)> = counts.into_iter().collect();
        rest.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
        rows.extend(rest.into_iter().map(|(style, count)| LegendRow {
            position: None,
            count,
            entry: unnamed(style),
        }));
        Ok(rows)
    }

    pub fn style_of(&self, target: &str) -> Result<Style> {
        let entries = self.entries()?;
        match find(&entries, target) {
            Some(i) => Ok(entries[i].style.clone()),
            None => Style::parse(target).map_err(|_| no_entry(target)),
        }
    }

    pub fn uses(&self, target: &str) -> Result<Vec<super::Annotation>> {
        self.notes.find(&Filter {
            style: Some(self.style_of(target)?),
            ..Filter::default()
        })
    }

    pub fn add(&self, style: Style, name: Option<&str>, meaning: Option<&str>) -> Result<Entry> {
        let mut entries = self.entries()?;
        if let Some(there) = entries.iter().find(|e| e.style == style) {
            return Err(Error::new(format!(
                "The legend already has {style}: “{}”. Change that entry instead.",
                there.label()
            )));
        }
        let entry = Entry {
            style,
            name: name.and_then(clean),
            meaning: meaning.and_then(clean),
            quick: false,
            key: None,
        };
        name_free(&entries, &entry.label(), None)?;
        entries.push(entry.clone());
        self.save(&entries)?;
        Ok(entry)
    }

    pub fn set(
        &self,
        target: &str,
        change: &EntryChange,
        now: SystemTime,
    ) -> Result<(Entry, usize)> {
        let mut entries = self.entries()?;
        let i = find(&entries, target).ok_or_else(|| no_entry(target))?;
        let nothing = change.name.is_none()
            && change.meaning.is_none()
            && change.color.is_none()
            && change.quick.is_none()
            && change.key.is_none();
        if nothing {
            return Err(Error::new(
                "Say what to change: the name, meaning, color, quick or key.",
            ));
        }
        if change.restyle.is_some() && change.color.is_none() {
            return Err(Error::new("Restyling goes with a new color."));
        }
        let old = entries[i].style.clone();
        let mut entry = entries[i].clone();
        if let Some(n) = &change.name {
            entry.name = clean(n);
            name_free(&entries, &entry.label(), Some(i))?;
        }
        if let Some(m) = &change.meaning {
            entry.meaning = clean(m);
        }
        if let Some(c) = &change.color {
            entry.style = old.with_color(c)?;
            if let Some(o) = entries
                .iter()
                .position(|x| x.style == entry.style)
                .filter(|o| *o != i)
            {
                return Err(Error::new(format!(
                    "The legend already has {}: “{}”.",
                    entry.style,
                    entries[o].label()
                )));
            }
            if entry.style != old && change.restyle.is_none() && self.count(&old)? > 0 {
                return Err(Error::new(
                    "Annotations use this style. Say whether to restyle them too, or change the entry only.",
                ));
            }
        }
        if let Some(q) = change.quick {
            let others = entries
                .iter()
                .enumerate()
                .filter(|(j, x)| *j != i && x.quick)
                .count();
            if q && !entry.quick && others >= QUICK_MAX {
                return Err(Error::new(format!(
                    "There are already {QUICK_MAX} quick styles. Turn one off first."
                )));
            }
            entry.quick = q;
        }
        if let Some(k) = &change.key {
            entry.key = self.take_key(&mut entries, i, k, change.move_key)?;
        }
        let restyled = match change.restyle {
            Some(true) if entry.style != old => self.notes.restyle_all(&old, &entry.style, now)?,
            _ => 0,
        };
        entries[i] = entry.clone();
        self.save(&entries)?;
        Ok((entry, restyled))
    }

    pub fn move_to(&self, target: &str, to: usize) -> Result<Vec<Entry>> {
        let mut entries = self.entries()?;
        let i = find(&entries, target).ok_or_else(|| no_entry(target))?;
        if to < 1 || to > entries.len() {
            return Err(Error::new(format!(
                "The legend has {n} entries, so a place is 1 to {n}.",
                n = entries.len()
            )));
        }
        let entry = entries.remove(i);
        entries.insert(to - 1, entry);
        self.save(&entries)?;
        Ok(entries)
    }

    pub fn remove(&self, target: &str) -> Result<(Entry, usize)> {
        let mut entries = self.entries()?;
        let i = find(&entries, target).ok_or_else(|| no_entry(target))?;
        let entry = entries.remove(i);
        let kept = self.count(&entry.style)?;
        self.save(&entries)?;
        Ok((entry, kept))
    }

    fn take_key(
        &self,
        entries: &mut [Entry],
        i: usize,
        typed: &str,
        move_key: bool,
    ) -> Result<Option<String>> {
        if matches!(typed.trim().to_lowercase().as_str(), "" | "none") {
            return Ok(None);
        }
        let key = check_key(typed)?;
        let holder = entries
            .iter()
            .position(|x| x.key.as_deref() == Some(key.as_str()))
            .filter(|o| *o != i);
        if let Some(o) = holder {
            if !move_key {
                return Err(Error::new(format!(
                    "{key} is already used by “{}”. Say to move it here.",
                    entries[o].label()
                )));
            }
            entries[o].key = None;
        }
        Ok(Some(key))
    }

    fn counts(&self) -> Result<BTreeMap<Style, usize>> {
        let mut counts = BTreeMap::new();
        for a in self.notes.all()? {
            *counts.entry(a.style).or_insert(0) += 1;
        }
        Ok(counts)
    }

    fn count(&self, style: &Style) -> Result<usize> {
        Ok(self.counts()?.remove(style).unwrap_or(0))
    }

    fn save(&self, entries: &[Entry]) -> Result<()> {
        let file = LegendFile {
            entries: entries.iter().map(stored).collect(),
        };
        self.notes.folder.save(FILE, &to_json(&file)?)
    }
}

fn unnamed(style: Style) -> Entry {
    Entry {
        style,
        name: None,
        meaning: None,
        quick: false,
        key: None,
    }
}

fn find(entries: &[Entry], typed: &str) -> Option<usize> {
    let t = typed.trim().to_lowercase();
    entries
        .iter()
        .position(|e| e.name.as_deref().is_some_and(|n| n.to_lowercase() == t))
        .or_else(|| {
            entries
                .iter()
                .position(|e| e.name.is_none() && e.label().to_lowercase() == t)
        })
        .or_else(|| {
            let style = Style::parse(typed).ok()?;
            entries.iter().position(|e| e.style == style)
        })
}

fn no_entry(typed: &str) -> Error {
    Error::new(format!(
        "There is no legend entry “{}”. Name one, or write its style as kind:color, or kind:color:lines for an underline.",
        typed.trim()
    ))
}

fn name_free(entries: &[Entry], label: &str, except: Option<usize>) -> Result<()> {
    let taken = entries
        .iter()
        .enumerate()
        .any(|(i, e)| Some(i) != except && e.label().to_lowercase() == label.to_lowercase());
    if taken {
        return Err(Error::new(format!(
            "Another legend entry is already called “{label}”."
        )));
    }
    Ok(())
}

fn check_key(typed: &str) -> Result<String> {
    let t = typed.trim().to_lowercase();
    match t.strip_prefix("ctrl+") {
        Some(n) if n.len() == 1 && n.chars().all(|c| ('1'..='9').contains(&c)) => {
            Ok(format!("Ctrl+{n}"))
        }
        _ => Err(Error::new("A key is Ctrl+1 to Ctrl+9.")),
    }
}

fn clean(text: &str) -> Option<String> {
    let t = text.trim();
    (!t.is_empty()).then(|| t.to_string())
}

fn stored(e: &Entry) -> Stored {
    Stored {
        kind: e.style.kind().name().to_string(),
        color: e.style.color().to_string(),
        lines: e.style.lines(),
        name: e.name.clone(),
        meaning: e.meaning.clone(),
        quick: e.quick,
        key: e.key.clone(),
    }
}

fn from_stored(s: Stored) -> Result<Entry> {
    let style = Style::new(Kind::parse(&s.kind)?, &s.color, s.lines)
        .map_err(|e| Error::new(format!("A legend entry cannot be read: {e}")))?;
    let key = s.key.as_deref().map(check_key).transpose()?;
    Ok(Entry {
        style,
        name: s.name.as_deref().and_then(clean),
        meaning: s.meaning.as_deref().and_then(clean),
        quick: s.quick,
        key,
    })
}
