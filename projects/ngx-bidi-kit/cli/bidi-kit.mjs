#!/usr/bin/env node
/*
 * bidi-kit — checks for multilingual and right-to-left Angular projects. No dependencies.
 *
 *   npx bidi-kit translations <dir> [--base en] [--allow <file.json>] [--json]
 *   npx bidi-kit css <path...> [--json]
 *
 * Exit code: 0 = no problem, 1 = problems found, 2 = wrong usage.
 * MIT License — part of ngx-bidi-kit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/* ------------------------------------------------------------------------------------------------
 * A small JSON reader that reports what JSON.parse hides: duplicate keys (the last one silently
 * wins, so a translation you wrote is never shown).
 * ---------------------------------------------------------------------------------------------- */
export function parseJsonStrict(text) {
  let i = 0;
  const duplicates = [];
  const lineOf = (pos) => text.slice(0, pos).split('\n').length;
  const fail = (msg) => {
    const err = new Error(`${msg} (line ${lineOf(i)})`);
    err.line = lineOf(i);
    throw err;
  };
  const ws = () => {
    while (i < text.length && /\s/.test(text[i])) i++;
  };
  const str = () => {
    const start = i;
    i++;
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\') i++;
      if (text[i] === '\n') fail('line break inside a string');
      i++;
    }
    if (i >= text.length) fail('unterminated string');
    i++;
    try {
      return JSON.parse(text.slice(start, i));
    } catch {
      return fail('invalid escape in string');
    }
  };
  const value = (pathSoFar) => {
    ws();
    const c = text[i];
    if (c === '{') {
      i++;
      const obj = {};
      const seen = new Set();
      ws();
      if (text[i] === '}') {
        i++;
        return obj;
      }
      for (;;) {
        ws();
        if (text[i] !== '"') fail('expected a key in double quotes');
        const keyPos = i;
        const key = str();
        const full = pathSoFar ? `${pathSoFar}.${key}` : key;
        if (seen.has(key)) duplicates.push({ key: full, line: lineOf(keyPos) });
        seen.add(key);
        ws();
        if (text[i] !== ':') fail(`expected ":" after key "${key}"`);
        i++;
        obj[key] = value(full);
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        if (text[i] === '}') {
          i++;
          return obj;
        }
        fail('expected "," or "}"');
      }
    }
    if (c === '[') {
      i++;
      const arr = [];
      ws();
      if (text[i] === ']') {
        i++;
        return arr;
      }
      for (;;) {
        arr.push(value(`${pathSoFar}[${arr.length}]`));
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        if (text[i] === ']') {
          i++;
          return arr;
        }
        fail('expected "," or "]"');
      }
    }
    if (c === '"') return str();
    const m = /^(-?\d+(\.\d+)?([eE][+-]?\d+)?|true|false|null)/.exec(text.slice(i));
    if (!m) fail('unexpected character');
    i += m[0].length;
    return JSON.parse(m[0]);
  };
  if (text.charCodeAt(0) === 0xfeff) i = 1; // byte order mark
  const result = value('');
  ws();
  if (i < text.length) fail('unexpected content after the end');
  return { value: result, duplicates };
}

/* ------------------------------------------------------------------------------------------------
 * Translations
 * ---------------------------------------------------------------------------------------------- */
const RTL_PRIMARY = new Set(['ar', 'arc', 'ckb', 'dv', 'fa', 'he', 'iw', 'ks', 'nqo', 'ps', 'sd', 'syr', 'ug', 'ur', 'yi']);
const RTL_LETTER = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const LATIN_WORD = /[A-Za-zÀ-ɏ]{3,}/;

/**
 * The words that need translating: placeholders, URLs, e-mail addresses and acronyms (ICE, PDF,
 * VAT) removed, since they are rightly the same in every language.
 */
export function translatableText(value) {
  return value
    .replace(/\{\{[^}]*\}\}|\{[^{}]*\}/g, ' ')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+|\bwww\.\S+/gi, ' ')
    .replace(/\S+@\S+\.\S+/g, ' ')
    .replace(/(?<![\p{L}\d])[\p{Lu}\d]{2,}(?![\p{L}\d])/gu, ' ');
}

/** Number of words of two letters or more. */
function wordCount(text) {
  return (text.match(/\p{L}{2,}/gu) ?? []).length;
}

function primary(code) {
  return code.toLowerCase().split(/[-_]/)[0];
}

/**
 * Placeholder names in a value: `{{ name }}` (ngx-translate, Transloco) and ICU arguments
 * (`{name}`, `{count, plural, one {# item} other {# items}}`, `{d, date, short}`), including
 * arguments nested inside plural and select branches. Branch bodies are messages, not names.
 */
