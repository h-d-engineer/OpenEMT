// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Hiva Nasiri. Commercial licensing: see LICENSING.md
// tests/reference/compare_test.js - break-test for the comparator.
//
// CLAUDE.md: after writing a guard, break the thing it guards and confirm it
// complains. This project has shipped three guards that could never fail, the
// most recent being a C37.112 drift check whose regex survived three escaping
// layers, matched nothing, reported null, and passed. So the comparator is not
// trusted until it has been shown to REPORT KNOWN DEFECTS IN THE RIGHT CHANNEL.
//
// The property under test is discrimination, not sensitivity. Anything can
// notice that two traces differ. What matters for an EMT cross-check is that a
// pure amplitude error and a pure timing error land in different components,
// because the reader's next action is completely different in the two cases.
//
// Run: node tests/reference/compare_test.js

'use strict';

const { compareWindow, applyGates, eventTime, fmt } = require('./compare.js');

let failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('PASS ' + name);
  else { console.log('FAIL ' + name + (detail ? ' :: ' + detail : '')); failures++; }
}
function near(a, b, tol) { return Math.abs(a - b) <= tol; }

// A 60 Hz sine sampled at the 250 us plot step the verification set uses, so
// the numbers below are the ones a real case would produce, not idealized ones.
const F = 60, DT = 250e-6, N = 4000;
const t = Array.from({ length: N }, (_, i) => i * DT);
const sine = (amp, shift) => t.map(x => amp * Math.sin(2 * Math.PI * F * (x - (shift || 0))));

const win = { name: 'full', from: 0.02, to: 0.9 };
const base = sine(100);

// ---- 1. identical traces ---------------------------------------------------
{
  const m = compareWindow(t, base, t, base.slice(), win);
  check('identical: nrmse ~ 0', m.nrmse < 1e-12, 'nrmse=' + fmt(m.nrmse));
  check('identical: peakErr ~ 0', Math.abs(m.peakErr) < 1e-12, 'peakErr=' + fmt(m.peakErr));
}

// ---- 2. pure gain error: must show in peakErr, NOT in offsetUs -------------
{
  const GAIN = 1.05;
  const m = compareWindow(t, base, t, sine(100 * GAIN), { ...win, event: { type: 'cross', level: 0, dir: 'up' } });
  check('gain: peakErr reports +5%', near(m.peakErr, 0.05, 2e-3), 'peakErr=' + fmt(m.peakErr));
  check('gain: nrmse reports 5%', near(m.nrmse, 0.05, 2e-3), 'nrmse=' + fmt(m.nrmse));
  // A scaled sine crosses zero at exactly the same instants, so a comparator
  // that leaks amplitude into timing would show a nonzero offset here.
  check('gain: offset stays ~0 (no leak into timing)', m.offsetUs != null && Math.abs(m.offsetUs) < 1,
    'offsetUs=' + fmt(m.offsetUs));
}

// ---- 3. pure time shift: must show in offsetUs, NOT in peakErr -------------
{
  const SHIFT = 200e-6;
  const m = compareWindow(t, base, t, sine(100, SHIFT), { ...win, event: { type: 'cross', level: 0, dir: 'up' } });
  check('shift: offset reports +200 us', near(m.offsetUs, 200, 1), 'offsetUs=' + fmt(m.offsetUs));
  // Same amplitude, so peak error must stay at zero. This is the assertion that
  // would have caught a comparator built on max pointwise error, which reports
  // a 200 us shift on a 100 A sine as a ~7.5 A "amplitude" discrepancy.
  check('shift: peakErr stays ~0 (no leak into amplitude)', Math.abs(m.peakErr) < 2e-3,
    'peakErr=' + fmt(m.peakErr));
  // nrmse legitimately moves: 2*sin(w*shift/2) = 0.0754 for these numbers. It
  // is the combined metric and is expected to see both kinds of error.
  check('shift: nrmse moves as predicted (0.0754)', near(m.nrmse, 0.0754, 3e-3), 'nrmse=' + fmt(m.nrmse));
}

// ---- 4. resampling across a different time grid ----------------------------
// The simulation will never share the reference's sample times. A 47 us grid is
// deliberately not a divisor of 250 us, so every reference point needs real
// interpolation. Agreement must survive that.
{
  const dt2 = 47e-6, n2 = Math.ceil(1.0 / dt2);
  const t2 = Array.from({ length: n2 }, (_, i) => i * dt2);
  const y2 = t2.map(x => 100 * Math.sin(2 * Math.PI * F * x));
  const m = compareWindow(t, base, t2, y2, win);
  check('resample: off-grid sim still agrees', m.nrmse < 5e-3, 'nrmse=' + fmt(m.nrmse));
  check('resample: nothing clamped inside the window', m.clamped === 0, 'clamped=' + m.clamped);
}

// ---- 5. a window outside the simulated span must not silently pass ---------
// Clamping is how interpAt handles out-of-range queries, and clamping is how a
// too-short simulation would quietly "agree" at the edges. The count is
// surfaced so a case can refuse it.
{
  const tShort = t.slice(0, 1000);            // 0 to 0.25 s only
  const m = compareWindow(t, base, tShort, base.slice(0, 1000), win);
  check('short sim: clamping is reported, not hidden', m.clamped > 0, 'clamped=' + m.clamped);
}

// ---- 6. a missing event is not an offset of zero ---------------------------
{
  const flat = t.map(() => 5);                 // never crosses zero
  const m = compareWindow(t, base, t, flat, { ...win, event: { type: 'cross', level: 0, dir: 'up' } });
  check('missing event: offset is null, not 0', m.offsetUs === null && m.simEvent === null,
    'offsetUs=' + fmt(m.offsetUs));
  const g = applyGates(m, { offsetUs: 100 });
  check('missing event: gate fails and says why', !g.pass && /not measurable/.test(g.fails[0]),
    JSON.stringify(g.fails));
}

// ---- 7. gates only check what the manifest declares ------------------------
{
  const m = compareWindow(t, base, t, sine(105), win);
  const none = applyGates(m, {});
  check('undeclared metrics are not checked', none.pass && none.checked.length === 0,
    JSON.stringify(none.checked));
  const tight = applyGates(m, { peakErr: 0.01 });
  check('a declared metric does fail when breached', !tight.pass, JSON.stringify(tight.fails));
  const loose = applyGates(m, { peakErr: 0.10 });
  check('a declared metric passes when met', loose.pass, JSON.stringify(loose.fails));
}

// ---- 8. event detection is sub-sample ---------------------------------------
// At a 250 us plot step, locating an event to the nearest sample carries the
// same magnitude of error as the differences worth reporting, so the crossing
// is interpolated. Place a crossing deliberately between two samples.
{
  const off = 137e-6;
  const y = t.map(x => (x < 0.1 + off ? -1 : 1));
  const te = eventTime(t, y, { type: 'cross', level: 0, dir: 'up', after: 0.05 });
  check('event time is interpolated between samples', te != null && near(te, 0.1 + off, 30e-6),
    'te=' + fmt(te) + ' expected ' + fmt(0.1 + off));
}

console.log(failures === 0
  ? '\n==== comparator break-test green, all defects reported in the right channel ===='
  : '\n==== ' + failures + ' comparator check(s) FAILED ====');
process.exit(failures === 0 ? 0 : 1);
