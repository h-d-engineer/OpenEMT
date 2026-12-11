# Loads

[Wiki home](README.md) · [Block library](blocks.md)

Blocks that draw power: the constant-power AC load, the ZIP composite load, the
induction motor and the DC constant-power load. In the **Library** drawer these
are the **Loads** group.

Parameter tables are generated from `DEFS` by `docs/wiki/gen.js`. AC voltages
(`V0`, `vmin`) follow the circuit's PH/LL voltage convention; see
[Sources](blocks-sources.md) for why that matters.

**Two traps that apply to every block on this page.**

1. **A load block does not ground a node.** `pq`, the constant-power part of
   `zip`, `cpl` and `im` are current sources stamped with zero conductance. A
   node that has only these on it has no path that fixes its voltage. Give it
   something that conducts: an `rlc` or `rlcp` shunt, a line with shunt C, or a
   grounded transformer winding.
2. **Constant power behind an impedance is positive feedback.** As the voltage
   falls the current rises, which pulls the voltage down further. Cold-started
   at transmission power levels this can diverge or sustain phantom voltages.
   For transient studies on large networks, use `zip` with constant-impedance
   weights (`az = bz = 1`) or a resistive `rlc`; keep `pq` for load flow and
   distribution-scale studies.

Contents: [AC PQ load](#pq-ac-constant-power-load) · [ZIP load](#zip-zip-composite-load) ·
[Induction motor](#im-induction-motor) · [DC CPL](#cpl-dc-constant-power-load)

## `pq`: AC constant-power load

Draws a fixed `P` and `Q` regardless of voltage, implemented as a Norton current
source whose magnitude tracks a filtered RMS voltage (filter `Tf`). The reactive
part uses a quarter-period delay at frequency `f`. Below the undervoltage lockout
`vmin` it stops drawing, so a collapsed bus does not ask for infinite current.

**Terminals.** Two; the load sits between them. Ground terminal 0.

**Typical use.** Distribution loads in load-flow and EMT studies, and every load
in an imported PSS/E case (the power flow treats it as a P+Q injection).

**Limitations.** A few percent steady-state error in delivered P and Q from the
RMS tracker's ripple, and the reactive part is exact only for a steady sinusoid
at `f`. Does not ground its node (see the traps above).

<!-- BEGIN generated:pq -->
| | |
|---|---|
| Library label | AC PQ |
| Type key (JSON, CLI, MCP) | `pq` |
| Terminals | 2 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `P` | P (kW) | 8 |
| `Q` | Q (kvar, +lag/-lead) | 3 |
| `f` | f (Hz) | 60 |
| `Tf` | meas filter (ms) | 20 |
| `vmin` | UVLO (V) | 50 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- P + Q setpoint (lag and lead) (reference: analytical; tolerance: P<5%, Q<8%)
<!-- END generated:pq -->

## `zip`: ZIP composite load

The classical polynomial load: P and Q at nominal voltage `V0`, each split into
constant-impedance (`az`, `bz`), constant-current (`ai`, `bi`) and
constant-power (`ap`, `bp`) fractions. The fractions are normalised, so they do
not need to sum to one exactly. Below `vmin` the I and P parts shed and the Z
part keeps drawing.

**Terminals.** Two, like `pq`.

**Typical use.** Realistic load voltage sensitivity in stability studies. With
`az = bz = 1` it is a pure constant-impedance load, which is the safe choice for
transient studies of imported cases (this is what
[ieee_harmonics_14bus](example-ieee_harmonics_14bus.md) uses).

**Limitations.** The constant-power part inherits `pq`'s caveats, and only the Z
part conducts in the matrix.

<!-- BEGIN generated:zip -->
| | |
|---|---|
| Library label | ZIP Load |
| Type key (JSON, CLI, MCP) | `zip` |
| Terminals | 2 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `P` | P @ V0 (kW) | 8 |
| `Q` | Q @ V0 (kvar) | 3 |
| `V0` | V0 nominal (V rms) | 277 |
| `az` | P: Z frac | 0.4 |
| `ai` | P: I frac | 0.3 |
| `ap` | P: P frac | 0.3 |
| `bz` | Q: Z frac | 0.4 |
| `bi` | Q: I frac | 0.3 |
| `bp` | Q: P frac | 0.3 |
| `f` | f (Hz) | 60 |
| `Tf` | meas filter (ms) | 20 |
| `vmin` | UVLO (V, sheds I+P parts) | 50 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- P/Q vs polynomial at V0 and 0.8*V0 (reference: analytical; tolerance: <3%)
<!-- END generated:zip -->

## `im`: induction motor

A classical single-cage, third-order induction machine: rotor EMF phasor and slip
are the dynamic states, behind stator `Rs` and transient inductance. Load torque
scales with speed to the power `kexp` (0 is constant torque, 2 is a fan or pump).
`s0 = 1` starts it from standstill (direct-on-line start), a small `s0` starts it
near its running slip. The plotted auxiliary signal is slip.

**Terminals.** Two AC terminals, current-source interface (passive convention,
so positive P means absorbing).

**Typical use.** Motor starting voltage dips, motor load recovery after a fault,
fan and pump loads in a facility model.

**Limitations.** No stator transients (inrush magnitude is right, the
point-on-wave DC offset is not), single cage, no saturation, synchronous frame
fixed at `f0`, 3-phase only, not represented in the power flow (it initialises
from `s0`, not from "Init from PF"), and it does not ground its node.

<!-- BEGIN generated:im -->
| | |
|---|---|
| Library label | Ind Motor |
| Type key (JSON, CLI, MCP) | `im` |
| Terminals | 2 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Rs` | Rs stator (Ω) | 0.45 |
| `Lls` | Lls stator leak (mH) | 4 |
| `Lm` | Lm magnetizing (mH) | 120 |
| `Rr` | Rr' rotor (Ω) | 0.6 |
| `Llr` | Llr' rotor leak (mH) | 4 |
| `H` | inertia H (s) | 0.5 |
| `Sbase` | rated S (kVA) | 15 |
| `PL` | load P @ sync (kW) | 10 |
| `kexp` | torque exp k (0=const,2=fan) | 2 |
| `s0` | slip init (1=DOL start) | 0.03 |
| `f0` | f0 (Hz) | 60 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- steady slip + stator Irms vs equivalent circuit; DOL start band (reference: analytical / self-consistency; tolerance: 2%)
<!-- END generated:im -->

## `cpl`: DC constant-power load

A DC sink that draws `P` as `I = P / V`, with an undervoltage lockout `vmin`.
Typical of a server power supply or any tightly regulated DC/DC load.

**Terminals.** Two DC terminals; ground one.

**Typical use.** IT load on a UPS DC link, DC microgrid loads
([central_ups](example-central_ups.md)).

**Limitations.** DC only. Negative incremental resistance: on a weakly
regulated bus it can destabilise the bus, which is real physics, not a solver
fault. It does not ground its node.

<!-- BEGIN generated:cpl -->
| | |
|---|---|
| Library label | DC CPL |
| Type key (JSON, CLI, MCP) | `cpl` |
| Terminals | 2 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `P` | P (kW) | 10 |
| `vmin` | UVLO (V) | 300 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- DC constant-power load: I=P/V + battery power balance (reference: analytical; tolerance: 2%)
<!-- END generated:cpl -->
