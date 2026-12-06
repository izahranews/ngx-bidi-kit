// node --test projects/ngx-bidi-kit/cli-test/
// Each defect is planted in a temporary folder; the checker must report exactly it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  checkCss, checkCssText, checkTemplateText, checkTranslations, extractComponentStyles, parseJsonStrict, placeholders, run,
} from '../cli/bidi-kit.mjs';

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'cli', 'bidi-kit.mjs');

function folder(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bidi-kit-'));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  }
  return dir;
}

const GOOD = {
  'en.json': { app: { title: 'Your invoices', hello: 'Hello {{ name }}', count: '{count, plural, one {# item} other {# items}}' }, ok: 'OK' },
  'fr.json': { app: { title: 'Vos factures', hello: 'Bonjour {{name}}', count: '{count, plural, one {# article} other {# articles}}' }, ok: 'OK' },
  'ar.json': { app: { title: 'الفواتير', hello: 'مرحبا {{name}}', count: '{count, plural, one {# عنصر} other {# عناصر}}' }, ok: 'حسنا' },
};
const ALLOW_OK = { sameAsBase: ['ok'] };

const rules = (problems) => problems.map((p) => `${p.file}|${p.key}|${p.rule}`).sort();

test('a correct set of files has no problem', () => {
  assert.deepEqual(checkTranslations(folder(GOOD), { allow: ALLOW_OK }), []);
});

test('each planted defect is reported, and only it', () => {
  const cases = [
    ['missing-key', (f) => delete f['fr.json'].app.title, ['fr.json|app.title|missing-key']],
    ['extra-key', (f) => (f['ar.json'].app.old = 'قديم'), ['ar.json|app.old|extra-key']],
    ['empty-value', (f) => (f['fr.json'].app.title = '  '), ['fr.json|app.title|empty-value']],
    ['placeholder renamed', (f) => (f['fr.json'].app.hello = 'Bonjour {{nom}}'), ['fr.json|app.hello|placeholder-mismatch']],
    ['placeholder dropped', (f) => (f['ar.json'].app.hello = 'مرحبا'), ['ar.json|app.hello|placeholder-mismatch']],
    ['ICU variable renamed', (f) => (f['fr.json'].app.count = '{n, plural, one {# article} other {# articles}}'), ['fr.json|app.count|placeholder-mismatch']],
    ['untranslated copy', (f) => (f['fr.json'].app.title = 'Your invoices'), ['fr.json|app.title|same-as-base']],
    ['English left in Arabic', (f) => (f['ar.json'].app.title = 'Your invoices'), ['ar.json|app.title|rtl-without-rtl-text']],
    ['one English word left in Arabic', (f) => (f['ar.json'].app.title = 'Invoices'), ['ar.json|app.title|rtl-without-rtl-text']],
    ['French left in Arabic', (f) => (f['ar.json'].app.title = 'Factures'), ['ar.json|app.title|rtl-without-rtl-text']],
    ['number instead of text', (f) => (f['fr.json'].app.title = 3), ['fr.json|app.title|missing-key', 'fr.json|app.title|not-a-string']],
  ];
  for (const [name, plant, expected] of cases) {
    const files = structuredClone(GOOD);
    plant(files);
    assert.deepEqual(rules(checkTranslations(folder(files), { allow: ALLOW_OK })), expected, name);
  }
});

test('duplicate keys, which JSON.parse hides, are reported with their line', () => {
  const dir = folder({ ...GOOD, 'fr.json': '{\n "ok": "OK",\n "app": {\n  "title": "Factures",\n  "hello": "Bonjour {{name}}",\n  "count": "{count, plural, one {# article} other {# articles}}",\n  "title": "Facture"\n }\n}' });
  const p = checkTranslations(dir, { allow: ALLOW_OK });
  assert.deepEqual(p.map((x) => [x.rule, x.key, x.line]), [['duplicate-key', 'app.title', 7]]);
});

test('invalid JSON is reported with its line, without stopping the other files', () => {
  const dir = folder({ ...GOOD, 'fr.json': '{\n "ok": "OK",\n "app": { "title": "x", }\n}' });
  const p = checkTranslations(dir, { allow: ALLOW_OK });
  assert.equal(p.length, 1);
  assert.equal(p[0].rule, 'invalid-json');
  assert.equal(p[0].line, 3);
});

