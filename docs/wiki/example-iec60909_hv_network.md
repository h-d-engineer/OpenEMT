# Example: iec60909_hv_network

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=iec60909_hv_network&pf=1) ·
**Examples… > iec60909_hv_network**, then **Power flow** ·
`openemt pf iec60909_hv_network`
**Kind:** load flow (3-ph) · **Frequency:** 50 Hz · **V:** LL

The high-voltage test network of IEC 60909-4 (Figure 16), imported from a PSS/E
RAW case: 11 buses across 380, 110, 30, 21 and 10 kV, 8 machines and **two
three-winding transformers**. It is the only 50 Hz example and the working
demonstration of the `xfmr3w` block.

![The IEC 60909-4 network after a power flow: each bus annotated green](img/ex-iec60909_hv_network-canvas.png)

## How to use it

Press **Power flow** (the link above does this on arrival). Newton-Raphson
converges in **3 iterations** and every bus is annotated with its voltage and
angle; all are inside the band (green). The bus magnitudes match
the voltages the source case carries within **0.00001 pu**, the precision it writes
them in.

```bash
openemt pf iec60909_hv_network
```

Things to look at:

- **Bus 7** carries three motors on one bus, each with a fixed reactive output,
  so it starts as a PQ bus with several machines aggregated onto it.
- The two **Xfmr 3W** blocks are three-winding units with their star equivalent
  stamped in the power flow.
- Two of its transformers have a phase shift the importer does not model, so
  compare bus angles only within one voltage level.

## Why not Run?

This is a **load-flow example, not an EMT study**. A RAW file carries no dynamic
data, so the importer gives every machine generic placeholder inertia and droop
(it says so on import). A transient run from those placeholders produces a
plausible-looking answer that means nothing, and here it visibly diverges at
about 670 ms. Turning it into a real EMT study means supplying per-machine
dynamics and reconsidering the constant-power loads. `smoke_test.js` checks its
bus voltages against the source case.
