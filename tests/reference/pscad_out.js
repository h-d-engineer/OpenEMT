// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Hiva Nasiri. Commercial licensing: see LICENSING.md
// tests/reference/pscad_out.js - reader for an EMTDC ASCII output set.
//
// An EMTDC run in "out" output mode writes a channel-description file next to
// a set of column files: <project>_01.out, <project>_02.out, ... each carrying
// a time column plus up to ten data columns. The description file is either the
// classic text .inf (one PGB(n) record per line) or the newer XML .infx. Both
// are read here because a project's output method is a per-project setting and
// mixing the two across a verification set would otherwise be silent.
//
// This reader exists so the comparator never touches PSCAD's BINARY .psout.
// Parsing an undocumented binary layout would also brush against EULA section 8
// (no reverse engineering), and choosing the ASCII path avoids that question
// entirely rather than answering it. Set Output method = "out" on every
// verification project.
//
// Nothing here imports from src/. The reference side of a cross-check must not
// share code with the thing under test.

'use strict';

const fs = require('fs');
const path = require('path');

// A run that recorded nothing is the single most likely first-time mistake, and
// it does not look like an error: PSCAD compiles, links, runs, and writes a
// description file with an empty channel list. Naming a signal on a component
// is not the same as placing an Output Channel and wiring the signal into it,
// and only an Output Channel registers a trace with EMTDC. So the reader states
// the diagnosis rather than returning an empty object for the caller to puzzle
// over.
const NO_CHANNELS =
  'The EMTDC description file lists zero channels, so the run recorded no data.\n'
  + '  In PSCAD, a signal is only written to file if an Output Channel component is\n'
  + '  placed and wired to it. Enabling a monitoring output on a source or branch\n'
  + '  creates the signal but does not record it. Add an Output Channel per signal\n'
  + '  you intend to compare, rebuild, and run again.';

// ---- description files -----------------------------------------------------

// Classic .inf: one record per channel, e.g.
//   PGB(1) Output Desc="Ea" Group="Src" Max=1.0 Min=-1.0 Units="kV"
// Attribute order is not guaranteed, so each is picked out by name. The PGB
// index is the global channel number and fixes the column order across the
// numbered .out files, which is the only thing that ties a column to a name.
function parseInf(text) {
  const chans = [];
  text.split(/\r?\n/).forEach(line => {
    const m = /PGB\(\s*(\d+)\s*\)/i.exec(line);
    if (!m) return;
    const attr = n => {
      const q = new RegExp(n + '\\s*=\\s*"([^"]*)"', 'i').exec(line);
      if (q) return q[1];
      const b = new RegExp(n + '\\s*=\\s*([^\\s,]+)', 'i').exec(line);
      return b ? b[1] : '';
    };
    chans.push({
      index: +m[1],
      name: attr('Desc') || ('PGB' + m[1]),
      group: attr('Group'),
      unit: attr('Units')
    });
  });
  return chans;
}

// Newer .infx: XML, channels carried as elements inside <List classid="Analog">.
// Attribute naming has varied between releases, so name/unit/index are each
// resolved from a small set of aliases rather than one hardcoded spelling. A
// populated file was not available when this was written, which is exactly why
// it is tolerant and why unknown-but-present channels still parse.
function parseInfx(text) {
  const analog = /<List\b[^>]*classid\s*=\s*"Analog"[^>]*>([\s\S]*?)<\/List>/i.exec(text);
  // A self-closing <List classid="Analog" /> is the empty case and is not an
  // error in itself: it is reported by the caller through NO_CHANNELS.
  if (!analog) return [];
  const chans = [];
  const tag = /<(?:Channel|Analog|Signal)\b([^>]*)\/?>/gi;
  let m, n = 0;
  while ((m = tag.exec(analog[1])) !== null) {
    const a = m[1];
    const pick = names => {
      for (const nm of names) {
        const q = new RegExp('\\b' + nm + '\\s*=\\s*"([^"]*)"', 'i').exec(a);
        if (q) return q[1];
      }
      return '';
    };
    n++;
    const idx = pick(['index', 'call']);
    // dim is the channel WIDTH. A 3-phase output channel is one <Analog> entry
    // with dim="3" occupying three consecutive flat columns, which is why the
    // index sequence in a real file jumps (1, 4, 7, 8, ...) rather than running
    // 1..n. Reading dim is not optional: assuming one column per channel shifts
    // every scalar after the first vector channel onto the wrong data.
    const dim = +(pick(['dim']) || 1) || 1;
    // Names arrive module-qualified, e.g. "Main(0):I3P_RLC1". The module is kept
    // separately so a manifest can map against the bare signal name and stay
    // readable, while the qualified name remains available for disambiguation.
    const raw = pick(['name', 'desc', 'label']) || ('PGB' + n);
    const cut = raw.lastIndexOf(':');
    chans.push({
      index: idx ? +idx : n,
      name: cut >= 0 ? raw.slice(cut + 1) : raw,
      qualified: raw,
      module: cut >= 0 ? raw.slice(0, cut) : '',
      dim,
      group: pick(['group', 'groupname']),
      unit: pick(['unit', 'units'])
    });
  }
  return chans;
}

