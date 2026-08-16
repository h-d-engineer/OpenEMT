# Verification

Cross-checks of OpenEMT against independently developed simulation tools. This
is the `reference-tool` class in [VALIDATION.md](../VALIDATION.md), the one
reference class the validation suite was missing, and closing it is what strikes
SPEC section 5 item 9.

Every other check in this project is in-house: closed-form phasors, a
self-contained nodal helper, structural properties. They all either target a
fixed point or derive their reference the same way the solver does. The first
case here, a plain R-L divider, found a real defect in OpenEMT's first time step
that none of them could see. That is the argument for this directory.

## Layout

```
verification/
  README.md            you are here
  PSCAD/
    README.md          PSCAD conventions: read before building a case
    <case-id>/
      manifest.json    SOURCE OF TRUTH: metadata, conventions, findings
      case.json        the OpenEMT circuit
      reference.csv    promoted trace, write-once, hashed
      <project>.pscx   the tool case, built from primitives
      schematic.png    what survives losing tool access
      README.md        GENERATED from manifest.json, do not edit
```

The tool tier is not tidiness. **The conventions are properties of the tool, not
the case**: PSCAD records kA when the source is entered in kV, its branch ammeter
sign is opposite to ours, its output lags one solver step. Case one had to
discover all three. Grouping by tool gives them one home so case two inherits
them.

Case IDs are `<block>_<phenomenon>`, never numbered. The ID is the primary key
joining the tool project, this folder, the VALIDATION.md registry row and the
OpenEMT case, and a number carries no information in a gate failure.

## Three zones, one direction

| Zone | Where | Rule |
|---|---|---|
| Working | outside the repo (e.g. `C:/dev/PSCAD_Verification`) | Disposable. The tool builds here. Never authoritative. |
| Committed | this directory | Immutable once promoted. |
| Machinery | `tests/reference/*.js` | Reader, comparator, promotion, registry, gate. |

Nothing is hand-copied between them. `promote.js` is the only path, because a
tool's build directory holds object files, the linked executable and the output
trace together, gets wiped by Clean and overwritten by any rebuild. A trace left
there is derived state that can vanish with no record of which case produced it:
the same hazard as the `pfInit`/`pfV` trap in CLAUDE.md.

## What a contributor must submit

**Required.**

| Item | Why it cannot be dropped |
|---|---|
| The tool case file | Highest-fidelity record. Built from primitives, never copied from a bundled library. |
| The run output | Promoted to `reference.csv` by script, never hand-exported. |
| An OpenEMT case | A `case.json`, **or a pointer to an existing `examples/`/`tests/fixtures/` case**. Reusing one is a file saved. |
| A completed manifest | `scaffold.js` fills most of it from your project file. |
| **A closed form, or an explicit "none exists"** | The load-bearing one. See below. |
| Declared conventions | Per-channel unit and scale, sign, `timeOffsetUs`, windows, gates. Every one of these silently produced a wrong answer on case one. |
| A schematic image | Cropped to the circuit, 24-bit PNG, parameter callouts visible. Insurance against losing tool access. |

**Wanted, not required.** Which tool you believe is correct where they differ,
and anything you tried that did not work.

**Not wanted.** Vendor library files, or anything your licence or employer does
not permit you to share. The numbers and a description of the model are useful on
their own.

## Bring a closed form

Two tools agreeing tells you only that they agree. On case one **both were wrong
at the first step, in opposite directions**, and only the exact energization
solution revealed it: OpenEMT -1.65 A and PSCAD -5.26 A against an exact
-3.33 A. Fixing the OpenEMT side then made it agree *less* with PSCAD on one
phase while agreeing more with the truth.

Where a closed form exists, score against it. Where none exists, say so in the
manifest; that is a legitimate and common answer, and it is what the High row of
the scoreboard is made of.

## Workflow

Most of a case is dictation, not judgement, so a tool does it.

1. Build the case in your tool from primitives. For PSCAD set **Output method =
   psout** and read [`PSCAD/README.md`](PSCAD/README.md) first.
2. Place an output channel per signal you intend to compare, **and put it on a
   graph**. Naming a monitoring output on a component creates the signal but does
   not record it, and a run with no output channels still compiles, links, runs
   and writes an empty channel list.
3. Run it.
4. Scaffold:
   ```bash
   node tests/reference/scaffold.js <case-id> --workdir <your tool dir> --project <name>
   ```
   This reads the project file and the run output and writes the manifest, a
   parameter table and the channel list. Duration, solution step, plot step and
   the one-step time offset fill themselves in. It also flags the units trap.
5. Write `case.json` and fill the TODO markers. What is left is only what a
   machine cannot decide: which OpenEMT signal each channel is, which windows,
   what tolerance, and the closed form.
6. Promote and run:
   ```bash
   node tests/reference/promote.js <case-id>
   node tests/reference/run.js
   node tests/reference/registry.js
   ```
7. Open a pull request.

## Status: active or draft

`active` gates and a breach exits nonzero. `draft` runs and prints but does not
gate. Draft is not a place to park a failing case; it is for a case whose
REFERENCE is not yet trusted, where a red gate would be reporting on the setup
rather than on the solver and a green one would be worse.

## Declared corrections

Two kinds of difference are legitimately declared rather than treated as error,
and both must state their reason in the manifest:

- `scale` on a channel, for a unit or a sign convention.
- `reference.timeOffsetUs`, for when each tool samples output relative to the
  solve. `run.js` refuses any value that is not a whole number of solver steps,
  so it can correct a recording convention but never become a fitted delay.

Everything else is a result.

## Size

Keep a case near 200 KB. Measured on case one: trace 111 KB, tool case 64 KB,
text 22 KB, schematic 6 KB.

- **Crop the schematic and save 24-bit PNG.** A full-window grab was 341 KB; the
  same circuit cropped is 6 KB, and it is the one file git cannot compress.
- **Only mapped channels become time series.** A channel read once as a
  steady-state number belongs in the manifest under `scalars`, not as thousands
  of samples.
- **`storedDigits` defaults to 12.** That is measurement resolution for the
  comparison, not an accuracy claim: rounding to 8 digits would put a floor of
  nrmse 5e-9 under a case that demonstrates 1.5e-10 agreement, for 6 KB.

## The registry

The tracking record is the table in [VALIDATION.md](../VALIDATION.md),
**generated** from these manifests by `registry.js` and parsed by `build.py` into
the per-block note in the app. One direction, no hand-maintained link:

```
manifest.json  ->  VALIDATION.md  ->  build.py  ->  in-app badge
```

`smoke_test.js` fails if the table drifts from the manifests.

## Licence

Reference cases are built from primitives, never copied from a bundled example,
because vendor libraries are third-party IP. OpenEMT's use of any reference tool
is strictly black-box oracle: build an equivalent case, run it, read the
channels, compare. No tool's algorithm or internal behaviour informs anything in
`src/`.

For PSCAD specifically, MHI's EULA section 12 permits publishing benchmark
results and requires full public disclosure of methodology, parameters, platform,
dates and version when you do. The manifest carries exactly those fields, so it
serves the comparator and the licence condition at once, and `promote.js` refuses
to run while any of them is missing.
