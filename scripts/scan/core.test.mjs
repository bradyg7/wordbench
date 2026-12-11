import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLI_SCANS, problemsAcross, problemsIn, problemsInScan, SCANS } from './core.mjs';
import { LIMIT } from './core-size.mjs';
import { RETIRED, avoidedFrom, namesIn } from './core-names.mjs';
import { readFileSync } from 'node:fs';
import { readRust } from './rust.mjs';

const scan = (name) => [SCANS.find((s) => s.about.name === name)];
const hits = (name, path, text) => problemsIn(path, text, scan(name));

const CASES = {
  'core-layers': {
    good: [
      ['bible/mod.rs', 'use crate::reference::Book;\nuse crate::{Error, Result};'],
      ['reference/anchor.rs', 'use crate::reference::Spot; // crate::bible is mentioned only here'],
      ['lib.rs', 'pub mod reference;\npub mod bible;'],
      ['bible.rs', 'let s = "crate::page::Page";'],
    ],
    bad: [
      ['reference/mod.rs', 'use crate::bible::Bible;'],
      ['bible.rs', 'use crate::study_folder::read;'],
      ['reference/mod.rs', 'use crate::{Error, bible::Bible};'],
      ['reference/mod.rs', 'use wb_core::places::Span;'],
      ['nowhere.rs', 'pub fn f() {}'],
    ],
  },
  'core-disk': {
    good: [
      ['study_folder/mod.rs', 'use std::fs;\nfs::write(path, text)?;'],
      ['page.rs', 'let msg = "fs::write failed"; // std::fs is study_folder\'s'],
      ['page.rs', '#[cfg(test)]\nmod tests { use std::fs; }'],
      ['database.rs', 'let meta = std::fs::metadata(path)?;'],
    ],
    bad: [
      ['page.rs', 'use std::fs;'],
      ['page.rs', 'std::fs::read_to_string(p)?;'],
      ['page.rs', 'let f = File::create(p)?;'],
      ['trail.rs', 'OpenOptions::new().append(true);'],
      ['database.rs', 'std::fs::read(path)?;'],
      ['bible/mod.rs', 'std::fs::metadata(path)?;'],
    ],
  },
  'core-database': {
    good: [
      ['database.rs', 'Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)?;'],
      ['bible/mod.rs', 'use crate::database::Database;\npub struct Bible { db: Database }'],
      ['bible/text.rs', 'use rusqlite::params;'],
      ['page.rs', 'let s = "rusqlite";'],
    ],
    bad: [
      ['database.rs', 'Connection::open(path)?;'],
      ['database.rs', 'Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_WRITE)?;'],
      ['database.rs', 'Connection::open_with_flags(path, flags)?;'],
      ['bible/text.rs', 'Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;'],
      ['bible/mod.rs', 'pub struct Bible { pub db: Database }'],
      ['bible/mod.rs', 'pub fn conn(&self) -> &Connection { self.db.conn() }'],
      ['page.rs', 'use rusqlite::Connection;'],
      ['page.rs', 'use crate::database::Database;'],
    ],
  },
  'core-no-crash': {
    good: [
      ['reference/mod.rs', 'let n = text.parse().unwrap_or(u32::MAX);'],
      ['reference/mod.rs', 'let s = "never unwrap() here"; // or panic!'],
      ['reference/mod.rs', "fn f<'a>(x: &'a str) -> &'a str { x }"],
      ['reference/tests.rs', 'let v = parse("Gen 1").unwrap();'],
      ['reference/mod.rs', '#[cfg(test)]\nmod tests { fn t() { f().unwrap(); } }'],
    ],
    bad: [
      ['reference/mod.rs', 'let v = parse(text).unwrap();'],
      ['reference/mod.rs', 'let v = parse(text).expect("a book");'],
      ['reference/mod.rs', 'panic!("no book");'],
      ['reference/mod.rs', "fn f<'a>(x: &'a str) { let c = '\"'; g().unwrap(); }"],
      ['reference/mod.rs', 'todo!()'],
    ],
  },
  'core-typed': {
    good: [
      ['page.rs', '#[derive(Serialize)]\npub struct Page { pub title: String }'],
      ['reference/tests.rs', 'use serde_json::Value;'],
      ['page.rs', 'let s = "json!({})";'],
    ],
    bad: [
      ['page.rs', 'pub fn read() -> serde_json::Value {}'],
      ['page.rs', 'let v = json!({ "title": t });'],
      ['page.rs', 'use serde_json::{Map, Value};'],
    ],
  },
  'core-no-comments': {
    good: [
      ['page.rs', 'let url = "https://example.com/a//b";'],
      ['page.rs', 'let s = "/* not a comment */";'],
      ['page.rs', "let c = '/';"],
      ['page.rs', '#[expect(clippy::too_many_lines, reason = "one match on every command")]'],
    ],
    bad: [
      ['page.rs', '// A page keeps its id when renamed.'],
      ['page.rs', 'let x = 1; // why'],
      ['page.rs', '/// Opens the page.'],
      ['page.rs', '//! The pages.'],
      ['page.rs', '/* changed */'],
      ['page/tests.rs', '#[test]\nfn t() {} // a test comment'],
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
      ['reference/mod.rs', 'pub fn place_of(typed: &str) {}'],
      ['page.rs', 'pub struct ThreadColor;'],
      ['page.rs', 'pub fn library_root() {}'],
      ['page.rs', 'pub enum Where { Shelf, Folder }'],
    ],
  },
  'core-every-kind': {
    good: [
      ['annotation/span.rs', 'fn f(a: &Anchor) { match a { Anchor::Lemma(_) => 1, Anchor::Text { book, .. } => 2 }; }'],
      ['page.rs', 'fn f(n: u32) { match n { 0 => 1, _ => 2 }; }'],
      ['page.rs', 'fn f(a: &Anchor) { match a.kind() { AnchorKind::Word | AnchorKind::Phrase => { 1 } AnchorKind::Verse | AnchorKind::Verses | AnchorKind::Lemma => 2 }; }'],
      ['page.rs', 'fn f(a: &Anchor) { match (a, 1) { (Anchor::Lemma(s), _) => 1, (Anchor::Text { .. }, n) => n }; }'],
    ],
    bad: [
      ['page.rs', 'fn f(a: &Anchor) { match a { Anchor::Lemma(_) => 1, _ => 2 }; }'],
      ['page.rs', 'fn f(a: &Anchor) { match a { Anchor::Text { book, .. } => { 1 } other => 2 }; }'],
      ['page.rs', 'fn f(a: &Anchor) { match a.kind() { AnchorKind::Word => 1, _ if true => 2, AnchorKind::Lemma => 3 }; }'],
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

const lines = (n) => 'fn f() {}\n'.repeat(n);
const listed = (n, more = {}) => ({ page: { lines: n, reason: 'one job, many steps', instead: ['split by step: why not', 'a trait: why not', 'two kinds: why not'], ...more } });

const ACROSS = {
  'core-size': {
    good: [
      [[['page.rs', lines(LIMIT)]], {}],
      [[['page/mod.rs', lines(LIMIT / 2)], ['page/file.rs', lines(LIMIT / 2)]], {}],
      [[['page.rs', lines(LIMIT - 10) + '\n\n\n' + '#[cfg(test)]\nmod tests {\n' + lines(300) + '}']], {}],
      [[['page.rs', lines(LIMIT - 1) + '// a\n// b\n']], {}],
      [[['page/mod.rs', lines(LIMIT)], ['page/tests.rs', lines(LIMIT * 2)], ['page/tests/scratch.rs', lines(LIMIT)]], {}],
      [[['page.rs', lines(LIMIT + 50)]], listed(LIMIT + 50)],
      [[['lib.rs', lines(LIMIT * 2)]], {}],
    ],
    bad: [
      [[['page.rs', lines(LIMIT + 1)]], {}],
      [[['page/mod.rs', lines(LIMIT / 2 + 1)], ['page/file.rs', lines(LIMIT / 2)]], {}],
      [[['page.rs', lines(LIMIT + 51)]], listed(LIMIT + 50)],
      [[['page.rs', lines(LIMIT + 49)]], listed(LIMIT + 50)],
      [[['page.rs', lines(LIMIT)]], listed(LIMIT + 50)],
      [[['page.rs', lines(LIMIT + 50)]], listed(LIMIT + 50, { reason: ' ' })],
      [[['page.rs', lines(LIMIT + 50)]], listed(LIMIT + 50, { instead: ['only one'] })],
      [[['margin.rs', lines(10)]], listed(LIMIT + 50)],
    ],
  },
};

const across = (name, files, list) =>
  problemsAcross(files.map(([path, text]) => ({ path, text })), list, scan(name));

for (const [name, { good, bad }] of Object.entries(ACROSS)) {
  test(`${name} lets through good modules`, () => {
    for (const [files, list] of good) assert.deepEqual(across(name, files, list), [], files.map(([p]) => p).join(', '));
  });
  test(`${name} catches bad modules`, () => {
    for (const [files, list] of bad) assert.ok(across(name, files, list).length > 0, `missed: ${files.map(([p, t]) => `${p} (${t.split('\n').length})`).join(', ')} ${JSON.stringify(list).slice(0, 80)}`);
  });
}

test('every scan has its proof', () => {
  assert.deepEqual(SCANS.map((s) => s.about.name).sort(), [...Object.keys(CASES), ...Object.keys(ACROSS)].sort());
});

test('core-no-comments reads JavaScript too', () => {
  const good = [
    "const url = 'https://example.com//x';",
    'const re = /\\/\\/|\\/\\*/g;',
    'const t = `a // b ${1 / 2} /* c */`;',
    'const half = total / 2 / 3;',
    "const s = x.replace(/[/]/g, '');",
  ];
  for (const text of good) assert.deepEqual(problemsInScan('x.mjs', text), [], text);
  const bad = ['// a reason', 'const a = 1; // why', '/* block */', 'const re = /x/; // after a regex', 'const h = a / 2; // after a division'];
  for (const text of bad) assert.ok(problemsInScan('x.mjs', text).length > 0, `missed: ${text}`);
});

const SAMPLE = [
  '### Reference',
  'A pointer. *Avoid:* place, span, pencil line, saved list. *In code:* `Spot`. *Decided:* the person, 2026-12-11.',
  '',
  '### Page',
  'A page. *Avoid:* note (a **margin note** is its own thing), highlight (that is an annotation), entry. *Decided:* x.',
  '',
  '### Toast',
  'A toast. *Avoid:* pop-up, float or floating window, snackbar, which here means a bar; a saved arrangement is a word. *Decided:* x.',
  '',
].join('\n');

const named = (glossary, path, text) => namesIn(avoidedFrom(glossary), path, readRust(text));

test('core-names reads the Avoid lines of a glossary', () => {
  const list = avoidedFrom(SAMPLE);
  const find = (term) => list.find((a) => a.term === term);
  assert.deepEqual(find('span'), { term: 'span', words: ['span'], glossaryWord: 'Reference', qualifier: null });
  assert.equal(find('pencil line').words.join(' '), 'pencil line');
  assert.equal(find('note').qualifier, 'a **margin note** is its own thing');
  assert.equal(find('highlight').qualifier, 'that is an annotation');
  assert.ok(find('floating window'));
  assert.ok(find('float'));
  assert.equal(find('arrangement'), undefined);
  assert.equal(find('margin'), undefined);
  assert.equal(find('annotation'), undefined);
});

test('core-names ignores the explanation after which and catches plurals', () => {
  const list = avoidedFrom(SAMPLE);
  assert.ok(list.some((a) => a.term === 'snackbar'));
  assert.equal(list.filter((a) => a.glossaryWord === 'Toast').length, 4);
  assert.equal(named(SAMPLE, 'page.rs', 'pub fn snackbars() {}').length, 1);
});

test('core-names catches span with the glossary word reference', () => {
  const found = named(SAMPLE, 'annotation/words.rs', 'pub fn span_of(a: u8) {}');
  assert.equal(found.length, 1);
  assert.match(found[0].message, /span/);
  assert.match(found[0].message, /the glossary word is Reference/);
});

test('core-names catches a word added to a glossary Avoid line without a scan change', () => {
  const text = 'pub fn gizmo_count() {}';
  assert.deepEqual(named(SAMPLE, 'page.rs', text), []);
  const added = SAMPLE.replace('place, span,', 'place, span, gizmo,');
  assert.equal(named(added, 'page.rs', text).length, 1);
});

test('core-names catches a multi-word avoided term in a name', () => {
  assert.equal(named(SAMPLE, 'page.rs', 'fn pencil_line() {}').length, 1);
  assert.equal(named(SAMPLE, 'page.rs', 'pub struct SavedList;').length, 1);
  assert.deepEqual(named(SAMPLE, 'page.rs', 'pub struct SavedFile; fn list_pencil() {}'), []);
});

test('core-names does not avoid a word that is only inside a qualifier', () => {
  assert.deepEqual(named(SAMPLE, 'page.rs', 'pub fn margin_color() {}'), []);
  assert.deepEqual(named(SAMPLE, 'page.rs', 'pub fn annotation_id() {}'), []);
  assert.deepEqual(named(SAMPLE, 'page.rs', 'pub fn arrangement() {}'), []);
});

test('core-names keeps the qualifier with the hit and lets verbs through', () => {
  const found = named(SAMPLE, 'page.rs', 'pub fn highlight_all() {}');
  assert.equal(found[0].qualifier, 'that is an annotation');
  assert.deepEqual(named(SAMPLE.replace('place,', 'mark,'), 'page.rs', 'pub fn mark_seen() {}'), []);
});

test('the real glossary avoids every word the old list retired', () => {
  const list = avoidedFrom(readFileSync(new URL('../../GLOSSARY.md', import.meta.url), 'utf8'));
  for (const word of Object.keys(RETIRED)) assert.ok(list.some((a) => a.term === word), word);
});

const cliHits = (path, text) => problemsIn(path, text, CLI_SCANS);

test('the wb-next command is scanned for comments, crashes, loose JSON and retired names', () => {
  assert.deepEqual(
    CLI_SCANS.map((s) => s.about.name).sort(),
    ['core-names', 'core-no-comments', 'core-no-crash', 'core-typed'],
  );
  const bad = [
    ['annotation_cmd.rs', '// shows one\nfn f() {}'],
    ['move_cmd.rs', 'fn f() { run().unwrap(); }'],
    ['json.rs', 'pub fn out() -> serde_json::Value {}'],
    ['show.rs', 'pub fn library_root() {}'],
  ];
  for (const [path, text] of bad) assert.ok(cliHits(path, text).length > 0, `missed in ${path}: ${text}`);
});

test('the wb-next command may touch the disk, name any layer and use the old words of its own modules', () => {
  const good = [
    ['move_cmd.rs', 'use std::path::Path;\nfn f(p: &Path) { std::fs::read(p); }'],
    ['lib.rs', 'use wb_core_next::annotation::Annotations;\nmod args;'],
    ['legend_cmd.rs', 'use crate::show::table;'],
    ['args.rs', 'fn g() { let n = s.parse().unwrap_or(0); }'],
    ['show.rs', '#[cfg(test)]\nmod tests { fn t() { f().unwrap(); } }'],
  ];
  for (const [path, text] of good) assert.deepEqual(cliHits(path, text), [], `${path}: ${text}`);
});