export function placeholders(value) {
  const names = new Set();
  for (const m of value.matchAll(/\{\{\s*([\w.$-]+)\s*\}\}/g)) names.add(m[1]);
  const s = value.replace(/\{\{[^}]*\}\}/g, '');
  let i = 0;
  const ws = () => {
    while (i < s.length && /\s/.test(s[i])) i++;
  };
  const readUntil = (stops) => {
    const start = i;
    while (i < s.length && !stops.includes(s[i])) i++;
    return s.slice(start, i).trim();
  };
  const skipBlock = () => { // from just after a '{' to just after its matching '}'
    for (let depth = 1; i < s.length && depth > 0; i++) {
      if (s[i] === '{') depth++;
      else if (s[i] === '}') depth--;
    }
  };
  const message = (nested) => { // stops after the '}' that closes a branch when nested
    while (i < s.length) {
      const c = s[i];
      if (c === "'" && /[{}]/.test(s[i + 1] ?? '')) { // ICU quoting: '{' is a literal brace
        const end = s.indexOf("'", i + 1);
        i = end === -1 ? s.length : end + 1;
      } else if (c === '{') {
        i++;
        argument();
      } else if (c === '}') {
        i++;
        if (nested) return;
      } else i++;
    }
  };
  const argument = () => { // just after '{'
    const name = readUntil([',', '}', '{']);
    if (/^[A-Za-z_$][\w.$-]*$/.test(name) || /^\d+$/.test(name)) names.add(name);
    if (s[i] === '}') {
      i++;
      return;
    }
    if (s[i] !== ',') {
      skipBlock();
      return;
    }
    i++;
    const type = readUntil([',', '}', '{']);
    if (s[i] === '}') {
      i++;
      return;
    }
    if (!['plural', 'select', 'selectordinal'].includes(type) || s[i] !== ',') {
      i++;
      skipBlock();
      return;
    }
    i++;
    for (;;) { // branches: selector {message}
      ws();
      if (i >= s.length) return;
      if (s[i] === '}') {
        i++;
        return;
      }
      readUntil(['{', '}']);
      if (s[i] !== '{') continue;
      i++;
      message(true);
    }
  };
  message(false);
  return [...names].sort();
}

function flatten(obj, prefix, out, problems) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out, problems);
    else if (typeof v === 'string') out.set(key, v);
    else problems.push({ key, message: `value is ${Array.isArray(v) ? 'an array' : v === null ? 'null' : `a ${typeof v}`}, not a string` });
  }
  return out;
}

/**
 * Checks a folder of translation files (`en.json`, `fr.json`, `ar.json`...). Returns a list of
 * problems `{ file, key, line?, rule, message }`. Rules:
 *   invalid-json, duplicate-key, not-a-string, missing-key, extra-key, empty-value,
 *   placeholder-mismatch, same-as-base (two words or more, left-to-right targets),
 *   rtl-without-rtl-text (Latin words and no right-to-left letter, in an RTL language file)
 * `allow` = { sameAsBase: [keys], rtlWithoutRtlText: [keys] } for words that are rightly identical
 * (brand names, "OK", "PDF").
 */
