// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Hiva Nasiri. Commercial licensing: see LICENSING.md
// tests/reference/promote.js - move a PSCAD run from the working tree into the
// committed reference set. The ONLY sanctioned path between the two.
//
// WHY A SCRIPT AND NOT A COPY.
// The PSCAD build directory (<project>.gf132) holds object files, generated
// Fortran, the linked executable, LicenseConfig.cfg, and the output trace all in
// one place. PSCAD's Clean wipes it and any rebuild overwrites it, so a trace
// left there is derived state that can be destroyed or silently replaced with no
// record of which .pscx produced it. That is the same class of hazard as the
// pfInit/pfV trap in CLAUDE.md: derived state must never be the authority.
//
// Promotion therefore (a) reads only the ASCII output set, (b) writes a single
// named CSV holding just the mapped channels, (c) hashes the trace and the
// .pscx, and (d) REFUSES to overwrite an existing reference whose hash differs.
// A re-run does not quietly replace history; it forces an explicit decision.
//
// Run: node tests/reference/promote.js <case-id> [--force-new]

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { readOutputSet } = require('./pscad_out.js');

// Read a finished EMTDC run in whichever format the manifest declares.
//
// "psout" is the default and the preferred path: it uses MHI's own published
// reader (mhi-psout on PyPI), so it is a vendor API rather than anything
// resembling reverse engineering; the file is about 3x smaller than the ASCII
// set (1.82 MB against 5.30 MB measured on this case); it stays usable inside
// PSCAD as a plot resource, so a case can be re-examined without re-running it;
// and its structure is self-describing, with channels arriving as named calls
// and their per-phase traces nested underneath. That last point removes the one
// place the ASCII reader can go wrong silently, where a dim=3 channel spans
// three columns and a naive one-column-per-channel read puts every later scalar
// on the wrong data.
//
// "out" is kept as the fallback for a machine without Python. The two paths were
// cross-validated against each other on the same run and agreed to 3.4e-14
// relative, which is the ASCII format's own 15-digit printing precision. Keeping
// both is worth the small cost: two independent readers of the same file is how
// either one gets checked.
//
// The Python dependency lives ONLY here. Promotion is manual, machine-specific
// and already requires a PSCAD installation. The gate (run.js) reads the
// committed CSV and must keep running in CI with neither PSCAD nor Python.
function readRun(buildDir, proj, method) {
  if (method !== 'psout') return readOutputSet(buildDir, proj);

  const psout = path.join(buildDir, proj + '.psout');
  if (!fs.existsSync(psout)) {
    throw new Error('manifest declares outputMethod "psout" but ' + psout + ' does not exist.\n'
      + '  Set Output method = psout in the project settings and run again.');
  }
  const py = process.env.OPENEMT_PYTHON || 'python';
  const tmp = path.join(os.tmpdir(), 'openemt-psout-' + process.pid + '.csv');
  try {
    execFileSync(py, [path.join(__dirname, 'psout_export.py'), psout, tmp], { stdio: 'pipe' });
  } catch (e) {
    const detail = (e.stderr && e.stderr.toString().trim()) || e.message;
    throw new Error('psout export failed using "' + py + '".\n  ' + detail
      + '\n  Set OPENEMT_PYTHON to an interpreter with mhi-psout installed, or set\n'
      + '  outputMethod to "out" in the manifest to use the ASCII reader instead.');
  }
  const lines = fs.readFileSync(tmp, 'utf8').trim().split(/\r?\n/);
  fs.unlinkSync(tmp);
  const head = lines[0].split(',');
  const t = [], data = {};
  head.slice(1).forEach(h => { data[h] = []; });
  for (let i = 1; i < lines.length; i++) {
    const v = lines[i].split(',');
    t.push(+v[0]);
    head.slice(1).forEach((h, c) => data[h].push(+v[c + 1]));
  }
  return { t, data, channels: head.slice(1).map(n => ({ name: n })), source: proj + '.psout' };
}

// Evidence lives at the repo root under verification/<TOOL>/<case-id>/, not
// under tests/. It is not a unit test, it is the record a reader wants to find,
// and burying it three levels into a test tree is why the first case was
// documented somewhere only a maintainer would look. The machinery stays here.
const ROOT = path.join(__dirname, '..', '..', 'verification');

