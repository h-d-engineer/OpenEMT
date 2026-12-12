# Example: syncgen_droop

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=syncgen_droop&pf=1&run=1) ·
**Examples… > syncgen_droop** · `openemt run syncgen_droop --pf`
**Mode:** 3-ph only · **Duration:** 5000 ms · **V:** PH

Two classical synchronous generators with different ratings and governor droop
share a load through a **Bus**. A breaker adds a second load at 2000 ms, and both
machines pick it up in proportion to their droop. It is the example of genuine
inertial frequency dynamics: the frequency is a state of each machine's swing
equation, not an algebraic droop line.

![Two synchronous generators sharing a common bus](img/ex-syncgen_droop-canvas.png)

## The circuit

- **Sync Gen #1** (15 kW mechanical) and **Sync Gen #2** (10 kW) on the
  **Common** bus (#5).
- A base load (`rlc` #6) and a second load (`rlc` #11) behind **Brk #10**, which
  closes at 2000 ms.
- The run is 5 s because the electromechanical swing period is around half a
  second, much slower than the other examples.

## What the plots show

The saved plots are the common bus voltage and each machine's output power. The
frequency is one click away (**Signals > Sync Gen #1 > f**):

![Machine frequency and output power through the load step](img/ex-syncgen_droop-detail.png)

- **Frequency.** Both machines sit at 60 Hz, dip together when the load is added
  at 2000 ms, and settle to a **new, lower shared frequency** (about 59.9 Hz)
  within roughly a second. The two traces are almost indistinguishable: the
  machines stay in synchronism.
- **Output power.** Each machine steps up, and the split between them follows
  their governor droop (`Kgov`), not their size alone.

## Try this

- Change one machine's `Kgov` and watch the power split move.
- Lower `H` on both machines: the dip gets deeper and faster.
- Untick **Init from PF** and run: the machines now start at rotor angle 0 and
  swing in at the start, which is why the box is ticked by default.
