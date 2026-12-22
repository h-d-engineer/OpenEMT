# Examples

[Wiki home](README.md)

Sixteen curated cases ship inside the app. Open one from **Examples…** in the
toolbar, from a link below, or from a terminal by name. Each file carries its own
run settings (duration, time step, phase mode, voltage convention, Init from PF),
so **Load** then **Run** gives the intended study. The one-line index with data
sources is [examples/README.md](../../examples/README.md).

| Example | Open in the app | Kind | What it shows |
|---|---|---|---|
| [showcase](example-showcase.md) | [run](https://openemt.pro/?example=showcase&pf=1&run=1) | EMT, 3-ph | Every AC block in one circuit and a self-clearing phase-A fault |
| [radial_feeder](example-radial_feeder.md) | [run](https://openemt.pro/?example=radial_feeder&pf=1&run=1) | EMT, 1-ph or 3-ph | The gentlest start: a feeder, three transformers, one breaker trip |
| [central_ups](example-central_ups.md) | [run](https://openemt.pro/?example=central_ups&pf=1&run=1) | EMT, 3-ph only | A data-centre UPS riding through a utility trip |
| [central_ups_sag](example-central_ups_sag.md) | [run](https://openemt.pro/?example=central_ups_sag&pf=1&run=1) | EMT, 3-ph only | The same UPS riding through a grid fault |
| [datacenter_simple](example-datacenter_simple.md) | [run](https://openemt.pro/?example=datacenter_simple&run=1) | EMT, 3-ph only | A 1 GW site with no UPS that trips on a fault and leaves an overvoltage |
| [datacenter_distributed](example-datacenter_distributed.md) | [run](https://openemt.pro/?example=datacenter_distributed&run=1) | EMT, 3-ph only | The same 1 GW site with rack batteries: the servers ride through the fault |
| [datacenter_central](example-datacenter_central.md) | [run](https://openemt.pro/?example=datacenter_central&run=1) | EMT, 3-ph only | The same 1 GW site behind central UPS, beside PNNL's meter readings |
| [datacenter_mixed](example-datacenter_mixed.md) | [run](https://openemt.pro/?example=datacenter_mixed&run=1) | EMT, 3-ph only | A campus of four different blocks and four responses to one fault, beside PNNL's curves |
| [single_phase_lateral](example-single_phase_lateral.md) | [run](https://openemt.pro/?example=single_phase_lateral&pf=1&run=1) | EMT, 3-ph only | A single-phase lateral and a fault on it |
| [single_phase_gfm_lateral](example-single_phase_gfm_lateral.md) | [run](https://openemt.pro/?example=single_phase_gfm_lateral&pf=1&run=1) | EMT, 3-ph only | A single-phase inverter on one leg of a service |
| [syncgen_droop](example-syncgen_droop.md) | [run](https://openemt.pro/?example=syncgen_droop&pf=1&run=1) | EMT, 3-ph only | Two synchronous machines sharing a load step |
| [ieee9bus](example-ieee9bus.md) | [run](https://openemt.pro/?example=ieee9bus&pf=1&run=1) | EMT, 3-ph only | The WSCC 9-bus, 3-machine system with an outage and reclose |
| [ieee39bus](example-ieee39bus.md) | [run](https://openemt.pro/?example=ieee39bus&pf=1&run=1) | EMT, 3-ph only | The New England 39-bus, 10-machine system |
| [iberian_cascade](example-iberian_cascade.md) | [open](https://openemt.pro/?example=iberian_cascade) | EMT, 3-ph only | A concept model of a cascading blackout on 11 buses, with a full report. About 20 s to run |
| [iec60909_hv_network](example-iec60909_hv_network.md) | [solve](https://openemt.pro/?example=iec60909_hv_network&pf=1) | Load flow | IEC 60909-4 network with three-winding transformers |
| [ieee_harmonics_14bus](example-ieee_harmonics_14bus.md) | [solve](https://openemt.pro/?example=ieee_harmonics_14bus&pf=1) | Load flow (also runs EMT) | IEEE harmonics test system, generator reactive limits |

**Where to start.** New to EMT: [radial_feeder](example-radial_feeder.md), then
[showcase](example-showcase.md). Interested in converters and storage:
[central_ups](example-central_ups.md). Machines and stability:
[syncgen_droop](example-syncgen_droop.md), then
[ieee9bus](example-ieee9bus.md). Power flow and imports:
[iec60909_hv_network](example-iec60909_hv_network.md).

**From a terminal**, every example runs by name:

```bash
openemt run showcase --pf
openemt pf ieee9bus
```

The screenshots on these pages are from the app as shipped, captured after
`?example=<name>&pf=1&run=1`. Where the saved plots are hard to read over a long
run, a second image shows a few signals picked with **Signals** (RMS values or
power); you can reproduce it in a few clicks, and the example file is unchanged.
