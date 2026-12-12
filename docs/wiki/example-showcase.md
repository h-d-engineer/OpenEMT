# Example: showcase

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=showcase&pf=1&run=1) ·
**Examples… > showcase** · `openemt run showcase --pf`
**Mode:** 3-ph only (the GFM inverter's controller measures 3-phase P and Q) ·
**Duration:** 200 ms · **V:** PH

This is the case the app opens with. It puts every common AC block in one small
circuit: a source, a breaker, a mutually coupled 3-phase line, a vector-group
transformer, a resistive load with a filter capacitor, a grid-forming inverter on
the secondary bus, and a single-phase fault.

![The showcase schematic](img/ex-showcase-canvas.png)

## The circuit

- **AC Src #1**: 277 V phase, 60 Hz, 0.5 Ω source resistance.
- **Brk #2**: open at t = 0, closes at 10 ms, energising the network.
- **Line #3**: 0.3 Ω, 2 mH with mutual coupling (`Rm = 0.1 Ω`, `Lm = 0.8 mH`).
  The coupling is what lets a fault on one phase disturb the others.
- **Xfmr 3ph #4**: `Yy0`, 240 V to 120 V line-to-line (2:1), both neutrals solidly
  grounded.
- **Series RLC #5** (5 Ω resistive load) and **Cap #6** (200 µF) on the secondary.
- **GFM Inv #12**: grid-forming droop inverter dispatching `P0 = 5 kW` into the
  secondary bus.
- **Fault #7**: 0.05 Ω, **phase A only** to ground, from 55 ms to 85 ms.
- **Probe #10** (primary bus) and **Probe #11** (secondary bus).

## What the plot shows

![Primary (blue) and secondary (orange) bus voltages through the fault](img/ex-showcase-plots.png)

- Up to 10 ms the breaker is open; then both buses energise.
- At 55 ms phase A collapses on both buses (to a few tens of volts) while the
  healthy phases **swell** above their normal peak: the classic
  single-line-to-ground signature, produced by the line's mutual coupling.
- At 85 ms the fault clears and all three phases recover within a couple of
  cycles, with a small transient as the inverter re-settles.

## Try this

- Set the fault `ph` to `0` (all three phases) and compare: no swell, every phase
  collapses.
- Set the line's `Rm` and `Lm` to 0: the healthy phases no longer notice the
  fault, because uncoupled phases are independent.
- Set the inverter's `Iacmax` to a current limit (for example 30 A) and watch its
  contribution to the fault.
- Click **Signals** on the plot and add the inverter's **P** to see it hold 5 kW
  outside the fault.

This case is also a regression fixture: `smoke_test.js` checks it on every
change, as `fixture:showcase` in [VALIDATION.md](../../VALIDATION.md).
