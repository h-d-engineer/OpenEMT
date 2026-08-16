# PSCAD / EMTDC conventions

Everything on this page is a property of **PSCAD, not of any one case**. All of
it was discovered the hard way while building `rl_series_divider`, and each item
cost real time or nearly shipped a wrong result. Read it before building a case;
that is what this file is for.

Start with [`../README.md`](../README.md) for the workflow and what to submit.

## The five that bite

### 1. Units follow the magnitude you type, and the error is invisible

PSCAD records in whatever family your entered magnitude implies. Enter the source
in **kV** and you get currents in **kA** and power in **MW**.

This nearly shipped a thousandfold modelling error. An early version of case one
had `Vm = 480 [kV]` intending 480 V. A 480 kV source draws 72.08 kA exactly where
a 480 V source draws 72.08 A, so **every recorded number matched the 480 V closed
form** while the model was three orders of magnitude wrong. No comparison against
the other tool can see this, because the ratio is right.

The only thing that catches it is an absolute closed form in SI units. Declare
`scale` per channel; `scaffold.js` detects a kV source and pre-fills it.

### 2. A signal is not recorded unless an Output Channel is on a graph

Enabling a monitoring output on a component creates the signal. It does **not**
record it. A run with no output channels compiles, links, runs and writes a
channel-description file with an empty list, so it looks like success.

`pscad_out.js` detects this and says so.

### 3. Output lags the solve by one time step

PSCAD records t = 0 as the **pre-solve initial condition**, all states exactly
zero, while OpenEMT's first sample is post-solve. Confirmed rather than assumed:
six independent offset scans (three phases, two windows) all landed on exactly
one `dtUs`.

Declare it as `reference.timeOffsetUs = -dtUs`. `run.js` refuses any value that
is not a whole number of solver steps, so this corrects a recording convention
and can never become a fitted delay.

### 4. Branch current direction is opposite to ours

A two-terminal ammeter's positive sense is defined by terminal ordering, and the
two tools choose opposite senses. Neither is wrong. Declare `scale: -1` (combined
with the unit factor, so a kA current channel is typically `-1000`).

The comparator reports this cleanly as `peakErr` near zero alongside `nrmse` near
2.0: right magnitude, wrong phase.

### 5. Sources ramp by default

`master:source3` carries `Tc`, a startup ramp, default **0.05 s**. There is no
disable toggle: the ramp-up method selector only chooses first-order lag or
linear, and it is the ramp **time** that must go to zero.

With the default, the source needs roughly 300 ms to reach full output and no
energization comparison is possible at all. Set `Tc = 0` unless the case is
deliberately about the ramp.

## Component gotchas seen so far

| Parameter | Trap |
|---|---|
| `source3.Phi1` | Sits next to `Z1` and is **inert** unless the impedance type selects it. `Z1 = 0.1 [ohm]` with `Phi1 = 80 [deg]` behaved as 0.1 ohm purely resistive. This is what made the source impedance look wrong during calibration. |
| `source3.Vrms`, `source3.Theta` output | Constant for the whole run, including during a ramp. They are **setpoints echoed back**, not measurements. Do not compare them. |
| `source3.P`, `.Q` output | **Terminal** power, not EMF power: it matched `3*I^2*R_load`, not `3*I^2*(Rs+R)`. |
| `var_impedance` | Stores `R`, `L`, `C` as bare numbers with no unit brackets, and `ER`/`EL`/`EC` enable flags. A parameter extractor filtering on units alone drops the entire load. |
| Channel `dim` | A three-phase output channel is ONE entry with `dim="3"` spanning three consecutive columns, so the index sequence jumps (1, 4, 7, 8...). In the ASCII `.out` format, assuming one column per channel silently shifts every later scalar onto the wrong data. |

## Output format: psout

Set **Output method = psout** and read it with MHI's own `mhi-psout`:

```bash
python -m venv <somewhere>/.venv
<somewhere>/.venv/Scripts/pip install mhi-psout
export OPENEMT_PYTHON=<somewhere>/.venv/Scripts/python.exe
```

Why psout over the ASCII `.out` set: it is a vendor-published reader rather than
anything resembling reverse engineering, it is roughly 3x smaller, it stays
usable inside PSCAD as a plot resource so a case can be re-examined without
re-running, and it is self-describing, which removes the `dim` hazard above
entirely.

The ASCII reader (`pscad_out.js`) is kept as the fallback for a machine without
Python. The two were cross-validated on the same run and agree to **3.4e-14**,
the text format's own printing precision. Two independent readers of one file is
how either gets checked, so both stay.

Python is needed only for **promotion**, which is manual and already requires
PSCAD. The gate stays pure Node so CI runs with neither installed.

## Match the output step to the OpenEMT case

Set the plot step equal to the solution step, and give the OpenEMT case the same
duration and plot step. An earlier pass had the reference at 50 us while
`case.json` still emitted at 250 us: the comparator interpolated OpenEMT across a
transient with a 0.98 ms time constant, which cost a factor of about 1e6 in
apparent agreement and looks exactly like solver error.

## Known PSCAD-side differences

Recorded because they are not ours to fix and should not be mistaken for OpenEMT
defects.

**First step at energization.** Scored against the exact closed-form energization
of a series R-L, PSCAD's first step was **-5.2559 A against an exact -3.3270 A**.
OpenEMT's was -1.6549 A, wrong in the other direction; that half-step defect has
since been fixed. PSCAD's remains, which is why the `energize` window on case one
is gated more loosely than the others and why a `settled` window exists to prove
the residual is confined to the first few milliseconds. Not reported upstream.

## Licence

MHI's EULA section 12 permits publishing benchmark results and requires, if you
do, full public disclosure at a publicly accessible medium: methodology,
parameters, platform, the benchmark source, the dates, and the software version.
The manifest carries exactly those fields, and `promote.js` refuses to run while
any is missing, so a promoted case is compliant by construction.

Disclosure is all-or-nothing under that clause: publishing a headline figure
without the case, parameters, dates and version would not be compliant.

Build cases from primitives, never from a bundled example: the shipped master
library is MHI IP. Do not quote the EULA itself into this repository, and do not
commit `LicenseConfig.cfg` or `.bakx` files.
