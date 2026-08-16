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

1. Build the case in PSCAD from primitives. Set **Output method = out**, not
   psout: the ASCII path is trivially parseable, stable across versions, and
   avoids parsing an undocumented binary format.
2. Place an **Output Channel** per signal you intend to compare and put it on a
   graph. Naming a monitoring output on a component creates the signal but does
   not record it, and a run with no output channels still compiles, links, runs
   and writes a description file with an empty channel list. `pscad_out.js`
   detects that case and says so.
3. Run it. Write `manifest.json` and `case.json`.
4. `node tests/reference/promote.js <case-id>`
5. `node tests/reference/run.js`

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
