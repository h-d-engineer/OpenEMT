# Example: datacenter_simple

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=datacenter_simple&run=1) ·
**Examples… > datacenter_simple** · `openemt run datacenter_simple`
**Mode:** 3-ph only · **Duration:** 1000 ms · **V:** LL

A 1 GW cryptomining site with no UPS, after the Simple data center design
(`DML_DC1_Simple`) in PNNL report PNNL-38817, rebuilt on OpenEMT's blocks. One
transmission fault takes the whole site off, and what is left is an overvoltage.

![The simple data center schematic](img/ex-datacenter_simple-canvas.png)

## The circuit

- **Grid:** an ideal 230 kV source behind the fault impedance of 80 generators, then
  two parallel lines. Short-circuit ratio 6 with both lines, 3 with one.
- **Site entrance:** a 450 Mvar capacitor bank and two 1250 MVA transformer stages,
  230 kV to 34.5 kV to 480 V.
- **Four load groups on the 480 V bus.** Each is one real unit behind a
  [Scale](blocks-passives-transformers.md#scale-aggregation-coupler) block that multiplies its current: 800 pumps of 0.2 MVA,
  67 fans of 0.6 MVA, 100 MVA of support load, and 389 power-supply groups of
  1.8 MVA.
- **Power supplies:** a 480/416 V transformer, then one [Phase tap](blocks-passives-transformers.md#tap-single-phase-tap)
  and one PFC rectifier per phase, each holding a 384 V DC link.
- **Contactors:** a breaker per group, opened by a Gen Trip relay when the voltage
  stays below 0.5 pu for 20 ms.

## What the plots show

![230 kV bus, 480 V and ITE bus, DC links, power per unit](img/ex-datacenter_simple-plots.png)

1. **230 kV bus.** 1.02 pu before the fault, 0.21 pu during it (600 to 683 ms), then
   **1.175 pu** for good: the load is gone, the capacitor bank is not, and the grid
   has lost one of its two lines.
2. **480 V and ITE bus.** The 480 V bus follows the grid up. The ITE bus stays dead
   because its contactor has opened.
3. **DC links.** They charge to 384 V during the start, then run down once the
   supply is lost. Nothing holds them up, because this design has no battery.
4. **Power into one unit.** Multiply by the unit count for the site: 389 x 1.8 MW,
   67 x 0.6 MW and 800 x 0.2 MW.

## How far to trust it

The voltages before, during and after the fault match an independent phasor
calculation within 0.5%, guarded by `smoke_test.js` (`fixture:datacenter_simple` in
[VALIDATION.md](../../VALIDATION.md)). It has **not** been compared with a run of
PNNL's PSCAD model. The case follows the report's alpha release; the beta release
(August 2026) keeps the same ratings and adds harmonic filters, without printing their
size, so they are not modeled here. The ratings are PNNL's, but transformer and cable impedances,
trip settings and control gains are assumptions, and the pump and fan drives are
plain resistors. The full list is in
[examples/README.md](../../examples/README.md#data-sources-and-attribution).

## Try this

- Set the four relays' delay (`Tdv`) to 200 ms. The fault now clears first, the
  rectifiers restart, and the bus returns to about 1.0 pu with the load.
- Delete the capacitor bank. The bus now settles at 1.0 pu after the trip: the whole
  overvoltage came from the bank.
- Raise the fault resistance (`Rf`) from 0.01 to 4 ohm. The sag is shallower and the
  site stays connected.

- Raise the contactor setting (`Vuv`) from 240 V to 336 V (0.7 pu) on all four
  relays, with `Rf` at 8 ohm. The contactors now open while the rectifiers are still
  running. The rectifiers notice within about a cycle that their bus delivers no
  power and stop, so the DC links run down as they should. (Versions before
  2026-12-11 kept the cut-off bus alive here, so the setting had to stay at or
  below 0.5 pu.)

**Power flow** does not accept this case (it uses Scale and Phase tap blocks), so it
starts cold and needs the first 150 ms to settle.
