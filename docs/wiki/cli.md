# Command line (`openemt`)

[Wiki home](README.md)

The CLI runs the same solver as the browser, headless. It is meant for scripts,
CI, batch studies and quick questions from a terminal. It needs Node.js 18 or
newer.

## Install

Nothing to clone. Run once with `npx`:

```bash
npx @openemt/openemt query central_ups --block 15 --signal Vrms --pf --tail
```

or install the command for repeated use:

```bash
npm install -g @openemt/openemt
openemt --help
```

From a clone of the repository, run `npm install` once and use
`node api/cli.js` in place of `openemt`.

## Commands

Every command takes either the **name of a shipped example** (as listed by
`openemt examples`) or a **path to a circuit `.json`** saved from the app. Run
settings saved in the file (duration, time step, phase mode) are used unless you
override them.

| Command | What it does |
|---|---|
| `openemt examples` | List the shipped examples. |
| `openemt catalog` | List every block type with its parameters, defaults and terminals (generated from the block catalog). |
| `openemt pf <file>` | Solve the power flow and print each bus's voltage in volts, per unit and degrees. |
| `openemt run <file>` | Run a time-domain simulation and print a summary. |
| `openemt query <file> --block <id> --signal <s>` | Run, then print one signal of one block, addressed by block ID. Signals: `V`, `Vrms`, `I`, `Irms`, `P`, `Q`. |
| `openemt import <file>` | Convert a PSS/E RAW case (`.raw`, revisions 30 to 36) or a MATPOWER case (`.m`, format version 2) to an OpenEMT circuit. `--out <file.json>` saves it. MATPOWER files do not state a frequency: give `--freq 50` for a 50 Hz system. |
| `openemt study <file>` | Run a multi-case study with assertions and report pass or fail margins. |
| `openemt coord <file>` | Protection coordination: time-current curves and selectivity margins. |
| `openemt avail <file>` | Availability of a redundancy model, weighted by EMT-verified transfer success. |

Common options on `run` and `query`:

| Option | Meaning |
|---|---|
| `--pf` | Solve the power flow first and start machines from it (the "Init from PF" checkbox). The CLI does **not** do this unless asked. |
| `--nph 1` or `--nph 3` | Phase mode. |
| `--Tms <ms>` | Duration. |
| `--dt <us>` | Solver time step. |
| `--tail` | (`query`) Print only the steady-state, last-cycle value per phase. |
| `--json` | Machine-readable output. |

`openemt <command> --help` prints the full option list for each command.

## Examples

```bash
# Does the UPS output ride through the utility trip? (block 15 is the UPS output probe)
openemt query central_ups --block 15 --signal Vrms --pf --tail

# Power flow of an imported transmission network
openemt pf iec60909_hv_network

# Which feeder dropped? (block 17 is the tripped lateral's probe; reads ~0 V)
openemt query radial_feeder --block 17 --signal Vrms --pf --tail

# A circuit with a phase tap: omit --pf, the power flow cannot represent a lateral
openemt query single_phase_gfm_lateral --block 20 --signal P --tail
```

## Things to know

- **`--pf` is explicit.** A file saved with "Init from PF" on prints a warning if
  you run it without `--pf`, because the machines would start cold. On a circuit
  the power flow cannot represent (a phase tap, a traveling-wave line, a scale
  coupler), `--pf` stops with an error naming the block; run without it. (The app warns
  and starts cold instead, because there it is a saved checkbox.)
- **Signals are addressed by block ID**, the `#` number in the app. Find it by
  clicking the block in the app (the panel title reads, say, `Probe #17`), or read
  `blocks[].id` in the circuit JSON.
- **RMS and power are taken over whole cycles** (`--tail` reads the last cycle).
- The CLI is a thin front over `api/core.js`, the same headless core the MCP
  server uses; its regression suite is `node api/test_api.js`.
