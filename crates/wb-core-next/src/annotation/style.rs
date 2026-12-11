use crate::{Error, Result};
use std::fmt;

const NAMED_COLORS: &[&str] = &["yellow", "green", "blue", "pink", "orange"];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Kind {
    Highlight,
    Underline,
    Circle,
    Box,
    Arrow,
}

const KINDS: [Kind; 5] = [
    Kind::Highlight,
    Kind::Underline,
    Kind::Circle,
    Kind::Box,
    Kind::Arrow,
];

impl Kind {
    pub fn parse(typed: &str) -> Result<Kind> {
        let t = typed.trim().to_lowercase();
        KINDS.into_iter().find(|k| k.name() == t).ok_or_else(|| {
            Error::new("An annotation is a highlight, underline, circle, box or arrow.")
        })
    }

    pub fn name(self) -> &'static str {
        match self {
            Kind::Highlight => "highlight",
            Kind::Underline => "underline",
            Kind::Circle => "circle",
            Kind::Box => "box",
            Kind::Arrow => "arrow",
        }
    }

    pub(super) fn layer(self) -> u8 {
        match self {
            Kind::Arrow => 0,
            Kind::Underline => 1,
            Kind::Circle | Kind::Box => 2,
            Kind::Highlight => 3,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Style {
    kind: Kind,
    color: String,
    lines: Option<u8>,
}

impl Style {
    pub(crate) fn from_parts(kind: &str, color: &str, lines: Option<u8>) -> Result<Style> {
        Style::new(Kind::parse(kind)?, color, lines)
    }

    pub(crate) fn parts(&self) -> (&'static str, &str, Option<u8>) {
        (self.kind.name(), &self.color, self.lines)
    }

    fn new(kind: Kind, color: &str, lines: Option<u8>) -> Result<Style> {
        let color = color_of(color)?;
        let lines = match (kind, lines) {
            (Kind::Underline, Some(n)) if !(1..=3).contains(&n) => {
                return Err(Error::new("An underline has 1, 2 or 3 lines."))
            }
            (Kind::Underline, n) => Some(n.unwrap_or(1)),
            (_, Some(_)) => return Err(Error::new("Only an underline has lines.")),
            (_, None) => None,
        };
        Ok(Style { kind, color, lines })
    }

    pub fn parse(written: &str) -> Result<Style> {
        let not_one = || {
            Error::new(format!(
                "“{}” is not a style. Write it kind:color, or kind:color:lines for an underline, such as \
                 highlight:yellow or underline:red:2.",
                written.trim()
            ))
        };
        let parts: Vec<&str> = written.trim().split(':').collect();
        let (kind, color, lines) = match parts[..] {
            [k, c] => (k, c, None),
            [k, c, n] => (k, c, Some(n.trim().parse::<u8>().map_err(|_| not_one())?)),
            _ => return Err(not_one()),
        };
        Style::new(Kind::parse(kind).map_err(|_| not_one())?, color, lines)
    }

    pub fn kind(&self) -> Kind {
        self.kind
    }

    pub fn color(&self) -> &str {
        &self.color
    }

    pub fn lines(&self) -> Option<u8> {
        self.lines
    }

    pub fn label(&self) -> String {
        let kind = match self.lines {
            Some(2) => "double underline",
            Some(3) => "triple underline",
            _ => self.kind.name(),
        };
        format!("Unnamed {} {kind}", self.color)
    }
}

impl fmt::Display for Style {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}:{}", self.kind.name(), self.color)?;
        match self.lines {
            Some(n) => write!(f, ":{n}"),
            None => Ok(()),
        }
    }
}

fn color_of(typed: &str) -> Result<String> {
    let c = typed.trim().to_lowercase();
    let hex = c.len() == 7 && c.starts_with('#') && c[1..].chars().all(|x| x.is_ascii_hexdigit());
    if NAMED_COLORS.contains(&c.as_str()) || hex {
        return Ok(c);
    }
    if c.is_empty() {
        return Err(Error::new("An annotation needs a color."));
    }
    Err(Error::new(format!(
        "Colors are {}, or one written like #e07b39.",
        NAMED_COLORS.join(", ")
    )))
}