export function checkTranslations(dir, { base, allow = {} } = {}) {
  const problems = [];
  const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.json')).sort();
  if (files.length === 0) throw new UsageError(`no .json file in ${dir}`);
  const langs = new Map();
  for (const file of files) {
    const code = file.slice(0, -5);
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    let parsed;
    try {
      parsed = parseJsonStrict(text);
    } catch (e) {
      problems.push({ file, key: '', line: e.line, rule: 'invalid-json', message: e.message });
      continue;
    }
    for (const d of parsed.duplicates) {
      problems.push({ file, key: d.key, line: d.line, rule: 'duplicate-key', message: 'key defined twice: only the last one is used' });
    }
    if (parsed.value === null || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
      problems.push({ file, key: '', rule: 'invalid-json', message: 'the file must contain a JSON object' });
      continue;
    }
    const bad = [];
    const flat = flatten(parsed.value, '', new Map(), bad);
    for (const b of bad) problems.push({ file, key: b.key, rule: 'not-a-string', message: b.message });
    langs.set(code, { file, flat });
  }
  const baseCode = base ?? (langs.has('en') ? 'en' : [...langs.keys()][0]);
  if (base && !langs.has(base) && !problems.some((p) => p.file === `${base}.json`)) {
    throw new UsageError(`base language file ${base}.json not found in ${dir}`);
  }
  const baseLang = langs.get(baseCode);
  const sameAllowed = new Set(allow.sameAsBase ?? []);
  const rtlAllowed = new Set(allow.rtlWithoutRtlText ?? []);

  for (const [code, { file, flat }] of langs) {
    const isRtl = RTL_PRIMARY.has(primary(code));
    for (const [key, value] of flat) {
      if (!value.trim()) problems.push({ file, key, rule: 'empty-value', message: 'empty value' });
      if (isRtl && !rtlAllowed.has(key) && LATIN_WORD.test(translatableText(value)) && !RTL_LETTER.test(value)) {
        problems.push({ file, key, rule: 'rtl-without-rtl-text', message: `"${value}" has no right-to-left letter: not translated?` });
      }
    }
    if (!baseLang || code === baseCode) continue;
    for (const [key, baseValue] of baseLang.flat) {
      if (!flat.has(key)) {
        problems.push({ file, key, rule: 'missing-key', message: `missing (${baseCode}: "${baseValue}")` });
        continue;
      }
      const value = flat.get(key);
      const a = placeholders(baseValue).join(', ');
      const b = placeholders(value).join(', ');
      if (a !== b) {
        problems.push({ file, key, rule: 'placeholder-mismatch', message: `placeholders differ: ${baseCode} has [${a}], ${code} has [${b}]` });
      }
      // Two words or more: single words are often the same (Description, Total, Email in English
      // and French). Right-to-left targets are covered by rtl-without-rtl-text instead.
      if (!isRtl && primary(code) !== primary(baseCode) && value === baseValue
          && wordCount(translatableText(value)) >= 2 && !sameAllowed.has(key)) {
        problems.push({ file, key, rule: 'same-as-base', message: `identical to ${baseCode} ("${value}"): not translated?` });
      }
    }
    for (const key of flat.keys()) {
      if (!baseLang.flat.has(key)) problems.push({ file, key, rule: 'extra-key', message: `not in ${baseCode}.json (unused or misspelled key?)` });
    }
  }
  return problems;
}

/* ------------------------------------------------------------------------------------------------
 * CSS: physical properties that do not follow the text direction
 * ---------------------------------------------------------------------------------------------- */
const PROPERTY_FIXES = [
  ['margin-left', 'margin-inline-start'], ['margin-right', 'margin-inline-end'],
  ['padding-left', 'padding-inline-start'], ['padding-right', 'padding-inline-end'],
  ['border-left', 'border-inline-start'], ['border-right', 'border-inline-end'],
  ['border-left-width', 'border-inline-start-width'], ['border-right-width', 'border-inline-end-width'],
  ['border-left-style', 'border-inline-start-style'], ['border-right-style', 'border-inline-end-style'],
  ['border-left-color', 'border-inline-start-color'], ['border-right-color', 'border-inline-end-color'],
  ['border-top-left-radius', 'border-start-start-radius'], ['border-top-right-radius', 'border-start-end-radius'],
  ['border-bottom-left-radius', 'border-end-start-radius'], ['border-bottom-right-radius', 'border-end-end-radius'],
  ['scroll-margin-left', 'scroll-margin-inline-start'], ['scroll-margin-right', 'scroll-margin-inline-end'],
  ['scroll-padding-left', 'scroll-padding-inline-start'], ['scroll-padding-right', 'scroll-padding-inline-end'],
  ['left', 'inset-inline-start'], ['right', 'inset-inline-end'],
];
const VALUE_FIXES = [
  ['text-align', { left: 'start', right: 'end' }],
  ['float', { left: 'inline-start', right: 'inline-end' }],
  ['clear', { left: 'inline-start', right: 'inline-end' }],
];
const PROPERTY_RE = new RegExp(`(^|[{;\\s])(${PROPERTY_FIXES.map(([p]) => p).sort((a, b) => b.length - a.length).join('|')})\\s*:`, 'g');
const VALUE_RE = new RegExp(`(^|[{;\\s])(${VALUE_FIXES.map(([p]) => p).join('|')})\\s*:\\s*(left|right)\\b`, 'g');

/** Blanks comments and quoted strings (keeping line breaks), so their content is never reported. */
function blankCommentsAndStrings(css) {
  return css.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, (m, offset) => {
    // `//` is a comment in SCSS/Less, but not inside url(http://...)
    if (m.startsWith('//') && /url\(\s*[^)]*$/.test(css.slice(Math.max(0, offset - 200), offset))) return m;
    return m.replace(/[^\n]/g, ' ');
  });
}

