import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLI_SCANS, problemsAcross, problemsIn, problemsInScan, SCANS } from './core.mjs';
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
const sink = 'pub(crate) fn add_moved() {}\npub(crate) struct Moved;\nimpl Annotations {\n    pub(crate) fn counts(&self) {}\n}\n';
const sinkBuild = `${'pub(crate) fn add_moved() {}\n'}impl Moved {\n    pub(crate) fn build() {}\n}\n`;
const user = (use, body = '') => `use crate::annotation::${use};\nfn g() { ${body} }\n`;
const listed = (borrowed, pieces = 0) => ({ annotation: { pieces: 0, borrowed: 0 }, annotation_move: { pieces, borrowed } });

const LIB = ['lib.rs', 'pub mod page;\nmod database;\npub mod study_folder;'];
const PAGE = ['page/mod.rs', 'mod tests;\nmod file;\npub use file::open;\npub struct Page;\nfn secret() {}\npub(super) fn seam() {}\nimpl Page {\n    pub fn show(&self) {}\n    fn hidden(&self) {}\n    pub(super) fn wider(&self) {}\n}\nimpl Drop for Page {\n    fn drop(&mut self) {}\n}\n'];
const FILE = ['page/file.rs', 'pub fn open() {}\npub fn parse() {}\n'];
const tested = (text, ...more) => [LIB, PAGE, FILE, ['page/tests.rs', text], ...more];
const SURFACE = [
  'use super::*;\nfn t() { let p = Page; p.show(); open(); drop(p); }',
  'use super::*;\nfn secret() {}\nfn t() { secret(); }',
  'use super::{Page, open};\nfn t() {}',
  'use super::*;\nfn t(secret: u8) { f(secret); }',
  "use super::*;\nfn t() { let hidden = 1; let n = a.hidden_count(); x.wider_view(); }",
  'use super::*;\nfn t() { let s = "secret()"; }',
];
const SURFACE_BAD = [
  'use super::*;\nfn t() { secret(); }',
  'use super::secret;\nfn t() {}',
  'use crate::page::secret;\nfn t() {}',
  'use super::*;\nfn t(p: Page) { p.hidden(); }',
  'use super::*;\nfn t(p: Page) { p.wider(); }',
  'use super::*;\nfn t() { parse(); }',
  'use super::*;\nfn t() { super::file::parse(); }',
  'use super::*;\nfn t() { seam(); }',
];

const APP = ['app/src-tauri/src/main.rs', 'use wb_core_next::bible::Bible;\nuse wb_core_next::{reference, style::Style};'];
const modsWith = (names) => [
  ['lib.rs', `${names.map((n) => `pub mod ${n};`).join('\n')}\nmod database;`],
  ...names.map((n) => [`${n}/mod.rs`, 'pub struct X;']),
  ['database.rs', 'pub struct D;'],
];
const THREE = modsWith(['bible', 'reference', 'style']);
const calledBy = (unwired, ...callers) => ({ unwired, callers: callers.map(([path, text]) => ({ path, code: readRust(text).code })) });

