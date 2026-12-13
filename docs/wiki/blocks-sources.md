# Sources

[Wiki home](README.md) · [Block library](blocks.md)

Everything that pushes power into a network: the ideal AC source, rotating
machines, inverters, wind, PV and the battery. In the **Library** drawer these
are the **Sources** group, drawn in the sources colour.

Before you set any AC voltage below, check the circuit's **voltage convention**
(`vconv`, the **V** selector, PH or LL, in the **Sim** group of the toolbar). AC voltages such as
`Vrms`, `E0`, `Vset` and `Vref` are read as **phase RMS** in `ph` mode and as
**line-to-line RMS** in `LL` mode. A case written in one convention and read in
the other is off by a factor of sqrt(3) with no other symptom. DC voltages and
all currents are independent of the convention. See
[Interface: run settings](interface.md#run-settings).

All parameter tables on this page are generated from the block catalog
(`DEFS` in `src/blocks.js`) by `docs/wiki/gen.js`, so they always match the
code. The prose around them is hand-written.

Contents: [AC source](#src-ac-source) · [Synchronous generator](#syncgen-synchronous-generator) ·
[GFM inverter](#gfm-grid-forming-inverter) · [GFL solar](#gfl-transmission-grade-gfl-solar-inverter) ·
[Type 4 wind](#wt4-type-4-wind-turbine) · [PV array](#pv-pv-array-with-mppt) · [Battery](#batt-battery)

## `src`: AC source

An ideal sinusoidal voltage source behind a series resistance `Rs`, stamped as
its Norton equivalent. In 3-phase mode it is a balanced set (A, B, C at 120
degree spacing); in 1-phase mode it is one source. It is the simplest way to
represent "the grid" or an infinite bus.

**Terminals.** Two: the source sits between them. Ground one side (a `gnd`
block) and feed the network from the other.

**Typical use.** A stiff upstream grid, a test source for a passive circuit, or
the slack reference in the power flow. To model a weaker grid, raise `Rs` or put
a `line` in series to get a realistic short-circuit ratio.

**Limitations.** Fixed amplitude and frequency, no internal dynamics. On a
cold start everything around it begins at zero, so an inductive network shows a
first-cycle inrush; "Init from PF" removes it.

<!-- BEGIN generated:src -->
| | |
|---|---|
| Library label | AC Src |
| Type key (JSON, CLI, MCP) | `src` |
| Terminals | 2 |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | yes: `rl_series_divider` (PSCAD 5.1 Free Edition) |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Vrms` | V rms | 277 |
| `f` | Hz | 60 |
| `Rs` | Rs (Ω) | 0.5 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- demo \|V\| divider; open-circuit EMF = Vrms*sqrt2; frequency = f (reference: analytical; tolerance: 2%; 0.1%; 0.05 Hz)
<!-- END generated:src -->

## `syncgen`: synchronous generator

A classical synchronous machine: a constant-magnitude internal EMF behind `Ra`
and the transient reactance (entered as the inductance `Ld`), whose rotor angle
and frequency are **dynamic states** of the swing equation with inertia `H`.
A governor with droop `Kgov` (optional lag `Tg`, ceiling `Pmax`) and a Q-droop
AVR (`mq`, optional exciter lag `Te`, gain `Ka`, ceiling `Emax`) sit on top.
It is the one block with genuine inertial frequency dynamics rather than an
algebraic droop line.

**Terminals.** Two AC terminals, EMF in series between them. Ground terminal 0
and connect terminal 1 to the network.

**Typical use.** Multi-machine stability and load-sharing studies
([syncgen_droop](example-syncgen_droop.md), [IEEE 9-bus](example-ieee9bus.md),
[IEEE 39-bus](example-ieee39bus.md)). Mark one machine `pfType = slack` for the
power flow; the others are usually `PV`.

**Start it from the power flow.** A machine started cold (rotor angle 0) has
to swing to its load angle, and on a weak bus (short-circuit ratio below about
1.7 at full dispatch) it can slip a pole and never synchronize. Tick
**Init from PF** rather than tuning `H` or the AVR.

**Limitations.** Round rotor, no subtransient reactances, no saturation, no
power system stabiliser, no anti-windup on governor or AVR. 3-phase mode only
(its AVR measures 3-phase P and Q). See SPEC section 7.

<!-- BEGIN generated:syncgen -->
| | |
|---|---|
| Library label | Sync Gen |
| Type key (JSON, CLI, MCP) | `syncgen` |
| Terminals | 2 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `H` | inertia H (s) | 4 |
| `Sbase` | rated S (kVA) | 50 |
| `Ra` | Ra (Ω) | 0.05 |
| `Ld` | Xd' transient (mH) | 2 |
| `f0` | f0 (Hz) | 60 |
| `E0` | E0 (V rms) | 277 |
| `Pm0` | Pm mech power (kW) | 0 |
| `Kgov` | governor droop (kW/Hz) | 15 |
| `D` | damping (kW/Hz) | 25 |
| `Q0` | Q set (kvar) | 0 |
| `mq` | AVR droop (V/kvar) | 0.5 |
| `Tf` | meas filter (ms) | 20 |
| `Tg` | governor lag Tg (s, 0=off) | 0 |
| `Pmax` | Pm ceiling (kW, 0=off) | 0 |
| `Te` | exciter lag Te (s, 0=off) | 0 |
| `Ka` | AVR gain Ka | 50 |
| `Vref` | AVR Vref (V rms, 0=E0) | 0 |
| `Emax` | E ceiling (V, 0=off) | 0 |
| `pfType` | PF bus (slack/PV/PQ) | `PV` |
| `Vset` | PF V set (V, 0=E0) | 0 |
| `Qmax` | PF Q max (kvar, 0/0=none) | 0 |
| `Qmin` | PF Q min (kvar, 0/0=none) | 0 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- SMIB freq lock + Pe=Pm0; damping sweep (zeta monotonic, wn self-consistent); two-machine load-sharing; AVR fixed point + governor lag (reference: analytical / self-consistency; tolerance: 0.001 Hz / 2%; 1.5%)
<!-- END generated:syncgen -->

## `gfm`: grid-forming inverter

An averaged-model voltage-source inverter: an EMF behind the filter `Rf`, `Lf`.
In `mode = 0` it is a **grid-forming droop** controller (frequency droops with
P by `mp`, voltage with Q by `mq`), so it can hold up an island on its own. In
`mode = 1` it is **grid-following**: PI trims (`kiP`, `kiQ`) steer it onto the
P and Q setpoints `P0`, `Q0`. An optional DC port (terminal 2) draws the AC
power from a DC bus, limited by `Idcmax`, and an optional AC current limiter
(`Iacmax`) backs off the EMF during faults.

**Terminals.** Three. Terminals 0 and 1 are the AC pair (ground terminal 0,
connect terminal 1 to the AC bus). Terminal 2 (bottom centre) is DC+, with the
DC return through ground; leave it unwired for an ideal DC supply.

**Typical use.** The inverter of a UPS ([central_ups](example-central_ups.md)),
a battery or PV plant forming or following a microgrid
([showcase](example-showcase.md)), and on a phase tap a single-phase rooftop
inverter ([single_phase_gfm_lateral](example-single_phase_gfm_lateral.md)).

**Limitations.** The current limiter is an outer loop of about 10 ms, so the
first one or two cycles of a fault pass unlimited, and it is **off by default**
(`Iacmax = 0`): opt in for fault studies. Grid-following mode has no explicit
PLL and assumes a mostly inductive tie. The AC limiter is 3-phase only. The DC port is
a one-way link: the inverter draws its power from the DC bus, but a bus that collapses
does not lower its AC voltage, so watch the DC voltage yourself. At
transmission scale prefer `gfl`, which avoids the `Lf`-C resonance.

<!-- BEGIN generated:gfm -->
| | |
|---|---|
| Library label | GFM Inv |
| Type key (JSON, CLI, MCP) | `gfm` |
| Terminals | 3 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `mode` | mode (0=GFM droop,1=GFL) | 0 |
| `E0` | E0 (V rms) | 277 |
| `f0` | f0 (Hz) | 60 |
| `mp` | P droop/gain (Hz/kW) | 0.05 |
| `mq` | Q droop/gain (V/kvar) | 0.5 |
| `P0` | P set (kW) | 0 |
| `Q0` | Q set (kvar) | 0 |
| `kiP` | GFL ki P (Hz/kW/s) | 0.05 |
| `kiQ` | GFL ki Q (V/kvar/s) | 2 |
| `Rf` | Rf (Ω) | 0.1 |
| `Lf` | Lf (mH) | 1 |
| `Tf` | meas filter (ms) | 20 |
| `Idcmax` | I dc max (A) | 100 |
| `Iacmax` | I ac max (A rms/ph, 0=off) | 0 |
| `pfType` | PF bus (slack/PV/PQ) | `PV` |
| `Vset` | PF V set (V, 0=E0) | 0 |
| `Qmax` | PF Q max (kvar, 0/0=none) | 0 |
| `Qmin` | PF Q min (kvar, 0/0=none) | 0 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- (1-ph): phase-A lateral == 1-ph mode (machine eps) delivering its GFL P0/Q0; islanded droop f/P fixed point with ~0 phantom Q into R; reactive power vs independent phasor solve; DC-port lossless balance; Iacmax refused single-phase (reference: independent-solver / analytical; tolerance: eps; f<0.02 Hz, P<2%, Q~1%)
- island droop fixed point; AC current limiter (island + grid-tied); DC port; GFL P/Q (reference: analytical; tolerance: 2% / 0.1 Hz; limiter 3/10/5%; 5%)
<!-- END generated:gfm -->

## `gfl`: transmission-grade GFL solar inverter

A grid-following plant modelled as a pure **current-source** primitive with an
explicit synchronous-reference-frame PLL, sized in kVA and per unit like a
transmission interconnection. It enforces a per-plant current limit (`Imax`,
pu), a hard voltage floor (`Vfloor`) and an optional converter-voltage ceiling
(`Emax` through `Xt`). It also takes part in the power flow as a PV or PQ bus.

**Terminals.** Two AC terminals; a Norton current injection between them.

**Typical use.** Large inverter-based plants on a transmission network, weak-grid
studies, and fault ride-through screening where the current limit matters.

**It does not ground a node.** Like every current-source block it is stamped
with zero conductance, so a bus with only a `gfl` on it floats. Give the bus a
shunt, a line with charging, or a grounded transformer winding.

**Limitations.** Generic textbook averaged model: no vendor low-voltage
ride-through logic, no synthetic inertia. The current limit acts over about
10 ms, not sub-cycle. 3-phase only.

<!-- BEGIN generated:gfl -->
| | |
|---|---|
| Library label | GFL Solar |
| Type key (JSON, CLI, MCP) | `gfl` |
| Terminals | 2 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Sbase` | S rated (kVA, 3ph) | 250000 |
| `Vrated` | V rated (V rms) | 400000 |
| `P0` | P set (kW) | 0 |
| `Q0` | Q set (kvar) | 0 |
| `Imax` | I limit (pu of rated) | 1.2 |
| `Vfloor` | V floor (pu, off=0) | 0.5 |
| `Xt` | Xt leakage (pu) | 0.1 |
| `Emax` | E ceiling (pu, 0=off) | 0 |
| `f0` | f0 (Hz) | 60 |
| `KpPLL` | PLL kp (1/s) | 30 |
| `KiPLL` | PLL ki (1/s^2) | 900 |
| `pfType` | PF bus (slack/PV/PQ) | `PV` |
| `Vset` | PF V set (V, 0=Vrated) | 0 |
| `Qmax` | PF Q max (kvar, 0/0=none) | 0 |
| `Qmin` | PF Q min (kvar, 0/0=none) | 0 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- P/Q setpoint at unity, leading and lagging PF; current limit at 1.2x through a fault and recovery; voltage-floor ride-through with no I=P/V runaway; weak-bus stability at SCR~3; PLL tracks a network off f0 (reference: analytical / self-consistency; tolerance: P/Q <5%; limiter <10%; f <0.1 Hz)
<!-- END generated:gfl -->

## `wt4`: Type 4 wind turbine

A full-converter wind turbine as a quasi-steady-state current injection. Output
follows a cubic power curve in wind speed `vw` up to `Prated` at `vrated`, with a
single optional gust step to `vw2` at `tgust`. Reactive dispatch `Q0`, a
converter current limit `Imax` and undervoltage lockout `vmin` complete it.

**Terminals.** Two AC terminals, shunt injection with ground return.

**Typical use.** Adding a wind plant to a feeder or a transmission bus and
watching how a gust or a fault moves power and voltage.

**Limitations.** No turbine, pitch or drive-train inertia (power follows wind
within one cycle), one gust step only, 3-phase only, and it does not ground its
node. It is not represented in the power flow.

<!-- BEGIN generated:wt4 -->
| | |
|---|---|
| Library label | Wind T4 |
| Type key (JSON, CLI, MCP) | `wt4` |
| Terminals | 2 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Prated` | P rated (kW) | 100 |
| `vrated` | v rated (m/s) | 12 |
| `vw` | wind (m/s) | 10 |
| `vw2` | gust wind (m/s) | 0 |
| `tgust` | t gust (ms, -1=off) | -1 |
| `Q0` | Q dispatch (kvar) | 0 |
| `Imax` | I max (A rms/ph) | 150 |
| `vmin` | UVLO (V rms) | 50 |
| `f0` | f0 (Hz) | 60 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- cubic tracking + rating cap + gust + Q dispatch (reference: analytical; tolerance: 2%; 6% Q)
<!-- END generated:wt4 -->

## `pv`: PV array with MPPT

A photovoltaic array with an embedded DC/DC stage running perturb-and-observe
maximum power point tracking. The I-V curve is a single-exponential fit to the
datasheet points `Voc`, `Isc`, `Vmpp`, `Impp`, scaled by irradiance `G`.

**Terminals.** Two DC terminals: terminal 0 is the return, terminal 1 is DC+.

**Typical use.** Charging a battery or feeding a DC bus; pair it with `batt` or
a `pfc` holding the bus voltage.

**Limitations.** No temperature dependence, `G` is static (no cloud events),
and fixed-step P&O always hunts slightly around the maximum power point (that
is correct P&O behaviour). DC only.

<!-- BEGIN generated:pv -->
| | |
|---|---|
| Library label | PV |
| Type key (JSON, CLI, MCP) | `pv` |
| Terminals | 2 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Voc` | Voc (V, STC) | 45 |
| `Isc` | Isc (A, STC) | 10 |
| `Vmpp` | Vmpp (V, STC) | 36 |
| `Impp` | Impp (A, STC) | 9.3 |
| `G` | irradiance (W/m²) | 1000 |
| `Imax` | I max (A) | 15 |
| `Tmppt` | MPPT period (ms) | 1 |
| `dV` | MPPT step (V) | 0.5 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- I-V curve datasheet points + peak near Vmpp; MPPT convergence; irradiance scaling (reference: analytical; tolerance: 1%; 3%)
<!-- END generated:pv -->

## `batt`: battery

A battery behind a bidirectional DC/DC converter: a PI controller holds its DC
terminal at `Vref` (limited to `Imax`), a coulomb counter tracks state of charge
from `soc0` and capacity `Ah`, and when the bus sits above `Vref` it charges at
`Ichg`.

**Terminals.** Two DC terminals: the battery's converter output sits between
them; ground one.

**Typical use.** The battery on a UPS DC link that catches the bus when the
rectifier drops ([central_ups](example-central_ups.md)), or energy storage on a
DC microgrid.

**Check `Ichg` explicitly.** Saving a circuit writes every default, so a
battery that previously had no `Ichg` key gains `Ichg: 10` on re-save and may
start charging. Set the value you rely on.

**Limitations.** Coulomb counting only: no OCV-versus-SOC curve, no losses; the
terminal voltage is set by the PI, not by cell chemistry.

<!-- BEGIN generated:batt -->
| | |
|---|---|
| Library label | Batt |
| Type key (JSON, CLI, MCP) | `batt` |
| Terminals | 2 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Vref` | V ref (V) | 360 |
| `Imax` | I max (A) | 50 |
| `kp` | kp (A/V) | 2 |
| `ki` | ki (A/V·s) | 2000 |
| `Ah` | capacity (Ah) | 0.02 |
| `soc0` | SOC init (%) | 100 |
| `Ichg` | I charge (A) | 10 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- CC charge (bus, Ichg, SOC slope); depletion (SOC->0, charge balance) (reference: analytical / self-consistency; tolerance: 2%; 3%)
<!-- END generated:batt -->
