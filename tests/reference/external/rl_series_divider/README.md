# rl_series_divider

**The first cross-check of OpenEMT against an independently developed EMT
program.** A three-phase 480 V line-to-line source, 0.1 ohm resistive internal
impedance, feeding a series R-L branch to ground: R = 5 ohm, L = 5 mH, 60 Hz.

## Why this circuit

Its job is to prove the translation recipe, not the physics. Voltage convention,
phase order, channel units, sign conventions and time base are all in play the
first time two tools are pointed at the same circuit, and every one of them
produces a wrong answer with no other symptom. A case with a closed-form answer
localises any disagreement to the port.

That is why this is not the first case that was built. The original attempt was a
series R-L-C with R = 1 ohm, L = 1 H, C = 1 uF, which is a Q = 1000 resonator
ringing at 159 Hz with a 2 s decay against a 0.5 s run: nearly an open circuit at
60 Hz drawing 0.12 A, never reaching steady state, and maximally sensitive to
exactly the initial-condition and switching differences a calibration case must
not depend on. It is kept as `rlc_series_hiQ_resonance` for later, where that
sensitivity becomes the point.

Time constant here is L/(Rs+R) = 0.98 ms, so the circuit settles in about 5 ms.
The run is 100 ms with the source ramp removed, which gives a real energization
transient at the start and five whole cycles of settled steady state at the end.

## Closed form

Independent of both tools, hand-derived.

| Quantity | Value |
|---|---|
| Phase voltage | 480/sqrt(3) = 277.128 V rms |
| X_L at 60 Hz | 1.88496 ohm |
| Z total | 5.1 + j1.88496, magnitude 5.43718 ohm |
| Current | 50.9690 A rms, 72.0812 A peak |
| Current lag | 20.284 deg |
| Load P, Q | 38967.6 W, 14690.5 var |

PSCAD reproduces this to about 1e-5 relative before any comparison is run, so the
circuit is right in both tools independently.

## What the cross-check established

Three differences, all conventions, all now declared in the manifest.

**Units, a factor of 1000, and this one nearly escaped.** The source magnitude is
entered in kV, so PSCAD records currents in kA and power in MW. The first version
of this case had `Vm = 480 [kV]`, a genuine thousandfold modelling error, and it
was completely invisible: a 480 kV source draws 72.08 kA exactly where a 480 V
source draws 72.08 A, so every recorded NUMBER matched the 480 V closed form
while the model was three orders of magnitude wrong. No ratio-based comparison
can see that. What catches it is comparing against an absolute closed form in
declared SI units, which is what the channel `scale` fields now do. The lesson
generalises to every case that follows: **declare units and check against an
absolute reference, because agreement on ratios is not agreement.**

**Current direction, 180 degrees.** PSCAD's branch ammeter and OpenEMT's `rlc`
branch current are defined in opposite senses relative to their terminal
ordering. Neither is wrong. Declared as `scale: -1`.

The comparator earned its design here: it reported `peakErr` of 3e-5 alongside
`nrmse` of 2.0. Right magnitude, wrong phase, said in one line. A max-pointwise-
error gate would have reported "144 A discrepancy on a 72 A signal" and pointed
at nothing.

**Output time base, one solver step.** PSCAD records t = 0 as the pre-solve
initial condition, all three phases exactly zero, while OpenEMT's first sample is
post-solve. Confirmed rather than assumed: six independent offset scans (three
phases, two windows) all land on exactly -50 us, equal to `dtUs`. Declared as
`timeOffsetUs: -50`, and `run.js` refuses any offset that is not a whole number
of solver steps so this can never become a fitted delay.

**Agreement after correction.** Both tools recording at `plotUs = dtUs = 50 us`,
with a 100 ms run and no source ramp:

| Window | Phase A | Phases B and C |
|---|---|---|
| energize (first cycle) | nrmse 7.2e-15 | nrmse 1.4e-2 (see below) |
| settled (5 tau onward) | nrmse 8.2e-15 | nrmse 1.1e-4 |
| steady (last 5 cycles) | nrmse 6.4e-14 | nrmse 2.5e-10 |

Phase A agrees to machine precision everywhere. All three agree to 1e-10 or
better in steady state, with the residual event offset under 1e-10 us.

Both output steps must match. An earlier pass had the reference at 50 us while
`case.json` still emitted at 250 us, so the comparator was interpolating OpenEMT
across a transient whose time constant is 0.98 ms. That alone accounted for a
factor of 1e11 in the steady-state agreement.

**And the part worth more than the agreement:** both tools sit **0.26 degrees
from the closed form, in the same direction**. That is the trapezoidal
discretization they share at a 50 us step, showing up identically in two
independent implementations. It is the strongest single piece of evidence in this
case that they are doing the same thing.

## The one real disagreement

After every convention is declared, one difference survives, and it is worth
more than any of the agreements.

Phases B and C differ by **3.6 A at t = 0**, about 5% of the 72.08 A peak,
decaying with **0.98 ms**: the circuit's own L/R time constant. It is 0.025 A by
5 ms and unmeasurable by 10 ms.

The signature identifies it. The difference is equal and opposite in B and C and
exactly zero in A, which means it scales with the EMF at t = 0: zero for phase A,
-339.4 V and +339.4 V for B and C. Phase A agrees to 7e-15 across the same
window.

It is **not** a timing artifact, and that was worth checking carefully. The
steady window and phase A both pick -50 us exactly, one solver step, and reach
1e-10 to 1e-15 there. But the energize window on phase B best-fits **-32.5 us**,
a non-integer fraction of a step, and even at its optimum only improves from
1.44e-2 to 1.21e-2. A genuine time-base difference would be an integer step and
would apply to all three phases equally.

