# Validation suite

This is the manifest for SPEC §5 roadmap item 9: *for each block, a canned
circuit with an analytical or reference result and a tolerance check, non-
negotiable before any client-facing use.* The runtime is `smoke_test.js`; run
it from the repo root with `node smoke_test.js`.

The suite is the project's safety net: it must pass before and after any
solver or example change (CLAUDE.md). It runs every block in a canned circuit
and checks the time-domain result against an independent reference. The
end-of-run summary prints a per-block PASS/FAIL table and exits nonzero if any
hard check fails.

## Reference types

Each check is classified by where its expected value comes from. The
distinction matters: a check is only as strong as its reference is
independent of the code under test.

- **analytical**: a closed-form phasor derived by hand (a voltage divider,
  reflected impedance, equivalent-circuit current). Independent of the
  solver's trapezoidal companion model in the sense that the math is
  elementary and does not share code, but the steady-state target and the
  solver's convergence point are the same physical fact.
- **independent-solver**: a complex nodal or two-port solve through
  [`tests/reference/phasor.js`](tests/reference/phasor.js), a self-contained
  linear-algebra helper with no dependency on `src/`. The pi-line check and
  the demo-circuit cross-check use this. The strongest class short of an
  external reference tool, because the reference is a genuinely different code
  path.
- **self-consistency**: a structural property with no single fixed target
  (zeta monotonic across a D sweep, charge balance, distinct per-pole clearing
  instants, no CDA blowup). Catches wrong implementation structure even when
  any one number happens to look plausible.
- **fixture**: an integration check against a saved schematic in
  `tests/fixtures/` or `examples/`. Catches wiring typos and cross-block
  regressions the inline tests cannot, but its "reference" is the
  hand-verified steady state of that file, not an external tool.
- **reference-tool** (a commercial or independently-developed EMT program): the
  strongest class, and the one item 9 is still open for. **First case landed
  2026-08-16** (`rlc`/`src`, see "Cross-checked against a reference tool" below);
  every other block remains unchecked against anything outside this repo.

## Scoreboard

**2 of 36 block types have been cross-checked against an independently
developed EMT program** (`src` and `rlc`, one case, 2026-08-16). For the other
34 the references are all in-house: closed-form phasors, a self-contained nodal
helper, and structural properties. That is why the README carries an AS-IS
notice, and it is the honest state of the project.

Not every block benefits equally from an external check, so the table ranks them
by **cross-check priority**: how much a commercial reference would tell you that
the current check does not already establish. The ranking is an engineering
judgement, stated so it can be argued with:

- **High** — the block's *dynamics* have no closed form, so the existing gate is
  either a structural property or a steady-state target that the solver reaches
  by construction. An external tool would genuinely test the trajectory.
- **Medium** — a closed form pins the steady state, but the transient path to it
  is unverified against anything outside this repo.
- **Low** — linear circuitry against an exact phasor, or a node identity. A
  reference tool would agree by construction; effort here buys little.

| Priority | Blocks | What an external reference would actually settle |
|---|---|---|
| **High** | `xfmr` (saturation), `mov`, `gfm`, `gfl`, `syncgen`, `im`, `brk`, `zrel`, `gtrip`, `hvdc`, `wt4`, `fdline` | Inrush and clamp trajectories, converter-control and limiter behaviour under disturbance, machine swing and start transients, arc-free current-zero clearing, relay pickup timing on a real swing, and frequency-dependent line response. These are where independent EMT programs most often disagree with each other. |
| **Medium** | `pq`, `zip`, `cpl`, `svc`, `vsw`, `relay`, `pfc`, `batt`, `dcdc`, `pv`, `xfmr3`, `xfmr3w`, `tline` | Steady state is pinned analytically; the approach path, control-loop damping, and switching instants are not. Constant-power behaviour behind an impedance (`pq`, `zip`, `cpl`) is the known-fragile corner, see the CLAUDE.md traps. |
| **Low** | `src`, `line`, `cap`, `rlc`, `rlcp`, `tap`, `fault`, `bus`, `scale`, `gnd`, `probe` | Linear or structural. Already checked against an exact phasor or a node identity, several at 1e-9 or exact. |

