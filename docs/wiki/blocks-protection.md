# Protection and switching

[Wiki home](README.md) · [Block library](blocks.md)

The breaker, the fault, the relays that trip breakers, the switched-shunt
controller and the surge arrester. In the **Library** drawer these are the
**Protection** group.

**How relays find their breaker.** `relay`, `zrel`, `gtrip` and `vsw` all act on
a breaker named by its **block number** in `brkId`: the `#` number shown on the
breaker on the canvas (and in the parameter panel title). It is a stable ID, so
it survives moving and rewiring. A wrong number is reported as an error when you
run.

Parameter tables are generated from `DEFS` by `docs/wiki/gen.js`.

Contents: [Breaker](#brk-breaker) · [OC relay](#relay-overcurrent-relay) ·
[Distance relay](#zrel-distance-relay) · [Gen trip](#gtrip-generation-trip-relay) ·
[Shunt control](#vsw-switched-shunt-controller) · [Arrester](#mov-surge-arrester) ·
[Fault](#fault-fault)

## `brk`: breaker

A per-pole switch. It starts in state `init` (0 = open, 1 = closed), closes at
`tclose` and opens at `topen` (milliseconds, `-1` = never). An AC breaker opens
each pole at that pole's **current zero**, like a real interrupter, so the three
poles clear at different instants. `nOps` (1 to 5) allows reclosing: each extra
operation adds a `tclose2`/`topen2` pair (up to `tclose5`/`topen5`) to the panel.
Numerical ringing at each switching event is damped by critical damping
adjustment (two backward-Euler half steps).

**Terminals.** Two, series element.

**Typical use.** Energisation, load steps, a scripted outage and reclose
([ieee9bus](example-ieee9bus.md)), and the device every relay trips.

**Limitations.** A DC breaker never finds a current zero, so it does not open on
DC.

<!-- BEGIN generated:brk -->
| | |
|---|---|
| Library label | Brk |
| Type key (JSON, CLI, MCP) | `brk` |
| Terminals | 2 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `tclose` | t close (ms) | 30 |
| `topen` | t open (ms) | -1 |
| `init` | init (0=open) | 0 |
| `nOps` | # operations (1-5) | 1 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- per-pole current-zero clearing; multi-op close/open/reclose (reference: self-consistency; tolerance: clears <5% of peak, distinct poles)
<!-- END generated:brk -->

## `relay`: overcurrent relay

A series 50/51 overcurrent relay: measures one-cycle RMS current per phase,
integrates the IEEE C37.112 inverse-time curve (`MI`, `VI` or `EI`, time dial `TD`)
above pickup `Ipu`, and optionally trips instantly above `Iinst`. On trip it
opens breaker `brkId`. The auxiliary signal is the trip integral (trip at 1).

**Terminals.** Two: the relay is a series element carrying the current it
measures (a closed-breaker conductance). It is stamped in the power flow too.

**Typical use.** Feeder protection, time-overcurrent coordination studies.

<!-- BEGIN generated:relay -->
| | |
|---|---|
| Library label | OC Relay |
| Type key (JSON, CLI, MCP) | `relay` |
| Terminals | 2 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Ipu` | pickup (A rms) | 20 |
| `curve` | curve (MI/VI/EI) | `VI` |
| `TD` | time dial | 0.5 |
| `Iinst` | inst 50 (A rms, 0=off) | 0 |
| `brkId` | breaker block # | 0 |
| `f` | f (Hz, RMS window) | 60 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- (lateral): phase-A lateral reproduces the 1-ph circuit exactly, incl. trip instant (reference: independent-solver (mode equivalence); tolerance: exact (0.0e+0))
- 51 timed trip vs C37.112 curve; 50 instantaneous; below-pickup hold; bad-brkId error (reference: analytical; tolerance: curve window, <2-3 cycles)
<!-- END generated:relay -->

## `zrel`: distance relay

A line-protection distance relay: positive-sequence voltage and current phasors
give an apparent impedance `Z = V / I`, compared against up to three zones
(`Z1` to `Z3` reach, `T1` to `T3` delay) shaped as a mho circle (`mode = mho`) or
an impedance circle (`imp`) at characteristic angle `theta`. An optional
double-blinder out-of-step element (`oos`, `RB1`, `RB2`, `Tsw`) trips on a
genuine pole slip and not on a fault. The auxiliary signal is |Z| in ohms.

**Terminals.** Two, series element (it measures the current through itself and
the voltage at its terminal). 3-phase only.

**Typical use.** Line protection, zone reach checks, out-of-step tripping during
a machine swing.

**Tip.** `tarm` holds the relay off during start-up, when the apparent impedance
is meaningless.

<!-- BEGIN generated:zrel -->
| | |
|---|---|
| Library label | Dist Relay |
| Type key (JSON, CLI, MCP) | `zrel` |
| Terminals | 2 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `brkId` | breaker block # | 0 |
| `Z1` | Z1 reach (Ω) | 50 |
| `T1` | Z1 delay (ms) | 0 |
| `Z2` | Z2 reach (Ω) | 100 |
| `T2` | Z2 delay (ms) | 300 |
| `Z3` | Z3 reach (Ω) | 200 |
| `T3` | Z3 delay (ms) | 600 |
| `theta` | char angle (deg) | 80 |
| `mode` | mode (mho/imp) | `mho` |
| `Imin` | min current (A, 0=off) | 0 |
| `tarm` | arming delay (ms) | 0 |
| `oos` | OOS trip (0=off,1=way out,2=way in) | 0 |
| `RB1` | OOS inner blinder (Ω) | 0 |
| `RB2` | OOS outer blinder (Ω) | 0 |
| `Tsw` | OOS swing time (ms) | 50 |
| `f` | f (Hz, RMS window) | 60 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- apparent-Z accuracy; mho zone-1 trip; out-of-reach hold; start-up hold; 1-ph mode rejected with a validation error (reference: analytical / self-consistency; tolerance: zone boundary, trip vs hold)
- (out-of-step): classical double blinder: way-out and way-in both trip on a real slip; steady load flow with the element armed holds; a fault stepping inside the blinders is not called a swing (reference: self-consistency; tolerance: binary trip/hold)
<!-- END generated:zrel -->

## `gtrip`: generation trip relay

A latching generator protection relay with overvoltage (59) and undervoltage (27)
elements on one delay (`Tdv`) and over- and underfrequency (81O, 81U) elements
on another (`Tdf`), each with pickup and dropout hysteresis. Frequency comes from
its own PLL. `Vblk` blocks the frequency elements when the bus has collapsed (so
a dead bus is not called an underfrequency). It trips breaker `brkId` **once and
latches**: it never recloses. The trip cause (`59`, `27`, `81O`, `81U`) is
reported in the run's signal metadata.

**Terminals.** One sensor terminal on the bus it watches; it adds nothing to the
network.

**Typical use.** Cascading generation-loss studies, where one plant tripping on
frequency or voltage drives the next.

<!-- BEGIN generated:gtrip -->
| | |
|---|---|
| Library label | Gen Trip |
| Type key (JSON, CLI, MCP) | `gtrip` |
| Terminals | 1 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `brkId` | breaker block # | 0 |
| `Vov` | 59 pickup (V rms, 0=off) | 0 |
| `Vuv` | 27 pickup (V rms, 0=off) | 0 |
| `Tdv` | V delay (ms) | 100 |
| `hysV` | V dropout band (%) | 2 |
| `Fov` | 81O pickup (Hz, 0=off) | 0 |
| `Fuv` | 81U pickup (Hz, 0=off) | 0 |
| `Tdf` | f delay (ms) | 300 |
| `hysF` | f dropout band (Hz) | 0.05 |
| `Vblk` | 81 V block (V rms, 0=off) | 0 |
| `tarm` | arm delay (ms, 0=armed at t=0) | 0 |
| `f0` | f0 (Hz) | 60 |
| `KpPLL` | PLL kp (1/s) | 30 |
| `KiPLL` | PLL ki (1/s^2) | 900 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- PLL bus-frequency accuracy at 60/61/58.5 Hz and disarmed hold; 59 definite-time trip on a solver-driven step; 81U on an exact governor-droop slope, trips above and holds below; latch holds after the bus recovers; 59 hysteresis resets past dropout; Vblk holds the 81 timers on a collapsed bus; two-plant cascade trips B from its own measurement only; reported trip cause (reference: analytical / self-consistency; tolerance: trip window 300-340 ms; <0.01 A after latch)
<!-- END generated:gtrip -->

## `vsw`: switched-shunt controller

Watches one-cycle RMS voltage at its terminal and switches a shunt bank by
closing or opening breaker `brkId`. In support mode (`mode = 0`) it closes the
bank when voltage falls below `Von` and releases above `Voff`; in limit mode it
works the other way round. `Td` is the time delay. Unlike a relay trip, this path
**may reclose** the breaker. The auxiliary signal is the bank state.

**Terminals.** One sensor terminal.

**Typical use.** A capacitor bank that switches in during a sag.

**Limitations.** Acts only after its RMS window has filled (one cycle).

<!-- BEGIN generated:vsw -->
| | |
|---|---|
| Library label | Shunt Ctl |
| Type key (JSON, CLI, MCP) | `vsw` |
| Terminals | 1 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `brkId` | breaker block # | 0 |
| `mode` | mode (0=support,1=limit) | 0 |
| `Von` | V act (V rms) | 250 |
| `Voff` | V release (V rms) | 280 |
| `Td` | delay (ms) | 50 |
| `f` | f (Hz, RMS window) | 60 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- (lateral): phase-A lateral reproduces the 1-ph circuit exactly, incl. bank-close instant (reference: independent-solver (mode equivalence); tolerance: exact (0.0e+0))
- sag closes bank at predicted V; healthy feeder holds off (reference: analytical; tolerance: 2%)
<!-- END generated:vsw -->

## `mov`: surge arrester

A metal-oxide arrester as a two-segment piecewise-linear shunt to ground:
essentially open below the clamp knee `Vc` (peak volts), then a slope `Rd` above
it.

**Terminals.** One, to the node it protects (ground is implicit).

**Typical use.** Clamping switching or lightning overvoltages, with `tline`.

**Limitations.** No exponent curve, no dynamic arrester model, no energy
accumulator.

<!-- BEGIN generated:mov -->
| | |
|---|---|
| Library label | Arrester |
| Type key (JSON, CLI, MCP) | `mov` |
| Terminals | 1 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Vc` | clamp knee (V peak) | 450 |
| `Rd` | Rd slope (Ω) | 5 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- sub-knee leakage + clamp divider (V, I) (reference: analytical; tolerance: 1%; 2%)
<!-- END generated:mov -->

## `fault`: fault

A switched resistance `Rf` to ground that applies at `ton` and clears at `toff`
(`-1` = never). `ph` picks the faulted phases: 0 = all three (ABC to ground),
1, 2, 3 = phase A, B or C to ground, 4, 5, 6 = A to B, B to C, C to A with no
connection to ground. Phase-to-phase faults need a 3-phase node.

**Terminals.** One, to the faulted node (ground is implicit).

**Typical use.** Every fault study. For a single-line-to-ground fault to disturb
the other phases, the network needs mutual coupling (a coupled `line`) or a
transformer that couples phases; otherwise each phase is independent.

<!-- BEGIN generated:fault -->
| | |
|---|---|
| Library label | Fault |
| Type key (JSON, CLI, MCP) | `fault` |
| Terminals | 1 |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Rf` | R fault (Ω) | 0.05 |
| `ton` | t on (ms) | 60 |
| `toff` | t off (ms) | -1 |
| `ph` | phase (0=ABC,1=A,2=B,3=C,4=AB,5=BC,6=CA) | 0 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- (phase to phase): AB, BC and CA through an RL source: both faulted phases and the healthy one, recovery after clearing; refused in 1-ph mode (reference: analytical; tolerance: 0.2%)
- fault-on divider + recovery; fault-on \|V\| against an independent 2-node nodal solve that performs neither the series (Rs+Rl) nor the parallel (Rf\|\|R) hand reduction the closed form needs (reference: analytical / independent-solver; tolerance: 2%; 5%; nodal <2% vs sim, <0.1% vs closed form)
<!-- END generated:fault -->
