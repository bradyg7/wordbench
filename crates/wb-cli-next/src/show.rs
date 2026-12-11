use std::collections::HashMap;
use wb_core_next::annotation::Annotation;
use wb_core_next::legend::Legend;
use wb_core_next::reference::{Anchor, Book};
use wb_core_next::style::{Kind, Style};
use wb_core_next::Result;

pub fn short(book: &Book) -> String {
    let mut upper_next = true;
    book.code
        .chars()
        .map(|c| {
            if upper_next && c.is_alphabetic() {
                upper_next = false;
                c.to_ascii_uppercase()
            } else {
                c.to_ascii_lowercase()
            }
        })
        .collect()
}

pub fn verses_text(anchor: &Anchor, with_book: bool) -> String {
    let Ok((book, a, b)) = anchor.ends() else {
        return anchor.to_string();
    };
    let head = if with_book {
        format!("{} {}:{}", short(book), a.chapter, a.verse)
    } else {
        format!("{}:{}", a.chapter, a.verse)
    };
    if (a.chapter, a.verse) == (b.chapter, b.verse) {
        head
    } else if a.chapter == b.chapter {
        format!("{head}–{}", b.verse)
    } else {
        format!("{head}–{}:{}", b.chapter, b.verse)
    }
}

pub fn anchor_text(anchor: &Anchor) -> String {
    let head = verses_text(anchor, true);
    let Ok((_, a, b)) = anchor.ends() else {
        return head;
    };
    match (a.word, b.word) {
        (Some(x), Some(y)) if (a.chapter, a.verse) == (b.chapter, b.verse) && x != y => {
            format!("{head}, words {}–{}", x + 1, y + 1)
        }
        (Some(x), Some(_)) if (a.chapter, a.verse) == (b.chapter, b.verse) => {
            format!("{head}, word {}", x + 1)
        }
        (Some(x), Some(y)) => {
            let from = format!(
                "{} {}:{}, word {}",
                short_of(anchor),
                a.chapter,
                a.verse,
                x + 1
            );
            format!("{from}–{}:{}, word {}", b.chapter, b.verse, y + 1)
        }
        _ => head,
    }
}

fn short_of(anchor: &Anchor) -> String {
    anchor
        .ends()
        .map(|(book, _, _)| short(book))
        .unwrap_or_default()
}

pub fn words_detail(anchor: &Anchor) -> String {
    let Ok((_, a, b)) = anchor.ends() else {
        return String::new();
    };
    match (a.word, b.word) {
        (Some(x), Some(y)) if x != y => format!("words {}–{}", x + 1, y + 1),
        (Some(x), _) => format!("word {}", x + 1),
        _ => String::new(),
    }
}

pub fn color_text(style: &Style) -> String {
    match style.lines() {
        Some(n) if n > 1 => format!("{}, {n} lines", style.color()),
        _ => style.color().to_string(),
    }
}

pub fn style_text(style: &Style) -> String {
    let (color, lines) = match style.lines() {
        Some(n) if n > 1 => (style.color(), format!(", {n} lines")),
        _ => (style.color(), String::new()),
    };
    format!("{color} {}{lines}", style.kind().name())
}

pub fn verb(kind: Kind) -> &'static str {
    match kind {
        Kind::Highlight => "Highlighted",
        Kind::Underline => "Underlined",
        Kind::Circle => "Circled",
        Kind::Box => "Boxed",
        Kind::Arrow => "Arrow from",
    }
}

pub fn count(n: usize, one: &str, many: &str) -> String {
    format!("{n} {}", if n == 1 { one } else { many })
}

pub fn thousands(n: usize) -> String {
    let digits = n.to_string();
    let mut out = String::new();
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(c);
    }
    out
}

pub struct Labels(HashMap<Style, String>);

impl Labels {
    pub fn of(legend: &Legend) -> Result<Labels> {
        Ok(Labels(
            legend
                .rows()?
                .into_iter()
                .map(|r| (r.entry().style().clone(), r.entry().label()))
                .collect(),
        ))
    }

    pub fn get(&self, style: &Style) -> String {
        self.0.get(style).cloned().unwrap_or_else(|| style.label())
    }
}

pub fn what(a: &Annotation) -> String {
    format!(
        "the {} {} on {}",
        a.style().color(),
        a.style().kind().name(),
        verses_text(a.at(), true)
    )
}

pub fn annotation_row(a: &Annotation, with_book: bool, labels: &Labels) -> Vec<String> {
    let locator = match a.to() {
        Some(to) => format!(
            "{} → {}",
            verses_text(a.at(), with_book),
            verses_text(to, false)
        ),
        None => verses_text(a.at(), with_book),
    };
    let mut cells = vec![
        locator,
        a.style().kind().name().to_string(),
        color_text(a.style()),
        labels.get(a.style()),
    ];
    if with_book {
        cells.push(a.id().to_string());
    }
    cells
}

pub fn widths(rows: &[Vec<String>]) -> Vec<usize> {
    let columns = rows.iter().map(Vec::len).max().unwrap_or(0);
    (0..columns)
        .map(|c| {
            rows.iter()
                .filter_map(|r| r.get(c))
                .map(|cell| cell.chars().count())
                .max()
                .unwrap_or(0)
        })
        .collect()
}

pub fn table(rows: &[Vec<String>]) -> Vec<String> {
    let widths = widths(rows);
    rows.iter()
        .map(|row| {
            let mut line = String::new();
            for (c, cell) in row.iter().enumerate() {
                line.push_str(cell);
                if c + 1 < row.len() {
                    let pad = widths[c] - cell.chars().count() + 2;
                    line.push_str(&" ".repeat(pad));
                }
            }
            line.trim_end().to_string()
        })
        .collect()
}
