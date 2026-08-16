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

const ROOT = path.join(__dirname, 'external');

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

function main() {
  const id = process.argv[2];
  const forceNew = process.argv.includes('--force-new');
  if (!id) die('usage: node tests/reference/promote.js <case-id> [--force-new]');

  const dir = path.join(ROOT, id);
  const manPath = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manPath)) die('no manifest at ' + manPath);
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

  // Only the channels the manifest maps are promoted. An unmapped channel is
  // one nobody has decided the meaning of, and carrying it forward invites it
  // being compared later on an assumed unit.
  const want = man.channels.map(c => c.pscad);
  const unknown = want.filter(n => !(n in set.data));
  if (unknown.length) {
    die('manifest maps channel(s) the run does not contain: ' + unknown.join(', ')
      + '\n  Present: ' + Object.keys(set.data).join(', '));
  }

  const header = ['time'].concat(want);
  const lines = [header.join(',')];
  for (let i = 0; i < set.t.length; i++) {
    lines.push([set.t[i]].concat(want.map(n => set.data[n][i])).join(','));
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
    fs.mkdirSync(path.join(dir, 'pscad'), { recursive: true });
    const buf = fs.readFileSync(pscx);
    fs.writeFileSync(path.join(dir, 'pscad', proj + '.pscx'), buf);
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

  console.log('promote: ' + id);
  console.log('  channels : ' + want.length + ' of ' + set.channels.length + ' recorded');
  console.log('  samples  : ' + set.t.length + '  (' + set.t[0] + ' to ' + set.t[set.t.length - 1] + ' s)');
  console.log('  sha256   : ' + csvHash.slice(0, 16) + '  reference.csv');
  if (pscxHash) console.log('             ' + pscxHash.slice(0, 16) + '  ' + proj + '.pscx');
}

if (require.main === module) main();

module.exports = { readRun, sha256 };