// Shorthands whose 4-value form lists top, RIGHT, bottom, LEFT: physical when right and left differ.
const BOX_SHORTHANDS = ['inset', 'margin', 'padding', 'border-width', 'border-style', 'border-color', 'scroll-margin', 'scroll-padding'];
const SHORTHAND_RE = new RegExp(`(^|[{;\\s])(${[...BOX_SHORTHANDS, 'border-radius'].sort((a, b) => b.length - a.length).join('|')})\\s*:([^;{}]*)`, 'g');

/** Splits a CSS value on top-level spaces (keeps `calc(1px + 2px)` in one piece). */
function cssValues(value) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of value.replace(/!important/i, '').trim()) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) { if (cur) out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

/** `inset: 0 auto 0 0` or `border-radius: 8px 0 0 8px` look the same in both directions only when symmetric. */
function shorthandProblem(prop, value) {
  if (prop === 'border-radius') {
    const v = cssValues(value.split('/')[0]);
    // mirrored corners: top-left <-> top-right, bottom-right <-> bottom-left
    if (v.length > 1 && new Set(v).size > 1) {
      return `${prop}: ${value.trim()} — corners differ on the left and right: use border-start-start-radius, border-start-end-radius, border-end-start-radius, border-end-end-radius`;
    }
    return null;
  }
  const v = cssValues(value);
  if (v.length === 4 && v[1] !== v[3]) {
    const logical = prop === 'inset' ? 'inset-block + inset-inline-start / inset-inline-end' : `${prop}-block + ${prop}-inline-start / ${prop}-inline-end`;
    return `${prop}: ${value.trim()} — the right (${v[1]}) and left (${v[3]}) values differ: use ${logical}`;
  }
  return null;
}

// Angular template and host bindings that set a physical side: [style.left.%], '[style.margin-right.px]'...
const BINDING_RE = /\[style\.(left|right|(?:margin|padding|border|scroll-margin|scroll-padding)-(?:left|right)[a-z-]*|border-(?:top|bottom)-(?:left|right)-radius)(?:\.[a-z%]+)?\]/g;

/** Physical style bindings in a template or a component file. */
export function checkTemplateText(text) {
  const problems = [];
  const rawLines = text.split('\n');
  rawLines.forEach((line, idx) => {
    if (/bidi-kit-ignore(?!-next-line)/.test(line) || (idx > 0 && /bidi-kit-ignore-next-line/.test(rawLines[idx - 1]))) return;
    for (const m of line.matchAll(BINDING_RE)) {
      const fix = PROPERTY_FIXES.find(([p]) => p === m[1])?.[1] ?? 'a logical property';
      problems.push({ line: idx + 1, rule: 'physical-binding', message: `${m[0]} → [style.${fix}]` });
    }
  });
  return problems;
}

/** Problems in one stylesheet's text. `firstLine` is the line where `css` starts in its file. */
export function checkCssText(css, firstLine = 1) {
  const problems = [];
  const rawLines = css.split('\n');
  const lines = blankCommentsAndStrings(css).split('\n');
  lines.forEach((line, idx) => {
    if (/bidi-kit-ignore(?!-next-line)/.test(rawLines[idx]) || (idx > 0 && /bidi-kit-ignore-next-line/.test(rawLines[idx - 1]))) return;
    const lineNo = firstLine + idx;
    for (const m of line.matchAll(PROPERTY_RE)) {
      const fix = PROPERTY_FIXES.find(([p]) => p === m[2])[1];
      problems.push({ line: lineNo, rule: 'physical-property', message: `${m[2]} → ${fix}` });
    }
    for (const m of line.matchAll(VALUE_RE)) {
      const fix = VALUE_FIXES.find(([p]) => p === m[2])[1][m[3]];
      problems.push({ line: lineNo, rule: 'physical-value', message: `${m[2]}: ${m[3]} → ${m[2]}: ${fix}` });
    }
    for (const m of line.matchAll(SHORTHAND_RE)) {
      const message = shorthandProblem(m[2], m[3]);
      if (message) problems.push({ line: lineNo, rule: 'physical-shorthand', message });
    }
  });
  return problems;
}

/** The stylesheets inside an Angular component file: the template literals of `styles`. */
export function extractComponentStyles(ts) {
  const blocks = [];
  const re = /\bstyles\s*:\s*\[?\s*`/g;
  let m;
  while ((m = re.exec(ts))) {
    let pos = m.index + m[0].length - 1; // on the opening backtick
    for (;;) {
      const start = pos + 1;
      let end = start;
      while (end < ts.length && ts[end] !== '`') end += ts[end] === '\\' ? 2 : 1;
      blocks.push({ css: ts.slice(start, end), line: ts.slice(0, start).split('\n').length });
      const rest = /^\s*,\s*`/.exec(ts.slice(end + 1));
      if (!rest) break;
      pos = end + rest[0].length;
    }
  }
  return blocks;
}

const STYLE_EXT = new Set(['.css', '.scss', '.sass', '.less']);
const SKIP_DIRS = new Set(['node_modules', 'dist', '.angular', '.git', 'coverage', 'out-tsc']);

function walk(target, out) {
  const st = fs.statSync(target);
  if (st.isDirectory()) {
    for (const entry of fs.readdirSync(target)) {
      if (!SKIP_DIRS.has(entry)) walk(path.join(target, entry), out);
    }
  } else out.push(target);
  return out;
}

/** Checks stylesheets and component files under the given paths. */
export function checkCss(targets) {
  const problems = [];
  for (const target of targets) {
    if (!fs.existsSync(target)) throw new UsageError(`not found: ${target}`);
    for (const file of walk(target, [])) {
      const ext = path.extname(file).toLowerCase();
      if (ext === '.ts' && !file.endsWith('.spec.ts')) {
        const text = fs.readFileSync(file, 'utf8');
        for (const block of extractComponentStyles(text)) {
          for (const p of checkCssText(block.css, block.line)) problems.push({ file, ...p });
        }
        for (const p of checkTemplateText(text)) problems.push({ file, ...p });
      } else if (ext === '.html') {
        for (const p of checkTemplateText(fs.readFileSync(file, 'utf8'))) problems.push({ file, ...p });
      } else if (STYLE_EXT.has(ext)) {
        for (const p of checkCssText(fs.readFileSync(file, 'utf8'))) problems.push({ file, ...p });
      }
    }
  }
  return problems;
}

/* ------------------------------------------------------------------------------------------------
 * Command line
 * ---------------------------------------------------------------------------------------------- */
export class UsageError extends Error {}

const HELP = `bidi-kit — checks for multilingual and right-to-left projects

  bidi-kit translations <dir> [--base en] [--allow allow.json] [--json]
      Compares every <lang>.json in <dir> with the base language: missing and extra keys,
      duplicate keys, empty values, different {{placeholders}}, untranslated values.
      allow.json: { "sameAsBase": ["app.name"], "rtlWithoutRtlText": ["units.pdf"] }

  bidi-kit css <path...> [--json]
      Finds physical CSS (margin-left, left:, text-align: right, inset: 0 auto 0 0, [style.left.%]...) in .css/.scss/.sass/.less
      files and in Angular component styles, with the logical property to use instead.
      Silence one line with /* bidi-kit-ignore */ or the next one with /* bidi-kit-ignore-next-line */.

Exit code: 0 no problem · 1 problems found · 2 wrong usage`;

export function run(argv, out = console.log) {
  const [command, ...rest] = argv;
  const flags = {};
  const positional = [];
  for (let k = 0; k < rest.length; k++) {
    const a = rest[k];
    if (a === '--json') flags.json = true;
    else if (a === '--base' || a === '--allow') {
      if (rest[k + 1] === undefined) throw new UsageError(`${a} needs a value`);
      flags[a.slice(2)] = rest[++k];
    } else if (a.startsWith('--')) throw new UsageError(`unknown option ${a}`);
    else positional.push(a);
  }
  let problems;
  if (command === 'translations') {
    if (positional.length !== 1) throw new UsageError('translations needs exactly one folder');
    let allow = {};
    if (flags.allow) {
      try {
        allow = JSON.parse(fs.readFileSync(flags.allow, 'utf8'));
      } catch (e) {
        throw new UsageError(`cannot read ${flags.allow}: ${e.message}`);
      }
    }
    problems = checkTranslations(positional[0], { base: flags.base, allow });
  } else if (command === 'css') {
    if (positional.length === 0) throw new UsageError('css needs at least one file or folder');
    problems = checkCss(positional);
  } else {
    out(HELP);
    return command === undefined || command === '--help' || command === 'help' ? 0 : 2;
  }
  if (flags.json) out(JSON.stringify(problems, null, 2));
  else {
    for (const p of problems) {
      out(`${p.file}${p.line ? `:${p.line}` : ''}  ${p.key ? `${p.key}  ` : ''}[${p.rule}] ${p.message}`);
    }
    out(problems.length ? `\n${problems.length} problem(s).` : 'No problem found.');
  }
  return problems.length ? 1 : 0;
}

function isMain() {
  try {
    return import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
}

if (isMain()) {
  try {
    process.exitCode = run(process.argv.slice(2));
  } catch (e) {
    if (e instanceof UsageError) {
      console.error(`bidi-kit: ${e.message}\n\n${HELP}`);
      process.exitCode = 2;
    } else throw e;
  }
}
