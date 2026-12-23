# Examples

**Open any of these in the browser without downloading anything.** They are
built into the app, so pick one from the **Examples** menu in the toolbar, or
link straight to it:

| Open in the app | |
| --- | --- |
| [central_ups](https://openemt.pro/?example=central_ups&pf=1&run=1) | [central_ups_sag](https://openemt.pro/?example=central_ups_sag&pf=1&run=1) |
| [iberian_cascade](https://openemt.pro/?example=iberian_cascade) (press **Run**, about 20 s) | |
| [iec60909_hv_network](https://openemt.pro/?example=iec60909_hv_network&pf=1&run=1) | [ieee39bus](https://openemt.pro/?example=ieee39bus&pf=1&run=1) |
| [ieee9bus](https://openemt.pro/?example=ieee9bus&pf=1&run=1) | [ieee_harmonics_14bus](https://openemt.pro/?example=ieee_harmonics_14bus&pf=1&run=1) |
| [radial_feeder](https://openemt.pro/?example=radial_feeder&pf=1&run=1) | [showcase](https://openemt.pro/?example=showcase&pf=1&run=1) |
| [single_phase_gfm_lateral](https://openemt.pro/?example=single_phase_gfm_lateral&pf=1&run=1) | [single_phase_lateral](https://openemt.pro/?example=single_phase_lateral&pf=1&run=1) |
| [syncgen_droop](https://openemt.pro/?example=syncgen_droop&pf=1&run=1) | |

The URL takes `?example=<name>`, plus optional `&pf=1` to solve the power flow
first and `&run=1` to start the simulation on arrival. Drop both to land on the
schematic without running anything.

Each file is also a schematic you can load with the **Load** button in the toolbar.
Every entry below lists which phase mode to run it in. `central_ups.json`,
`central_ups_sag.json`, `showcase.json`, and `syncgen_droop.json` **require**
3-ph mode — the GFM inverter's and synchronous generator's controllers both
measure 3-phase p/q and the solver refuses to run them in 1-ph. The other
"3-ph" entries solve fine in 1-ph too, but were designed/verified in 3-ph (a
few rely on per-phase breaker/fault behavior or 3-phase power measurement
that isn't meaningful in 1-ph). See the [wiki](../docs/wiki/examples.md) for a
page per example with screenshots, and the [block library](../docs/wiki/blocks.md)
for what each block does; this file is just a one-line-per-example index.

**Run settings travel with the file.** Every example carries its own duration,
time step, phase mode, and "Init from PF" setting, so loading one and pressing
**Run** gives the intended study without hunting for the right duration. Earlier
versions of this page told you to set a duration by hand for each case; that is
no longer needed, and the values in the files supersede any duration mentioned
in the descriptions below. Change them freely once loaded.

Most examples also ship with **Init from PF** on: the run starts from the solved
power-flow operating point rather than energising a dead network, which is why
several of them need far less run time than they used to.

This directory is the curated example set. The smaller per-block demo
circuits that used to live here are regression fixtures loaded by
`smoke_test.js` and now live in [`tests/fixtures/`](../tests/fixtures/):
still loadable with the Load button, see that directory's README for the
list and run modes.

| File | Mode | What it shows |
|---|---|---|
| [`central_ups.json`](central_ups.json) | **3-ph only** | Centralized-UPS data center (topology follows the double-conversion central-UPS arrangement described in PNNL-38817, `DML_DC2_Central_UPS`): 2.4 kV utility → main breaker → 8.66:1 service transformer → named 480 V switchgear bus carrying chiller-pump / fan / site-support loads plus a double-conversion UPS — PFC rectifier holding a 380 V DC link, battery on the link, GFM inverter re-forming 277 V for a ~10 kW IT load. The utility trips at 150 ms (rectifier drops with it, per its grid-lost protection), the bus and cooling loads black out, the battery catches the DC link at 360 V, and the IT load rides through the whole event without a dent — the saved plots show exactly that story. |
| [`central_ups_sag.json`](central_ups_sag.json) | **3-ph only** | Same facility as `central_ups.json`, but the disturbance is a physics-driven **grid fault** instead of a scripted outage: a 0.3 Ω 3-phase fault on the 2.4 kV feeder (200–300 ms) sags the 480 V bus to ~24% of nominal, which trips the PFC rectifier's own undervoltage protection — the battery catches the DC link at 360 V and the IT load never drops below ~99.7% of nominal. Guarded numerically by a smoke-test fixture so the case study cannot silently drift. |
| [`datacenter_simple.json`](datacenter_simple.json) | **3-ph only** | A 1000 MVA cryptomining site after PNNL's `DML_DC1_Simple` (report PNNL-38817): 230 kV equivalent grid with two parallel lines, a 450 Mvar bank, two transformer stages to 480 V, then 800 pumps, 67 fans, support load and 389 power-supply groups of 1.8 MVA, each represented once behind a **Scale** block. There is no UPS. A mid-line three-phase fault at 600 ms drops the site to 0.21 pu, every contactor opens on undervoltage, and once the line is cleared (SCR 6 to 3) the bank lifts the unloaded bus to **1.175 pu**. Cold start only: the power flow does not accept Scale or Phase Tap blocks. Ratings are PNNL's; the values that report does not print are engineering assumptions, listed under Data sources and attribution below. |
| [`datacenter_distributed.json`](datacenter_distributed.json) | **3-ph only** | The 1000 MVA site of `datacenter_simple` with a distributed UPS, after PNNL's `DML_DC3_Dist_UPS` (report PNNL-38817, beta): a **battery** on each power supply's DC link, no contactor ahead of the power supplies, and a 200 Mvar bank instead of 450. The same mid-line fault drops the site to 0.21 pu. Pumps, fans and support load trip, the rectifiers stop, and the batteries hold the servers (the 384 V links dip to 318 V). After clearing, the rectifiers wait 100 ms, ramp back to full load by about 500 ms after the fault, and the site settles at 733 MW and **0.985 pu**, where `datacenter_simple` is left unloaded at 1.175 pu. Cold start only, as above. Ratings are PNNL's; impedances, battery and reconnection settings and gains are assumptions, listed below. |
| [`datacenter_central.json`](datacenter_central.json) | **3-ph only** | The 1000 MVA site of `datacenter_simple` behind 1050 central UPS units of 1 MVA, after PNNL's `DML_DC2_Central_UPS` (report PNNL-38817, beta), with the UPS settings the report prints: stop after 20 ms below 0.7 pu, wait 5 s above 0.95 pu, 12.5 s current ramp. Cooling trips, the servers stay at 0.994 pu, and the 230 kV bus sits at 1.22 pu until the UPS return. The end state is within 3% of the report's printed voltages and 4% of its MW. `central_ups.json` is the small version of the same idea. Cold start only. Assumptions are listed below. |
| [`datacenter_mixed.json`](datacenter_mixed.json) | **3-ph only** | A 900 MW campus after PNNL's `DML_DC4_Mixed` (report PNNL-38817, beta) with four different blocks on one 34.5 kV bus: **A** an older central UPS that disconnects, **B** a newer one that rides through and ramps back, **C** rack batteries on single-phase supplies, **D** AI training beside a grid-forming battery plant. A 100 ms **phase-to-phase** fault takes two phases of the 230 kV bus to 0.55 pu. A drops out, B returns in 3 s, one phase of three in C stops and returns in 4 s, D's training stops. Before and after the fault, blocks A, B and C are within 6, 12 and 21 MW of PNNL's own published curves at the nine instants tested; D does not, because the report's battery smoothing control is not modeled. Cold start only. Assumptions are listed below. |
| [`ieee39bus.json`](ieee39bus.json) | **3-ph only** | The standard IEEE 39-bus New England system (10 generators, 12 transformers, 34 lines, 21 loads — 147 blocks total). Built from verified primary sources (MATPOWER `case39.m` for topology/dispatch, ANDES's GENROU sheet for generator H/Ra/Xd'), not reconstructed from memory. Loads are modeled as constant-impedance (`rlc` with R only, sized at nominal voltage; originally the standalone R block, since removed) rather than constant-power (`pq`) — at this system's per-phase power levels, `pq`'s cold-start behavior drove several buses to multi-million-volt divergence within the first cycle (see the 2026-07-15 DECISIONS.md entry); reactive load is therefore not represented, only real power. As the file ships (`Init from PF` on), all 39 bus voltages settle between **198.7 kV and 211.6 kV** phase, i.e. 0.997 to 1.062 pu against the 199.2 kV nominal, and all 10 generator frequencies within 0.15 Hz of 60 Hz. Eight buses sit just above 1.05 pu, and that is a direct consequence of the modeling choice above rather than a solver artifact: with the reactive half of the load dropped, the 34 lines contribute roughly 23 uF of charging with nothing to absorb it, and the ten machines all hold 1.000 pu, so the lightly loaded buses float up. Treat the profile as internally consistent but not as the canonical solved case; a study that cares about the voltage profile should add reactive load first. (An earlier version of this page quoted 164.5 to 199 kV. That was a **cold-start** run, where the machines swing in from rest, and 164.5 kV is a swing minimum rather than a settled value.) Second large-scale stress test after `ieee9bus.json`; largest model in this project to date. |
| [`iberian_cascade.json`](iberian_cascade.json) | **3-ph only** | An 11-bus, 50 Hz **concept model** of a cascading blackout on the Iberian 400 kV grid, drawn as a map. It is not a reproduction of the event of 28 April 2025 and is not compared with recorded data. A scripted trip in the south sets off three overvoltage trips, a scripted load shed follows, the lines to France open on out-of-step protection, underfrequency relays drop plant after plant, and all ten Iberian buses are dark 6.4 s after the first trip. Without the load shed the lines to France stay closed and there is no blackout. It is the demonstration case for the `gtrip` and `zrel` relays working together. |
| [`iec60909_hv_network.json`](iec60909_hv_network.json) | **Load flow** (3-ph) | The IEC 60909-4 high-voltage test network (Figure 16), imported from a PSS/E RAW case: 11 buses spanning 380 / 110 / 30 / 21 / 10 kV, 8 machines, and **two three-winding transformers**. Two firsts for this directory: the only **50 Hz** example, and the only one using the `xfmr3w` block, so it is the working demonstration of the 3-winding star stamp added in July 2026. Press **Power flow**: Newton-Raphson converges in 3 iterations and the bus magnitudes match the voltages the source case itself carries within **0.00001 pu**, the precision it writes them in. Bus 7 carries three motors on one bus, each written with a fixed reactive output (`QT` equals `QB` in the RAW), so it is the example of a bus that starts as PQ and of several machines aggregating onto one bus. This is a **load-flow example, not an EMT study** (see the note below the table): a RAW file has no dynamic data, so the machine H and governor droop are the importer's generic placeholders and a transient run from this file would not mean anything without replacing them. Note also that two of its transformers have a phase shift the importer does not model, so bus angles are only meaningful within a voltage level. |
| [`ieee_harmonics_14bus.json`](ieee_harmonics_14bus.json) | **Load flow** (3-ph) | The IEEE harmonics-modeling task force test system (an IEEE 14-bus variant with two extra filter buses, 16 in total), imported from a PSS/E RAW case: 3 machines, 15 lines, 7 transformers, 11 loads, and a shunt capacitor bank. Newton-Raphson converges in 7 iterations. It is the demonstration case for **generator reactive limits**: both of its machines sit exactly on their limits in the source case (`QG` equals `QT` in the RAW), so the solve converts those buses to PQ and pins them at 50.000 and 44.200 Mvar. It is also the project's **closest agreement with a vendor solution**: every one of its 16 buses reproduces the magnitude AND angle the source case carries, to the five decimals the RAW writes them in. Getting there took the July 2026 vector-group fix (BUS 8 and BUS 302 are the only two buses fed by a delta-wye unit, and the delta had been landing on the wrong winding, which flipped the 30 deg shift and divided that transformer's impedance by 3); the residual ~0.001 pu spread on the other 14 buses turned out to be that same error feeding back through the network. It also runs in EMT since 2026-08-14, after grounding the two delta secondaries and converting the loads to constant impedance; see the Load-flow examples section below for why both were needed. |
| [`ieee9bus.json`](ieee9bus.json) | **3-ph only** | The standard IEEE/WSCC 9-bus, 3-machine test system (Anderson-Fouad dynamic data): 3 synchronous generators (247.5/192/128 MVA) through step-up transformers into a 230 kV, 6-bus meshed network carrying 315 MW / 115 Mvar of load. Network R/L/C and transformer leakage are converted from the published per-unit data on a 100 MVA base; governor droop, damping, and AVR droop aren't part of that dataset and are engineering estimates scaled to each machine's rating (see the file's block params, not literal published values). Includes a scripted disturbance: one breaker on G1's (the largest, 247.5 MVA) link to its step-up transformer opens at 200 ms and recloses at 250 ms, using the multi-operation breaker (`nOps`). Earlier versions needed two breakers in parallel here because a single breaker latched open and could not reclose; `nOps` removed that workaround and the second breaker has been deleted. The case ships with "Init from PF" on, which starts it at the power-flow operating point instead of energising a dead network, so the outage no longer has to wait out a multi-second cold-start swing: 500 ms is enough for the whole event. Given the system's inertia, a 50 ms outage produces only a small, physically-correct excursion (frequency stays within ~0.03 Hz, Bus 4 voltage within ~0.5%) — lengthen `topen`/`tclose` on breaker 34 for a more dramatic swing if wanted. First large-scale (34-block, meshed-topology) stress test of the solver and layout engine. |
| [`radial_feeder.json`](radial_feeder.json) | 1-ph or 3-ph | A 2.4 kV feeder fans out through a **Bus** to three step-down transformers (10:1) and their loads; one feeder's breaker opens at 50 ms, dropping just that load while the other two ride through — a plain linear distribution study (no converters), good for seeing Bus fan-out, transformers, and a breaker trip together at a slightly larger scale. |
| [`single_phase_gfm_lateral.json`](single_phase_gfm_lateral.json) | **3-ph only** | A single-phase grid-following **GFM inverter** on a **phase-B** lateral (think rooftop solar or a battery inverter on one leg of a 277 V service), dispatching a 4 kW setpoint next to a balanced 3-phase service load. The case runs 1000 ms because that is what the grid-following PI actually needs: at 200 ms it is still swinging and delivering about 4.11 kW, and only by ~1 s does it settle onto its setpoint (4.00 kW, unchanged if you run it to 2 s). The inverter delivers that 4 kW on phase B alone, which lifts phase B's service-load current above phase A (15.141 vs 15.127 A settled): genuine single-phase unbalance from distributed generation, which no earlier block could produce. Note how small that unbalance is, and read it only from a settled run over a whole number of cycles: measured before the PI converges, the per-phase ordering is dominated by the swing rather than by the inverter, and it will flip depending on where you put the window. Probe #6 is the 277 V service bus, #14 the lateral. The inverter's DC port is left unwired here (idealized source); wire it to a battery-held bus for a real energy-limited study. Its AC current limiter is 3-phase only, so leave I ac max at 0. |
| [`single_phase_lateral.json`](single_phase_lateral.json) | **3-ph only** | A single-phase lateral tapped off **phase B** of a 2.4 kV feeder: tap -> lateral line -> breaker -> 2400/240 V pole-top transformer -> a 240 V service load, alongside a balanced 3-phase feeder load. The point is the unbalance it creates for free: at rest the feeder reads 2383 / 2370 / 2383 V (only the tapped phase sags, and the two untapped phases stay identical), and the 240 V service sits at 235 V under load. A 0.5 ohm fault on the lateral from 60 to 100 ms then collapses just that phase while A and C ride through untouched, something no combination of the older blocks could represent: without a tap every phase carried the same elements. Probe #7 is the feeder bus, probe #16 the 240 V secondary; the lateral's signals appear as ONE trace labeled B, not three. Note `solvePowerFlow()` refuses any circuit with a tap (positive sequence cannot represent an unbalanced lateral); run the EMT solve directly. |
| [`showcase.json`](showcase.json) | **3-ph only** | Exercises every AC block in one circuit: source → breaker (closes 10 ms) → coupled 3-ph line → 2:1 transformer → load + filter cap, with a GFM droop inverter dispatching 5 kW into the secondary bus and a phase-A-to-ground fault at 55 ms that self-clears at 85 ms. Probes on primary and secondary buses. Open with the **Load** button. |
| [`syncgen_droop.json`](syncgen_droop.json) | **3-ph only** | Two classical synchronous generators (15 kW / 10 kW mechanical, different ratings/droop) share a base load through a **Bus**; a breaker adds a second load at 2000 ms, and the case runs 5 s because the natural swing period is around half a second, far slower than the other examples. The saved plots show the bus voltage and both machines' output power; add both `f` signals from **Signals** to watch the frequencies dip together and settle to a new shared frequency in proportion to governor droop — the first multi-generator example, and the only block with genuine inertial (not algebraic-droop) frequency dynamics. |

## Load-flow examples

`iec60909_hv_network.json` and `ieee_harmonics_14bus.json` are a different kind
of entry from the rest: they are **steady-state load-flow cases**, meant for the
**Power flow** button, not for Run. Both were produced by importing a PSS/E RAW
case (File to Import) and saving the result, which is also the shortest
demonstration of what the importer does.

They are not EMT studies, deliberately, and both of them demonstrate that
concretely if you press **Run**:

- `ieee_harmonics_14bus.json` **now also runs in EMT** (fixed 2026-08-14; it
  used to fail, and both reasons are worth knowing because they are the two
  standard obstacles to running any imported power-flow case as a transient).

  First it stopped with a singular matrix naming BUS 8 and transformer #67. Two
  of its units are `Yd11`, wye primary into a **delta secondary**, and a delta
  has no neutral: nothing else on those two buses reached ground, so the winding
  set genuinely had no voltage reference. Each delta secondary is now grounded
  through a 1 MOhm resistance, which is what high-resistance grounding is and
  what a real delta-fed 13.8 kV or 35.4 kV system actually has. A resistance
  rather than a capacitance on purpose: a capacitance would add a resonance to a
  case whose entire subject is harmonic resonance. It shifts the power flow by
  1.2e-6 pu, which is to say not at all.

  Then it diverged immediately, reaching 400 pu within a millisecond. Its 11
  loads were **constant-power**, which is correct for a load flow and wrong for
  a transient: a constant-power load behind an impedance is a positive-feedback
  element, and the solver's own error message names it. They are now `zip` loads
  with pure constant-impedance weights (`az`/`bz` = 1), the conventional load
  model for both stability and harmonic studies. The published power flow is
  preserved exactly: the solve still converges in 7 iterations and still
  reproduces every one of the RAW's 16 bus magnitudes and angles.

  The two `Yd11` units are the point of the case and were left alone. BUS 301
  and BUS 302 carry identical loads behind a `Yy0` and a `Yd11` respectively, so
  the pair exists precisely to compare how the two vector groups pass harmonics;
  changing either connection to make the matrix solvable would have deleted the
  experiment.
- `iec60909_hv_network.json` runs, but **diverges at about 670 ms**. It stops
  with a divergence error rather than returning nonsense. This is the
  placeholder-dynamics problem below made visible: eight machines with invented
  inertia and droop on a real network is not a stable dynamic model. Runs
  shorter than that complete normally and still mean nothing dynamically.

A RAW file carries no dynamic data at
all, so the importer fills in generic inertia and governor droop and says so in
a warning; a transient run started from those placeholders would produce a
plausible-looking answer that means nothing. Their loads are also constant-power
(`pq`), which at transmission power levels hits the cold-start divergence
documented for `ieee39bus.json`. Turning either into a real EMT example means
supplying per-machine dynamics and reconsidering the load model, at which point
it stops being a faithful import. Left as load flow, they are honest and they
are checked: `smoke_test.js` asserts the bus voltages of both against the source
cases.

Note the ceiling while you are here. Both of these are small. The genuinely
large cases in the same vendor example set (1648 and 7917 buses) import in
milliseconds and then do not power-flow in any usable time, because the Ybus and
the Jacobian are both dense. That is the "Sparse solver" item in `IDEAS.md`, and
it is what stands between this importer and a utility-scale case.

## Data sources and attribution

The example schematics are original to this project, but several are
parameterized from published test-system data. Parameter values (impedances,
ratings, dispatch, inertia constants) are factual engineering data; no source
code from any of the projects below is included in this repository.

- `ieee9bus.json`: the classic WSCC 9-bus, 3-machine test system, with dynamic
  data from P. M. Anderson and A. A. Fouad, *Power System Control and
  Stability* (IEEE Press). Per-unit network data converted to physical units on
  a 100 MVA base; governor/AVR settings are this project's engineering
  estimates, as noted in the table row.
- `ieee39bus.json`: topology, branch data, and dispatch from
  [MATPOWER](https://matpower.org)'s `case39.m` (MATPOWER's BSD licence covers its
  code, not its case files; the network data is factual engineering data, and the
  underlying New England 39-bus dataset traces to T. Athay, R. Podmore, and
  S. Virmani, "A Practical Method for the Direct Analysis of Transient
  Stability," 1979, and M. A. Pai, *Energy Function Analysis for Power System
  Stability*). Generator dynamic parameters (H, Ra, Xd') from
  [ANDES](https://github.com/CURENT/andes)'s `ieee39_full.xlsx` GENROU sheet.
- `iec60909_hv_network.json`: the high-voltage a.c. test network published as
  Figure 16 of **IEC 60909-4** ("Short-circuit currents in three-phase a.c.
  systems", examples for the calculation of short-circuit currents). Network
  data only: impedances, ratings and dispatch are factual engineering data. The
  schematic, block set and layout are this project's.
- `ieee_harmonics_14bus.json`: the test system published by the **IEEE Task
  Force on Harmonics Modeling and Simulation**, "Test Systems for Harmonics
  Modeling and Simulation", *IEEE Transactions on Power Delivery*, Vol. 4,
  No. 2, April 1999. Same terms as above.
- Both of the two entries above were produced by reading a PSS/E `.raw` encoding
  of the published network with this project's own importer (`src/import.js`).
  No vendor file is included in this repository, and none should be: the
  regression fixtures in `tests/fixtures/` are hand-written.
- `central_ups.json` / `central_ups_sag.json`: facility topology modeled after
  the `DML_DC2_Central_UPS` PSCAD example described in PNNL report PNNL-38817
  (rebuilt on this project's block set, not converted from the PSCAD file).
- `datacenter_simple.json`: rebuilt from the published figures and tables of the
  PNNL-38817 alpha report (December 2025) and checked against the beta report
  (August 2026), not from the PSCAD file, which was not used.
  - **From the report:** the topology, 230 kV, SCR 6 and 3, X/R 10, the 80
    generators of 350 MVA fault level, the mid-line fault, the 450 Mvar bank, 1250
    and 1000 MVA, the 0.7 / 0.2 / 0.1 split between ITE, cooling and support, pf
    0.9, 480 V, unit sizes, unit counts, and a DC link at 1.6 times the AC voltage.
    The figure's chiller fraction (0.1) disagrees with its own unit counts (800
    pumps, 67 fans, which need 0.8); the counts are used, and the report's
    centralized UPS model has the same counts with 0.8. The schematics and ratings
    are the same in both releases.
  - **Assumed, because neither release prints them:** 34.5 kV in between,
    transformer impedances (8%, 5.75%, 4%), cables at 1%, contactors at 0.5 pu and
    20 ms, 5-cycle clearing, rectifier gains, 20 ms of DC hold-up, and a 2% input
    filter with its bleed resistor. The meter readings in the report's schematics do
    not settle the impedances: no single set reproduces the voltage drop and the
    losses in all three site models.
  - **Not included from the beta:** the passive harmonic filters it adds at the site.
    Their size is not printed and its schematic does not show them. Filters left
    connected after the load trips would add to the overvoltage.
  - **Simplified:** the generator is an ideal source behind its fault impedance, so
    frequency does not move and the fixed grid load is left out; pump and fan drives
    are resistors, not diode rectifiers, so there are no harmonics; each power
    supply is connected phase to neutral; the report's second scaling stage inside
    the power-supply group is folded into the first; tripped load does not return.
- `datacenter_distributed.json`: rebuilt from the figures and tables of the PNNL-38817
  beta report (August 2026), not from the PSCAD file, which was not used. Grid, ratings,
  unit counts, assumptions and simplifications are those of `datacenter_simple.json`,
  except:
  - **From the report:** the 200 Mvar bank, no contactor ahead of the power supplies,
    a battery behind a DC/DC converter on each DC link, rectifiers that stop during a
    sag while the battery feeds the link, and a battery voltage target slightly below
    the rectifier's. The figure's gauges (100 pumps, 300 fans) disagree with the unit
    counts its scaling uses (800 and 67); the counts in use are followed.
  - **Assumed, because the report does not print them:** the battery target (365 V, 5%
    below the 384 V link), its current limit and gains (equal to the rectifier's), and
    100 Ah per link, about 3.5 minutes at full load, for a battery the report describes
    as sized for several minutes. Also the rectifiers' reconnection: above 0.85 pu for
    100 ms, then a 500 ms ramp of the current limit (the shutdown at 0.5 pu is the low
    end of the report's typical 0.5 to 0.7). These are deliberately fast so that the
    return fits in a short run; real power supplies can take 10 s or more.
  - **Simplified:** the battery and its converter are one block; there is no recharging;
    the rectifiers stop without the report's pickup delay; the harmonic filters the
    beta adds are left out, because their size is not printed.

- `iberian_cascade.json`: a model made for this project. No grid operator's data or model
  files were used.
  - **From the published investigation reports** (ENTSO-E, the Spanish operator REE and the
    Spanish government's Comité 28-A): the size of the first three losses, the kind of
    protection that opened the lines to France, and the general order of events.
  - **Assumed:** everything else, including the split of demand and generation between
    buses, line lengths and circuit counts, machine data, and every relay setting. The
    settings are placed around this model's own operating point.
  - **Scripted:** the first trip and the three load shed steps.
  - The full report, linked from [its wiki page](../docs/wiki/example-iberian_cascade.md),
    lists every value and limit.

- `datacenter_central.json`: rebuilt from the figures and tables of the PNNL-38817 beta
  report, not from the PSCAD file, which was not used. Grid, ratings, unit counts,
  assumptions and simplifications are those of `datacenter_simple.json`, except:
  - **From the report:** 1050 UPS of 1 MVA (1.5 times the 700 MW of servers), each a
    rectifier, battery converter and grid-forming inverter; the 450 Mvar bank; the 1.5 pu
    inverter current limit; a battery target slightly below the rectifier's. The UPS
    settings (0.7 pu, 20 ms, 0.95 pu, 5 s) are from Table 11 and the 12.5 s ramp from the
    text beside it. They belong to the report's separate test of this UPS; it does not say
    that the site model uses the same ones.
  - **Computed from its meter readings** (Figure 52): the source voltage, 1.03 pu, and the
    UPS losses, 24 kW per unit.
  - **Assumed:** a 1200 V link (the default output of the report's battery converter), 20 ms
    of hold-up, the battery target 5% low, its limit, gains and 100 Ah, the inverter filter
    and droop, and a 2% rectifier input filter.
  - **Simplified:** the servers are a constant resistor (the report's load can vary, and can
    be set constant); no bypass, no overvoltage or unbalance protection, no recharging; the
    walk-in ramps the DC current limit, so the return does not depend on the grid voltage
    as it does in the report's model.
- `datacenter_mixed.json`: rebuilt from the text and Figures 54 to 59 of the PNNL-38817 beta
  report, not from the PSCAD file, which was not used. The grid is that of
  `datacenter_simple.json`.
  - **From the report:** the four blocks, their server and cooling ratings, the
    transformer arrangement, the 480 V and 240 V levels, the 125 MW battery plant (the
    figure; the text says 150 MW), the 100 ms phase-to-phase fault, and which blocks trip,
    ride through or stop.
  - **Read from its curves** (Figures 57 to 59, digitized): the source voltage (1.055 pu),
    the 65 Mvar bank, the filter capacitors of each block (25, 25, 70 and 23 Mvar), 200 MW
    for the AI load, and the ramp times of the current limit (3.2 s in B, 5.2 s in C).
  - **Assumed, because the report does not print them:** 34.5 kV, transformer impedances
    (8%, 5.75%, 4%) and cables (1%), 1.3 pu converter limits, 800 V UPS links, 20 ms of
    hold-up, battery targets 5% below the rectifiers', controller gains, 5% rectifier input
    filters, a 50 ms reconnection delay above 0.85 pu, the 0.8 pu and 20 ms trip of block A,
    and the battery plant's droop and filter.
  - **Simplified:** each block is one equivalent unit; cooling is a resistor, not a diode
    rectifier; filters are plain capacitors, so there are no harmonics; rack supplies are
    phase to neutral behind a delta-wye transformer, which gives them the same voltages as
    phase to phase ahead of it; block D's supplies are one 3-phase rectifier without
    batteries that stays off after the fault; block A's main breaker is on the 34.5 kV side;
    the engines, the UPS bypass and the transfer to them are left out; the source is ideal,
    so frequency does not move; the battery plant has no smoothing control and an ideal DC
    side; the training load is constant.

## Notes on maintenance

- Three examples were removed as no longer working: `DC_CENTRAL_UPS.json`
  threw a hard solver error (AC and DC sides tied directly together without
  going through a PFC/GFM port); `DC_CENTRAL_UPS_1.json` solved without error
  but its transformer ratios collapsed almost every bus to ~0 V, so it never
  actually demonstrated anything; `Hybrid_Organized.json` was a redundant
  reorganization of `hybrid.json` onto **Bus** blocks — `hybrid.json` itself
  is left untouched (`smoke_test.js` asserts against its exact probe/id
  layout; it now lives in `tests/fixtures/`), so this was dropped rather than
  promoted. `central_ups.json` is the working replacement for the two removed
  UPS files — rebuilt from the PNNL topology on the current block set instead
  of patched. On 2026-07-16 the eight per-block demo circuits were moved to
  `tests/fixtures/` and this directory was reduced to the curated set (see
  that date's DECISIONS.md entry).
- New cases start in `studies/` (gitignored scratch space; create it if it
  does not exist). Promote a case here only when it demonstrates something no
  existing example shows: run it in its intended phase mode(s), check
  `node ../smoke_test.js` doesn't regress, add a row to the table above, and
  ideally add a smoke-test assertion for it. If a scratch case exposes a
  solver bug, distill the minimal circuit into `tests/fixtures/` with an
  assertion instead of promoting the whole case.
- If you change an existing example's probe/bus IDs or structure, check
  `smoke_test.js` first — it loads several files from here and from
  `tests/fixtures/` directly and asserts against specific probe/id positions.
- Removals get a dated `DECISIONS.md` entry.
