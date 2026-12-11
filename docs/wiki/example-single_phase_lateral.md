# Example: single_phase_lateral

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=single_phase_lateral&run=1) ·
**Examples… > single_phase_lateral** · `openemt run single_phase_lateral`
**Mode:** 3-ph only · **Duration:** 200 ms · **V:** PH

A single-phase lateral tapped off **phase B** of a 2.4 kV feeder: tap, lateral
line, breaker, a 2400/240 V pole-top transformer and a 240 V service load, next to
a balanced 3-phase feeder load. It shows the unbalance a lateral creates by
construction, and a fault that collapses only the tapped phase.

![The single-phase lateral schematic](img/ex-single_phase_lateral-canvas.png)

## The circuit

- A 3-phase 2.4 kV feeder with a balanced 3-phase load and a probe on the feeder
  bus (#7).
- A **Phase Tap** (`ph = 2`, phase B) starts the lateral. Everything after it is
  a one-phase network.
- On the lateral: a line, a breaker, a 1-phase transformer to 240 V, the service
  load, a probe on the 240 V secondary (#16), and a 0.5 Ω **fault** from 60 to
  100 ms.

## What the plots show

![Feeder voltages per phase through the lateral fault](img/ex-single_phase_lateral-plots.png)

- **At rest** only the tapped phase sags slightly: the feeder reads about
  2383 / 2370 / 2383 V (A / B / C), and the two untapped phases stay identical. The
  240 V service sits at about 235 V under load.
- **From 60 to 100 ms** the lateral fault collapses phase B (dashed) while A and C
  ride through untouched.
- A lateral's signals appear as **one** trace labelled with its phase, not three.

```bash
openemt query single_phase_lateral --block 16 --signal Vrms --tail   # about 235 V
```

## Notes

- **No power flow here.** A positive-sequence power flow cannot represent an
  unbalanced lateral, so it refuses any circuit with a tap. In the app, Run falls
  back to a cold start; on the CLI, leave out `--pf`.
- Read per-phase values from a settled run over a **whole number of cycles**. A
  2.7-cycle window once made the tapped phase look like the highest of the three.

Guarded by `smoke_test.js` (`example:single_phase_lateral` in
[VALIDATION.md](../../VALIDATION.md)).