// The case README is GENERATED from the manifest, never hand-edited. The manifest
// already carries the findings as structured prose, so a hand-written README is a
// second copy of the same claims: during the first case its sections went stale
// twice in one day as the run was refined. Same principle as VALIDATION.md feeding
// the in-app badge, one source and one direction.
function renderReadme(man, set, mapped) {
  const r = man.reference, rep = man.report || {};
  const L = [];
  L.push('<!-- GENERATED by tests/reference/promote.js from manifest.json. Do not edit. -->');
  L.push('# ' + man.id + '\n');
  if (man.title) L.push('**' + man.title + '**\n');
  if (rep.summary) L.push('## What this case established\n\n' + rep.summary + '\n');
  if (man.purpose) L.push('## Why this circuit\n\n' + man.purpose + '\n');

  if (man.expected && Object.keys(man.expected).length > 1) {
    L.push('## Closed form\n');
    if (man.expected.comment) L.push(man.expected.comment + '\n');
    L.push('| Quantity | Value |');
    L.push('|---|---|');
    Object.entries(man.expected).forEach(([k, v]) => {
      if (k !== 'comment') L.push('| `' + k + '` | ' + v + ' |');
    });
    L.push('');
  }

  L.push('## Reference run\n');
  L.push('| | |');
  L.push('|---|---|');
  [['Tool', [r.tool, r.edition, r.build].filter(Boolean).join(' ')],
   ['Solver', r.solver], ['Compiler', r.compiler],
   ['Duration', r.durationS != null ? r.durationS + ' s' : null],
   ['Solution step', r.dtUs != null ? r.dtUs + ' us' : null],
   ['Plot step', r.plotUs != null ? r.plotUs + ' us' : null],
   ['Output method', r.outputMethod], ['Stored digits', r.storedDigits || 12],
   ['Run date', r.runDate], ['Promoted', r.promotedOn],
   ['Samples', (man.files && man.files.samples) || (set && set.t.length)]]
    .forEach(([k, v]) => { if (v != null && v !== '') L.push('| ' + k + ' | ' + v + ' |'); });
  L.push('');

  L.push('## Channels\n');
  L.push('| PSCAD | Unit | Scale | Compared against |');
  L.push('|---|---|---|---|');
  man.channels.forEach(c => {
    L.push('| `' + c.pscad + '` | ' + (c.unit || '') + ' | ' + (c.scale == null ? 1 : c.scale) + ' | '
      + (c.openemt ? 'block ' + c.openemt.blockId + ' `' + c.openemt.signal + '` phase '
         + (c.openemt.phase || 0) : 'not compared') + ' |');
  });
  L.push('\nOnly mapped channels are stored as time series (' + mapped.length + ' of '
    + man.channels.length + '). An unmapped channel is only ever read as a scalar, so it is '
    + 'recorded as one below rather than as thousands of samples.\n');
  if (man.scalars) {
    L.push('| Scalar | Measured | Predicted |');
    L.push('|---|---|---|');
    Object.entries(man.scalars).forEach(([k, v]) =>
      L.push('| ' + k + ' | ' + v.measured + ' | ' + (v.predicted != null ? v.predicted : '') + ' |'));
    L.push('');
  }

  L.push('## Comparison windows\n');
  L.push('| Window | From (s) | To (s) | Gates |');
  L.push('|---|---|---|---|');
  (man.windows || []).forEach(w => {
    const g = (w.gate && w.gate['*']) || {};
    L.push('| `' + w.name + '` | ' + w.from + ' | ' + w.to + ' | '
      + Object.entries(g).map(([k, v]) => k + ' ' + v).join(', ') + ' |');
  });
  L.push('');
  (man.windows || []).forEach(w => { if (w.comment) L.push('**`' + w.name + '`.** ' + w.comment + '\n'); });

  (rep.sections || []).forEach(x => L.push('## ' + x.heading + '\n\n' + x.body + '\n'));

  if (r.timeOffsetWhy) {
    L.push('## Declared time offset\n\n`timeOffsetUs: ' + r.timeOffsetUs + '`. ' + r.timeOffsetWhy + '\n');
  }

  L.push('## Files\n');
  L.push('- `manifest.json` source of truth for everything above');
  L.push('- `case.json` the OpenEMT circuit');
  L.push('- `reference.csv` promoted trace, write-once, hashed');
  L.push('- `' + r.project + '.pscx` the PSCAD case, built from primitives');
  L.push('- `schematic.png` what survives losing tool access\n');
  if (man.files && man.files.sha256) {
    L.push('sha256: ' + Object.entries(man.files.sha256).filter(x => x[1])
      .map(x => '`' + x[0] + '` ' + x[1].slice(0, 16)).join(', ') + '\n');
  }
  return L.join('\n');
}


