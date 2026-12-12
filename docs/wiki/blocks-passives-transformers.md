# Passives, transformers and couplers

[Wiki home](README.md) · [Block library](blocks.md)

Capacitors and RLC branches, the three transformer models, the single-phase tap
and the aggregation coupler. In the **Library** drawer these are the rest of the
**Passive** group.

Parameter tables are generated from `DEFS` by `docs/wiki/gen.js`.

Contents: [Cap](#cap-capacitor) · [Series RLC](#rlc-series-rlc) ·
[Parallel RLC](#rlcp-parallel-rlc) · [Xfmr](#xfmr-single-phase-transformer) ·
[Xfmr 3ph](#xfmr3-three-phase-vector-group-transformer) ·
[Xfmr 3W](#xfmr3w-three-winding-transformer) · [Phase tap](#tap-single-phase-tap) ·
[Scale](#scale-aggregation-coupler)

## `cap`: capacitor

An ideal capacitor, trapezoidal companion model.

**Terminals.** Two. Connect one side to ground for a shunt capacitor or filter
cap, or put it in series.

**Typical use.** Power-factor correction, filter capacitance, a DC-link
capacitor, giving a converter bus some local damping.

<!-- BEGIN generated:cap -->
| | |
|---|---|
| Library label | Cap |
| Type key (JSON, CLI, MCP) | `cap` |
| Terminals | 2 |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `C` | C (µF) | 100 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- series-RC divider steady peak (reference: analytical; tolerance: 2%)
<!-- END generated:cap -->

## `rlc`: series RLC

R, L and C in series in one block. Any element can be removed by setting it to
`-1` (absent), so the same block is a resistor (`L = C = -1`), an RL branch
(`C = -1`) or a full series resonant branch. This is the block to use for a
**resistive load or constant-impedance load**.

**Terminals.** Two.

**Typical use.** Resistive and RL loads (the loads in
[IEEE 39-bus](example-ieee39bus.md) are `rlc` with only R), series tuned filters,
damping resistors.

**Note.** `-1` means absent, `0` means a zero-valued element. For a series
element a zero resistance is a short, a zero capacitance would be an open: use
`-1` to say "not there".

<!-- BEGIN generated:rlc -->
| | |
|---|---|
| Library label | Series RLC |
| Type key (JSON, CLI, MCP) | `rlc` |
| Terminals | 2 |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | yes: `rl_series_divider` (PSCAD 5.1 Free Edition) |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `R` | R (Ω, -1=absent) | 10 |
| `L` | L (mH, -1=absent) | 5 |
| `C` | C (µF, -1=absent) | 100 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- sentinel limiting cases vs R/line/cap; full R+L+C divider; switched be/CDA half-step (reference: analytical / self-consistency; tolerance: 2%; 0.1% cross-ref)
<!-- END generated:rlc -->

## `rlcp`: parallel RLC

R, L and C in parallel in one block, sharing one voltage, each element
removable with `-1`. A third-order element with independent inductor and
capacitor states.

**Terminals.** Two.

**Typical use.** Shunt loads with both real and reactive parts, a tank circuit,
a node that needs a high-resistance path to ground (`R` large, `L = C = -1`),
the grounding of an otherwise floating delta winding.

**Note.** For R and L, `0` would be a short circuit, so use `-1` for absent. C
accepts either `-1` or `0` for absent.

<!-- BEGIN generated:rlcp -->
| | |
|---|---|
| Library label | Parallel RLC |
| Type key (JSON, CLI, MCP) | `rlcp` |
| Terminals | 2 |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `R` | R (Ω, -1=absent) | 1000 |
| `L` | L (mH, -1=absent) | 5 |
| `C` | C (µF, -1=absent) | 100 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- sentinel limiting cases; full R\|\|L\|\|C; resonance peak at f0; switched half-step; R=0 floored short in series (finite + divider) (reference: analytical / self-consistency; tolerance: 2%; 0.1% cross-ref)
<!-- END generated:rlcp -->

## `xfmr`: single-phase transformer

An ideal transformer with ratio `V1 / V2` (nameplate winding voltages) and a
series leakage `R`, `L`. Options: a linear magnetising inductance `Lm`, and a
two-slope saturable core when `lknee` (knee flux) is set, with `Lsat` beyond the
knee. In 3-phase mode it is three identical single-phase units.

**Terminals.** Two: winding 1 (left) and winding 2 (right). Both windings share
the ground reference.

**Typical use.** Pole-top and service transformers, step-down in a facility
([radial_feeder](example-radial_feeder.md)), inrush studies with the saturable
core.

**Limitations.** Both windings share ground (no isolated secondary). The
saturable core is lossless, so an inrush flux offset decays only through
external resistance, and its sub-millisecond current spikes need a finer plot
step to see. The saturable version is not allowed on a single-phase lateral.

<!-- BEGIN generated:xfmr -->
| | |
|---|---|
| Library label | Xfmr |
| Type key (JSON, CLI, MCP) | `xfmr` |
| Terminals | 2 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `V1` | V rated wdg 1 | 240 |
| `V2` | V rated wdg 2 | 120 |
| `R` | R leak (Ω) | 0.1 |
| `L` | L leak (mH) | 0.5 |
| `Lm` | magnetizing Lm (mH, 0=off) | 0 |
| `lknee` | knee flux (V·s pk, 0=linear) | 0 |
| `Lsat` | saturated L (mH) | 20 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- reflected-impedance secondary V; saturable core linear mag + two-slope peak; V2=0 rejected with clear error (reference: analytical; tolerance: 2%; 3% / 5%)
<!-- END generated:xfmr -->

## `xfmr3`: three-phase vector-group transformer

A three-phase two-winding transformer with a real winding connection: `Yy0`,
`Dy1`, `Dy11`, `Yd1` or `Yd11`. The winding ratio comes from the line-to-line
nameplate voltages `V1`, `V2` and the connection, the clock number sets the phase
shift, and zero sequence is handled correctly (a delta blocks it, an ungrounded
wye suppresses it). Wye neutrals are solidly grounded at `Rn = 0`, grounded
through a resistance for `Rn > 0`, and ungrounded at `Rn = -1`.

**Terminals.** Two (each carries three phases). 3-phase mode only. `V1`, `V2` are
always line-to-line, whatever the circuit's PH/LL setting.

**Typical use.** Distribution and generator step-up transformers where the
vector group matters: ground-fault studies, zero-sequence isolation, harmonics
([ieee_harmonics_14bus](example-ieee_harmonics_14bus.md)).

**Leakage of a delta primary is per winding.** `R` and `L` sit in the primary
winding. For a `Dy` connection that winding sees line-to-line voltage, so enter three
times the wye-equivalent value: `X = 3 · x% · V1² / S`. For `Yy` and `Yd` use
`x% · V1² / S`. Getting this wrong leaves a transformer three times too stiff, with no
error.

**A delta with nothing grounded on its side floats.** If the delta winding's
network has no other path to ground, the EMT matrix is singular even though the
power flow solves ("PF converges but EMT says singular" is the signature). Add a
high-resistance ground on that side (an `rlcp` with a large R) or a grounded
element. A magnetising branch does not rescue it.

<!-- BEGIN generated:xfmr3 -->
| | |
|---|---|
| Library label | Xfmr 3ph |
| Type key (JSON, CLI, MCP) | `xfmr3` |
| Terminals | 2 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `conn` | conn (Yy0/Dy1/Dy11/Yd1/Yd11) | `Dy11` |
| `V1` | V rated wdg 1 (LL) | 4160 |
| `V2` | V rated wdg 2 (LL) | 480 |
| `R` | R leak (Ω) | 0.1 |
| `L` | L leak (mH) | 0.5 |
| `Rn1` | Y1 neutral Rn (Ω, -1=ungnd) | 0 |
| `Rn2` | Y2 neutral Rn (Ω, -1=ungnd) | 0 |
| `Lm` | magnetizing Lm (mH, 0=off) | 0 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- Dy11 ratio+30 deg shift; Yy0; delta zero-seq block; U-wye suppression; PF (reference: analytical / self-consistency; tolerance: 1% / 1.5 deg; <2%; >50x)
<!-- END generated:xfmr3 -->

## `xfmr3w`: three-winding transformer

A three-winding three-phase transformer: per-phase star (T) equivalent with
primary-referred `R1..R3`, `L1..L3`, and the same connection and neutral
machinery as `xfmr3`. Connections `Yy0y0`, `Yy0d1`, `Yy0d11`, `Yd1d1`. A delta
tertiary sinks zero-sequence current. It is represented in the power flow too.

**Terminals.** Three: primary (left), secondary (right top), tertiary (right
bottom). 3-phase only.

**Typical use.** Transmission substations with a tertiary, and PSS/E cases with
three-winding units ([iec60909_hv_network](example-iec60909_hv_network.md)).

**Limitations.** The primary is always wye.

<!-- BEGIN generated:xfmr3w -->
| | |
|---|---|
| Library label | Xfmr 3W |
| Type key (JSON, CLI, MCP) | `xfmr3w` |
| Terminals | 3 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `conn` | conn (Yy0y0/Yy0d1/Yy0d11/Yd1d1) | `Yy0d1` |
| `V1` | V rated wdg 1 (LL) | 13800 |
| `V2` | V rated wdg 2 (LL) | 480 |
| `V3` | V rated wdg 3 (LL) | 12470 |
| `R1` | R1 (Ω) | 0.05 |
| `L1` | L1 (mH) | 0.3 |
| `R2` | R2' (Ω, pri-ref) | 0.05 |
| `L2` | L2' (mH) | 0.3 |
| `R3` | R3' (Ω, pri-ref) | 0.05 |
| `L3` | L3' (mH) | 0.3 |
| `Rn1` | Y1 neutral Rn (Ω, -1=ungnd) | 0 |
| `Rn2` | Y2 neutral Rn (Ω, -1=ungnd) | 0 |
| `Rn3` | Y3 neutral Rn (Ω, -1=ungnd) | 0 |
| `Lm` | magnetizing Lm (mH, 0=off) | 0 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- Yy0d1 ratios/shifts; delta tertiary zero-seq sink (reference: analytical / self-consistency; tolerance: 1% / 1.5 deg; >50x)
<!-- END generated:xfmr3w -->

## `tap`: single-phase tap

Connects a single-phase lateral to one phase (`ph`: 1 = A, 2 = B, 3 = C) of a
3-phase node through a tiny connector resistance `Rc`. Everything downstream of
terminal 1 is a **one-phase** network, so loads on it unbalance the feeder for
real. A lateral's signals show as one trace labelled with its phase, not three.

**Terminals.** Two: terminal 0 on the 3-phase side, terminal 1 on the lateral.
3-phase mode only.

**What may sit on a lateral.** `src`, `line` (no shunt C, no mutuals), `rlc`,
`rlcp`, `cap`, `brk`, `fault`, `pq`, `zip`, `mov`, a non-saturable 1-phase
`xfmr`, `relay`, `vsw`, `pfc` and `gfm`. `tline`, `fdline`, the PI line and the
saturable `xfmr` are refused with a clear error.

**Typical use.** Single-phase service, rooftop inverters on one leg, unbalance
studies ([single_phase_lateral](example-single_phase_lateral.md),
[single_phase_gfm_lateral](example-single_phase_gfm_lateral.md)).

**Limitations.** Phase-to-neutral only (no 240 V centre-tap or phase-to-phase
laterals). The power flow refuses any circuit with a tap, since a
positive-sequence solve cannot represent an unbalanced lateral: run the EMT
solve directly, with "Init from PF" off.

<!-- BEGIN generated:tap -->
| | |
|---|---|
| Library label | Phase Tap |
| Type key (JSON, CLI, MCP) | `tap` |
| Terminals | 2 |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `ph` | phase (1=A,2=B,3=C) | 1 |
| `Rc` | connector R (Ω) | 0.0001 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- 1-ph lateral on each of A/B/C vs an independent complex-phasor solve (current and voltage); untapped-phase symmetry; only the tapped phase sags; lateral tracks its own source phase; phase propagates through a 1-ph transformer to its secondary; 4 error paths (bridge, spanning-model-on-lateral, PF refusal, 1-ph transparent) (reference: independent-solver / analytical; tolerance: <1% (measured 0.00%); symmetry <1e-9 (measured ~1e-15))
<!-- END generated:tap -->

## `scale`: aggregation coupler

Represents N identical units by simulating one. Terminal 1 connects to the one
detailed reference unit, terminal 0 to the network, and the network sees N times
the reference unit's current. It is deliberately **not power-conserving**: the
other N − 1 units are never simulated.

**Terminals.** Two: terminal 0 network side, terminal 1 reference-unit side.
3-phase only.

**Typical use.** A data centre with 100 identical UPS modules, a fleet of
identical inverters, any facility where detailing every unit is too expensive.

**Limitations.** Every replica is identical and undiversified. Do not use it
when reasoning about power balance across the coupler. `Rf` is a small coupling
resistance, not a feeder impedance: leave it small. The power flow refuses it.

<!-- BEGIN generated:scale -->
| | |
|---|---|
| Library label | Scale |
| Type key (JSON, CLI, MCP) | `scale` |
| Terminals | 2 |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `N` | replica count N | 100 |
| `Rf` | coupling Rf (Ω) | 0.01 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- current-scaling: I_net = N*I_local (integer + non-integer N) (reference: analytical; tolerance: 1%)
<!-- END generated:scale -->
