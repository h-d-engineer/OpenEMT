#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Hiva Nasiri. Commercial licensing: see LICENSING.md
//
// Regenerates the per-block reference tables in docs/wiki/blocks-*.md from the
// block catalog (DEFS, loaded through api/core.js, the one headless loader) and
// from the VALIDATION.md scoreboard and per-block manifest. Only the text
// between `<!-- BEGIN generated:TYPE -->` and `<!-- END generated:TYPE -->` is
// rewritten; the prose around it is hand-written and left alone.
//
//   node docs/wiki/gen.js           rewrite the tables in place
//   node docs/wiki/gen.js --check   exit 1 if any table is stale, or if a DEFS
//                                   type has no section on any page (CI)
'use strict';
const fs = require('fs');
const path = require('path');
const { OpenEMT } = require('../../api/core.js');

const ROOT = path.join(__dirname, '..', '..');
const WIKI = __dirname;

// Which page documents which block. Order inside a page is the order the
// sections appear in. Every DEFS type must appear exactly once (checked below),
// so a new block cannot ship without a wiki section.
const PAGES = {
  'blocks-sources.md': ['src', 'syncgen', 'gfm', 'gfl', 'wt4', 'pv', 'batt'],
  'blocks-loads.md': ['pq', 'zip', 'im', 'cpl'],
  'blocks-lines.md': ['line', 'tline', 'fdline'],
  'blocks-passives-transformers.md': ['cap', 'rlc', 'rlcp', 'xfmr', 'xfmr3', 'xfmr3w', 'tap', 'scale'],
  'blocks-power-electronics.md': ['pfc', 'dcdc', 'hvdc', 'svc'],
  'blocks-protection.md': ['brk', 'relay', 'zrel', 'gtrip', 'vsw', 'mov', 'fault'],
  'blocks-measurement.md': ['bus', 'gnd', 'probe'],
};

function fail(msg) { console.error('wiki gen: ' + msg); process.exit(1); }

const emt = new OpenEMT();
const catalog = new Map(emt.catalog().map(c => [c.type, c]));

// Coverage: every catalog type on exactly one page, and nothing invented.
const seen = new Map();
for (const [page, types] of Object.entries(PAGES)) {
  for (const t of types) {
    if (!catalog.has(t)) fail(`${page} lists "${t}", which is not a DEFS type`);
    if (seen.has(t)) fail(`"${t}" is listed on both ${seen.get(t)} and ${page}`);
    seen.set(t, page);
  }
}
const missing = [...catalog.keys()].filter(t => !seen.has(t));
if (missing.length) fail('DEFS types with no wiki page: ' + missing.join(', ') + ' (add them to PAGES in docs/wiki/gen.js)');

// ---- VALIDATION.md: scoreboard tier, reference-tool cases, manifest rows ----
const val = fs.readFileSync(path.join(ROOT, 'VALIDATION.md'), 'utf8').replace(/\r\n/g, '\n');
const scb = val.split('## Scoreboard')[1].split('## Harness')[0];
const tier = {};
for (const t of ['High', 'Medium', 'Low']) {
  const m = scb.match(new RegExp('\\*\\*' + t + '\\*\\*\\s*\\|([^|]*)\\|'));
  if (m) for (const b of m[1].match(/`([a-z0-9_]+)`/g) || []) tier[b.slice(1, -1)] = t;
}
if (Object.keys(tier).length < 20) fail('could not parse the VALIDATION.md scoreboard');
const xcheck = {};
const reg = scb.split('<!-- BEGIN verification-registry')[1] || '';
for (const line of reg.split('<!-- END')[0].split('\n')) {
  const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(s => s.trim());
  if (cells.length < 4 || !cells[0].startsWith('`')) continue;
  for (const b of cells[1].match(/`([a-z0-9_]+)`/g) || []) {
    (xcheck[b.slice(1, -1)] = xcheck[b.slice(1, -1)] || []).push({ id: cells[0].replace(/`/g, ''), tool: cells[2] });
  }
}
const man = val.split('## Per-block manifest')[1].split('### Integration fixtures')[0];
const manifest = {};
for (const line of man.split('\n')) {
  if (!line.startsWith('| `')) continue;
  // Split on unescaped pipes only (the manifest writes a literal | as \|).
  const cells = line.slice(1, -1).split(/(?<!\\)\|/).map(s => s.trim());
  const m = cells[0].match(/^`([a-z0-9_]+)`\s*(.*)$/);
  if (!m) continue;
  (manifest[m[1]] = manifest[m[1]] || []).push({ variant: m[2], checks: cells[1], ref: cells[2], tol: cells[3] });
}

const TIER_TEXT = {
  High: 'High: the dynamics have no closed form, so an external reference would genuinely test the trajectory',
  Medium: 'Medium: the steady state is pinned analytically, the transient path is not',
  Low: 'Low: linear or structural, already checked against an exact phasor or node identity',
};

const fmtDefault = v => (typeof v === 'string' ? (v === '' ? '(empty)' : '`' + v + '`') : String(v));
const cell = s => String(s).replace(/\|/g, '\\|');

function section(type) {
  const c = catalog.get(type);
  const out = [];
  out.push(`| | |`, `|---|---|`);
  out.push(`| Library label | ${c.label} |`);
  out.push(`| Type key (JSON, CLI, MCP) | \`${type}\` |`);
  out.push(`| Terminals | ${type === 'bus' ? 'set by the `taps` parameter (one or more)' : c.terms} |`);
  if (!tier[type]) fail(`"${type}" is missing from the VALIDATION.md scoreboard`);
  out.push(`| Cross-check priority | ${TIER_TEXT[tier[type]]} |`);
  const xc = xcheck[type];
  out.push(`| Reference-tool cross-check | ${xc ? xc.map(x => `yes: \`${x.id}\` (${cell(x.tool)})`).join('; ') : 'not yet'} |`);
  out.push('');
  if (c.params.length) {
    out.push('| Parameter | Shown in the panel as | Default |', '|---|---|---|');
    for (const p of c.params) out.push(`| \`${p.name}\` | ${cell(p.label)} | ${fmtDefault(p.default)} |`);
  } else {
    out.push('This block has no parameters.');
  }
  const rows = manifest[type];
  if (rows) {
    out.push('', '**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):', '');
    for (const r of rows) out.push(`- ${r.variant ? r.variant + ': ' : ''}${r.checks} (reference: ${r.ref}; tolerance: ${r.tol})`);
  }
  return out.join('\n');
}

const check = process.argv.includes('--check');
let stale = [];
for (const [page, types] of Object.entries(PAGES)) {
  const file = path.join(WIKI, page);
  if (!fs.existsSync(file)) fail(`missing page ${page}`);
  const orig = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  let text = orig;
  for (const t of types) {
    const begin = `<!-- BEGIN generated:${t} -->`, end = `<!-- END generated:${t} -->`;
    const i = text.indexOf(begin), j = text.indexOf(end);
    if (i < 0 || j < i) fail(`${page} has no "${begin}" ... "${end}" markers`);
    text = text.slice(0, i + begin.length) + '\n' + section(t) + '\n' + text.slice(j);
  }
  if (text !== orig) {
    stale.push(page);
    if (!check) fs.writeFileSync(file, text, { encoding: 'utf8' });
  }
}
if (check && stale.length) fail('stale generated tables in ' + stale.join(', ') + ': run `node docs/wiki/gen.js`');
console.log(check ? 'wiki gen: all block tables current (' + catalog.size + ' blocks)'
  : 'wiki gen: ' + (stale.length ? 'updated ' + stale.join(', ') : 'nothing to update'));