test('a byte order mark is accepted', () => {
  const dir = folder({ ...GOOD, 'fr.json': '﻿' + JSON.stringify(GOOD['fr.json']) });
  assert.deepEqual(checkTranslations(dir, { allow: ALLOW_OK }), []);
});

test('values without letters and allowed keys are not flagged as untranslated', () => {
  const files = structuredClone(GOOD);
  for (const f of Object.values(files)) f.sep = '—';
  files['en.json'].brand = 'Acme Cloud';
  files['fr.json'].brand = 'Acme Cloud';
  files['ar.json'].brand = 'Acme Cloud';
  assert.deepEqual(checkTranslations(folder(files), { allow: { sameAsBase: ['ok', 'brand'], rtlWithoutRtlText: ['brand'] } }), []);
  assert.deepEqual(rules(checkTranslations(folder(files), { allow: ALLOW_OK })),
    ['ar.json|brand|rtl-without-rtl-text', 'fr.json|brand|same-as-base']);
});

test('no false alarm on words that are rightly the same', () => {
  const files = structuredClone(GOOD);
  const same = { url: 'https://example.com/help', mail: 'contact@example.com', acro: 'ICE', phone: '+212 6XX XX XX XX',
    unit: '{{count}} km', mixed: 'PDF / CSV' };
  for (const f of Object.values(files)) Object.assign(f, same);
  files['en.json'].word = 'Description'; // one word, the same in English and French
  files['fr.json'].word = 'Description';
  files['ar.json'].word = 'الوصف';
  assert.deepEqual(checkTranslations(folder(files), { allow: ALLOW_OK }), []);
});

test('placeholders: double braces, ICU and simple braces', () => {
  assert.deepEqual(placeholders('Hi {{ name }}, {{n}}'), ['n', 'name']);
  assert.deepEqual(placeholders('{count, plural, one {# x} other {# y}} for {user}'), ['count', 'user']);
  assert.deepEqual(placeholders('no placeholder'), []);
  assert.deepEqual(placeholders('{n, plural, =0 {none} one {{who} has one} other {{who} has #}}'), ['n', 'who']);
  assert.deepEqual(placeholders('{g, select, male {he} female {she} other {they}} paid {amount, number, ::currency/EUR}'), ['amount', 'g']);
  assert.deepEqual(placeholders("Use '{literal}' braces"), []);
  assert.deepEqual(placeholders('{0} of {1}'), ['0', '1']);
  assert.deepEqual(placeholders('broken {n, plural, one {x'), ['n']); // unclosed: no crash
});

test('strict JSON reader agrees with JSON.parse on valid input', () => {
  const sample = { a: 1, b: [true, null, -2.5e3, 'x\\"y'], c: { d: 'é ا' } };
  assert.deepEqual(parseJsonStrict(JSON.stringify(sample)).value, sample);
  assert.throws(() => parseJsonStrict('{"a": 1} x'));
  assert.throws(() => parseJsonStrict("{'a': 1}"));
});

/* ---------------------------------------------------------------- CSS */

test('every physical property is reported with its logical replacement', () => {
  const css = `.a {
  margin-left: 4px; padding-right: 2px;
  left: 0;
  right: auto;
  border-top-left-radius: 3px;
  text-align: right;
  float: left;
  border-left: 1px solid;
}`;
  const p = checkCssText(css).map((x) => `${x.line} ${x.message}`);
  assert.deepEqual(p, [
    '2 margin-left → margin-inline-start', '2 padding-right → padding-inline-end',
    '3 left → inset-inline-start', '4 right → inset-inline-end',
    '5 border-top-left-radius → border-start-start-radius',
    '6 text-align: right → text-align: end', '7 float: left → float: inline-start',
    '8 border-left → border-inline-start',
  ]);
});

test('no false alarm: logical properties, selectors, comments, strings, urls, ignore comments', () => {
  const css = `.float-left:hover { margin-inline-start: 4px; inset-inline-end: 0; text-align: start; }
.left, .is-right { top: 0; }
/* margin-left: 4px in a comment */
// padding-left: 2px in an SCSS comment
.x::before { content: "left: 0"; background: url(http://example.com/left:0.png); }
.y { left: 0; } /* bidi-kit-ignore */
/* bidi-kit-ignore-next-line */
.z { right: 0; }
.w { text-align: center; float: none; }`;
  assert.deepEqual(checkCssText(css), []);
});

