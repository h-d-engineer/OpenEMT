// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Hiva Nasiri. Commercial licensing: see LICENSING.md
// tests/reference/scaffold.js - generate a case folder from a finished PSCAD run.
//
// WHY THIS EXISTS.
// Building the first case by hand showed where the real cost is, and it is not
// the physics. It is transcription: retyping the solver settings, the compiler,
// the run date, every component parameter and every channel name into a manifest
// and a README, by hand, from dialogs. That work is slow, it is boring, and every
// line of it can be wrong in a way the numbers will not reveal. The first case
// had exactly that failure: a source magnitude documented as ohms-and-volts while
// the model was in kV, which made the recorded numbers agree perfectly with a
// closed form for a circuit a thousand times smaller.
//
// Almost none of it needs typing. A .pscx is plain XML carrying every component,
// every parameter and the project settings; the run output carries every channel
// with its width. So this reads both and writes the manifest and a parameter
// table, leaving TODO markers on exactly the three things a machine cannot know:
// which OpenEMT signal each channel corresponds to, which windows to compare, and
// what tolerance to hold them to. Those are judgement. The rest is dictation.
//
// Run: node tests/reference/scaffold.js <case-id> --workdir <dir> --project <name>

'use strict';

const fs = require('fs');
const path = require('path');
const { readRun } = require('./promote.js');

const ROOT = path.join(__dirname, '..', '..', 'verification');

function arg(name, dflt) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt;
}
function die(m) { console.error('scaffold: ' + m); process.exit(1); }

// The .pscx is XML. Attribute order is not guaranteed and the file is large, so
// each field is picked out by name rather than by position.
function readPscx(file) {
  const t = fs.readFileSync(file, 'utf8');
  const settings = {};
  for (const k of ['time_duration', 'time_step', 'sample_step', 'PlotType', 'output_filename']) {
    const m = new RegExp('<param name="' + k + '" value="([^"]*)"').exec(t);
    if (m) settings[k] = m[1];
  }
  const comps = [];
  const re = /<User\s+classid="UserCmp"\s+defn="([^"]+)"[^>]*>([\s\S]*?)<\/User>/g;
  let m;
  while ((m = re.exec(t)) !== null) {
    const defn = m[1], blk = m[2];
    const params = {};
    let p, pre = /<param name="([^"]+)" value="([^"]*)"/g;
    while ((p = pre.exec(blk)) !== null) params[p[1]] = p[2];
    if (defn.endsWith(':ground')) continue;            // no parameters worth recording
    comps.push({ defn, name: params.Name || '', params });
  }
  return { settings, comps };
}

// Parameters whose value is a component default nobody set are noise in a
// rebuild recipe, but there is no reliable way to know a default from the file
// alone. So everything is emitted and the ones that MATTER are flagged instead:
// anything carrying a unit, which is what a rebuild has to reproduce exactly.
const UNIT = /\[([^\]]+)\]\s*$/;

// Which parameters end up in the recipe. A unit-bearing value always counts:
// that is what a rebuild has to reproduce exactly. But not every component
// annotates its units. The series RLC branch stores R=5, L=0.005, C=0 as bare
// numbers, and filtering on units alone silently dropped the entire load from
// the first scaffolded case. So a SMALL component (few parameters, meaning it is
// mostly physics rather than a big configuration surface) contributes all its
// numeric parameters too. A source with 53 parameters does not, or the table
// becomes a data dump nobody reads.
const SMALL = 15;
function recipeParams(c) {
  const all = Object.entries(c.params);
  const small = all.length <= SMALL;
  return all.filter(([k, v]) =>
    k !== 'Name' && v !== '' &&
    (UNIT.test(v) || /^(Type|Ctrl|Imp|ZSeq|Mode)$/.test(k) || (small && /^-?[\d.eE+]+$/.test(v))));
}

// The units trap, made mechanical. PSCAD records in whatever family the entered
// magnitude implies, so a source in kV yields currents in kA and power in MW.
// The first case nearly shipped with a 1000x modelling error precisely because
// those numbers look identical to a correct volts-and-amps case. If any source
// magnitude is in kV, say so loudly and pre-fill the scale.
function unitWarning(comps) {
  const kv = comps.filter(c => Object.entries(c.params)
    .some(([k, v]) => /^(Vm|Es|Vbase)$/.test(k) && /\[kV\]/.test(v)));
  if (!kv.length) return null;
  return 'A source magnitude is entered in kV (' + kv.map(c => c.name || c.defn).join(', ')
    + '), so EMTDC records currents in kA and power in MW. Current channels are '
    + 'pre-filled with scale 1000 and power channels with 1e6. VERIFY against a '
    + 'closed form in SI units before trusting any of it: a kV-versus-V mistake '
    + 'produces numerically identical traces and no comparison against the other '
    + 'tool can see it.';
}