### Cross-checked against a reference tool

Cases live in [`verification/<TOOL>/<case-id>/`](verification/), one folder each, with the
trace, the OpenEMT circuit, a manifest and a generated report. The gate is
`node tests/reference/run.js`. The table below is GENERATED from the case manifests by
`node tests/reference/registry.js`; `build.py` parses it into the in-app verification note,
and `smoke_test.js` fails if it drifts from the manifests.

<!-- BEGIN verification-registry (generated by tests/reference/registry.js) -->

| Case | Blocks | Tool | Status | Date | Result |
|---|---|---|---|---|---|
| `rl_series_divider` | `src`, `rlc` | PSCAD 5.1 Free Edition | active | 2026-08-16 | Steady state agrees to 1e-10 once three conventions are declared. Found and fixed a real OpenEMT first-step defect (half-step energization) worth 2.3% of peak. |

<!-- END verification-registry -->

That case is a deliberate calibration, not a physics test: a linear R-L divider
with a closed-form answer, chosen so any disagreement localises to the port
rather than the solver. It found two convention differences, both now declared
rather than corrected silently (a 180 degree branch-current direction, and a
one-solver-step offset in when EMTDC samples an output channel). The finding
worth carrying forward is that after those corrections **both tools sit 0.26
degrees from the closed form in the same direction**, which is the trapezoidal
discretization they share, reproduced independently.

