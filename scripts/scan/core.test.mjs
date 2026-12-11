// The proof for each core scan: code it must let through (including the traps: a word inside a message or a comment,
// a lifetime that looks like a quote, test code) and code it must catch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { problemsIn, SCANS } from './core.mjs';
import { LIMIT } from './core-size.mjs';

const scan = (name) => [SCANS.find((s) => s.about.name === name)];
const hits = (name, path, text) => problemsIn(path, text, scan(name));

const CASES = {
  'core-layers': {
    good: [
      ['bible/mod.rs', 'use crate::place::Book;\nuse crate::{Error, Result};'],
      ['place/anchor.rs', 'use crate::place::Spot; // crate::bible is mentioned only here'],
      ['lib.rs', 'pub mod place;\npub mod bible;'],
      ['bible.rs', 'let s = "crate::page::Page";'],
    ],
    bad: [
      ['place/mod.rs', 'use crate::bible::Bible;'],
      ['bible.rs', 'use crate::study_folder::read;'],
      ['place/mod.rs', 'use crate::{Error, bible::Bible};'],
      ['place/mod.rs', 'use wb_core::places::Span;'],
      ['nowhere.rs', 'pub fn f() {}'],
    ],
  },
  'core-disk': {
    good: [
      ['study_folder/mod.rs', 'use std::fs;\nfs::write(path, text)?;'],
      ['page.rs', 'let msg = "fs::write failed"; // std::fs is study_folder\'s'],
      ['page.rs', '#[cfg(test)]\nmod tests { use std::fs; }'],
    ],
    bad: [
      ['page.rs', 'use std::fs;'],
      ['page.rs', 'std::fs::read_to_string(p)?;'],
      ['page.rs', 'let f = File::create(p)?;'],
      ['trail.rs', 'OpenOptions::new().append(true);'],
    ],
  },
  'core-database': {
    good: [
      ['bible/text.rs', 'Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)?;'],
      ['page.rs', 'let s = "rusqlite";'],
    ],
    bad: [
      ['bible/text.rs', 'Connection::open(path)?;'],
      ['bible/text.rs', 'Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_WRITE)?;'],
      ['bible/text.rs', 'Connection::open_with_flags(path, flags)?;'],
      ['page.rs', 'use rusqlite::Connection;'],
    ],
  },
  'core-no-crash': {
    good: [
      ['place/mod.rs', 'let n = text.parse().unwrap_or(u32::MAX);'],
      ['place/mod.rs', 'let s = "never unwrap() here"; // or panic!'],
      ['place/mod.rs', "fn f<'a>(x: &'a str) -> &'a str { x }"],
      ['place/tests.rs', 'let v = parse("Gen 1").unwrap();'],
      ['place/mod.rs', '#[cfg(test)]\nmod tests { fn t() { f().unwrap(); } }'],
    ],
    bad: [
      ['place/mod.rs', 'let v = parse(text).unwrap();'],
      ['place/mod.rs', 'let v = parse(text).expect("a book");'],
      ['place/mod.rs', 'panic!("no book");'],
      ['place/mod.rs', "fn f<'a>(x: &'a str) { let c = '\"'; g().unwrap(); }"],
      ['place/mod.rs', 'todo!()'],
    ],
  },
  'core-size': {
    good: [
      ['page.rs', 'fn f() {}\n'.repeat(LIMIT - 1)],
      ['page.rs', 'fn f() {}\n'.repeat(LIMIT - 10) + '#[cfg(test)]\nmod tests {\n' + 'fn t() {}\n'.repeat(200) + '}'],
      ['place/tests.rs', 'fn t() {}\n'.repeat(LIMIT * 2)],
    ],
    bad: [['page.rs', 'fn f() {}\n'.repeat(LIMIT + 1)]],
  },
  'core-typed': {
    good: [
      ['page.rs', '#[derive(Serialize)]\npub struct Page { pub title: String }'],
      ['place/tests.rs', 'use serde_json::Value;'],
      ['page.rs', 'let s = "json!({})";'],
    ],
    bad: [
      ['page.rs', 'pub fn read() -> serde_json::Value {}'],
      ['page.rs', 'let v = json!({ "title": t });'],
      ['page.rs', 'use serde_json::{Map, Value};'],
    ],
  },
  'core-no-history': {
    good: [
      ['page.rs', '// A page keeps its id when renamed, so links to it hold.'],
      ['page.rs', 'let s = "see #147 on 2026-12-10";'],
      ['page.rs', '/// Verse 3 of chapter 2 is the first one shown.'],
    ],
    bad: [
      ['page.rs', '// Added for #147.'],
      ['page.rs', '// Ticket R12 asked for this.'],
      ['page.rs', '/* changed 2026-12-10 */'],
      ['page.rs', '// See docs/archive/old-plan.md.'],
      ['page.rs', '// Per NB-3.2 in the sheet.'],
    ],
  },
  'core-names': {
    good: [
      ['annotation.rs', 'pub struct Annotation { mark_color: u8 }'],
      ['page.rs', 'let msg = "No thread here."; // threads are folders now'],
      ['page.rs', 'pub fn desktop_path() {}'],
      ['trail.rs', 'pub fn mark_seen(id: &str) {}'],
    ],
    bad: [
      ['marks.rs', 'pub fn read() {}'],
      ['page.rs', 'pub fn mark_place() {}'],
      ['page.rs', 'pub struct ThreadColor;'],
      ['page.rs', 'pub fn library_root() {}'],
      ['page.rs', 'pub enum Where { Shelf, Folder }'],
    ],
  },
};

for (const [name, { good, bad }] of Object.entries(CASES)) {
  test(`${name} lets through good code`, () => {
    for (const [path, text] of good) assert.deepEqual(hits(name, path, text), [], `${path}: ${text.slice(0, 80)}`);
  });
  test(`${name} catches bad code`, () => {
    for (const [path, text] of bad) assert.ok(hits(name, path, text).length > 0, `missed in ${path}: ${text.slice(0, 80)}`);
  });
}

test('every scan has its proof', () => {
  assert.deepEqual(SCANS.map((s) => s.about.name).sort(), Object.keys(CASES).sort());
});
