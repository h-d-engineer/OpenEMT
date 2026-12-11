# Example: radial_feeder

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=radial_feeder&pf=1&run=1) ·
**Examples… > radial_feeder** · `openemt run radial_feeder --pf`
**Mode:** 1-ph or 3-ph · **Duration:** 200 ms · **V:** PH

The gentlest starting point: a plain linear distribution study with no
converters. A 2.4 kV feeder fans out through a **Bus** to three 10:1 step-down
transformers and their loads, and one load's breaker opens at 50 ms. It is a good
first case to read because every block is simple and the result is easy to
predict.

![The radial feeder schematic](img/ex-radial_feeder-canvas.png)

## The circuit

- An AC source feeds the **Feeder** bus (#4) through a line.
- Three branches leave the bus, each a transformer (2400 V to 240 V) and a
  resistive `rlc` load, each with a probe on its secondary (#8, #12, #17).
- **Brk #13** sits on the third branch: closed at t = 0 (`init = 1`), opens at
  50 ms (`topen = 50`).

## What the plots show

![The saved plots: feeder and load-bus voltages, load currents](img/ex-radial_feeder-plots.png)

The saved plots show the feeder voltage (blue) with the first load bus, and the
branch currents. To see the trip itself, pick the RMS voltage of the three load
buses and the breaker's current:

![Load-bus RMS voltages and the tripped breaker's current](img/ex-radial_feeder-detail.png)

- All three load buses settle at about **240 V RMS** within the first cycle.
- At 50 ms the breaker opens. Each pole interrupts at its own **current zero**,
  so the three phase currents stop at three different instants a few
  milliseconds apart.
- The tripped bus (#17) falls to **0 V**; the other two (#8 and #12) stay at
  about 240 V. That is selectivity: only the faulted branch is lost.

From a terminal:

```bash
openemt query radial_feeder --block 17 --signal Vrms --pf --tail   # about 0 V
openemt query radial_feeder --block 12 --signal Vrms --pf --tail   # about 240 V
```

## Try this

- Switch **Phases** to 1-ph and run again: the same study, one phase.
- Give the breaker `nOps = 2` and a `tclose2` of 100 ms to reclose the branch.
- Replace one `rlc` load with a `pq` load and compare the voltage dip on the
  other branches.

`smoke_test.js` guards the selectivity result (`example:radial_feeder` in
[VALIDATION.md](../../VALIDATION.md)).