If you have access to PSCAD, PSS/E, PowerFactory, EMTP-RV or similar, a single
**High**-row block is the most valuable contribution available to this project.
See [CONTRIBUTING.md](CONTRIBUTING.md) for what to send; a CSV and the case file
is enough. Progress is tracked in
[issue #9](https://github.com/h-d-engineer/OpenEMT/issues/9).

## Harness

`smoke_test.js` defines a small registry (`record`, `summary`) at the top.
Each per-block tolerance gate calls `record(block, name, ok)` instead of
`process.exit(1)`, so one regression no longer masks the rest: every block
still runs and the summary shows them all. Catastrophic solver errors (the
braced `if(r.err){...process.exit(1)}` guards) still bail immediately, because
there is nothing left to validate once the solver itself has crashed and
continuing would read undefined metadata.

`soft` is reserved for future tolerance-drift checks (numerical/measurement
noise rather than wrong physics). Every current gate is **hard**, preserving
the old CI contract that any gate failure is exit 1.

## Per-block manifest

Every functional block in `DEFS` (`src/blocks.js`) has at least one check.
Tolerances are the gates actually enforced in `smoke_test.js`; "ref" is the
reference type from the list above.

| Block | Checks | Ref | Tolerance |
|---|---|---|---|
| `src` | demo \|V\| divider; open-circuit EMF = Vrms*sqrt2; frequency = f | analytical | 2%; 0.1%; 0.05 Hz |
| `line` | coupled balanced Z1=Zs-Zm; SLG phase collapse + asymmetry; pi-line 2-node nodal; pi-line + mutual-coupling rejected; pi-line on DC runs one copy (3-ph == 1-ph == divider) | analytical / independent-solver | 2%; 1% |
| `gfm` (1-ph) | phase-A lateral == 1-ph mode (machine eps) delivering its GFL P0/Q0; islanded droop f/P fixed point with ~0 phantom Q into R; reactive power vs independent phasor solve; DC-port lossless balance; Iacmax refused single-phase | independent-solver / analytical | eps; f<0.02 Hz, P<2%, Q~1% |
| `relay` (lateral) | phase-A lateral reproduces the 1-ph circuit exactly, incl. trip instant | independent-solver (mode equivalence) | exact (0.0e+0) |
| `vsw` (lateral) | phase-A lateral reproduces the 1-ph circuit exactly, incl. bank-close instant | independent-solver (mode equivalence) | exact (0.0e+0) |
| `pfc` (lateral) | single-phase AC side: P_ac = P_dc, unity pf, terminal bounded below source (catches the pre-fix +/-53 kV runaway), phase-independent | analytical | <2% (measured 0.00%); pf >0.99 (measured 1.0000) |
| `pfc` (loss of supply) | breaker opens upstream of a running block beside a capacitor: AC bus and DC link die (they used to settle at 522 V, 90 Hz and 384 V DC), then the block restarts on reclose; each lateral phase and the 3-phase path | analytical | AC <1 V, DC <5 V; after reclose AC within 6 V, DC within 2 V |
| `tap` | 1-ph lateral on each of A/B/C vs an independent complex-phasor solve (current and voltage); untapped-phase symmetry; only the tapped phase sags; lateral tracks its own source phase; phase propagates through a 1-ph transformer to its secondary; 4 error paths (bridge, spanning-model-on-lateral, PF refusal, 1-ph transparent) | independent-solver / analytical | <1% (measured 0.00%); symmetry <1e-9 (measured ~1e-15) |
| `tline` | open-end doubling at tau; matched-load pure delay; DC single copy (lumped-R divider, both modes) | analytical | <1% |
| `fdline` | Bergeron degenerate limit; 60 Hz transfer vs independent two-port | analytical / independent-solver | <3%; <2% mag, <2 deg |
| `pq` | P + Q setpoint (lag and lead) | analytical | P<5%, Q<8% |
| `zip` | P/Q vs polynomial at V0 and 0.8*V0 | analytical | <3% |
| `cap` | series-RC divider steady peak | analytical | 2% |
| `rlc` | sentinel limiting cases vs R/line/cap; full R+L+C divider; switched be/CDA half-step | analytical / self-consistency | 2%; 0.1% cross-ref |
| `rlcp` | sentinel limiting cases; full R\|\|L\|\|C; resonance peak at f0; switched half-step; R=0 floored short in series (finite + divider) | analytical / self-consistency | 2%; 0.1% cross-ref |
| `brk` | per-pole current-zero clearing; multi-op close/open/reclose | self-consistency | clears <5% of peak, distinct poles |
| `relay` | 51 timed trip vs C37.112 curve; 50 instantaneous; below-pickup hold; bad-brkId error | analytical | curve window, <2-3 cycles |
| `xfmr` | reflected-impedance secondary V; saturable core linear mag + two-slope peak; V2=0 rejected with clear error | analytical | 2%; 3% / 5% |
| `xfmr3` | Dy11 ratio+30 deg shift; Yy0; delta zero-seq block; U-wye suppression; PF | analytical / self-consistency | 1% / 1.5 deg; <2%; >50x |
| `xfmr3w` | Yy0d1 ratios/shifts; delta tertiary zero-seq sink | analytical / self-consistency | 1% / 1.5 deg; >50x |
| `gfm` | island droop fixed point; AC current limiter (island + grid-tied); DC port; GFL P/Q | analytical | 2% / 0.1 Hz; limiter 3/10/5%; 5% |
| `syncgen` | SMIB freq lock + Pe=Pm0; damping sweep (zeta monotonic, wn self-consistent); two-machine load-sharing; AVR fixed point + governor lag | analytical / self-consistency | 0.001 Hz / 2%; 1.5% |
| `im` | steady slip + stator Irms vs equivalent circuit; DOL start band | analytical / self-consistency | 2% |
| `hvdc` | scheduled transfer + link regulation + reversal | analytical | 3%; 3%; 1% |
| `wt4` | cubic tracking + rating cap + gust + Q dispatch | analytical | 2%; 6% Q |
| `pfc` (reconnection) | separate shutdown and reconnection thresholds, delay and walk-in ramp: no start on a partial recovery or a healthy spell shorter than the delay, a dip restarts both, a running block rides a sag above its own threshold, the battery fills the gap; 3-phase and each lateral phase; absent parameters run as their defaults | analytical | starts within 25 ms after the delay; ramp current within 0.1 A of Imax·t/Tramp |
| `pfc` (shutdown delay) | 20 ms sag ridden through, long sag and A-B fault stop the block 40 ms after they begin, 3-phase and lateral; AC current amplitude within the rating throughout | analytical (the settings) | stop time -2/+6 ms (3-ph), +18 ms (lateral, one-cycle window); current 3% |
| `pfc` (voltage filter) | 3-phase block behind 15% inductance with a 5% input filter: quiet with `Tff` = 5 ms, P_ac = P_dc; the unfiltered draw must ring there, or the case proves nothing | analytical | V² ripple <0.5% (measured 0.0%; unfiltered >10%); power within 1% |
| `pfc` | reverse-mode -Imax export + AC phasor + SOC drain | analytical | 1% |
| `batt` | CC charge (bus, Ichg, SOC slope); depletion (SOC->0, charge balance) | analytical / self-consistency | 2%; 3% |
| `dcdc` | CV mode (Vref, out/in power balance); CC mode (I0, V=I0*R, balance) | analytical | 2% |
| `pv` | I-V curve datasheet points + peak near Vmpp; MPPT convergence; irradiance scaling | analytical | 1%; 3% |
| `cpl` | DC constant-power load: I=P/V + battery power balance | analytical | 2% |
| `fault` (phase to phase) | AB, BC and CA through an RL source: both faulted phases and the healthy one, recovery after clearing; refused in 1-ph mode | analytical | 0.2% |
| `fault` | fault-on divider + recovery; fault-on \|V\| against an independent 2-node nodal solve that performs neither the series (Rs+Rl) nor the parallel (Rf\|\|R) hand reduction the closed form needs | analytical / independent-solver | 2%; 5%; nodal <2% vs sim, <0.1% vs closed form |
| `bus` | multi-wire junction == direct wiring; auto-monitor meta + signal == probe; single-tap anchor | analytical / self-consistency | 0.01%; 1e-9 V |
| `svc` | droop line + lift + SVC/STATCOM ceiling | analytical | 1%; 0.5% |
| `scale` | current-scaling: I_net = N*I_local (integer + non-integer N) | analytical | 1% |
| `mov` | sub-knee leakage + clamp divider (V, I) | analytical | 1%; 2% |
| `vsw` | sag closes bank at predicted V; healthy feeder holds off | analytical | 2% |
| `gfl` | P/Q setpoint at unity, leading and lagging PF; current limit at 1.2x through a fault and recovery; voltage-floor ride-through with no I=P/V runaway; weak-bus stability at SCR~3; PLL tracks a network off f0 | analytical / self-consistency | P/Q <5%; limiter <10%; f <0.1 Hz |
| `gtrip` | PLL bus-frequency accuracy at 60/61/58.5 Hz and disarmed hold; 59 definite-time trip on a solver-driven step; 81U on an exact governor-droop slope, trips above and holds below; latch holds after the bus recovers; 59 hysteresis resets past dropout; Vblk holds the 81 timers on a collapsed bus; two-plant cascade trips B from its own measurement only; reported trip cause | analytical / self-consistency | trip window 300-340 ms; <0.01 A after latch |
| `zrel` | apparent-Z accuracy; mho zone-1 trip; out-of-reach hold; start-up hold; 1-ph mode rejected with a validation error | analytical / self-consistency | zone boundary, trip vs hold |
| `zrel` (out-of-step) | classical double blinder: way-out and way-in both trip on a real slip; steady load flow with the element armed holds; a fault stepping inside the blinders is not called a swing | self-consistency | binary trip/hold |
| `gnd` | grounded node pins to 0 V | self-consistency | <1e-6 V |
| `probe` | two probes on same node agree, no loading | self-consistency | <1e-9 V |
| `powerflow` | converge + machine init at nonzero angle + flat-start swing < cold; series relay stamped (downstream bus connected); unstampable series block rejected | analytical / self-consistency | swing <30 mHz; 0.05 Hz; 0.5% |
| `solver` | demo derived P/Q/RMS + energy balance (Tellegen); dt convergence; plot-step spacing; demo independent nodal cross-check; first-step NaN guard | analytical / independent-solver | 2-3%; dt 2%; plot exact |

### Integration fixtures

Saved schematics exercised end-to-end. Their reference is the hand-verified
steady state of the file; they guard wiring typos and cross-block regressions.

| Fixture | File | What it guards |
|---|---|---|
| `fixture:showcase` | `examples/showcase.json` | every AC block in one circuit + pivoting-LU regression |
| `fixture:dcbus` | `tests/fixtures/dcbus.json` | PFC hold, battery catch, CPL, PFC current limit |
| `fixture:hybrid` | `tests/fixtures/hybrid.json` | AC/DC bridge: breaker trip to UV shutdown to battery catch |
| `fixture:bess_soc` | `tests/fixtures/bess_soc.json` | charge then discharge ride-through |
| `fixture:grid_export` | `tests/fixtures/grid_export.json` | named DC bus + reverse PFC grid export |
| `fixture:gfm_bess` | `tests/fixtures/gfm_bess.json` | GFM GFL DC port + named bus + SOC |
| `fixture:dcdc_charger` | `tests/fixtures/dcdc_charger.json` | DC/DC CC onto PFC-held 380 V bus |
| `fixture:pv_mppt` | `tests/fixtures/pv_mppt.json` | PV under cloud charges battery |
| `fixture:pq_piline` | `tests/fixtures/pq_piline.json` | PI line into PQ load sag |
| `fixture:central_ups` | `examples/central_ups.json` | UPS trip blackout + 360 V battery catch + IT ride-through |
| `fixture:central_ups_sag` | `examples/central_ups_sag.json` | sag ~24% retained + DC handoff + IT >95% (case-study numbers) |
| `fixture:datacenter_simple` | `examples/datacenter_simple.json` | 230 kV, 480 V and ITE voltages before, during and after the fault within 0.5% of an independent phasor solve; all four contactors trip on undervoltage; DC links hold 384 V, then discharge; over a sweep of sag depths, no DC link survives behind an open contactor |
| `fixture:datacenter_central` | `examples/datacenter_central.json` | voltages at three buses before, during and after the fault and at the end within 0.8% of an independent phasor solve; end state against the meters printed in report figure 52 (PCC voltage 2%, 480 V 3%, MW 4%, Mvar 13%); UPS returns after the published 5 s wait on the published 12.5 s ramp; server voltage 0.99 to 1.005 pu throughout |
| `fixture:datacenter_mixed` | `examples/datacenter_mixed.json` | voltages at five buses, per phase, before, during and after a phase-to-phase fault within 0.5% of an independent three-phase phasor solve; power of blocks A, B and C at nine instants before and after the fault within 8, 15 and 26 MW of PNNL's published PSCAD curves (digitized from report figure 59); exactly one of block C's three rectifiers stops |
| `fixture:datacenter_distributed` | `examples/datacenter_distributed.json` | 230 kV, 480 V and ITE voltages before and after the fault, and 230 kV during it, within 0.5% of an independent phasor solve; the three cooling and support contactors trip on undervoltage; DC links stay above 80% and return to 384 V; the batteries carry the full load during the fault and nothing before or at the end; each rectifier waits out its delay and follows its ramp within 0.5% |
| `fixture:iberian_cascade` | `examples/iberian_cascade.json` | regression only, no outside reference: 19 plant and tie breakers open within 3 ms of the recorded instants, each generator trip relay operates on its recorded element, ten Iberian buses end below 0.01 pu with France at nominal |

| `example:power-flow` | every file in `examples/` | a case saved with Init from PF on must actually solve; every energized bus label reads 0.85 to 1.15 pu (catches a wrong voltage base) |
| `example:ieee39bus` | `examples/ieee39bus.json` | 147-block system: PF converges, all 39 buses inside 0.9 to 1.1 pu, all 10 machines on nominal after an undisturbed PF-initialized run |
| `example:radial_feeder` | `examples/radial_feeder.json` | selectivity: the tripped lateral drops to ~0 V, the other two stay within 10% of pre-trip |
| `example:single_phase_lateral` | `examples/single_phase_lateral.json` | PF refuses the tap (documented behaviour); only the tapped phase sags; a lateral fault collapses the 240 V service while A and C ride through |
| `example:single_phase_gfm_lateral` | `examples/single_phase_gfm_lateral.json` | single-phase inverter is present on phase B only and its PI converges onto the 4 kW setpoint within 2% |

The last four are **integration guards, not analytical checks**: they assert
the one behaviour each example is shipped to demonstrate, so that a solver or
example change cannot silently break the storefront. They deliberately do not
gate on incidental decimals. The `single_phase_gfm_lateral` per-phase current
unbalance is a case in point: it is real but is a ~0.03% effect, so it is
printed rather than gated, because writing this guard showed that the sign of
that ordering depends on where the RMS window falls.

Every RMS window in these four is an **integer number of cycles**. This is not
a stylistic preference: a 2.7-cycle window on `single_phase_lateral` reported
the tapped phase as the highest of the three and changed which phase looked
sagged from one window to the next, which is exactly the failure mode the
integer-cycle rule exists to prevent.

The remaining large `examples/` (ieee9bus, syncgen_droop) are covered by their
own entries above; the two PSS/E load-flow imports are checked against their
source cases' own bus voltages rather than against an analytical reference.

## Tolerance rationale

Tolerances fall into three bands, and the band a check is in is the review
signal for any future loosening:

- **Sub-1% / exact (0.00%, 0.01%, 1e-9 V)**: linear circuitry against an exact
  phasor or a node-identity property. Anything above sub-1% here is a real
  regression, not numerical noise.
- **A few percent (1 to 5%)**: checks that extract a phasor from a settling
  time-domain waveform or depend on an RMS/quarter-cycle measurement window.
  The slack is measurement, not physics. Q tolerances (pq 8%, wt4 6%) are
  wider because the quarter-cycle shift leaks a little real power into the
  reactive estimate when P >> Q.
- **10%+ / structural (relay curve window, gfm limiter 10%, >50x suppression)**:
  either a control-loop convergence target with deliberate design headroom
  (the GFM limiter holds ~2% high by design, SPEC §2) or a binary structural
  property (suppression ratio, distinct poles). These should not be tightened
  without re-reading the SPEC §2 derivation they encode.

## Remaining work

The **reference-tool** class now has one case (`src` and `rlc`) and needs the
High row before item 9 can be struck from SPEC §5. The infrastructure is no
longer the obstacle: the reader, comparator, promotion script and gate are in
`tests/reference/`, and a new case is a manifest plus a PSCAD build. What is left
is authoring cases, which is manual GUI work because PSCAD Free has no Python
API. The scoreboard above ranks where it would matter most; the three sharpest
cases are the
saturable-transformer inrush transient, the MOV clamp dynamics, and the GFM
limiter's EMF-backoff trajectory, because for each of those no closed form
exists and the current analytical check is the same steady-state fact the
solver converges to.

**How to contribute one.** Pick a block from the High row, build the equivalent
case in your tool, and send the waveform CSV plus enough of the case to
reproduce it. It does not need to be exhaustive: one disturbance, one trace,
and the parameters is a real result. Open an issue using the
*Block validation report* template. A cross-check that **disagrees** with
OpenEMT is more valuable than one that agrees, and will be published either
way: the point of this file is to be accurate about what is known, not
flattering.

The independent-solver helper (`tests/reference/phasor.js`) currently backs
three checks (pi-line, demo cross-check, and the fault-on divider). Pointing
more multi-node checks at it, alongside their hand-rolled closed forms, is
incremental hardening, not a gap.

The `fault` case shows what the extra reference buys, and is the pattern to
copy. Its closed form needs two hand reductions to collapse the circuit to one
equation; the nodal solve keeps the source resistance, line, load and fault as
four separate branches and does neither. Deliberately breaking only the
parallel reduction sends the closed form to 366.72 V while the nodal reference
stays at 17.17 V and still matches the simulation to 0.00%, so the failure is
localised to the algebra rather than the solver. A single reference cannot make
that distinction: when sim and closed form disagree, it cannot say which is
wrong.