// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Hiva Nasiri. Commercial licensing: see LICENSING.md
// tests/reference/run.js - the external cross-check gate.
//
// For every case under verification/<TOOL>/: load its OpenEMT circuit, simulate it, map
// the declared channels onto the promoted reference trace, and score each
// window with the comparator.
//
// STATUS, and why it exists. A case is "active" or "draft".
//   active  gates. A breached tolerance exits nonzero.
//   draft   runs and prints, but does not gate.
// Draft is not a way to park a failing case. It is for a case whose REFERENCE
// is not yet trusted: while a source parameterization is unconfirmed, or the
// two tools are known to be set up differently, a red gate would be reporting
// on the setup rather than on the solver, and a green one would be worse. The
// distinction mirrors the hard/soft split already documented in VALIDATION.md.
//
// Run: node tests/reference/run.js [case-id]

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { OpenEMT } = require('../../api/core.js');
const { compareWindow, applyGates, fmt } = require('./compare.js');

const ROOT = path.join(__dirname, '..', '..', 'verification');

function readCsv(file) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(s => s.trim());
  const head = lines[0].split(',').map(s => s.trim());
  const cols = head.map(() => []);
  for (let i = 1; i < lines.length; i++) {
    const v = lines[i].split(',');
    for (let c = 0; c < head.length; c++) cols[c].push(+v[c]);
  }
  const data = {};
  head.forEach((h, i) => { data[h] = cols[i]; });
  return { t: data.time, data };
}

// Pull one OpenEMT series for a channel's declared mapping. Signals are looked
// up by BLOCK ID, never by position (CLAUDE.md).
function simSeries(emt, runId, map) {
  const q = emt.query(map.blockId, map.signal, { runId });
  if (q.err) return { err: q.err };
  const ph = map.phase == null ? 0 : map.phase;
  if (!q.series || !q.series[ph]) {
    return { err: 'block ' + map.blockId + ' signal ' + map.signal + ' has no phase ' + ph
      + ' (it has ' + (q.series ? q.series.length : 0) + ')' };
  }
  return { y: q.series[ph] };
}

// Cases live at verification/<TOOL>/<case-id>/. The tool tier is not tidiness:
// the CONVENTIONS are properties of the tool, not the case (PSCAD records kA when
// the source is entered in kV, its branch ammeter sign is opposite to ours, its
// output lags one solver step). Grouping by tool gives those a single home in
// verification/<TOOL>/README.md so case two inherits them instead of
// rediscovering them, which is exactly what case one had to do.
function listCases(only) {
  if (!fs.existsSync(ROOT)) return [];
  const out = [];
  for (const tool of fs.readdirSync(ROOT)) {
    const td = path.join(ROOT, tool);
    if (!fs.statSync(td).isDirectory()) continue;
    for (const id of fs.readdirSync(td)) {
      if (!fs.existsSync(path.join(td, id, 'manifest.json'))) continue;
      if (only && id !== only && tool + '/' + id !== only) continue;
      out.push({ tool, id, dir: path.join(td, id) });
    }
  }
  return out;
}

