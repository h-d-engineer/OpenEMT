# Example: ieee9bus

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=ieee9bus&pf=1&run=1) ·
**Examples… > ieee9bus** · `openemt run ieee9bus --pf`
**Mode:** 3-ph only · **Duration:** 500 ms · **V:** PH

The standard IEEE/WSCC 9-bus, 3-machine test system with Anderson and Fouad's
dynamic data: three synchronous generators (247.5, 192 and 128 MVA) through
step-up transformers into a 230 kV meshed network carrying 315 MW and 115 Mvar of
load. A breaker on the largest machine's link opens at 200 ms and recloses at
250 ms.

![The IEEE 9-bus schematic](img/ex-ieee9bus-canvas.png)

## The circuit

- Generators **#1**, **#4**, **#7** behind `Yy0` step-up transformers.
- Six 230 kV buses joined by PI lines (`line` with shunt C), with three `pq`
  loads.
- **Brk #34** between G1 and its transformer, with two operations (`nOps = 2`):
  opens at 200 ms, recloses at 250 ms.
- Network data is converted from the published per-unit values on a 100 MVA
  base. Governor droop, damping and AVR droop are not part of that dataset and
  are engineering estimates scaled to each machine.

## What the plots show

![Generator frequencies and bus voltages](img/ex-ieee9bus-plots.png)

- **Generator frequency.** Flat until 200 ms, because the run starts from the
  power flow. During the 50 ms outage G1 (blue), having lost its load, speeds up
  slightly while G2 and G3 slow down as they pick up its share; after the reclose
  the three swing back together. The whole excursion stays within about 0.1 Hz:
  a 50 ms outage on machines this large is a small, physically correct event.
- **Bus voltages.** Buses 4 and 7 at 230 kV (about 185 kV peak phase-to-neutral),
  with only a small dip during the outage.

## Try this

- Lengthen the outage (raise `topen`, `tclose2` on breaker #34) for a bigger
  swing, or never reclose (`nOps = 1`).
- Untick **Init from PF**: the machines swing in from a cold start for several
  seconds before the outage would even mean anything. This is what "Init from PF"
  exists to avoid.

## Note on the per-unit labels

After **Power flow**, the bus labels read about 13 pu and show red. The bus
voltages themselves are right (about 131 kV phase, roughly 0.99 pu of 230 kV);
the buses in this file have `Vbase = 0`, so per unit is taken against the
slack generator's own terminal voltage. Set each bus's `Vbase` to the 230 kV
level (in phase volts, about 132790 V in PH mode) to read true per unit.
