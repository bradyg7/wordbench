use std::collections::hash_map::RandomState;
use std::hash::{BuildHasher, Hasher};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

pub(super) const DAY: u64 = 24 * 60 * 60;

pub(super) fn secs(at: SystemTime) -> u64 {
    at.duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

pub fn new_id(prefix: &str) -> String {
    static MADE: AtomicU64 = AtomicU64::new(0);
    let n = MADE.fetch_add(1, Ordering::Relaxed);
    let mut random = RandomState::new().build_hasher();
    random.write_u128(
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_nanos()),
    );
    random.write_u32(std::process::id());
    random.write_u64(n);
    let end = format!("{:016x}", random.finish());
    format!(
        "{prefix}_{}_{n:04x}{}",
        compact(secs(SystemTime::now())),
        &end[..8]
    )
}

pub fn stamp(at: SystemTime) -> String {
    let secs = secs(at);
    let (y, m, d) = civil(day_number(secs));
    let s = secs % DAY;
    format!(
        "{y:04}-{m:02}-{d:02}T{:02}:{:02}:{:02}Z",
        s / 3600,
        s / 60 % 60,
        s % 60
    )
}

fn compact(secs: u64) -> String {
    let (y, m, d) = civil(day_number(secs));
    let s = secs % DAY;
    format!(
        "{y:04}{m:02}{d:02}{:02}{:02}{:02}",
        s / 3600,
        s / 60 % 60,
        s % 60
    )
}

pub(super) fn from_trash_name(name: &str) -> Option<u64> {
    let stamp = name.get(..15)?;
    if stamp.as_bytes().get(8) != Some(&b'-') {
        return None;
    }
    let num = |a: usize, b: usize| stamp.get(a..b)?.parse::<u32>().ok();
    let (y, m, d) = (num(0, 4)?, num(4, 6)?, num(6, 8)?);
    let (h, min, s) = (num(9, 11)?, num(11, 13)?, num(13, 15)?);
    let days = days_of(i64::from(y), m, d);
    if civil(days) != (i64::from(y), m, d) || h > 23 || min > 59 || s > 59 {
        return None;
    }
    u64::try_from(days)
        .ok()
        .map(|days| days * DAY + u64::from(h * 3600 + min * 60 + s))
}

pub(super) fn is_day(name: &str) -> bool {
    let num = |a: usize, b: usize| name.get(a..b)?.parse::<u32>().ok();
    let shape = name.len() == 10
        && name.as_bytes().get(4) == Some(&b'-')
        && name.as_bytes().get(7) == Some(&b'-');
    match (shape, num(0, 4), num(5, 7), num(8, 10)) {
        (true, Some(y), Some(m), Some(d)) => {
            civil(days_of(i64::from(y), m, d)) == (i64::from(y), m, d)
        }
        _ => false,
    }
}

fn days_of(y: i64, m: u32, d: u32) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (i64::from(m) + 9) % 12;
    let doy = (153 * mp + 2) / 5 + i64::from(d) - 1;
    era * 146_097 + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719_468
}

fn day_number(secs: u64) -> i64 {
    i64::try_from(secs / DAY).unwrap_or(0)
}

fn small(n: i64) -> u32 {
    u32::try_from(n).unwrap_or(0)
}

fn civil(days: i64) -> (i64, u32, u32) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = small(doy - (153 * mp + 2) / 5 + 1);
    let m = small(if mp < 10 { mp + 3 } else { mp - 9 });
    (yoe + era * 400 + i64::from(m <= 2), m, d)
}
