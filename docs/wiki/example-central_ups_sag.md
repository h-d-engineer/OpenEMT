# Example: central_ups_sag

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=central_ups_sag&pf=1&run=1) ·
**Examples… > central_ups_sag** · `openemt run central_ups_sag --pf`
**Mode:** 3-ph only · **Duration:** 500 ms · **V:** LL

The same facility as [central_ups](example-central_ups.md), but the disturbance
comes from physics instead of a script: a three-phase fault on the 2.4 kV feeder.
Nothing tells the rectifier to trip; it trips on its own undervoltage protection
because the sag is deep enough.

![The central UPS with a feeder fault](img/ex-central_ups_sag-canvas.png)

## The circuit

As [central_ups](example-central_ups.md), plus a **Fault** of 0.3 Ω on all three
phases of the 2.4 kV feeder from **200 ms to 300 ms**, and a probe on the feeder.

## What the plots show

![Feeder voltage, switchgear vs UPS output, DC link, battery SOC](img/ex-central_ups_sag-plots.png)

1. **2.4 kV feeder.** Sags to a fraction of nominal from 200 to 300 ms, then
   recovers.
2. **480 V bus vs UPS output.** The switchgear bus (orange) sags to about **24%**
   of nominal during the fault; the UPS output (purple) stays at nominal (never
   below about 99.7%). A small spike appears on the switchgear bus as the fault
   clears.
3. **DC link.** The sag trips the rectifier, the battery catches the link at
   360 V, and when the grid returns the rectifier takes the link back to 380 V.
4. **Battery SOC.** Falls only while the battery carries the load (200 to 300 ms)
   and recovers slowly as it recharges afterwards.

## Try this

- Raise the fault resistance until the rectifier no longer trips, and find the
  sag depth where the handoff starts.
- Shorten the fault to one cycle.

The case-study numbers (sag about 24%, DC handoff, IT load above 95%) are guarded
by `smoke_test.js` (`fixture:central_ups_sag` in
[VALIDATION.md](../../VALIDATION.md)), so they cannot drift silently.
