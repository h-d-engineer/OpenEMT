# Example: datacenter_central

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=datacenter_central&run=1) ·
**Examples… > datacenter_central** · `openemt run datacenter_central`
**Mode:** 3-ph only · **Duration:** 15500 ms (about 10 s to run) · **V:** LL

The 1 GW site of [datacenter_simple](example-datacenter_simple.md) with its servers behind
1050 central UPS units of 1 MVA each, after the Centralized UPS model
(`DML_DC2_Central_UPS`) in PNNL report PNNL-38817, rebuilt on OpenEMT's blocks. The report
calls this the most common design today. The servers never notice the fault, but the grid
loses a gigawatt for five seconds and then waits for it to come back.

![The central UPS data center schematic](img/ex-datacenter_central-canvas.png)

## The circuit

The grid, transformers, cooling and support load are those of
[datacenter_simple](example-datacenter_simple.md#the-circuit), with the source at 1.03 pu.
One UPS unit is drawn and [scaled](blocks-passives-transformers.md) 1050 times:

- **Rectifier** ([PFC](blocks-power-electronics.md#pfc-pfc-rectifier)), 480 V to a 1200 V
  DC link, with a 2% input filter.
- **Battery** on the link. It aims for 1140 V, 5% below the rectifier, so it is idle until
  the rectifier stops.
- **Inverter** ([GFM](blocks-sources.md#gfm-grid-forming-inverter)) that makes a fresh
  480 V for 667 kW of servers, shown as a resistor.
- A 59 ohm resistor on the link stands for the UPS's own losses, 24 kW.

The rectifier uses the settings the report prints for this UPS: it stops after 20 ms below
0.7 pu, waits until the voltage has been above 0.95 pu for 5 s, then raises its current
limit from zero over 12.5 s.

## What the plots show

![230 kV bus, UPS input and output, DC link, rectifier and battery current, power per unit](img/ex-datacenter_central-plots.png)

1. **230 kV bus.** 1.05 pu before the fault, 0.22 pu during it (600 to 683 ms), then
   1.22 pu for five seconds: the load is gone and the 450 Mvar capacitor bank is still
   connected. It falls to 1.145 pu as the UPS come back.
2. **UPS input and output.** The input follows the grid. The output stays at 0.994 pu
   through the whole event.
3. **DC link.** It dips to 1097 V, sits at the battery target of 1140 V, and returns to
   1200 V when the rectifier is in control again.
4. **Rectifier and battery current.** The battery takes the whole load, then hands it back
   along a straight line from 5.7 to about 14.2 s.
5. **Power into one unit.** The UPS (line #36) returns. Pumps and fans trip and stay off.

The load is back before the 12.5 s ramp ends because the ramp is on the current limit,
and each UPS carries about two thirds of its rating.

## Compared with PNNL's numbers

The schematic in the report (Figure 52) shows its meters after such an event, with the
cooling off and the UPS back on the grid:

| At the end | PNNL | here |
|---|---|---|
| 230 kV bus | 1.127 pu | 1.145 pu |
| 480 V bus | 1.114 pu | 1.140 pu |
| Site power | 746.7 MW | 722 MW |
| Site reactive power | -496 Mvar | -556 Mvar |
| Into the UPS | 722.7 MW | 718 MW |
| Servers, per UPS | 664 kW | 659 kW |

**Set from these meters:** the source voltage and the UPS losses. The rest is a comparison.
Most of the gap is in the transformers: the meters imply about 75 Mvar and 24 MW lost
between the 230 kV bus and the UPS, against 48 Mvar and 4 MW here. The report does not
print the transformer data, and its three site models do not agree on one set of
impedances, so ours are the same assumptions as in the other sites.

The report also tests one UPS alone with a sag to 0.62 pu (Figure 48). Given the same sag,
this UPS stops at once, starts to return at 6.3 s and is back at 16.1 s. The report's own
EMT model is back at 15.7 s and its phasor models at 16.4 s.

## How far to trust it

The voltages at three buses match an independent phasor calculation within 0.6%, before and
during the fault, while the UPS wait, and at the end. The rectifier block uses the voltage
of the previous time step, which makes all the UPS together draw
14 Mvar that they should not, at 50 µs.
At 25 µs the end voltages are 0.3% higher, closer to the phasor result. All of this is
guarded by `smoke_test.js` (`fixture:datacenter_central` in
[VALIDATION.md](../../VALIDATION.md)). It has **not** been compared with a run of the PSCAD
model itself. Assumptions are listed in
[examples/README.md](../../examples/README.md#data-sources-and-attribution).

**Not modeled:** the UPS bypass, overvoltage protection, and any change of grid frequency.
A real site would probably not sit at 1.22 pu for five seconds: capacitor banks and UPS
have overvoltage protection, whose settings the report does not print.

## Try this

- Set the capacitor bank (Cap #12) to 10.03 µF, which is 200 Mvar. The voltage while the UPS
  wait is now 1.11 pu instead of 1.22.
- Set the rectifier's `reconnect delay` to 100 ms and its `walk-in ramp` to 500 ms. The site
  is back on the grid within half a second, as in
  [datacenter_distributed](example-datacenter_distributed.md).
- Set the battery's `V ref` to 1200 V, equal to the rectifier. After the fault the battery
  keeps the load and the rectifier never takes it back.
- Set the fault resistance (`Rf`) to 12 ohm. The 230 kV bus only falls to 0.83 pu and
  nothing stops. Now set the rectifier's `shutdown delay` to 0: the switching transient at
  the start of the fault, about a millisecond long, takes all 1050 UPS off the grid.

Do not use an empty battery (`SOC init` = 0) to see the servers fail: the inverter block
keeps its output voltage even when its DC link has collapsed (see
[its limitations](blocks-sources.md#gfm-grid-forming-inverter)).

**Power flow** does not accept this case (it uses Scale blocks), so it starts cold and
needs the first 300 ms to settle.
