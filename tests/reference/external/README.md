# External reference cases

Cross-checks of OpenEMT against an independently developed EMT program. This is
the `reference-tool` class in [VALIDATION.md](../../../VALIDATION.md), the one
reference class the validation suite was missing, and closing it is what strikes
SPEC section 5 item 9.

## Three zones, one direction

| Zone | Where | Rule |
|---|---|---|
| 1. Working | `C:/dev/PSCAD_Verification/Tests` (outside the repo) | Disposable. PSCAD builds here. Never authoritative, never cited. |
| 2. Committed | this directory | Immutable once promoted. One folder per case. |
| 3. Code | `tests/reference/*.js` | Reader, comparator, promotion, gate. |

Nothing is hand-copied from zone 1 to zone 2. `promote.js` is the only path,
because the PSCAD build directory holds object files, the linked executable and
the output trace in one place, PSCAD's Clean wipes it, and any rebuild overwrites
it. A trace left there is derived state that can vanish or be silently replaced
with no record of which case produced it: the same hazard as the `pfInit`/`pfV`
trap in CLAUDE.md.

## Per-case layout

```
<case-id>/
  manifest.json    authoritative, machine-read
  case.json        the OpenEMT circuit
  reference.csv    promoted trace, write-once, hashed
  pscad/           the .pscx and a schematic screenshot
  README.md        narrative, hand-rebuild recipe, what the case established
  superseded/      earlier traces, if one was ever replaced
```

Case IDs are `<block>_<phenomenon>`, never numbered. The ID is the primary key
joining the PSCAD project, this folder, the VALIDATION.md row and the OpenEMT
case, and a number carries no information in a gate failure.

`manifest.json` is authoritative for anything a machine reads. `README.md`
carries the narrative. There is no per-tool scoreboard here: the roll-up lives in
VALIDATION.md, which `build.py` already parses, and a second one would drift.

## The manifest is also the disclosure

MHI's EULA section 12 permits publishing benchmark results and requires, if you
do, full public disclosure of the methodology, parameters, platform, benchmark
source, dates and software version. The manifest carries exactly those fields, so
it serves the comparator and the licence condition at once. `promote.js` refuses
to run if any of them is missing or still says TODO.

Two standing constraints. Reference cases are built from primitives, never copied
from a bundled PSCAD example, because the shipped library is third-party IP. And
OpenEMT's use of PSCAD is strictly black-box oracle: build an equivalent case,
run it, read the channels, compare. No PSCAD algorithm or internal behaviour
informs anything in `src/`.

## Workflow

Most of a case is dictation, not judgement, so a tool does it. Building the first
one by hand showed where the cost really is: retyping solver settings, the
compiler, every component parameter and every channel name out of dialogs and
into a manifest. That is slow, dull, and every line can be wrong in a way the
numbers will not reveal. The first case had exactly that failure, a source
documented in volts while the model was in kV, which made the recorded numbers
agree perfectly with a closed form for a circuit a thousand times smaller.

1. Build the case in PSCAD from primitives. Set **Output method = psout**.
2. Place an **Output Channel** per signal you intend to compare and put it on a
   graph. Naming a monitoring output on a component creates the signal but does
   not record it, and a run with no output channels still compiles, links, runs
   and writes a description file with an empty channel list. `pscad_out.js`
   detects that case and says so.
3. Run it.
4. Scaffold the case folder from the run:

   ```bash
   node tests/reference/scaffold.js <case-id> --workdir C:/dev/PSCAD_Verification/Tests --project <pscad-project>
   ```

   This reads the `.pscx` (plain XML: every component, every parameter, the
   project settings) and the run output (every channel with its width) and writes
   `manifest.json`, a `README.md` with an auto-extracted parameter table, and a
   copy of the `.pscx`. Duration, solution step, plot step, channel list and the
   one-step time offset are all filled in. It also detects the units trap: if any
   source magnitude is entered in kV it says so and pre-fills current channels
   with scale 1000 and power with 1e6.

   What it leaves as TODO is exactly what a machine cannot decide: which OpenEMT
   signal each channel corresponds to, which windows to compare, what tolerance
   to hold them to, and the closed form. Those are the case.

5. Write `case.json`, fill the TODO markers, add a schematic screenshot.
6. `node tests/reference/promote.js <case-id>`
7. `node tests/reference/run.js`

## Always keep a closed form in the loop

Two tools agreeing tells you only that they agree. On the first case both were
wrong at the first step, in opposite directions, and it took the exact
energization solution to show it: OpenEMT -1.65 A and PSCAD -5.26 A against an
exact -3.33 A. Fixing the OpenEMT side then made it agree LESS with PSCAD on one
phase while agreeing more with the truth. Where a closed form exists, score
against it.

## Reading the run: psout, with .out as the fallback

`psout` is the default and preferred path. It uses MHI's own published reader
(`mhi-psout` on PyPI), so it is a vendor API rather than anything resembling
reverse engineering, which is what made the ASCII path preferable before the
library was considered. The file is about 3x smaller (1.82 MB against 5.30 MB on
the first case), it stays usable inside PSCAD as a plot resource so a case can be
re-examined without re-running it, and it is self-describing: channels arrive as
named calls with their per-phase traces nested underneath, so nothing depends on
reconstructing column positions from a `dim` attribute. That last point matters,
because a `dim="3"` channel spans three consecutive columns in the ASCII set and
a naive one-column-per-channel read silently puts every later scalar on the wrong
data.

The ASCII reader in `pscad_out.js` is kept as the fallback for a machine without
Python. The two were cross-validated on the same run and agree to **3.4e-14**
relative, which is the `.out` format's own 15-digit printing precision. Two
independent readers of one file is how either gets checked, so both stay.

Promotion needs Python with `mhi-psout`:

```bash
python -m venv C:/dev/PSCAD_Verification/.venv
C:/dev/PSCAD_Verification/.venv/Scripts/pip install mhi-psout
export OPENEMT_PYTHON=C:/dev/PSCAD_Verification/.venv/Scripts/python.exe
```

The dependency lives only in promotion, which is manual, machine-specific, and
already requires PSCAD. **The gate stays pure Node**: `run.js` reads the committed
CSV and must keep running in CI on a machine with neither PSCAD nor Python.

## Status: active or draft

`active` gates and a breach exits nonzero. `draft` runs and prints but does not
gate. Draft is not a place to park a failing case; it is for a case whose
REFERENCE is not yet trusted, where a red gate would be reporting on the setup
rather than on the solver and a green one would be worse.

## Declared corrections

Two kinds of difference are legitimately declared in the manifest rather than
treated as error, and both must state their reason:

- `scale` on a channel, for a unit or a sign convention. A branch ammeter's
  positive direction is defined relative to terminal ordering, and two tools can
  disagree about it without either being wrong.
- `reference.timeOffsetUs`, for a difference in when each tool samples its output
  relative to the solve. `run.js` refuses any value that is not a whole number of
  solver time steps, so this can correct a recording convention but cannot become
  a fitted delay that absorbs real timing error.

Everything else is a result.
