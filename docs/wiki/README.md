# OpenEMT user wiki

OpenEMT is an electromagnetic transient (EMT) simulator for power systems: an
EMTP-style trapezoidal nodal solver with a positive-sequence power flow and a
36-block library, driven from a browser canvas, a command line, or an MCP server
for AI agents. This wiki is the how-to: what every block does, how to drive the
interface, and what every shipped example demonstrates.

> **Beta, provided as is.** Results are not certified for engineering decisions.
> Every block is checked against an analytical or independent-solver reference,
> and two have been cross-checked against an independently developed EMT program
> so far. See
> [VALIDATION.md](../../VALIDATION.md) for what has been checked against what and
> SPEC.md section 7 for what the tool does not do.

![The OpenEMT canvas running the showcase example](img/ui-classic-emt.png)

## Start here

1. Open [openemt.pro](https://openemt.pro/) (or download `index.html` and
   double-click it; it works offline).
2. Pick a case from **Examples…**, or follow a link from the
   [examples](examples.md) page.
3. Press **Run**. Click any block to see its parameters and physics.
4. Read [the interface guide](interface.md) when you want to build your own.

## Contents

**Using the app**

- [The browser interface](interface.md): toolbar, placing and wiring blocks, the
  parameter and physics panels, run settings, power flow and Init from PF, plots,
  Find block, save and load, `?example=` links, touch, shortcuts,
  troubleshooting.
- [Command line (`openemt`)](cli.md): run, query and power-flow any circuit from a
  terminal or a script.
- [MCP server for agents](mcp.md): let an AI agent build and simulate circuits.

**Block library** ([overview of all 36 blocks](blocks.md))

- [Sources](blocks-sources.md): AC source, synchronous generator, GFM inverter,
  GFL solar, Type 4 wind, PV, battery.
- [Loads](blocks-loads.md): AC PQ, ZIP, induction motor, DC constant-power.
- [Lines](blocks-lines.md): RL/PI line, Bergeron traveling-wave line,
  frequency-dependent line.
- [Passives, transformers and couplers](blocks-passives-transformers.md):
  capacitor, series and parallel RLC, three transformers, phase tap, aggregation
  coupler.
- [Power electronics](blocks-power-electronics.md): PFC rectifier, DC/DC,
  VSC-HVDC, SVC/STATCOM.
- [Protection and switching](blocks-protection.md): breaker, overcurrent relay,
  distance relay, generation trip, switched-shunt control, arrester, fault.
- [Bus, ground and probe](blocks-measurement.md).

**Examples** ([index](examples.md))

[showcase](example-showcase.md) ·
[radial_feeder](example-radial_feeder.md) ·
[central_ups](example-central_ups.md) ·
[central_ups_sag](example-central_ups_sag.md) ·
[datacenter_simple](example-datacenter_simple.md) ·
[datacenter_distributed](example-datacenter_distributed.md) ·
[datacenter_central](example-datacenter_central.md) ·
[datacenter_mixed](example-datacenter_mixed.md) ·
[single_phase_lateral](example-single_phase_lateral.md) ·
[single_phase_gfm_lateral](example-single_phase_gfm_lateral.md) ·
[syncgen_droop](example-syncgen_droop.md) ·
[ieee9bus](example-ieee9bus.md) ·
[iberian_cascade](example-iberian_cascade.md) ·
[ieee39bus](example-ieee39bus.md) ·
[iec60909_hv_network](example-iec60909_hv_network.md) ·
[ieee_harmonics_14bus](example-ieee_harmonics_14bus.md)

## Five things that trip people up

1. **Phase or line-to-line volts.** AC voltage parameters follow the **V**
   selector (PH or LL). The same number read the other way is off by sqrt(3).
2. **Load blocks do not ground a node.** Constant-power loads, motors and most
   converters are current sources; a node needs something that conducts to
   ground.
3. **Start machines from the power flow.** Keep **Init from PF** ticked;
   otherwise generators swing in from rotor angle 0.
4. **Constant power behind impedance is unstable at scale.** Use
   constant-impedance loads for transient studies of large networks.
5. **Read RMS and power over whole cycles of a settled run.**

## About this wiki

The pages live in `docs/wiki/` in the repository, versioned with the code. The
parameter table on each block page is generated from the block catalog by
`node docs/wiki/gen.js`, and CI runs `node docs/wiki/gen.js --check`, so a table
cannot silently fall out of step with the code. The interface
screenshots show the current app; pictures on the example pages may show older
button icons.
