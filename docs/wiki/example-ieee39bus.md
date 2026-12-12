# Example: ieee39bus

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=ieee39bus&pf=1&run=1) ·
**Examples… > ieee39bus** · `openemt run ieee39bus --pf`
**Mode:** 3-ph only · **Duration:** 500 ms · **V:** PH

The IEEE 39-bus New England system: 10 generators, 12 transformers, 34 lines and
21 loads, 147 blocks in all. It is the largest model in the project. Topology and
dispatch are from MATPOWER's `case39`, generator dynamics (H, Ra, Xd') from the
ANDES GENROU sheet. The run is undisturbed: its point is that a power-flow start
of a large network sits still.

![The IEEE 39-bus schematic, fitted to the canvas](img/ex-ieee39bus-canvas.png)

At this scale the symbols are too small to read when the whole network is on
screen. Use **Find block** (`/`) to jump to a bus by name, for example `Bus 16`.

## What the plots show

![Generator frequencies and bus voltages](img/ex-ieee39bus-plots.png)

- **Generator frequency.** All ten machines stay within a few **micro**hertz of
  60 Hz over the run (note the axis). Cold-started, the same case moves by about
  110 mHz; from the power flow, by a few mHz at most.
- **Bus voltages.** All 39 buses settle between about **198.7 kV and 211.6 kV**
  phase, 0.997 to 1.062 pu of the 199.2 kV nominal.

## Why some buses sit above 1.05 pu

The loads are constant-impedance (`rlc` with R only, sized at nominal voltage),
not constant-power `pq`. At these power levels constant-power loads drove several
buses to divergence on a cold start. The cost is that reactive load is not
represented: the lines' charging (about 23 µF in total) has nothing to absorb it,
and the lightly loaded buses float up. The profile is internally consistent but
is not the canonical solved case; add reactive load first if your study cares
about the voltage profile.

## Try this

- Add a `fault` at a bus and run, to see ten machines respond.
- Untick **Init from PF** to see what a cold start of a large system looks like.

Guarded by `smoke_test.js` (`example:ieee39bus` in
[VALIDATION.md](../../VALIDATION.md)): the power flow converges, all buses are
inside 0.9 to 1.1 pu and all machines on nominal after an undisturbed run.