function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function die(msg) { console.error('promote: ' + msg); process.exit(1); }

// Fields without which a promoted trace cannot be interpreted later or disclosed
// under EULA section 12 (which requires methodology, parameters, platform, dates
// and the software version whenever results are published). The manifest is
// deliberately doing both jobs, so the check is one list.
const REQUIRED = [
  'id', 'reference.tool', 'reference.edition', 'reference.build',
  'reference.compiler', 'reference.dtUs', 'reference.plotUs', 'reference.durationS',
  'reference.project', 'reference.workdir', 'channels', 'windows'
];

function get(o, dotted) {
  return dotted.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
}

function validate(man) {
  const missing = REQUIRED.filter(k => {
    const v = get(man, k);
    // A placeholder must be caught by PREFIX, not by equality: the natural way
    // to write one is "TODO read this from Help > About", and an equality test
    // would wave it straight through.
    return v == null || v === '' || String(v).startsWith('TODO') || (Array.isArray(v) && !v.length);
  });
  if (missing.length) {
    die('manifest is incomplete, refusing to promote.\n  Missing or TODO: ' + missing.join(', ')
      + '\n  Every one of these is needed either by the comparator or by the EULA section 12\n'
      + '  disclosure requirement. Fill them in and run again.');
  }
}

// Cases live at verification/<TOOL>/<case-id>/; the tool tier is discovered so a
// caller names only the case.
function findCase(id) {
  if (!fs.existsSync(ROOT)) return null;
  for (const tool of fs.readdirSync(ROOT)) {
    const d = path.join(ROOT, tool, id);
    if (fs.existsSync(path.join(d, 'manifest.json'))) return d;
  }
  return null;
}

