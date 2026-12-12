# Lines

[Wiki home](README.md) · [Block library](blocks.md)

Three line models, from cheapest to most detailed: the lumped RL / PI line, the
Bergeron traveling-wave line and the frequency-dependent line. In the
**Library** drawer they are the first three items of the **Passive** group.

Parameter tables are generated from `DEFS` by `docs/wiki/gen.js`.

**Which one to use.** For a feeder or anything electrically short compared with
the time scale you care about, use `line`. Switch to `tline` when travel time
matters (switching surges, lightning, reflections on a long circuit) and your
time step is smaller than the travel time. Use `fdline` only when you need
frequency-dependent attenuation of a wavefront, and read its limitations first.

Contents: [Line](#line-rl-or-pi-line) · [TW line](#tline-bergeron-traveling-wave-line) ·
[FD line](#fdline-frequency-dependent-line)

## `line`: RL or PI line

A series R and L, integrated with the trapezoidal rule. Three options build on
it:

- **Mutual coupling** (`Rm`, `Lm`): the three phases become a coupled branch with
  self impedance `R + jωL` and mutual `Rm + jωLm`, so the positive-sequence
  impedance is `Zs − Zm`. Needed for any unbalanced study: without at least one
  coupled line (or a phase tap), phases are independent and a single-line-to-ground
  fault on one phase cannot disturb the others.
- **Shunt capacitance** (`C`): a nominal PI equivalent with `C/2` at each end. Not
  combinable with mutual coupling in this version.
- **Ratings and length** (`RATE1` to `RATE3`, `LEN`, `metre`): carried over from
  PSS/E imports as metadata; the solver does not enforce them.

**Terminals.** Two, series element. On a DC circuit it runs as one copy.

**Typical use.** Every feeder, cable and transmission line where travel time can
be ignored. The workhorse of every example.

**Limitations.** The PI line's shunt charging currents are not exposed as a
separate signal, and PI plus mutual coupling is refused with a clear error.

<!-- BEGIN generated:line -->
| | |
|---|---|
| Library label | Line |
| Type key (JSON, CLI, MCP) | `line` |
| Terminals | 2 |
| Cross-check priority | Low: linear or structural, already checked against an exact phasor or node identity |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `R` | R (Ω) | 0.3 |
| `L` | L (mH) | 2 |
| `Rm` | R mutual (Ω) | 0 |
| `Lm` | L mutual (mH) | 0 |
| `C` | C total (µF, π-split) | 0 |
| `RATE1` | rating 1 (MVA, 0=none) | 0 |
| `RATE2` | rating 2 (MVA, 0=none) | 0 |
| `RATE3` | rating 3 (MVA, 0=none) | 0 |
| `LEN` | length (user units, 0=none) | 0 |
| `metre` | metered end (1=from,2=to,0=none) | 0 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- coupled balanced Z1=Zs-Zm; SLG phase collapse + asymmetry; pi-line 2-node nodal; pi-line + mutual-coupling rejected; pi-line on DC runs one copy (3-ph == 1-ph == divider) (reference: analytical / independent-solver; tolerance: 2%; 1%)
<!-- END generated:line -->

## `tline`: Bergeron traveling-wave line

A lossless distributed line with surge impedance `Z` and travel time `tau`, with
the total resistance `R` lumped (half at each end). Waves leave one end and arrive
at the other `tau` later, so reflections and open-end voltage doubling appear
naturally.

**Terminals.** Two, series element. Requires `tau` at least one time step
(`tau ≥ dt`); otherwise the run is refused.

**Typical use.** Switching surges and energisation of long lines, reflections at
an open end, surge arrester coordination with `mov`.

**Limitations.** Balanced per phase (no coupled modal Bergeron), no frequency
dependence. Not allowed on a single-phase lateral, and the power flow refuses a
circuit containing it, with a clear error, because leaving it out would
disconnect the network.

<!-- BEGIN generated:tline -->
| | |
|---|---|
| Library label | TW Line |
| Type key (JSON, CLI, MCP) | `tline` |
| Terminals | 2 |
| Cross-check priority | Medium: the steady state is pinned analytically, the transient path is not |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Z` | surge Z (Ω) | 300 |
| `tau` | travel time (µs) | 100 |
| `R` | R total (Ω, lumped) | 0 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- open-end doubling at tau; matched-load pure delay; DC single copy (lumped-R divider, both modes) (reference: analytical; tolerance: <1%)
<!-- END generated:tline -->

## `fdline`: frequency-dependent line

A JMarti-class line: the characteristic impedance is a one-pole rational fit
between a high-frequency value `Zh` and a low-frequency value `Zlf` (pole `fz`),
and propagation is a delayed one-pole filter with DC gain `att` and pole `fh`,
evaluated by recursive convolution.

**Terminals.** Two, series element. `tau ≥ dt` as for `tline`.

**Typical use.** Seeing how a wavefront is attenuated and rounded off over a
long line, as a qualitative step beyond `tline`.

**Limitations.** A first-order fit (real JMarti fits use 5 to 15 poles): trust
the fundamental and the first wavefront, treat higher-frequency detail as
qualitative. The power flow refuses it, as for `tline`.

<!-- BEGIN generated:fdline -->
| | |
|---|---|
| Library label | FD Line |
| Type key (JSON, CLI, MCP) | `fdline` |
| Terminals | 2 |
| Cross-check priority | High: the dynamics have no closed form, so an external reference would genuinely test the trajectory |
| Reference-tool cross-check | not yet |

| Parameter | Shown in the panel as | Default |
|---|---|---|
| `Zh` | Zc high-f (Ω) | 250 |
| `Zlf` | Zc low-f (Ω) | 320 |
| `fz` | Zc pole (Hz) | 100 |
| `att` | H dc gain (att) | 0.95 |
| `fh` | H pole (Hz) | 2000 |
| `tau` | travel time (µs) | 100 |

**What the test suite checks** (from [VALIDATION.md](../../VALIDATION.md#per-block-manifest)):

- Bergeron degenerate limit; 60 Hz transfer vs independent two-port (reference: analytical / independent-solver; tolerance: <3%; <2% mag, <2 deg)
<!-- END generated:fdline -->
