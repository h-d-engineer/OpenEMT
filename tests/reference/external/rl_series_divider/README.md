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

Time constant here is L/(Rs+R) = 0.98 ms, so the circuit settles in about 5 ms
and the comparison window has 24 clean cycles.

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

PSCAD's measured peak is **72.080158 A** against 72.0812 predicted, and
**38967.27 W** against 38967.6. The circuit is right in both tools before any
comparison is run.

## What the cross-check established

Two differences, both conventions, both now declared in the manifest.

**Current direction, 180 degrees.** PSCAD's branch ammeter and OpenEMT's `rlc`
branch current are defined in opposite senses relative to their terminal
ordering. Neither is wrong. Declared as `scale: -1`.

The comparator earned its design here: it reported `peakErr` of 3e-5 alongside
`nrmse` of 2.0. Right magnitude, wrong phase, said in one line. A max-pointwise-
error gate would have reported "144 A discrepancy on a 72 A signal" and pointed
at nothing.

**Output time base, one solver step.** EMTDC samples an output channel at the top
of its timestep loop, so a recorded value carries the previous step's solution,
while OpenEMT records the step it just solved. Measured by scanning the offset
that minimises nrmse: the minimum sits exactly on 50 us, equal to `dtUs`, and
takes nrmse from 1.90e-2 to 2.5e-3. Declared as `timeOffsetUs: -50`, and `run.js`
refuses any offset that is not a whole number of solver steps so this can never
become a fitted delay.

**Agreement after correction**, over 24 cycles:

| Metric | Result |
|---|---|
| nrmse | 8.3e-4 to 1.7e-3 across the three phases |
| Peak error | -3.3e-5, and 2.4e-9 on phase B |
| Residual event offset | 6 to 35 ns |
| Fundamental amplitude | within 0.07% |
| Fundamental phase | within 0.003 deg |

Recorded at `plotUs = dtUs = 50 us`. The first promotion used a 250 us output
step, and the linear interpolation that forced onto the comparison cost a factor
of twenty in peak error (-7.1e-4 against -3.3e-5). Record at the solution step.

**And the part worth more than the agreement:** both tools sit **0.26 degrees
from the closed form, in the same direction**. That is the trapezoidal
discretization they share at a 50 us step, showing up identically in two
independent implementations. It is the strongest single piece of evidence in this
case that they are doing the same thing.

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

`Tc = 0.05 [s]` is the ramp. There is no disable toggle; the ramp-up method
selector only chooses first-order lag (the default here) or linear. Setting the
ramp TIME to zero is what removes it.

`Phi1 = 80.0 [deg]` sits next to `Z1 = 0.1 [ohm]` and is **inert** in this
configuration. The effective impedance is 0.1 ohm resistive: 0.1 ohm at 80
degrees would predict a 72.65 A peak against the 72.0802 A measured. This is what
made the source impedance look wrong during calibration.

`Vm` is stored as `480 [kV]` while the run demonstrably behaves as 480 V
line-to-line, three orders of magnitude apart. Worth confirming in the dialog
which field is live, because a stored parameter that disagrees with the
behaviour will mislead anyone rebuilding from the recipe.

## Channels

Gated: `I3P_RLC1:A/B/C` in amps, against `rlc` block id 2 phases 0/1/2.

Recorded but not compared, with reasons in the manifest: `Vrms_Source1` and
`Theta_Source1` are constant at 1.0 and 0.0 for the whole run including during
the ramp, so they are setpoints echoed back rather than measurements;
`I3P_Source1` is identical to `I3P_RLC1` to 15 digits in a series circuit;
`P_Source1` and `Q_Source1` are terminal quantities (38967.27 W matches
3*I^2*R_load, not 3*I^2*(Rs+R)) and are left unmapped until an OpenEMT signal
with the same definition is chosen.

## Known conditions and follow-ups

**The PSCAD source is ramped.** P reaches 62% of final at 100 ms and 99.98% at
500 ms, so the EMF ramps over roughly the first 300 ms. OpenEMT's `src` applies
full EMF from t = 0. Only the steady window is comparable until the ramp is
disabled, which is the follow-up that unlocks an energization-transient window,
and that window would be a genuinely stronger check than this one.

**Trim the duration once the ramp is gone.** `reference.csv` is 2.0 MB at 1 s and
a 50 us output step. With the ramp removed the circuit settles in about 5 ms, so
100 ms of run is ample and the committed trace drops to roughly 200 KB. Do this
before the case count grows.

## Rebuilding this case by hand

The `.pscx` is in `pscad/`, but a PSCAD Free licence can be terminated without
notice, so the recipe is written out.

Three-phase voltage source: 480 V line-to-line rms, 60 Hz, phase 0, positive
sequence impedance 0.1 ohm resistive, base 1 MVA / 480 V. Series RLC branch with
R = 5 ohm, L = 0.005 H and the capacitor absent. Source neutral and branch far
end both to ground. Output Channels on the branch current (3-phase), the source
current (3-phase), and the source P, Q, Vrms and theta, all placed on a graph so
EMTDC records them. Project settings: 1 s duration, 50 us solution step, 50 us
plot step, GFortran 13.2, output method `psout`.

A schematic capture is in `pscad/schematic.png`, which is the part that survives
losing access to PSCAD.
