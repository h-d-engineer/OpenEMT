# Example: central_ups

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=central_ups&pf=1&run=1) ·
**Examples… > central_ups** · `openemt run central_ups --pf`
**Mode:** 3-ph only · **Duration:** 300 ms · **V:** LL (line-to-line)

A centralised double-conversion UPS in a data centre, riding through a utility
outage. The topology follows the central-UPS arrangement described in PNNL
report PNNL-38817, rebuilt on OpenEMT's blocks. It is the example for hybrid
AC/DC studies: an AC grid, a DC link with a battery, and an inverter re-forming
AC for the critical load.

![The central UPS schematic](img/ex-central_ups-canvas.png)

## The circuit

- **AC Src #1** (2.4 kV phase, entered as 4157 V line-to-line because this file
  uses the LL convention) through the main **Brk #2** and a `Yy0` service
  transformer (#3) to the **480 V Switchgear** bus.
- On the switchgear: chiller-pump, fan and site-support loads (`rlc` #5, #6,
  #7) and the UPS input.
- **PFC rect #8** holds a **380 V DC link** (with **Cap #9**, 2000 µF).
- **Batt #10** sits on the DC link with a 360 V setpoint: below the rectifier's
  380 V, so it floats while the rectifier is healthy and catches the link when it
  is not.
- **GFM Inv #11** draws from the DC link through its DC port and re-forms 480 V
  (277 V phase) for the IT load (**Series RLC #12**, about 10 kW).
- **Brk #2** opens at 150 ms: the utility is lost. The rectifier's own grid-loss
  protection drops it at the same time.

## What the plots show

![UPS output vs switchgear voltage, DC link voltage, battery state of charge](img/ex-central_ups-plots.png)

1. **480 V bus vs UPS output (phase A).** Before 150 ms the two traces lie on top
   of each other. At 150 ms the switchgear bus (blue) collapses to zero and the
   cooling loads black out, while the UPS output (orange) carries on without a
   visible dent.
2. **DC link voltage.** The link charges from 0 V in the first 10 ms (passive
   states such as the DC capacitor start from zero even from a power-flow start),
   holds at the rectifier's **380 V**, then steps down to the battery's **360 V**
   when the rectifier drops.
3. **Battery SOC.** Slightly rising while the bus sits above 360 V (charging),
   then falling steadily once the battery carries the whole IT load.

From a terminal, the question this case exists to answer:

```bash
openemt query central_ups --block 15 --signal Vrms --pf --tail   # about 277 V
openemt query central_ups --block 4 --signal Vrms --pf --tail    # 0 V: the bus is dead
```

## Try this

- Lower the battery's `Ah` and lengthen the run to watch it run out.
- Set the PFC's `tgrid` to `-1` so it stays connected, and compare the DC link.
- See [central_ups_sag](example-central_ups_sag.md) for the same facility hit by
  a grid fault instead of a scripted outage.

Guarded by `smoke_test.js` (`fixture:central_ups` in
[VALIDATION.md](../../VALIDATION.md)).