test('asymmetric shorthands are reported; symmetric ones are not', () => {
  const css = `.a { inset: 0 auto 0 0; }
.b { margin: 0 8px 0 16px !important; }
.c { padding: calc(1px + 2px) 4px 0 var(--x); }
.d { border-radius: 8px 0 0 8px; }
.e { border-radius: 4px 4px 0 0 / 2px; }
.ok1 { inset: 0; margin: 0 auto; padding: 1px 2px 3px; border-width: 1px 2px 3px 2px; }
.ok2 { border-radius: 6px; inset: 0 12px 0 12px; scroll-padding: 0 calc(1px + 2px) 0 calc(1px + 2px); }`;
  const p = checkCssText(css).map((x) => `${x.line} ${x.rule}`);
  assert.deepEqual(p, ['1 physical-shorthand', '2 physical-shorthand', '3 physical-shorthand', '4 physical-shorthand', '5 physical-shorthand']);
  assert.match(checkCssText('.a { inset: 0 auto 0 0 }')[0].message, /right \(auto\) and left \(0\) values differ: use inset-block/);
});

test('physical style bindings in templates and host metadata are reported', () => {
  const html = `<div [style.left.%]="x"></div>
<div [style.inset-inline-start.%]="x" [style.top.px]="y"></div>
<span [style.margin-right.px]="4"></span>
<i [style.left]="z"></i> <!-- bidi-kit-ignore -->`;
  assert.deepEqual(checkTemplateText(html).map((x) => `${x.line} ${x.message}`), [
    '1 [style.left.%] → [style.inset-inline-start]',
    '3 [style.margin-right.px] → [style.margin-inline-end]',
  ]);
  const dir = folder({ 'a.component.html': '<b [style.right.px]="1"></b>', 'b.component.ts': "host: { '[style.padding-left.px]': 'p' }", 'b.component.spec.ts': '[style.left.px]' });
  assert.deepEqual(checkCss([dir]).map((x) => `${path.basename(x.file)} ${x.rule}`).sort(), ['a.component.html physical-binding', 'b.component.ts physical-binding']);
});

test('component styles are found in Angular .ts files, with the right line numbers', () => {
  const ts = "@Component({\n  selector: 'x',\n  styles: [`\n    .a { color: red; }\n    .b { margin-right: 1px; }\n  `, `.c { left: 0 }`],\n})\nclass X {}\n";
  const blocks = extractComponentStyles(ts);
  assert.equal(blocks.length, 2);
  const dir = folder({ 'x.component.ts': ts, 'x.component.spec.ts': 'styles: [`.q { left: 0 }`]', 'node_modules/y.css': '.n { left: 0 }' });
  const p = checkCss([dir]).map((x) => `${path.basename(x.file)}:${x.line} ${x.message}`);
  assert.deepEqual(p, ['x.component.ts:5 margin-right → margin-inline-end', 'x.component.ts:6 left → inset-inline-start']);
});

/* ---------------------------------------------------------------- command line */

test('exit codes: 0 clean, 1 problems, 2 wrong usage — through a real process', () => {
  const good = folder(GOOD);
  const allow = path.join(good, '..', `allow-${path.basename(good)}.json`);
  fs.writeFileSync(allow, JSON.stringify(ALLOW_OK));
  const exec = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
  assert.equal(exec('translations', good, '--allow', allow).status, 0);
  const bad = folder({ ...GOOD, 'fr.json': { ...GOOD['fr.json'], app: { ...GOOD['fr.json'].app, title: 'Your invoices' } } });
  assert.equal(exec('translations', bad).status, 1);
  assert.equal(exec('translations').status, 2);
  assert.equal(exec('translations', good, '--base', 'de').status, 2);
  assert.equal(exec('translations', good, '--bogus').status, 2);
  assert.equal(exec('css', path.join(good, 'missing')).status, 2);
  assert.equal(exec('frobnicate').status, 2);
  assert.equal(exec('--help').status, 0);
  const json = exec('translations', bad, '--json');
  assert.deepEqual(JSON.parse(json.stdout).map((x) => `${x.file}|${x.key}|${x.rule}`), ['fr.json|app.title|same-as-base']);
});

test('run() prints a readable report', () => {
  const lines = [];
  const code = run(['css', folder({ 'a.scss': '.a { margin-left: 0 }' })], (l) => lines.push(l));
  assert.equal(code, 1);
  assert.match(lines[0], /a\.scss:1 {2}\[physical-property\] margin-left → margin-inline-start/);
  assert.match(lines.at(-1), /1 problem/);
});