function main() {
  const id = process.argv[2];
  const forceNew = process.argv.includes('--force-new');
  if (!id) die('usage: node tests/reference/promote.js <case-id> [--force-new]');

  const dir = findCase(id);
  if (!dir) die('no case "' + id + '" under ' + ROOT + '/<TOOL>/');
  const manPath = path.join(dir, 'manifest.json');
  const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));
  validate(man);

  const work = man.reference.workdir;
  const proj = man.reference.project;
  if (!fs.existsSync(work)) die('working directory not found: ' + work);

  // The build directory carries a compiler-dependent suffix (.gf132, .if18, ...),
  // so it is discovered rather than assumed. More than one means a stale build
  // from a previous compiler is still present and it is not obvious which run
  // produced the trace, which is exactly the ambiguity this script exists to
  // prevent.
  const builds = fs.readdirSync(work)
    .filter(f => f.startsWith(proj + '.') && fs.statSync(path.join(work, f)).isDirectory());
  if (!builds.length) die('no build directory for "' + proj + '" under ' + work);
  if (builds.length > 1) {
    die('several build directories for "' + proj + '": ' + builds.join(', ')
      + '\n  Delete the stale one so there is no doubt which run produced the trace.');
  }
  const buildDir = path.join(work, builds[0]);

  let set;
  try { set = readRun(buildDir, proj, man.reference.outputMethod); }
  catch (e) { die(e.message); }

  // Only channels with a declared OpenEMT MAPPING become time series. An unmapped
  // channel is never compared point by point: its whole value is a steady-state
  // scalar, and storing 2001 samples of a number read once is the waste. Record
  // it in the manifest under `scalars` instead, where the evidence survives in
  // the place that is actually read. Dropping the two unmapped channels here took
  // the trace from 174 to 111 KB raw, 70 to 33 KB packed.
  const want = man.channels.filter(c => c.openemt).map(c => c.pscad);
  if (!want.length) die('no channel has an `openemt` mapping, so there is nothing to compare.');
  const unknown = man.channels.map(c => c.pscad).filter(n => !(n in set.data));
  if (unknown.length) {
    die('manifest maps channel(s) the run does not contain: ' + unknown.join(', ')
      + '\n  Present: ' + Object.keys(set.data).join(', '));
  }

  // Stored precision is DECLARED, not hardcoded, and defaults to 12 significant
  // digits. That is not an accuracy claim about OpenEMT, which is a concept-level
  // tool: it is measurement RESOLUTION for the comparison. Rounding to N digits
  // puts a floor under any agreement the case can demonstrate, measured here at
  // nrmse 5.4e-13 (12 digits), 5.4e-11 (10) and 5.4e-9 (8). The steady window
  // agrees to 1.5e-10, so 8 digits would bury the very number that shows the port
  // is correct, and it would save 6 KB packed. A case that needs to demonstrate
  // exactness can raise this.
  const prec = man.reference.storedDigits || 12;
  const round = v => {
    if (v === 0) return '0';
    const t = Number(v).toPrecision(prec);
    return t.indexOf('e') < 0 ? String(Number(t)) : String(Number(t));
  };
  const header = ['time'].concat(want);
  const lines = [header.join(',')];
  for (let i = 0; i < set.t.length; i++) {
    lines.push([round(set.t[i])].concat(want.map(n => round(set.data[n][i]))).join(','));
  }
  const csv = lines.join('\n') + '\n';
  const csvHash = sha256(Buffer.from(csv, 'utf8'));

  const outCsv = path.join(dir, 'reference.csv');
  if (fs.existsSync(outCsv)) {
    const prev = sha256(fs.readFileSync(outCsv));
    if (prev === csvHash) { console.log('promote: reference.csv unchanged (' + csvHash.slice(0, 12) + '), nothing to do.'); return; }
    if (!forceNew) {
      die('reference.csv already exists with a DIFFERENT hash.\n'
        + '  on disk: ' + prev.slice(0, 16) + '\n  new run: ' + csvHash.slice(0, 16) + '\n'
        + '  A promoted reference is immutable. If the new run supersedes the old one,\n'
        + '  say so deliberately with --force-new, which archives the old trace under\n'
        + '  superseded/ and records the replacement date in the manifest.');
    }
    const arch = path.join(dir, 'superseded');
    fs.mkdirSync(arch, { recursive: true });
    const stamp = new Date().toISOString().slice(0, 10);
    fs.renameSync(outCsv, path.join(arch, 'reference-' + stamp + '-' + prev.slice(0, 8) + '.csv'));
    man.reference.supersededOn = stamp;
  }

  fs.writeFileSync(outCsv, csv);

  // Copy the case file itself so the committed record is self-contained. It is
  // our own work product built from primitives, not a bundled MHI model.
  const pscx = path.join(work, proj + '.pscx');
  let pscxHash = null;
  if (fs.existsSync(pscx)) {
    const buf = fs.readFileSync(pscx);
    fs.writeFileSync(path.join(dir, proj + '.pscx'), buf);
    pscxHash = sha256(buf);
  }

  man.files = {
    reference: 'reference.csv',
    sha256: { 'reference.csv': csvHash, [proj + '.pscx']: pscxHash },
    samples: set.t.length,
    tStart: set.t[0],
    tEnd: set.t[set.t.length - 1],
    descriptionFile: set.source
  };
  man.reference.promotedOn = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(manPath, JSON.stringify(man, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'README.md'), renderReadme(man, set, want));

  console.log('promote: ' + id);
  console.log('  channels : ' + want.length + ' of ' + set.channels.length + ' recorded');
  console.log('  samples  : ' + set.t.length + '  (' + set.t[0] + ' to ' + set.t[set.t.length - 1] + ' s)');
  console.log('  sha256   : ' + csvHash.slice(0, 16) + '  reference.csv');
  if (pscxHash) console.log('             ' + pscxHash.slice(0, 16) + '  ' + proj + '.pscx');
}

if (require.main === module) main();

module.exports = { readRun, sha256 };
