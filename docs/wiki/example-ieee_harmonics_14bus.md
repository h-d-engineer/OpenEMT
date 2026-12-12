# Example: ieee_harmonics_14bus

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=ieee_harmonics_14bus&pf=1) ·
**Examples… > ieee_harmonics_14bus** · `openemt pf ieee_harmonics_14bus`
**Kind:** load flow (3-ph), also runs in EMT · **Duration:** 1000 ms · **V:** LL

The test system of the IEEE Task Force on Harmonics Modeling and Simulation: an
IEEE 14-bus variant with two extra filter buses (16 in total), imported from a
PSS/E RAW case. 3 machines, 15 lines, 7 transformers, 11 loads and a shunt
capacitor bank. It is the project's closest agreement with a vendor solution and
the worked example of turning an imported load-flow case into something that
runs in EMT.

![The IEEE harmonics 14-bus schematic](img/ex-ieee_harmonics_14bus-canvas.png)

## Power flow

Press **Power flow**: Newton-Raphson converges in 7 iterations and every one of
the 16 buses reproduces the magnitude **and** angle the source case carries, to
the five decimals the RAW writes. It is also the demonstration of **generator
reactive limits**: both machines sit exactly on their limits in the source case,
so the solve converts those buses to PQ and holds them at 50.000 and 44.200 Mvar.

## Running it in EMT

It runs, after two changes that are the standard obstacles for any imported case:

1. **Two delta secondaries had nothing grounded.** Two `Yd11` transformers feed
   delta windings with no other path to ground, so the EMT matrix was singular
   (the power flow does not notice). Each delta side is now grounded through
   1 MΩ: high-resistance grounding, as a real delta-fed system has. A resistance,
   not a capacitance, so as not to add a resonance to a harmonics case. It moves
   the power flow by about 1e-6 pu.
2. **Constant-power loads diverged.** They are now `zip` loads with pure
   constant-impedance weights (`az = bz = 1`). The published power flow is
   preserved exactly.

![BUS 301 and BUS 302 RMS voltage over the EMT run](img/ex-ieee_harmonics_14bus-detail.png)

The saved plot shows the bus voltages, which over a full second draw as a solid
band. The view above picks the RMS voltage of **BUS 301** and **BUS 302**: they
settle within a few cycles and hold steady. Those two buses carry identical loads
behind a `Yy0` and a `Yd11` transformer respectively: the pair exists to compare
how the two vector groups pass harmonics, which is why the `Yd11` units were
grounded rather than changed.

## Notes

- Bus angles are meaningful in this case, since the vector-group shifts are
  modelled.
- `smoke_test.js` checks its bus voltages against the source case.
