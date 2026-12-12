# Bus, ground and probe

[Wiki home](README.md) · [Block library](blocks.md)

The three blocks that are not apparatus: the bus bar, ground and the voltage
probe. In the **Library** drawer these are the **Measurement** group, drawn in
the plain outline colour so that the coloured blocks read as "things that do
something".

Parameter tables are generated from `DEFS` by `docs/wiki/gen.js`.

## `bus`: bus

A thick, nameable junction bar with one or more taps (`taps`) along its length
(`len`). All taps are one electrical node: a bus adds no branch, it only joins
things. Use it instead of routing many wires to one point. Every bus is also a
**measurement point**: its voltage (and, on a 3-phase AC node, its frequency)
appears automatically in the plot **Signals** picker under the bus name.

The power-flow fields are for reporting: `Vbase` is the bus's per-unit base
(0 derives it from the slack), `Vhi`, `Vlo` set its voltage band on the canvas
(0 means the default 0.95 to 1.05 pu), and `area`, `zone`, `owner` are grouping
metadata carried from PSS/E.

**Terminals.** As many as `taps`.

<!-- BEGIN generated:bus -->
| | |
|---|---|
| Library label | Bus |
| Type key (JSON, CLI, MCP) | `bus` |
| Terminals | set by the `taps` parameter (one or more) |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `name` | Name | (empty) |
| `taps` | # taps | 1 |
| `len` | length | 50 |
| `Vbase` | V base (0=slack) | 0 |
| `Vhi` | V high limit (pu, 0=1.05 default) | 0 |
| `Vlo` | V low limit (pu, 0=0.95 default) | 0 |
| `area` | area (id) | 0 |
| `zone` | zone (id) | 0 |
| `owner` | owner (id) | 0 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- multi-wire junction == direct wiring; auto-monitor meta + signal == probe; single-tap anchor (reference: analytical / self-consistency; tolerance: 0.01%; 1e-9 V)
<!-- END generated:bus -->

## `gnd`: ground

Pins its node to 0 V. **Every circuit needs at least one.** Ground each source's
return, each shunt element, and anything that should be referenced to earth.

**Terminals.** One.

<!-- BEGIN generated:gnd -->
| | |
|---|---|
| Library label | GND |
| Type key (JSON, CLI, MCP) | `gnd` |
| Terminals | 1 |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | not yet |

This block has no parameters.

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- grounded node pins to 0 V (reference: self-consistency; tolerance: <1e-6 V)
<!-- END generated:gnd -->

## `probe`: voltage probe

Records the voltage of the node it touches, without loading it. On a 3-phase AC
node it also reports the node frequency from a local PLL. Put a probe on any node
you want to plot that is not already a bus.

**Terminals.** One.

**Probe signals are addressed by block ID.** When a script or agent asks for a
probe's signal, it names the probe's block number, never its position in a list,
so adding or deleting other blocks does not change what a query returns.

<!-- BEGIN generated:probe -->
| | |
|---|---|
| Library label | V probe |
| Type key (JSON, CLI, MCP) | `probe` |
| Terminals | 1 |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | not yet |

This block has no parameters.

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- two probes on same node agree, no loading (reference: self-consistency; tolerance: <1e-9 V)
<!-- END generated:probe -->
