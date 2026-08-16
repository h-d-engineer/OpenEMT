// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Hiva Nasiri. Commercial licensing: see LICENSING.md
// tests/reference/compare.js - waveform comparison for external cross-checks.
//
// WHY THIS IS NOT A MAX-ERROR CHECK.
// The intuitive metric for "do these two waveforms agree" is the largest
// pointwise difference, and it is the wrong one here. Two EMT programs solving
// the same circuit differ in time step, in how they interpolate a switching
// instant, and in how they initialize, so their traces diverge pointwise while
// agreeing on every physical fact. A max-error gate would fail an agreeing pair
// and, worse, would report a TIMING difference as an AMPLITUDE error, which
// sends the reader looking in the wrong place.
//
// So a comparison returns a vector, and the case manifest declares which parts
// of it gate:
//   nrmse    RMS of the error over the window, normalized to the RMS of the
//            reference. Shape and amplitude together.
//   peakErr  relative difference of peak magnitude. Amplitude alone.
//   offsetUs event-instant difference in microseconds, when the window declares
//            an event. Timing alone, reported as timing.
// The discriminating property is that a pure gain error moves peakErr and
// leaves offsetUs at zero, and a pure time shift moves offsetUs and leaves
// peakErr at zero. compare_test.js asserts exactly that, because a comparator
// that cannot tell those apart is worse than no comparator: it would bless or
// condemn the solver at random.
//
// Windows are scored SEPARATELY (a settling window and a steady window are
// different claims) and the reference time grid is the authority: the
// simulation is resampled onto it, never the other way round.

'use strict';

function rms(a) {
  if (!a.length) return 0;
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * a[i];
  return Math.sqrt(s / a.length);
}

function peakAbs(a) {
  let m = 0;
  for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > m) m = v; }
  return m;
}

// Linear interpolation of (t,y) at tq, clamped at both ends. Clamping rather
// than extrapolating is deliberate: a reference window must lie inside the
// simulated span, and silently extrapolating would manufacture agreement at the
// edges. resampleOnto reports the clamp count so the caller can refuse.
function interpAt(t, y, tq) {
  const n = t.length;
  if (tq <= t[0]) return { v: y[0], clamped: true };
  if (tq >= t[n - 1]) return { v: y[n - 1], clamped: true };
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (t[mid] <= tq) lo = mid; else hi = mid; }
  const f = (tq - t[lo]) / (t[hi] - t[lo]);
  return { v: y[lo] + f * (y[hi] - y[lo]), clamped: false };
}

function resampleOnto(tRef, tSim, ySim) {
  const out = new Array(tRef.length);
  let clamped = 0;
  for (let i = 0; i < tRef.length; i++) {
    const r = interpAt(tSim, ySim, tRef[i]);
    out[i] = r.v;
    if (r.clamped) clamped++;
  }
  return { y: out, clamped };
}

// Time of an event, used for the timing component. Two kinds cover everything
// the validation set needs today:
//   {type:'cross', level, dir, after}  first crossing of a level (a current
//                                      zero, a relay pickup threshold)
//   {type:'peak', after, before}       time of maximum |y| (an inrush crest,
//                                      an arrester clamp)
// Returns null when the event does not occur, which is itself a comparison
// result: "the reference clears and the simulation does not" must not be
// reported as an offset of zero.
function eventTime(t, y, ev) {
  const after = ev.after != null ? ev.after : -Infinity;
  const before = ev.before != null ? ev.before : Infinity;
  if (ev.type === 'peak') {
    let bt = null, bv = -Infinity;
    for (let i = 0; i < t.length; i++) {
      if (t[i] < after || t[i] > before) continue;
      const v = Math.abs(y[i]);
      if (v > bv) { bv = v; bt = t[i]; }
    }
    return bt;
  }
  const level = ev.level || 0;
  const dir = ev.dir || 'any';
  for (let i = 1; i < t.length; i++) {
    if (t[i] < after || t[i] > before) continue;
    const a = y[i - 1] - level, b = y[i] - level;
    if (a === 0) return t[i - 1];
    const up = a < 0 && b >= 0, dn = a > 0 && b <= 0;
    if ((dir === 'up' && up) || (dir === 'down' && dn) || (dir === 'any' && (up || dn))) {
      // Sub-sample the crossing. At a 250 us plot step an event located only to
      // the nearest sample carries +/-250 us of quantization, which is the same
      // order as the differences worth reporting.
      const f = a / (a - b);
      return t[i - 1] + f * (t[i] - t[i - 1]);
    }
  }
  return null;
}