function main() {
  const id = process.argv[2];
  if (!id || id.startsWith('--')) {
    die('usage: node tests/reference/scaffold.js <case-id> --workdir <dir> [--project <name>]');
  }
  const work = arg('workdir');
  const proj = arg('project', id);
  if (!work) die('--workdir is required (the PSCAD Tests directory)');
  if (!fs.existsSync(work)) die('working directory not found: ' + work);

  const pscx = path.join(work, proj + '.pscx');
  if (!fs.existsSync(pscx)) die('no ' + proj + '.pscx in ' + work);

  const builds = fs.readdirSync(work)
    .filter(f => f.startsWith(proj + '.') && fs.statSync(path.join(work, f)).isDirectory());
  if (!builds.length) die('no build directory for "' + proj + '". Run the case in PSCAD first.');
  if (builds.length > 1) die('several build directories: ' + builds.join(', ') + '. Delete the stale one.');
  const buildDir = path.join(work, builds[0]);

  const { settings, comps } = readPscx(pscx);
  const psoutFirst = fs.existsSync(path.join(buildDir, proj + '.psout'));
  let run;
  try { run = readRun(buildDir, proj, psoutFirst ? 'psout' : 'out'); }
  catch (e) { die(e.message); }

  const dir = path.join(ROOT, id);
  if (fs.existsSync(path.join(dir, 'manifest.json'))) {
    die('manifest already exists at ' + dir + '. Scaffolding is for a NEW case; '
      + 'edit the existing one or delete it deliberately.');
  }
  fs.mkdirSync(path.join(dir, 'pscad'), { recursive: true });

  const warn = unitWarning(comps);
  const isCurrent = n => /^I/i.test(n.split(':').pop()) || /^I/i.test(n);
  const isPower = n => /^[PQ]_/i.test(n);
  const chanScale = n => (warn ? (isCurrent(n) ? 1000 : isPower(n) ? 1e6 : 1) : 1);

  const man = {
    id,
    status: 'draft',
    title: 'TODO one line: what circuit this is',
    purpose: 'TODO why this case exists and what a disagreement would mean',
    case: 'case.json',
    reference: {
      tool: 'PSCAD',
      edition: 'TODO e.g. 5.1 Free Edition',
      build: 'TODO Help > About',
      solver: 'EMTDC',
      compiler: 'TODO e.g. GFortran 13.2',
      outputMethod: psoutFirst ? 'psout' : 'out',
      dtUs: +settings.time_step || null,
      plotUs: +settings.sample_step || null,
      durationS: +settings.time_duration || null,
      runDate: new Date().toISOString().slice(0, 10),
      workdir: work.replace(/\\/g, '/'),
      project: proj,
      timeOffsetUs: -(+settings.time_step || 0),
      timeOffsetWhy: 'One solver step. PSCAD records t = 0 as the pre-solve initial '
        + 'condition while OpenEMT\'s first sample is post-solve. Pre-filled from dtUs; '
        + 'CONFIRM by scanning the offset that minimises nrmse and checking it lands on '
        + 'a whole step. run.js refuses any value that is not an integer multiple.',
      components: comps.map(c => ({
        defn: c.defn,
        name: c.name,
        params: Object.fromEntries(recipeParams(c))
      }))
    },
    channels: run.channels.map(c => ({
      pscad: c.name,
      unit: 'TODO',
      scale: chanScale(c.name),
      openemt: null
    })),
    windows: [{
      name: 'steady',
      from: 'TODO seconds, an integer number of cycles',
      to: +settings.time_duration || null,
      gate: { '*': { nrmse: 0.01, peakErr: 0.005 } }
    }],
    expected: { comment: 'TODO the closed form, hand-derived, independent of both tools' }
  };
  if (warn) man.reference.unitWarning = warn;

  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(man, null, 2) + '\n');
  fs.copyFileSync(pscx, path.join(dir, 'pscad', proj + '.pscx'));

  const rows = comps.map(c => {
    const ps = recipeParams(c);
    return '### ' + (c.name || c.defn) + '  (`' + c.defn + '`)\n\n'
      + '| Parameter | Value |\n|---|---|\n'
      + ps.map(([k, v]) => '| `' + k + '` | ' + v + ' |').join('\n') + '\n';
  }).join('\n');

  fs.writeFileSync(path.join(dir, 'README.md'),
    '# ' + id + '\n\nTODO what this case is and why it exists.\n\n'
    + (warn ? '> **Units.** ' + warn + '\n\n' : '')
    + '## Closed form\n\nTODO hand-derived, independent of both tools. This is what makes the\n'
    + 'case worth having: two tools agreeing tells you nothing about which is right.\n\n'
    + '## PSCAD settings\n\n'
    + '| Setting | Value |\n|---|---|\n'
    + '| Duration | ' + settings.time_duration + ' s |\n'
    + '| Solution step | ' + settings.time_step + ' us |\n'
    + '| Plot step | ' + settings.sample_step + ' us |\n'
    + '| Output method | ' + (psoutFirst ? 'psout' : 'out') + ' |\n\n'
    + 'The OpenEMT case must use the same duration and plot step. A mismatch makes the\n'
    + 'comparator interpolate one tool onto the other\'s grid, which looks exactly like\n'
    + 'solver error.\n\n'
    + '## Components, read from the .pscx\n\n'
    + 'Auto-extracted, so it cannot drift from the model. Only parameters carrying a\n'
    + 'unit are listed; those are what a rebuild has to reproduce.\n\n' + rows
    + '\n## Channels\n\n'
    + run.channels.map(c => '- `' + c.name + '`').join('\n') + '\n\n'
    + '## Rebuilding by hand\n\nTODO. A PSCAD Free licence can be revoked without notice, so a\n'
    + '`.pscx` alone is not a recipe. Add a schematic screenshot to `pscad/`.\n');

  console.log('scaffold: ' + id);
  console.log('  from   : ' + proj + '.pscx + ' + run.source);
  console.log('  settings: ' + settings.time_duration + ' s, ' + settings.time_step
    + ' us step, ' + settings.sample_step + ' us plot');
  console.log('  components: ' + comps.length + '  channels: ' + run.channels.length);
  console.log('  wrote  : manifest.json, README.md, pscad/' + proj + '.pscx');
  if (warn) console.log('\n  UNITS: ' + warn.replace(/\n/g, '\n         '));
  console.log('\n  Next: write case.json, then fill the TODO markers. Everything still\n'
    + '  marked TODO is a judgement a machine cannot make for you.');
}

main();
