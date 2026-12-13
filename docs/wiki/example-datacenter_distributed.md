# Example: datacenter_distributed

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=datacenter_distributed&run=1) ·
**Examples… > datacenter_distributed** · `openemt run datacenter_distributed`
**Mode:** 3-ph only · **Duration:** 1500 ms · **V:** LL

The 1 GW site of [datacenter_simple](example-datacenter_simple.md) with a battery in
every rack, after the Distributed UPS design (`DML_DC3_Dist_UPS`) in PNNL report
PNNL-38817, rebuilt on OpenEMT's blocks. The same transmission fault now leaves the
servers running, and the grid gets most of its load back.

![The distributed UPS data center schematic](img/ex-datacenter_distributed-canvas.png)

## The circuit

The grid, transformers, cooling and support load are those of
[datacenter_simple](example-datacenter_simple.md#the-circuit). Four things differ:

- **Batteries:** a [Batt](blocks-sources.md#batt-battery) block on each 384 V DC link. It
  aims for 365 V, 5% below the rectifier, so it stays idle until the rectifier stops.
- **No contactor ahead of the power supplies.** Pumps, fans and support load still have
  one each.
- **Rectifiers that come back gently.** They stop below 0.5 pu, wait until the voltage has
  been above 0.85 pu for 100 ms, then raise their current limit from zero over 500 ms.
- **A 200 Mvar capacitor bank** instead of 450 Mvar.

## What the plots show

![230 kV bus, 480 V and ITE bus, DC links, rectifier and battery current, power per unit](img/ex-datacenter_distributed-plots.png)

1. **230 kV bus.** 0.97 pu before the fault, 0.21 pu during it (600 to 683 ms), about
   1.08 pu while the site has almost no load, then down to 0.985 pu as the servers
   return to the grid.
2. **480 V and ITE bus.** Both return with the grid, because nothing disconnected the
   power supplies.
3. **DC links.** They dip to 318 V while the batteries pick up the load, sit near the
   battery target of 365 V, and return to 384 V when the rectifiers are back in control.
4. **Rectifier and battery current, phase A.** The rectifier stops and the battery takes
   the whole load. At about 800 ms the rectifier starts its ramp, and the battery current
   falls by as much as the rectifier's rises. By about 1180 ms the battery is idle. (The battery also
   helps to charge the empty link during the first 100 ms of the cold start.)
5. **Power into one unit.** The power-supply group returns to 1.8 MW. Pumps and fans stay
   off, because a tripped contactor does not reclose.

The load is back before the 500 ms ramp ends because the ramp is on the current limit,
which is 1.3 times the load current. The delay and ramp are assumptions, chosen short so
the return fits in this run. Real power supplies can take 10 s or more, which leaves the
grid with the higher voltage and the missing load for that much longer.

## How far to trust it

The voltages before, during and after the fault match an independent phasor calculation
within 0.5%, guarded by `smoke_test.js` (`fixture:datacenter_distributed` in
[VALIDATION.md](../../VALIDATION.md)). It has **not** been compared with a run of PNNL's
PSCAD model. The ratings are PNNL's, but impedances, trip settings, battery and
reconnection settings and control gains are assumptions. The full list is in
[examples/README.md](../../examples/README.md#data-sources-and-attribution).

## Try this

- Set the three batteries' `SOC init` to 0. The DC links now run down to almost zero, so
  the servers would be lost, although the voltages on the grid end up the same.
- Set the batteries' `V ref` to 384 V, equal to the rectifier. After the fault the
  batteries keep the load and the rectifiers never take it back. The report warns about
  this, and it is why the battery target is lower.
- Raise the fault resistance (`Rf`) to 8 ohm. The contactors stay closed and the
  rectifiers ride through the sag, but two of them drop out when the fault clears: the
  sag is just above their 0.5 pu limit, and the jump in voltage angle pulls their
  one-cycle measurement below it. Having stopped, they go through the full delay and
  ramp, and their batteries fill the gap.
- Set the three rectifiers' `reconnect delay` to 300 ms. The 230 kV bus stays at about
  1.08 pu for 200 ms longer.

**Power flow** does not accept this case (it uses Scale and Phase tap blocks), so it
starts cold and needs the first 200 ms to settle.
