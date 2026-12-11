//! The 66 books of the Bible as the app names them. They are facts of the canon, not scripture text, so they live in
//! code: the reference parser needs no database, and the `bible` module checks that its database agrees.

use super::{Book, Testament::New, Testament::Old};

const fn book(
    id: u32,
    code: &'static str,
    name: &'static str,
    testament: super::Testament,
    chapters: u32,
) -> Book {
    Book {
        id,
        code,
        name,
        testament,
        chapters,
    }
}

pub(super) const BOOKS: [Book; 66] = [
    book(1, "GEN", "Genesis", Old, 50),
    book(2, "EXO", "Exodus", Old, 40),
    book(3, "LEV", "Leviticus", Old, 27),
    book(4, "NUM", "Numbers", Old, 36),
    book(5, "DEU", "Deuteronomy", Old, 34),
    book(6, "JOS", "Joshua", Old, 24),
    book(7, "JDG", "Judges", Old, 21),
    book(8, "RUT", "Ruth", Old, 4),
    book(9, "1SA", "1 Samuel", Old, 31),
    book(10, "2SA", "2 Samuel", Old, 24),
    book(11, "1KI", "1 Kings", Old, 22),
    book(12, "2KI", "2 Kings", Old, 25),
    book(13, "1CH", "1 Chronicles", Old, 29),
    book(14, "2CH", "2 Chronicles", Old, 36),
    book(15, "EZR", "Ezra", Old, 10),
    book(16, "NEH", "Nehemiah", Old, 13),
    book(17, "EST", "Esther", Old, 10),
    book(18, "JOB", "Job", Old, 42),
    book(19, "PSA", "Psalms", Old, 150),
    book(20, "PRO", "Proverbs", Old, 31),
    book(21, "ECC", "Ecclesiastes", Old, 12),
    book(22, "SNG", "Song of Solomon", Old, 8),
    book(23, "ISA", "Isaiah", Old, 66),
    book(24, "JER", "Jeremiah", Old, 52),
    book(25, "LAM", "Lamentations", Old, 5),
    book(26, "EZK", "Ezekiel", Old, 48),
    book(27, "DAN", "Daniel", Old, 12),
    book(28, "HOS", "Hosea", Old, 14),
    book(29, "JOL", "Joel", Old, 3),
    book(30, "AMO", "Amos", Old, 9),
    book(31, "OBA", "Obadiah", Old, 1),
    book(32, "JON", "Jonah", Old, 4),
    book(33, "MIC", "Micah", Old, 7),
    book(34, "NAM", "Nahum", Old, 3),
    book(35, "HAB", "Habakkuk", Old, 3),
    book(36, "ZEP", "Zephaniah", Old, 3),
    book(37, "HAG", "Haggai", Old, 2),
    book(38, "ZEC", "Zechariah", Old, 14),
    book(39, "MAL", "Malachi", Old, 4),
    book(40, "MAT", "Matthew", New, 28),
    book(41, "MRK", "Mark", New, 16),
    book(42, "LUK", "Luke", New, 24),
    book(43, "JHN", "John", New, 21),
    book(44, "ACT", "Acts", New, 28),
    book(45, "ROM", "Romans", New, 16),
    book(46, "1CO", "1 Corinthians", New, 16),
    book(47, "2CO", "2 Corinthians", New, 13),
    book(48, "GAL", "Galatians", New, 6),
    book(49, "EPH", "Ephesians", New, 6),
    book(50, "PHP", "Philippians", New, 4),
    book(51, "COL", "Colossians", New, 4),
    book(52, "1TH", "1 Thessalonians", New, 5),
    book(53, "2TH", "2 Thessalonians", New, 3),
    book(54, "1TI", "1 Timothy", New, 6),
    book(55, "2TI", "2 Timothy", New, 4),
    book(56, "TIT", "Titus", New, 3),
    book(57, "PHM", "Philemon", New, 1),
    book(58, "HEB", "Hebrews", New, 13),
    book(59, "JAS", "James", New, 5),
    book(60, "1PE", "1 Peter", New, 5),
    book(61, "2PE", "2 Peter", New, 3),
    book(62, "1JN", "1 John", New, 5),
    book(63, "2JN", "2 John", New, 1),
    book(64, "3JN", "3 John", New, 1),
    book(65, "JUD", "Jude", New, 1),
    book(66, "REV", "Revelation", New, 22),
];

/// Short forms people type that are neither a book's code nor the start of only one book's name.
pub(super) const ALIASES: &[(&str, &str)] = &[
    ("gn", "GEN"),
    ("dt", "DEU"),
    ("jg", "JDG"),
    ("jdgs", "JDG"),
    ("1sm", "1SA"),
    ("2sm", "2SA"),
    ("1kgs", "1KI"),
    ("2kgs", "2KI"),
    ("pss", "PSA"),
    ("prv", "PRO"),
    ("qoh", "ECC"),
    ("sos", "SNG"),
    ("songofsongs", "SNG"),
    ("cant", "SNG"),
    ("canticles", "SNG"),
    ("mt", "MAT"),
    ("mk", "MRK"),
    ("lk", "LUK"),
    ("jn", "JHN"),
    ("phil", "PHP"),
    ("phlm", "PHM"),
    ("1pt", "1PE"),
    ("2pt", "2PE"),
];

pub(super) struct Group {
    pub name: &'static str,
    pub first: u32,
    pub last: u32,
    pub also: &'static [&'static str],
}

const fn group(name: &'static str, first: u32, last: u32, also: &'static [&'static str]) -> Group {
    Group {
        name,
        first,
        last,
        also,
    }
}

pub(super) const GROUPS: &[Group] = &[
    group("pentateuch", 1, 5, &["torah", "law"]),
    group("history", 6, 17, &["historical"]),
    group("wisdom", 18, 22, &["poetry", "poetical"]),
    group("prophets", 23, 39, &["prophet"]),
    group("major", 23, 27, &["majorprophets"]),
    group("minor", 28, 39, &["minorprophets"]),
    group("gospels", 40, 43, &["gospel"]),
    group("paul", 45, 57, &["pauline", "pauls"]),
    group("epistles", 45, 65, &["letters", "epistle"]),
];