function runCase(c) {
  const { id, dir } = c;
  const man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const status = man.status || 'draft';
  const gating = status === 'active';
  const out = { id, tool: c.tool, status, gating, rows: [], notes: [], fails: 0, ran: false };

  const refFile = path.join(dir, man.files && man.files.reference || 'reference.csv');
  if (!fs.existsSync(refFile)) {
    out.notes.push('no reference promoted yet (run promote.js once the PSCAD case is final)');
    return out;
  }

  // The hash recorded at promotion is re-checked on every run. A reference that
  // has been edited in place is not a reference.
  if (man.files && man.files.sha256 && man.files.sha256['reference.csv']) {
    const now = crypto.createHash('sha256').update(fs.readFileSync(refFile)).digest('hex');
    if (now !== man.files.sha256['reference.csv']) {
      out.notes.push('REFERENCE HASH MISMATCH: reference.csv has changed since promotion. '
        + 'Restore it or re-promote deliberately.');
      out.fails++;
      return out;
    }
  }

  const ref = readCsv(refFile);

  // A declared offset between the two tools' OUTPUT time bases. EMTDC samples an
  // output channel at the top of its timestep loop, so a recorded value carries
  // the previous step's solution; OpenEMT records the step it just solved. The
  // result is a fixed one-solver-step lag that is a recording convention, not a
  // physics difference, and correcting it is legitimate ONLY because it is
  // pinned to dtUs and stated in the manifest. It must never become a free
  // parameter: a fitted shift would absorb real timing errors, which is the one
  // thing the offsetUs metric exists to expose. run.js therefore refuses any
  // offset that is not a whole number of solver steps.
  const offUs = man.reference.timeOffsetUs || 0;
  if (offUs) {
    const step = man.reference.dtUs;
    if (!step || Math.abs(offUs % step) > 1e-9) {
      out.notes.push('timeOffsetUs ' + offUs + ' is not a whole multiple of the '
        + step + ' us solver step. A cross-check may correct a recording convention, '
        + 'not fit an arbitrary delay.');
      out.fails++;
      return out;
    }
    ref.t = ref.t.map(t => t + offUs * 1e-6);
  }
  const emt = new OpenEMT();
  const load = emt.loadCircuit(path.join(dir, man.case || 'case.json'));
  if (load.err) { out.notes.push('loadCircuit: ' + load.err); out.fails++; return out; }
  const sim = emt.runSimulation({});
  if (sim.err) { out.notes.push('runSimulation: ' + sim.err); out.fails++; return out; }
  out.ran = true;
  out.stat = sim.stat;

  for (const ch of man.channels) {
    if (!ch.openemt) { out.notes.push('channel ' + ch.pscad + ': no OpenEMT mapping, reported only'); continue; }
    const yRef0 = ref.data[ch.pscad];
    if (!yRef0) { out.notes.push('channel ' + ch.pscad + ' absent from reference.csv'); out.fails++; continue; }
    // The reference is converted into OpenEMT's units, never the other way
    // round, so every number printed is in SI and directly comparable to the
    // analytical values in the case README.
    const k = ch.scale == null ? 1 : ch.scale;
    const yRef = k === 1 ? yRef0 : yRef0.map(v => v * k);

    const s = simSeries(emt, sim.runId, ch.openemt);
    if (s.err) { out.notes.push('channel ' + ch.pscad + ': ' + s.err); out.fails++; continue; }
    const tSim = sim.result.t.map(ms => ms / 1000);  // OpenEMT plots in ms

    for (const w of man.windows) {
      const m = compareWindow(ref.t, yRef, tSim, s.y, w);
      if (m.err) { out.notes.push(ch.pscad + '/' + w.name + ': ' + m.err); out.fails++; continue; }
      const gate = (w.gate && (w.gate[ch.pscad] || w.gate['*'])) || null;
      const g = applyGates(m, gating ? gate : null);
      if (!g.pass) out.fails++;
      out.rows.push({ channel: ch.pscad, window: w.name, m, gate, pass: g.pass, fails: g.fails,
        gated: gating && !!gate });
    }
  }
  return out;
}

function main() {
  const only = process.argv[2];
  const cases = listCases(only);
  if (!cases.length) { console.log('no verification cases' + (only ? ' matching "' + only + '"' : '')); return; }

  let hardFails = 0;
  for (const c of cases) {
    const r = runCase(c);
    console.log('\n=== ' + r.tool + '/' + r.id + '  [' + r.status + (r.gating ? ', gating' : ', reported only') + '] ===');
    if (r.stat) console.log('    ' + r.stat);
    for (const row of r.rows) {
      const m = row.m;
      const mark = !row.gated ? '   ' : (row.pass ? 'ok ' : 'BAD');
      console.log('  ' + mark + ' ' + row.channel.padEnd(16) + ' ' + row.window.padEnd(10)
        + ' nrmse=' + fmt(m.nrmse).padStart(10)
        + '  peakErr=' + fmt(m.peakErr).padStart(10)
        + (m.offsetUs != null ? '  offset=' + fmt(m.offsetUs) + 'us' : '')
        + '  refPeak=' + fmt(m.refPeak) + ' simPeak=' + fmt(m.simPeak));
      row.fails.forEach(f => console.log('        ' + f));
    }
    r.notes.forEach(n => console.log('  note: ' + n));
    if (r.gating) hardFails += r.fails;
    else if (r.fails) console.log('  (' + r.fails + ' issue(s), not gating because this case is draft)');
  }

  if (hardFails) { console.log('\n==== ' + hardFails + ' verification failure(s) ===='); process.exit(1); }
  console.log('\n==== verification green: ' + cases.length + ' case(s) ====');
}

main();