The cause is the first step. PSCAD records t = 0 as the pre-solve initial
condition, all three phases exactly zero, while OpenEMT's first sample is
post-solve. That accounts for the one-step offset. What remains is how each tool
takes the first trapezoidal step when the source EMF is already nonzero at t = 0,
which sets the DC offset the transient then decays from.

**Resolved by going to truth rather than to the other tool.** A series R-L
energized at t = 0 has an exact closed form, so both tools can be scored against
it. At t = 50 us on phase B:

| | Current |
|---|---|
| Exact | -3.3270 A |
| Textbook trapezoidal first step | -3.3274 A |
| **OpenEMT** | **-1.6549 A** (error +1.672) |
| **PSCAD** | **-5.2559 A** (error -1.929) |

**Neither tool is right. They bracket the exact answer**, and their errors sum to
the 3.601 A gap measured between them. Phase A is off by only 0.036 A in both,
identically, because its EMF at t = 0 is zero.

OpenEMT's value is reproduced to 0.01% by `k*v0/d` with `k = dt/2L` and
`d = 1 + dt*R/2L`: the trapezoidal step using only the OLD source sample and
omitting the new one. The code agrees. The `rlc` element is constructed with
`v: 0, i: 0`, so its history term is zero on the first step, but at t = 0 the
branch *current* is zero while the branch *voltage* is not, and the trapezoidal
history needs `G*v0`. Initialising the previous branch voltage to zero is wrong
whenever the source EMF is nonzero at t = 0, and the error then scales with that
EMF, which is exactly the observed signature.

Because the textbook first step matches the exact solution to 0.0004 A, this is a
defect and not a limit of the method.

Impact is 2.3% of peak on the first step only, decaying with the circuit time
constant and gone within 5 tau. It does not touch steady-state work. It does
touch energization, inrush, and anything whose answer lives in the first few
milliseconds, which is most of the High row in `VALIDATION.md`. Fixing it means
initialising passive-element history from the branch voltage at t = 0, which
changes the first step of every case and belongs on its own branch.

`VALIDATION.md` predicts that independent EMT programs disagree most on
trajectories rather than fixed points. This is that prediction coming true on the
first case, in the smallest circuit anyone would build.

## One suspicion raised and resolved

Before the time-base offset was found, the raw phase disagreed with the closed
form by 1.3 degrees, which looked like the PSCAD source impedance not being the
documented 0.1 ohm resistive. It was not. The whole 1.3 degrees was the recording
offset, and after correcting it the source parameterization is confirmed correct.
Recorded here because the suspicion was reasonable and someone will have it
again.

## Source component, read from the .pscx

Three parameters are worth knowing before rebuilding this case, because two of
them are misleading.

`Tc = 0 [s]`, the ramp, now removed. There is no disable toggle: the ramp-up
method selector only chooses first-order lag or linear, and it is the ramp TIME
that has to go to zero. With the original 0.05 s the source needed roughly 300 ms
to reach full output and no energization comparison was possible.

`Phi1 = 80.0 [deg]` sits next to `Z1 = 0.1 [ohm]` and is **inert** in this
configuration. The effective impedance is 0.1 ohm resistive: 0.1 ohm at 80
degrees would predict a 72.65 A peak against the 72.0802 A measured. This is what
made the source impedance look wrong during calibration.

`Vm = 0.480 [kV]`. PSCAD reads this field in kV, which is the origin of the kA
and MW recording units above. Entering `480` here is a thousandfold error that
produces numerically identical traces, so it is worth a second look every time.

## Channels

Gated: `I3P_RLC1:A/B/C` in amps, against `rlc` block id 2 phases 0/1/2.

Recorded but not compared, with reasons in the manifest: `Vrms_Source1` and
`Theta_Source1` are constant at 1.0 and 0.0 for the whole run, so they are
setpoints echoed back rather than measurements;
`I3P_Source1` is identical to `I3P_RLC1` to 15 digits in a series circuit;
`P_Source1` and `Q_Source1` are terminal quantities (38967.27 W matches
3*I^2*R_load, not 3*I^2*(Rs+R)) and are left unmapped until an OpenEMT signal
with the same definition is chosen.

## Known conditions and follow-ups

**Resolve the first-step difference** against the analytical energization
solution for an R-L circuit closed at a known EMF phase. That decides which tool
is right rather than only how far apart they are, and it is the natural next
piece of work on this case.

**Map P and Q.** Both are recorded and both match the closed form on the PSCAD
side; they are unmapped only because an OpenEMT signal with the same terminal
definition has not been chosen yet.

## Rebuilding this case by hand

The `.pscx` is in `pscad/`, but a PSCAD Free licence can be terminated without
notice, so the recipe is written out.

Three-phase voltage source: 480 V line-to-line rms, 60 Hz, phase 0, positive
sequence impedance 0.1 ohm resistive, base 1 MVA / 480 V. Series RLC branch with
R = 5 ohm, L = 0.005 H and the capacitor absent. Source neutral and branch far
end both to ground. Output Channels on the branch current (3-phase), the source
current (3-phase), and the source P, Q, Vrms and theta, all placed on a graph so
EMTDC records them. Set the source ramp time `Tc` to 0. Project settings: 100 ms
duration, 50 us solution step, 50 us plot step, GFortran 13.2, output method
`psout`. The OpenEMT case must use the same duration and plot step.

A schematic capture is in `pscad/schematic.png`, which is the part that survives
losing access to PSCAD.