// A dim>1 channel becomes one sub-channel per column. Three-wide channels are
// the common case and are labelled A/B/C, matching how the phases are named
// everywhere else in this project; anything else is numbered from 1.
const PHASE_SUFFIX = ['A', 'B', 'C'];
function expandChannels(chans) {
  const flat = [];
  chans.forEach(c => {
    // Classic .inf records carry no dim (one PGB per column), so an absent or
    // unparseable dim must normalize to 1 rather than to NaN. An earlier draft
    // tested `c.dim <= 1`, which is false for undefined and silently dropped
    // every classic-format channel.
    const d = +c.dim > 1 ? Math.floor(+c.dim) : 1;
    if (d === 1) { flat.push({ ...c, dim: 1, sub: null, column: c.index }); return; }
    for (let k = 0; k < d; k++) {
      const sfx = d === 3 ? PHASE_SUFFIX[k] : String(k + 1);
      flat.push({ ...c, name: c.name + ':' + sfx, qualified: c.qualified + ':' + sfx,
        sub: sfx, dim: 1, column: c.index + k });
    }
  });
  return flat;
}

// ---- column files ----------------------------------------------------------

// EMTDC writes whitespace-separated fixed-precision columns with the time base
// repeated as column 0 of every file. Header/comment lines are skipped by
// testing whether the first token parses as a number, which is more robust than
// counting header lines (the count has changed between releases).
function parseOut(text) {
  const rows = [];
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const s = line.trim();
    if (!s) continue;
    const tok = s.split(/[\s,]+/);
    const v = tok.map(Number);
    if (!isFinite(v[0])) continue;
    if (v.some(x => !isFinite(x))) continue;
    rows.push(v);
  }
  return rows;
}

/**
 * Read an EMTDC ASCII output set.
 *
 * dir      directory holding <base>.inf|.infx and <base>_NN.out
 * base     project name (the .pscx basename)
 *
 * Returns { t, channels:[{index,name,group,unit}], data:{name:[...]}, source }
 * and throws with an actionable message on the failure modes that actually
 * happen: no description file, no channels recorded, no column files, and a
 * column count that disagrees with the channel count.
 */
function readOutputSet(dir, base) {
  const infx = path.join(dir, base + '.infx');
  const inf = path.join(dir, base + '.inf');
  let chans, descFile;
  if (fs.existsSync(infx)) { descFile = infx; chans = parseInfx(fs.readFileSync(infx, 'utf8')); }
  else if (fs.existsSync(inf)) { descFile = inf; chans = parseInf(fs.readFileSync(inf, 'utf8')); }
  else throw new Error('No .inf or .infx description file for "' + base + '" in ' + dir);

  if (!chans.length) throw new Error(NO_CHANNELS + '\n  Description file: ' + descFile);

  const outs = fs.readdirSync(dir)
    .filter(f => new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '_\\d+\\.out$', 'i').test(f))
    .sort();
  if (!outs.length) {
    throw new Error('Description file lists ' + chans.length + ' channel(s) but no '
      + base + '_NN.out column files are present in ' + dir
      + '.\n  Check that Output method is "out" and that the run completed.');
  }

  const flat = expandChannels(chans);

  // Column files are concatenated left to right in file order, each dropping
  // its repeated time column. A channel's `column` is its 1-based flat index,
  // so it lands at cols[column-1].
  let t = null;
  const cols = [];
  for (const f of outs) {
    const rows = parseOut(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (!rows.length) throw new Error('Column file ' + f + ' holds no numeric rows.');
    const ft = rows.map(r => r[0]);
    if (t === null) t = ft;
    else if (ft.length !== t.length) {
      throw new Error('Column file ' + f + ' has ' + ft.length + ' rows but the first file has '
        + t.length + '. The set is inconsistent; re-run rather than comparing it.');
    }
    const w = Math.max(...rows.map(r => r.length));
    for (let c = 1; c < w; c++) cols.push(rows.map(r => (r[c] == null ? NaN : r[c])));
  }

  const need = Math.max(...flat.map(c => c.column));
  if (cols.length < need) {
    throw new Error('Description file needs ' + need + ' data column(s) (' + chans.length
      + ' channel(s), ' + flat.length + ' after expanding dim) but only ' + cols.length
      + ' were found.');
  }

  const data = {};
  flat.forEach(c => { data[c.name] = cols[c.column - 1]; });
  return { t, channels: flat, declared: chans, data, source: path.basename(descFile) };
}

module.exports = { readOutputSet, parseInf, parseInfx, parseOut, expandChannels, NO_CHANNELS };
