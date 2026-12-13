# Power electronics

[Wiki home](README.md) · [Block library](blocks.md)

Converters that are not themselves a source: the PFC rectifier (the AC/DC
bridge), the DC/DC converter, the VSC-HVDC link and the SVC/STATCOM. In the
**Library** drawer these are the **Power Electronics** group. The GFM inverter,
which is also an AC/DC bridge through its DC port, is on the
[Sources](blocks-sources.md#gfm-grid-forming-inverter) page.

All of them are **averaged models**: they reproduce the controlled power flow
and the control-loop dynamics, not switching ripple or harmonics. Parameter
tables are generated from `DEFS` by `docs/wiki/gen.js`.

Contents: [PFC rectifier](#pfc-pfc-rectifier) · [DC/DC](#dcdc-dcdc-converter) ·
[HVDC](#hvdc-vsc-hvdc-point-to-point-link) · [SVC](#svc-svc-or-statcom)

## `pfc`: PFC rectifier

A power-factor-corrected rectifier: a PI controller (`kp`, `ki`, limited to
`Imax`) holds its DC output at `Vref`, drawing the matching power from the AC
side at unity power factor. `tgrid` scripts a "grid lost" trip at that time (the
rectifier's own grid-loss protection), and an undervoltage trip happens on its
own when the AC bus sags far enough. On a single-phase lateral the rectifier
also stops when its AC bus no longer delivers power, for example after a breaker
opens upstream, and tries again by itself when the supply is back. `rev = 1` lets
it export DC power back to the AC grid.

**Shutdown and reconnection.** The block stops when its AC voltage falls below `Vuv`.
It starts again once the voltage has stayed above `Vrec` for `Trec`, and its current
limit then rises from zero to `Imax` over `Tramp` (often called walk-in). The load is
back on the grid sooner than `Tramp` when it needs less than `Imax`. A new dip restarts
both. The defaults, 0.5 pu twice and no delay or ramp, restart at once. The first start
of a run is always immediate. A battery that should fill the gap needs a `Vref` slightly
below the rectifier's.

**Ride through short sags with `Tuv`.** By default the block stops the moment the voltage
dips below `Vuv`, and a switching transient of a millisecond is enough. `Tuv` is how long
the voltage must stay low first; 20 ms is typical. While it waits, the block limits its AC
current to its rating. The timer also runs through a phase-to-phase fault, where the
voltage only dips twice per cycle.

**On a weak bus, set `Tff`.** A 3-phase block behind a transformer of its own size can make
its AC bus ring, because it holds its power constant at every frequency. `Tff` = 5 ms
filters the voltage it divides by and stops that, as the controllers of real supplies do.
Give the AC side an input filter too (a series RC of about 5%). The default, 0, is no filter.

**Terminals.** Two. Terminal 0 is the AC input (3-phase, or a single-phase
lateral through a `tap`); terminal 1 is DC+. The DC return is through ground. In
1-phase mode terminal 0 is unused and it is a DC source only.

**Typical use.** The front end of a UPS or a data-centre power train
([central_ups](example-central_ups.md),
[central_ups_sag](example-central_ups_sag.md)), rack power supplies
([datacenter_distributed](example-datacenter_distributed.md),
[datacenter_central](example-datacenter_central.md),
[datacenter_mixed](example-datacenter_mixed.md)), and grid export from a DC
microgrid.

**Limitations.** Lossless, unity power factor, balanced draw, no harmonics. Its
AC draw is invisible to the power flow.

<!-- BEGIN generated:pfc -->
| | |
|---|---|
| Library label | PFC rect |
| Type key (JSON, CLI, MCP) | `pfc` |
| Terminals | 2 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Vref` | V ref (V) | 380 |
| `Imax` | I max (A) | 40 |
| `kp` | kp (A/V) | 2 |
| `ki` | ki (A/V·s) | 2000 |
| `Vac` | AC nom (V rms) | 277 |
| `tgrid` | grid lost (ms) | -1 |
| `rev` | reverse (0/1) | 0 |
| `f` | f (Hz, 1-ph window) | 60 |
| `Vuv` | shutdown below (pu) | 0.5 |
| `Vrec` | reconnect above (pu) | 0.5 |
| `Trec` | reconnect delay (ms) | 0 |
| `Tramp` | walk-in ramp (ms) | 0 |
| `Tff` | V² filter (ms, 3-ph) | 0 |
| `Tuv` | shutdown delay (ms) | 0 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- (lateral): single-phase AC side: P_ac = P_dc, unity pf, terminal bounded below source (catches the pre-fix +/-53 kV runaway), phase-independent (reference: analytical; tolerance: <2% (measured 0.00%); pf >0.99 (measured 1.0000))
- (loss of supply): breaker opens upstream of a running block beside a capacitor: AC bus and DC link die (they used to settle at 522 V, 90 Hz and 384 V DC), then the block restarts on reclose; each lateral phase and the 3-phase path (reference: analytical; tolerance: AC <1 V, DC <5 V; after reclose AC within 6 V, DC within 2 V)
- (reconnection): separate shutdown and reconnection thresholds, delay and walk-in ramp: no start on a partial recovery or a healthy spell shorter than the delay, a dip restarts both, a running block rides a sag above its own threshold, the battery fills the gap; 3-phase and each lateral phase; absent parameters run as their defaults (reference: analytical; tolerance: starts within 25 ms after the delay; ramp current within 0.1 A of Imax·t/Tramp)
- (shutdown delay): 20 ms sag ridden through, long sag and A-B fault stop the block 40 ms after they begin, 3-phase and lateral; AC current amplitude within the rating throughout (reference: analytical (the settings); tolerance: stop time -2/+6 ms (3-ph), +18 ms (lateral, one-cycle window); current 3%)
- (voltage filter): 3-phase block behind 15% inductance with a 5% input filter: quiet with `Tff` = 5 ms, P_ac = P_dc; the unfiltered draw must ring there, or the case proves nothing (reference: analytical; tolerance: V² ripple <0.5% (measured 0.0%; unfiltered >10%); power within 1%)
- reverse-mode -Imax export + AC phasor + SOC drain (reference: analytical; tolerance: 1%)
<!-- END generated:pfc -->

## `dcdc`: DC/DC converter

A dedicated DC/DC stage. In constant-voltage mode (`mode = 0`) a PI holds the OUT
terminal at `Vref`; in constant-current mode (`mode = 1`) it pushes `I0` into
OUT. The IN-side current follows from a lossless power balance.

**Terminals.** Two DC terminals: terminal 0 is IN, terminal 1 is OUT (the
regulated side). Returns through ground.

**Typical use.** A charger between two DC buses, a regulated DC feed for a load.

**Limitations.** One `Imax` for both sides. In CC mode it has no voltage feedback
of its own, so whatever it feeds must be regulated by something else (or have a
load sized to balance the injected power), otherwise the bus ramps without
bound.

<!-- BEGIN generated:dcdc -->
| | |
|---|---|
| Library label | DC/DC |
| Type key (JSON, CLI, MCP) | `dcdc` |
| Terminals | 2 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `mode` | mode (0=CV,1=CC) | 0 |
| `Vref` | V ref (V, CV) | 380 |
| `Imax` | I max (A) | 40 |
| `kp` | kp (A/V) | 2 |
| `ki` | ki (A/V·s) | 2000 |
| `I0` | I set (A, CC) | 10 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- CV mode (Vref, out/in power balance); CC mode (I0, V=I0*R, balance) (reference: analytical; tolerance: 2%)
<!-- END generated:dcdc -->

## `hvdc`: VSC-HVDC point-to-point link

A two-terminal VSC link with one lumped DC capacitor `Cdc`. Side A regulates the
DC link voltage to `VdcRef` (PI `kp`, `ki`); side B dispatches the scheduled
power `Pset` (A to B, ramped with lag `Tp`) up to `Prate`, with efficiency `eff`.
Each side can also inject reactive power (`QA`, `QB`). The auxiliary signal is
the DC link voltage.

**Terminals.** Two AC terminals, one per converter station, each a shunt
injection to ground. 3-phase only.

**Typical use.** Scheduling power between two AC areas and watching each side
react to a fault on the other.

**Limitations.** One lumped DC state (no cable model, no MMC detail), no
frequency support, not in the power flow, and it does not ground either node.

<!-- BEGIN generated:hvdc -->
| | |
|---|---|
| Library label | HVDC |
| Type key (JSON, CLI, MCP) | `hvdc` |
| Terminals | 2 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Pset` | P schedule A→B (kW) | 50 |
| `Tp` | ramp lag (ms) | 50 |
| `VdcRef` | V dc ref (V) | 800 |
| `Cdc` | C dc (µF) | 20000 |
| `kp` | kp (kW/V) | 0.5 |
| `ki` | ki (kW/V·s) | 20 |
| `Prate` | P rating (kW) | 200 |
| `eff` | efficiency | 0.97 |
| `QA` | Q side A (kvar) | 0 |
| `QB` | Q side B (kvar) | 0 |
| `Imax` | I max (A rms/ph) | 200 |
| `vmin` | UVLO (V rms) | 50 |
| `f0` | f0 (Hz) | 60 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- scheduled transfer + link regulation + reversal (reference: analytical; tolerance: 3%; 3%; 1%)
<!-- END generated:hvdc -->

## `svc`: SVC or STATCOM

A shunt reactive compensator with integral voltage control and droop slope `Xs`.
As an SVC (`mode = 0`) its output is bounded by susceptance (`Bmin` to `Bmax`), so
its capability falls with voltage; as a STATCOM (`mode = 1`) it is bounded by
current `Imax`, so it holds its output at low voltage. The auxiliary signal is
the reactive current.

**Terminals.** One, the bus it regulates (shunt to ground). 3-phase only.

**Typical use.** Voltage support at a weak bus, comparing SVC and STATCOM
behaviour during a sag.

**Limitations.** Balanced positive sequence only, no TCR harmonics, not in the
power flow, and it does not ground its node.

<!-- BEGIN generated:svc -->
| | |
|---|---|
| Library label | SVC |
| Type key (JSON, CLI, MCP) | `svc` |
| Terminals | 1 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `mode` | mode (0=SVC,1=STATCOM) | 0 |
| `Vref` | V ref (V rms) | 277 |
| `Xs` | droop slope (V/A) | 0.5 |
| `Ki` | Ki (A/V·s) | 200 |
| `Bmax` | B max cap (S) | 0.02 |
| `Bmin` | B min ind (S) | -0.02 |
| `Imax` | I max (A rms, STATCOM) | 10 |
| `f` | f (Hz) | 60 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- droop line + lift + SVC/STATCOM ceiling (reference: analytical; tolerance: 1%; 0.5%)
<!-- END generated:svc -->
