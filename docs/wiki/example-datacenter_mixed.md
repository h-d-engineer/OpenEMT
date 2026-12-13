# Example: datacenter_mixed

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=datacenter_mixed&run=1) ·
**Examples… > datacenter_mixed** · `openemt run datacenter_mixed`
**Mode:** 3-ph only · **Duration:** 5500 ms (about 10 s to run) · **V:** LL

A 900 MW campus of four different data center blocks, after the mixed-architecture
model (`DML_DC4_Mixed`) in PNNL report PNNL-38817, rebuilt on OpenEMT's blocks. One
100 ms phase-to-phase fault on the grid gives four different responses. The report
prints its own simulated curves for this model, so this is the one PNNL case here that
can be compared with them.

![The mixed campus schematic](img/ex-datacenter_mixed-canvas.png)

## The circuit

The 230 kV grid is the one of [datacenter_simple](example-datacenter_simple.md#the-circuit).
A 1250 MVA transformer feeds a 34.5 kV bus with four blocks, top to bottom:

| Block | Servers | Cooling | What protects the servers |
|---|---|---|---|
| A | 125 MW | 25 MW | an older central UPS; the whole block disconnects on a sag and stays off the grid |
| B | 125 MW | 25 MW | a newer central UPS that rides through and ramps back |
| C | 250 MW | 50 MW | a battery in every rack, power supplies on single phases |
| D | 200 MW | 50 MW | AI training that stops on the fault; a 125 MW battery plant with a grid-forming inverter stands beside it |

Each block is one equivalent unit at full size, so the currents at 480 V are very large.
A central UPS is a [PFC](blocks-power-electronics.md#pfc-pfc-rectifier), a battery and a
grid-forming inverter on one DC link.

## What the plots show

![Power per block, grid power, 230 kV bus, block C rectifiers, UPS links](img/ex-datacenter_mixed-plots.png)

1. **Power, blocks A to D** (lines #16, #38, #58, #97). A drops to zero and stays there. B
   falls to its cooling load and ramps back in about three seconds. C loses a third of its
   servers and gets them back over four seconds. D keeps only its cooling.
2. **Power from the grid.** About 875 MW before the fault, 325 MW just after it, 530 MW
   at the end. The spike is the fault itself.
3. **230 kV bus.** Phases A and B fall to about 0.55 pu, phase C hardly moves.
4. **Block C rectifiers.** Only one of the three phases stops.
5. **UPS DC links.** Both batteries pick up the load. B's returns to 800 V when its
   rectifier is back; A's stays on battery.

**Why one phase of three?** Each delta-wye transformer turns the unbalance by 30 degrees.
Two phases at 0.55 pu on the 230 kV side become one phase at about 0.26 pu and two at
about 0.9 pu at the racks. Only the supplies on the low phase are below their 0.5 pu limit.

## Compared with PNNL's curves

Block power in MW, read from Figure 59 of the report by digitizing the image:

| Time after the fault starts | A: PNNL / here | B: PNNL / here | C: PNNL / here | D: PNNL / here |
|---|---|---|---|---|
| before | 156 / 152 | 156 / 152 | 289 / 310 | 252 / 258 |
| 0.2 s | 6 / 0 | 33 / 33 | 215 / 231 | 278 / 60 |
| 0.5 s | 6 / 0 | 51 / 48 | 221 / 238 | 240 / 62 |
| 1.0 s | 6 / 0 | 77 / 72 | 234 / 248 | 236 / 62 |
| 2.0 s | 6 / 0 | 124 / 120 | 249 / 267 | 229 / 61 |
| 4.0 s | 6 / 0 | 166 / 154 | 286 / 307 | 194 / 60 |

**Set from the report's curves:** the source voltage and the capacitors (from the values
before the fault), block D's 200 MW, and the two ramp times, 3.2 s in B and 5.2 s in C
(from the slopes). **Not set, and so a real test:** how far the voltage falls, which
rectifiers stop, and how much load each block loses. Block C loses 79 MW here and 74 MW
in the report. The report gives "roughly 0.52 pu" for the two faulted phases; here they
are at 0.55 and 0.56.

**During the fault the match is weaker.** 60 ms into it, block C draws 198 MW here and
144 MW in the report. The table and the test cover the time before and after the fault.

**Block D does not match after the fault.** PNNL's battery plant has a smoothing control:
when the training load stops, the battery absorbs power so that the grid sees a slow
change. OpenEMT's grid-forming inverter has no such control, so the grid loses the 200 MW
at once. The campus total after the fault is therefore up to about 210 MW lower than in
the report.

## How far to trust it

The voltages at five buses match an independent three-phase phasor calculation within
0.3%, before, during and after the fault (the comparison during the fault is made without
the battery plant, which is still moving then). At 50, 25 and 10 µs the
block powers agree within 1 MW, the reactive powers within 7 Mvar and the voltages within 0.3%.
Both comparisons are guarded by `smoke_test.js` (`fixture:datacenter_mixed` in
[VALIDATION.md](../../VALIDATION.md)). It has **not** been compared with a run of the
PSCAD model itself. Assumptions and simplifications are listed in
[examples/README.md](../../examples/README.md#data-sources-and-attribution).

## Try this

- Set the fault's `phase` to 0 (all three phases). Now every rectifier on the campus
  stops, including all of block C.
- Set the fault's `phase` to 1 (phase A to ground). Block A stays connected and its
  UPS ramps back like block B's, and no rectifier in block C stops.
- Set block A's `27 pickup` (Gen Trip #23) to 0. The older UPS now behaves like the newer
  one, and the 230 kV bus ends at 1.07 pu instead of 1.09.

**Power flow** does not accept this case (it uses Phase tap blocks), so it starts cold
and needs the first 300 ms to settle.
