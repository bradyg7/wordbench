use crate::{Error, Result};
use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct Day(String);

impl Day {
    pub fn parse(written: &str) -> Result<Day> {
        let t = written.trim();
        let number = |from: usize, to: usize| t.get(from..to)?.parse::<u32>().ok();
        let shaped = t.len() == 10
            && t.is_char_boundary(4)
            && t.as_bytes()[4] == b'-'
            && t.as_bytes()[7] == b'-'
            && number(0, 4).is_some()
            && number(5, 7).is_some_and(|m| (1..=12).contains(&m))
            && number(8, 10).is_some_and(|d| (1..=31).contains(&d));
        if shaped {
            Ok(Day(t.to_string()))
        } else {
            Err(Error::new(format!(
                "“{t}” is not a day. Write it year-month-day, such as 2026-12-01."
            )))
        }
    }

    pub fn of(stamp: &str) -> Day {
        Day(stamp.get(..10).unwrap_or_default().to_string())
    }
}

impl fmt::Display for Day {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}