const ACROSS = {
  'core-wired': {
    good: [
      [THREE, calledBy([], APP)],
      [modsWith(['bible']), calledBy([], ['crates/wb-cli/src/lib.rs', 'use wb_core_next::bible::Bible;'])],
      [modsWith(['legend']), calledBy(['legend'])],
      [[...modsWith(['legend']), ['legend/tests.rs', 'fn t() {}']], calledBy(['legend'])],
      [THREE, calledBy([], APP, ['app/src-tauri/src/more.rs', 'let x = wb_core_next::bible::Bible::open(p);'])],
    ],
    bad: [
      [THREE, calledBy([])],
      [THREE, calledBy([], ['app/src-tauri/src/main.rs', 'use wb_core::bible::Bible;\nlet s = "wb_core_next::style";\n// wb_core_next::reference'])],
      [THREE, calledBy([], ['app/src-tauri/src/main.rs', 'use wb_core_next::{reference, style::Style};'])],
      [THREE, calledBy(['bible'], APP)],
      [THREE, calledBy(['legend'], APP)],
      [THREE, calledBy([], ['app/src-tauri/src/main.rs', 'use wb_core_next::bible::Bible;\nuse wb_core_next::reference;\nuse wb_core_next::styles::Style;'])],
      [modsWith(['page']), calledBy(['page'])],
      [THREE, calledBy(['database'], APP)],
    ],
  },
  'core-depth': {
    good: [
      [[['page.rs', lines(5000)]], { page: { pieces: 0, borrowed: 0 } }],
      [[['page.rs', 'pub fn a() {}\npub struct B { pub c: u8 }\npub(crate) fn d() {}\npub(super) fn e() {}']], { page: { pieces: 3, borrowed: 0 } }],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', user('{add_moved, Moved}')]], listed(2)],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', user('add_moved')]], listed(1)],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', 'use crate::annotation;\nfn g() { annotation::add_moved(); }']], listed(1)],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', user('Annotations', 'a.counts();')]], listed(1)],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', 'fn add_moved() {}\nfn g() { add_moved(); }']], listed(0)],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', 'use crate::bible::Bible;\nfn g() { a.counts(); }']], listed(0)],
      [[['annotation/mod.rs', sink], ['annotation/words.rs', 'use super::add_moved;\nfn g() { add_moved(); }']], { annotation: { pieces: 0, borrowed: 0 } }],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', user('add_moved') + '#[cfg(test)]\nmod tests { use crate::annotation::Moved; }']], listed(1)],
      [[['annotation/mod.rs', sink], ['annotation_move/tests.rs', user('Moved')], ['annotation_move/mod.rs', 'pub fn a() {}']], listed(0, 1)],
      [[['annotation/mod.rs', sinkBuild], ['annotation_move/mod.rs', user('add_moved', 'a.build();')]], listed(1)],
      [[['annotation/mod.rs', sinkBuild + 'fn own() { crate::annotation::add_moved(); }'], ['annotation_move/mod.rs', 'fn g() {}']], listed(0)],
      [[['lib.rs', lines(900)]], {}],
    ],
    bad: [
      [[['page.rs', 'pub fn a() {}\npub fn b() {}']], { page: { pieces: 1, borrowed: 0 } }],
      [[['page.rs', 'pub fn a() {}']], { page: { pieces: 2, borrowed: 0 } }],
      [[['page.rs', 'pub fn a() {}']], {}],
      [[['page.rs', 'pub fn a() {}']], { page: { pieces: 1 } }],
      [[['page.rs', 'pub fn a() {}']], { page: { pieces: 1, borrowed: 0 }, trail: { pieces: 0, borrowed: 0 } }],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', user('{add_moved, Moved}')]], listed(1)],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', user('{add_moved, Moved}')]], listed(3)],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', user('Annotations', 'a.counts();')]], listed(0)],
      [[['annotation/mod.rs', sink], ['annotation_move/mod.rs', 'use crate::{annotation, bible};\nfn g() { annotation::Moved; }']], listed(0)],
    ],
  },
  'core-test-surface': {
    good: [
      ...SURFACE.map((text) => [tested(text), {}]),
      [[LIB, ['database.rs', 'pub fn open() {}'], ['database/tests.rs', 'use super::*;\nfn t() { let a = 1; }']], {}],
      [[LIB, ['study_folder/mod.rs', 'mod tests;\nimpl Folder {\n    pub(super) fn backup_with(&self) {}\n}'], ['study_folder/tests.rs', 'use super::*;\nfn t(f: Folder) { f.backup_with(); }']], {}],
      [[LIB, PAGE, FILE, ['other/tests.rs', 'use super::*;\nfn t() { secret(); }']], {}],
      [[LIB, ['page/mod.rs', 'pub mod file;\nmod tests;'], FILE, ['page/tests.rs', 'use super::*;\nfn t() { super::file::parse(); }']], {}],
      [[LIB, ['page/mod.rs', 'mod tests;\nimpl Page {\n    fn hidden(&self) {}\n}'], ['study_folder/mod.rs', 'impl Folder {\n    pub fn hidden(&self) {}\n}'], ['page/tests.rs', 'use super::*;\nfn t(f: Folder) { f.hidden(); }']], {}],
      [[LIB, PAGE, FILE, ['page/tests.rs', "use super::*;\nfn t<'secret>(x: &'secret u8) {}"]], {}],
      [[LIB, PAGE, FILE, ['page/tests.rs', 'use super::tests::helper;\nfn t() {}']], {}],
    ],
    bad: [
      ...SURFACE_BAD.map((text) => [tested(text), {}]),
      [[LIB, ['database.rs', 'pub fn open() {}'], ['database/tests.rs', 'use super::*;\nfn t() { open(); }']], {}],
      [[LIB, ['study_folder/mod.rs', 'mod tests;\nimpl Folder {\n    pub(super) fn another_with(&self) {}\n}'], ['study_folder/tests.rs', 'use super::*;\nfn t(f: Folder) { f.another_with(); }']], {}],
      [[LIB, PAGE, FILE, ['page/tests/deep.rs', 'use super::*;\nfn t() { secret(); }']], {}],
    ],
  },
};

const across = (name, files, list) =>
  problemsAcross(files.map(([path, text]) => ({ path, text })), { [name]: list }, scan(name));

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
