# Example: datacenter_distributed

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=datacenter_distributed&run=1) ·
**Examples… > datacenter_distributed** · `openemt run datacenter_distributed`
**Mode:** 3-ph only · **Duration:** 1200 ms · **V:** LL

The 1 GW site of [datacenter_simple](example-datacenter_simple.md) with a battery in
every rack, after the Distributed UPS design (`DML_DC3_Dist_UPS`) in PNNL report
PNNL-38817, rebuilt on OpenEMT's blocks. The same transmission fault now leaves the
servers running, and the grid gets most of its load back.

![The distributed UPS data center schematic](img/ex-datacenter_distributed-canvas.png)

## The circuit

The grid, transformers, cooling and support load are those of
[datacenter_simple](example-datacenter_simple.md#the-circuit). Three things differ:

- **Batteries:** a [Batt](blocks-sources.md#batt-battery) block on each 384 V DC link. It
  aims for 365 V, 5% below the rectifier, so it stays idle until the rectifier stops.
- **No contactor ahead of the power supplies.** Pumps, fans and support load still have
  one each.
- **A 200 Mvar capacitor bank** instead of 450 Mvar.

## What the plots show

![230 kV bus, 480 V and ITE bus, DC links, rectifier and battery current, power per unit](img/ex-datacenter_distributed-plots.png)

1. **230 kV bus.** 0.97 pu before the fault, 0.21 pu during it (600 to 683 ms), about
   1.08 pu just after, then 0.985 pu once the servers are back on the grid.
2. **480 V and ITE bus.** Both return with the grid, because nothing disconnected the
   power supplies.
3. **DC links.** They dip to 318 V while the batteries pick up the load, then return
   to 384 V.
4. **Rectifier and battery current, phase A.** The rectifier stops and the battery takes
   the whole load. After the fault they swap back over about 250 ms. (The battery also
   helps to charge the empty link during the first 100 ms of the cold start.)
5. **Power into one unit.** The power-supply group returns to 1.8 MW. Pumps and fans stay
   off, because a tripped contactor does not reclose.

The slow return in plot 4 is the two controllers sharing the link. While both are active
it sits between their two targets, and one current rises as the other falls. A real power
supply would set this with a reconnection delay and ramp, which the `pfc` block does not
have, so do not read the 250 ms as equipment data.

## How far to trust it

The voltages before, during and after the fault match an independent phasor calculation
within 0.5%, guarded by `smoke_test.js` (`fixture:datacenter_distributed` in
[VALIDATION.md](../../VALIDATION.md)). It has **not** been compared with a run of PNNL's
PSCAD model. The ratings are PNNL's, but impedances, trip settings, battery settings and
control gains are assumptions. The full list is in
[examples/README.md](../../examples/README.md#data-sources-and-attribution).

## Try this

- Set the three batteries' `SOC init` to 0. The DC links now fall to about 46 V, so the
  servers would be lost, although the voltages on the grid end up the same.
- Set the batteries' `V ref` to 384 V, equal to the rectifier. After the fault the
  batteries keep the load and the rectifiers never take it back. The report warns about
  this, and it is why the battery target is lower.
- Raise the fault resistance (`Rf`) to 8 ohm. The contactors stay closed and the
  rectifiers ride through the sag, but two of them drop out briefly when the fault
  clears: the sag is just above their 0.5 pu limit, and the jump in voltage angle pulls
  their one-cycle measurement below it. The batteries fill the gap.

**Power flow** does not accept this case (it uses Scale and Phase tap blocks), so it
starts cold and needs the first 200 ms to settle.