/**
 * Compare one channel over one window.
 *
 * win: { name, from, to, event? }  times in the reference's own unit (seconds)
 * Returns { name, from, to, n, nrmse, peakErr, refPeak, simPeak, refRms,
 *           offsetUs, refEvent, simEvent, clamped }
 */
function compareWindow(tRef, yRef, tSim, ySim, win) {
  const i0 = tRef.findIndex(t => t >= win.from);
  let i1 = tRef.length - 1;
  for (let i = tRef.length - 1; i >= 0; i--) { if (tRef[i] <= win.to) { i1 = i; break; } }
  if (i0 < 0 || i1 <= i0) {
    return { name: win.name, err: 'Window [' + win.from + ', ' + win.to + '] selects no reference samples.' };
  }
  const tw = tRef.slice(i0, i1 + 1);
  const rw = yRef.slice(i0, i1 + 1);
  const rs = resampleOnto(tw, tSim, ySim);
  const sw = rs.y;

  const err = rw.map((v, i) => sw[i] - v);
  const refRms = rms(rw);
  const refPeak = peakAbs(rw);
  const simPeak = peakAbs(sw);

  let offsetUs = null, refEvent = null, simEvent = null;
  if (win.event) {
    refEvent = eventTime(tw, rw, win.event);
    simEvent = eventTime(tw, sw, win.event);
    // Both must occur for an offset to mean anything. One-sided is left null
    // and surfaced through refEvent/simEvent so the report can say which side
    // failed to produce the event rather than printing a misleading number.
    if (refEvent != null && simEvent != null) offsetUs = (simEvent - refEvent) * 1e6;
  }

  return {
    name: win.name,
    from: win.from, to: win.to, n: tw.length,
    nrmse: refRms > 0 ? rms(err) / refRms : (rms(err) === 0 ? 0 : Infinity),
    peakErr: refPeak > 0 ? (simPeak - refPeak) / refPeak : (simPeak === 0 ? 0 : Infinity),
    refPeak, simPeak, refRms,
    offsetUs, refEvent, simEvent,
    clamped: rs.clamped
  };
}

// Apply a window's declared gates. A gate the manifest does not declare is not
// checked and is reported as measured-only, so adding a metric here can never
// silently start failing existing cases.
function applyGates(m, gate) {
  const fails = [];
  if (!gate) return { pass: true, fails, checked: [] };
  const checked = [];
  const g = (key, measured, limit, label) => {
    if (limit == null) return;
    checked.push(key);
    if (!(Math.abs(measured) <= limit)) {
      fails.push(label + ' ' + fmt(measured) + ' exceeds ' + fmt(limit));
    }
  };
  g('nrmse', m.nrmse, gate.nrmse, 'nrmse');
  g('peakErr', m.peakErr, gate.peakErr, 'peak error');
  if (gate.offsetUs != null) {
    checked.push('offsetUs');
    if (m.offsetUs == null) {
      fails.push('event offset not measurable (reference event '
        + (m.refEvent == null ? 'absent' : 'present') + ', simulated event '
        + (m.simEvent == null ? 'absent' : 'present') + ')');
    } else if (!(Math.abs(m.offsetUs) <= gate.offsetUs)) {
      fails.push('event offset ' + fmt(m.offsetUs) + ' us exceeds ' + fmt(gate.offsetUs) + ' us');
    }
  }
  return { pass: fails.length === 0, fails, checked };
}

function fmt(x) {
  if (x == null) return 'n/a';
  if (!isFinite(x)) return String(x);
  const a = Math.abs(x);
  if (a !== 0 && (a >= 1e4 || a < 1e-3)) return x.toExponential(3);
  return String(Number(x.toPrecision(4)));
}

module.exports = { compareWindow, applyGates, eventTime, resampleOnto, interpAt, rms, peakAbs, fmt };
