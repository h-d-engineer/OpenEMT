# Example: single_phase_gfm_lateral

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=single_phase_gfm_lateral&run=1) ·
**Examples… > single_phase_gfm_lateral** · `openemt run single_phase_gfm_lateral`
**Mode:** 3-ph only · **Duration:** 1000 ms · **V:** PH

A single-phase inverter on **phase B** of a 277 V service, like a rooftop PV or
battery inverter on one leg, dispatching **4 kW** next to a balanced 3-phase
service load. It shows a `gfm` running in grid-following mode on a phase tap,
and the small but real unbalance distributed generation creates.

![The single-phase GFM lateral schematic](img/ex-single_phase_gfm_lateral-canvas.png)

## The circuit

- A 3-phase source feeds the **Service 277V** bus (#3) and a balanced load;
  probe #6 is on the service bus.
- A phase tap on B feeds a short lateral (probe #14) with **GFM Inv #20** in
  grid-following mode (`mode = 1`) with a 4 kW setpoint.
- The inverter's DC port is unwired, so it behaves as an ideal DC supply.

## What the plots show

The saved plot shows the service bus voltages; over a full second they draw as a
solid band. Picking the inverter's power and the per-phase RMS voltage makes the
story visible:

![Inverter power converging on 4 kW, and the service bus RMS per phase](img/ex-single_phase_gfm_lateral-detail.png)

- **Inverter power** (negative because it delivers) swings at start and then
  settles. At 200 ms it is still delivering about 4.11 kW; only by about 1 s does
  the grid-following PI settle onto its **4.00 kW** setpoint. That is why the case
  runs 1000 ms.
- **Service bus RMS** settles within a few cycles and the three phases look the
  same at this scale. The unbalance is real but tiny: the inverter lifts phase B's
  service-load current slightly above phase A (about 15.141 A against 15.127 A
  settled).

```bash
openemt query single_phase_gfm_lateral --block 20 --signal P --tail   # about -4000 W
```

## Notes

- No power flow (the circuit has a tap); on the CLI leave out `--pf`.
- Read the unbalance only from a settled run over whole cycles. Before the PI
  converges the per-phase ordering is dominated by the swing and flips with where
  the window falls.
- The inverter's AC current limiter is 3-phase only, so leave `Iacmax` at 0 here.
- Wire the DC port to a battery-held bus for an energy-limited study.

Guarded by `smoke_test.js` (`example:single_phase_gfm_lateral` in
[VALIDATION.md](../../VALIDATION.md)).
