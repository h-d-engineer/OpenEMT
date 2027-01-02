# The browser interface

[Wiki home](README.md)

The browser app is one self-contained file, `index.html`. Open it at
[openemt.pro](https://openemt.pro/) or download it and double-click it: it needs
no install and no server, and it makes no network requests, so it works offline
and from `file://`. The solver runs in a Web Worker, so long runs stream their
plots as they compute and the page stays responsive.

![The app in its default Classic EMT skin, with the showcase schematic and its voltage plot](img/ui-classic-emt.png)

*The app on arrival. With no `?example=` in the URL it opens the
[showcase](example-showcase.md) case and runs it.*

On a window at least 1000 px wide the app opens in [the docked layout](#the-docked-layout),
which has the same controls arranged in tabs and panes. The sections below describe each
control where it sits in the page layout, the one used on smaller windows and by the
OpenEMT [skin](#skins). To follow along with the screenshots, open
`https://openemt.pro/?skin=openemt`.

![The page layout in the OpenEMT skin: toolbar, Library drawer, the showcase schematic and its voltage plot](img/ui-overview.png)

Contents: [Toolbar](#toolbar) · [Placing and wiring blocks](#placing-and-wiring-blocks) ·
[Parameter panel](#the-parameter-panel) · [Physics panel and verification note](#the-physics-panel-and-the-verification-note) ·
[Run settings](#run-settings) · [Power flow and Init from PF](#power-flow-and-init-from-pf) ·
[Plots](#plots) · [Finding a block](#finding-a-block) · [Save, load, import, link](#save-load-import-and-links) ·
[Deep links](#deep-links-example) · [Touch](#touch-screens) · [Keyboard](#keyboard-shortcuts) ·
[Troubleshooting](#troubleshooting)

## Toolbar

![The status row and the toolbar](img/ui-toolbar.png)

The top row holds the app name, the **ⓘ** button (what OpenEMT is, and the beta
notice), the **?** button (the built-in help panel), the **project name badge**
(`showcase.json` here; it grows a `•` when you have unsaved edits), the **status
line** and the **Find block** box. The status line reports what the last action
did: a solve summary, a power-flow result, or an error that names the block at
fault.

Below it the toolbar is grouped:

| Group | Controls |
|---|---|
| **Blocks** | **Library**: show or hide the block drawer. |
| **Edit** | **Undo**, **Redo**, **Delete** (the selection), **Clear** (the whole canvas), **Layout** (automatic arrangement; Ctrl+Z undoes it), **Wide** (use the full screen width), **Params** and **Science** (show or hide the two side panels). |
| **File** | **Save**, **Examples…** (the shipped cases, built into the file), **Link** (copy a shareable link to the current example), **Load**, **Import** (a PSS/E RAW or MATPOWER case). |
| **Sim** | **Phases** (1-ph or 3-ph), **V** (the PH or LL voltage convention), **Duration** in ms, and the **⚙** popover (numerics, and the skin under Appearance). |
| **Run** | **Power flow**, **Init from PF**, **Run**, **Stop**. |

On a narrow screen only Library, Examples, Power flow and Run are shown; **⋯ More**
reveals the rest, and a floating **Run** button follows you down to the plots.

The **?** button opens the help panel, which lists the canvas gestures and every
keyboard shortcut. It is generated from the same table the keyboard handler
uses, so it cannot drift from what the app does.

![The built-in help panel](img/ui-help.png)

## Placing and wiring blocks

![The Library drawer, grouped by function](img/ui-library.png)

Open the **Library**. Blocks are grouped by function (Sources, Loads, Passive,
Power Electronics, Protection, Measurement), and each item shows the same
symbol the canvas draws. **Click** an item to drop it at a default spot, or
**drag** it onto the canvas where you want it. Every symbol is drawn in its
group's colour, so a dense schematic can be read by function at a glance; bus,
ground and probe stay in the plain outline colour because they are annotations,
not apparatus. See the [block library](blocks.md) for what each block does.

**Wiring.** Click a terminal (the small circles on a block), then click another
terminal. A dashed preview follows the pointer; **Esc** cancels. For a node with
more than two connections, drop a **Bus** and wire everything to its taps
instead of to one point.

**Every circuit needs a ground.** Put a **GND** block on each source's return and
on each shunt element. Put a **V probe** on any node you want to plot that is not
already a bus (buses are monitored automatically).

**Moving and editing.** Drag a block to move it; drag empty canvas to pan;
scroll or pinch to zoom, or use the **+**, **−**, **↺** (reset view) and **⛶**
(fullscreen) buttons at the bottom right of the canvas. **Shift** or **Ctrl**
click adds blocks to the selection; **Shift** or **Ctrl** drag selects with a
rectangle. **R** rotates the selection 90 degrees, the arrow keys nudge it.
Ctrl+C, Ctrl+X, Ctrl+V and Ctrl+D copy, cut, paste and duplicate, keeping the
wiring between the copied blocks. Undo covers every edit, including Layout and
loading a file over your work. Drag the small tab under the canvas to make it
taller.

After a run, small markers march along each wire to show which way power flows:
blue on the top half of the wire for active power, yellow on the bottom half for
reactive power. Turn them off with **Flow arrows** in the ⚙ popover.

## The parameter panel

![The GFM inverter selected: parameters on the left, physics on the right](img/ui-selected.png)

Click a block to select it. Its parameters open on the left, its physics on the
right.

![The parameter panel for a GFM inverter](img/ui-params.png)

The panel title is the block's label and **block number** (`GFM Inv #12`). That
number is the block's permanent ID: relays name their breaker by it (`brkId`),
probe signals are looked up by it, and the CLI and MCP server address results
by it. The **V: PH** tag shows which voltage convention its AC voltages are read
in, and the button beside it, labelled with the current angle, rotates it.

Each field is labelled with its unit. Conventions worth knowing:

- `-1` usually means "off" or "never": a breaker `topen = -1` never opens, an
  `rlc` element at `-1` is absent.
- `0` often means "use the default" or "disabled": `Iacmax = 0` is no current
  limit, `Vset = 0` is "use E0".
- Text fields (`conn`, `curve`, `pfType`, `mode` on `zrel`) take the exact words
  in the label, such as `Dy11`, `VI` or `slack`.
- A breaker with `nOps` above 1 grows extra `tclose2`/`topen2` fields.

Every parameter, its unit and its default is listed on the block's page in the
[block library](blocks.md).

## The physics panel and the verification note

![The physics panel for a GFM inverter](img/ui-science.png)

The right-hand panel describes what the selected block models and, for most
blocks, opens a **Physics & equations** section with the governing equations.
It also carries the block's **verification note**:

![The verification note for the GFM inverter](img/ui-verification.png)

The note gives the block's **cross-check priority** (High, Medium or Low: how
much an external reference tool would establish that the in-house checks do
not), says whether the block has been cross-checked against an independently
developed EMT program, and links to report a cross-check if you have a licence
for one. The text is generated at build time from the scoreboard in
[VALIDATION.md](../../VALIDATION.md), so the app and the document cannot
disagree. Each block's page in this wiki repeats the same tier and lists the
checks the test suite runs on it.

## Run settings

![The Sim group and the numerics popover](img/ui-numerics.png)

- **Phases.** `3-ph` solves three coupled phases; `1-ph` solves one. Some blocks
  are 3-phase only (`syncgen`, `gfm`'s current limiter, `xfmr3`, `xfmr3w`, `im`,
  `svc`, `hvdc`, `wt4`, `gfl`, `scale`, `zrel`) and the run refuses them in
  1-ph with a clear message. DC-only circuits solve in either.
- **V (PH or LL).** The voltage convention for AC voltage parameters. **PH**
  reads them as phase RMS, **LL** as line-to-line RMS (in 1-ph mode the two are
  the same). Switching it **reinterprets** the numbers already entered, it does
  not convert them, so a 480 V source becomes 480 V phase-to-neutral instead of
  line-to-line. Each example file carries its own setting and loading it sets the
  selector. Transformer nameplates (`xfmr3`, `xfmr3w`) are always line-to-line.
- **Duration** (ms): the simulated time.
- **⚙ Time step** (µs, default 50): the solver's fixed trapezoidal step. Smaller
  is more accurate and slower. A traveling-wave line needs its travel time to be
  at least one step.
- **⚙ Plot step** (µs, blank = auto): how often a solved step is kept for the
  plots. Auto keeps every sample on normal runs and only thins very long ones.
- **⚙ Flow arrows**: show or hide the animated power-direction markers on wires.
- **⚙ Appearance**: the skin, see [Skins](#skins).

**Run settings travel with the file.** Each example and each saved circuit
carries its duration, time step, plot step, phase mode and Init from PF setting,
so **Load** then **Run** reproduces the intended study.

## Power flow and Init from PF

![Power flow solved on the IEC 60909 network: each bus annotated with |V| in pu and angle](img/ui-powerflow.png)

**Power flow** solves the positive-sequence steady state (Newton-Raphson, with a
Gauss-Seidel fallback and generator reactive limits). Each bus is annotated with
its voltage magnitude in per unit and its angle, green inside its voltage band
(0.95 to 1.05 pu unless the bus sets `Vhi`/`Vlo`) and red outside it. The status
line reports iterations, mismatch, total generation, the voltage range and how
many buses are out of band.

Per unit is relative to each bus's `Vbase`. A bus with `Vbase = 0` takes its base
from the slack machine, so on a network with several voltage levels set `Vbase`
on each bus, or the buses across a transformer from the slack read in the
slack's base: a 230 kV bus behind a 16.5 kV slack machine would read about 14 pu.

Generators and inverters carry `pfType` (`slack`, `PV` or `PQ`), `Vset` and
optional `Qmax`/`Qmin`. Exactly one machine should be the slack; if none is
marked the largest is promoted.

**Init from PF** (on by default) makes **Run** solve the power flow first and
start from that operating point: machines get the correct rotor angle, internal
EMF and filtered P and Q, with governors and AVRs centred, and passive elements
get the matching line currents and capacitor voltages, so an undisturbed run
starts flat. Without it a machine starts at rotor angle 0 and has to swing to its
load angle, which looks like a large start-up transient and, on a weak bus, can
slip a pole and never synchronise.

If the power flow fails or cannot represent the circuit, Run still goes ahead from
a cold start and a warning above the canvas says why. A phase tap, a
traveling-wave or frequency-dependent line, and the aggregation coupler are the
blocks it cannot represent; untick **Init from PF** on those circuits. One partial
case: a transformer whose core is saturated at the operating point keeps the
passive elements cold, so the first cycle or two show a small inrush.

**Saved files and the operating point.** A power flow writes its result onto the
blocks (`pfInit`, `pfV`), and Save keeps it. In the browser that is harmless:
every Run re-solves (Init from PF on) or clears it (off). A script that loads the
file and runs without solving, however, starts from that stored and possibly
stale operating point. Before sharing a model rather than a result, remove those
two keys or save before running the power flow.

## Plots

![The Signals picker for one plot](img/ui-picker.png)

Each plot card has **Signals**, **PNG**, **CSV** and **×** (remove) buttons, and **Add
plot** adds a new card. **Signals** opens a filterable tree of everything the
run recorded, grouped by block:

- node voltages per phase (`A · V`) and their **RMS** over a sliding one-cycle
  window, and node frequency (`Hz`) on a 3-phase bus or probe;
- branch currents per phase and their RMS;
- for branch elements, **P** and **Q** (what the element itself absorbs) and
  **P/Q in** and **out** (power flowing through it, measured at terminal 0 and
  terminal 1);
- block-specific signals, such as a battery's state of charge, a motor's slip, a
  relay's trip integral or a machine's frequency.

Each signal can go on the left (**L**) or right (**R**) axis, so a kV bus and an
A current can share a plot. Phases are drawn solid (A), dashed (B) and dotted (C).
Power on a 3-phase branch is the 3-phase total.

**Sign convention, for every block:** positive power is **absorbed**, negative is
**delivered**. A generating source or a discharging battery reads negative.

**Zooming.** All plots share one time window. Drag on a plot to zoom, Shift+drag
to pan, scroll to zoom at the cursor. The **Time**, **Value** and **Box** buttons
above the plots choose what a drag zooms; **Reset zoom** undoes it. Hover a plot
for a crosshair with every signal's value at that instant. The y-axis rescales to
what is visible.

## Finding a block

![Find block on the IEEE 39-bus case: "Bus 1" matches 11 blocks](img/ui-find.png)

On a large case, press **/** (or click **Find block**) and type a name, a type or
an ID: `Bus 14`, `xfmr`, `#201`. Matching is case-insensitive substring; every
match is haloed and the counter shows `1/11`. **Up** and **Down** walk the matches
with the view following, **Enter** selects the current one and opens its
parameters (Enter again moves to the next), **Esc** leaves and returns the view
to where it was. Browsing never changes the circuit or the selection. Ctrl+F is
left to the browser, which cannot see inside the canvas.

## Save, load, import and links

- **Save** (Ctrl+S) downloads the circuit as JSON under the project name: blocks,
  parameters, wires, plots, the voltage convention and the run settings.
- **Load** opens such a file. Files from older versions load too; parameters
  they lack take today's defaults (see the battery `Ichg` note on
  [Sources](blocks-sources.md#batt-battery)).
- **Examples…** loads a shipped case. Nothing is downloaded: they are built into
  the file.
- **Import** reads a PSS/E RAW case (revisions 30 to 36) or a MATPOWER case
  (`.m`, [see below](#importing-a-matpower-case)) and converts it.
  Generators become synchronous machines with generic placeholder inertia and
  droop (the status line says so), and PSS/E loads become constant-power `pq` blocks.
  That is right for a load flow; for a transient run, see what
  [ieee_harmonics_14bus](example-ieee_harmonics_14bus.md) had to change.
- **Link** copies a shareable URL to the current example. An arbitrary circuit
  does not fit in a URL, so for your own circuits use Save.

### Importing a MATPOWER case

The file does not state a system frequency, so the app asks for 50 or 60 Hz.

- **What comes in:** buses, loads, shunts, lines, transformers with their taps,
  generators, and dispatchable loads. Costs and other optimization data are ignored.
- **Loads** are constant power in the power flow, as in MATPOWER, and constant
  impedance in a transient run.
- **Generator dynamics and winding connections are not in the file.** Machines get
  placeholder values and transformers are wye-wye, except those with a shift near
  30 degrees. Set the real values before trusting a transient or an unbalanced fault.
- **Phase shifters** other than about 30 degrees are imported without their angle.
- **Reactive limits are enforced** by OpenEMT's power flow. MATPOWER's `runpf`
  ignores them unless told otherwise, so voltages can differ on a case where a
  generator reaches its limit.
- **Files that contain calculations:** unit conversions (ohms to per unit, kW to MW)
  are applied. Any other MATLAB statement stops the import with a message that quotes
  it, because skipping it could change the case without notice.

## Deep links (`?example=`)

Any shipped example opens from a URL:

```
https://openemt.pro/?example=ieee9bus&pf=1&run=1
```

- `example=<name>`: the example to load (the names on the [examples](examples.md)
  page). An unknown name shows a notice and falls back to the showcase.
- `pf=1`: solve the power flow on arrival and annotate the buses.
- `run=1`: start the simulation on arrival.
- `skin=openemt` (or `classic`): open in that [skin](#skins) for this visit only. It works with
  or without `example`.

Drop `pf` and `run` to land on the schematic without solving anything. The same
links work against a local copy of `index.html`.

## Skins

A skin changes how the app looks and nothing else: the circuit, the results and
the solver are untouched, and switching is immediate. Choose one from the
**View** tab, or from **⚙ > Appearance** when the window is not docked.

- **Classic EMT** (the default): a white sheet with a fine grid, thin black line-art symbols,
  junction dots and white plots, in the style of traditional desktop EMT
  programs. It is always light, and on a large enough window it also uses the
  [docked layout](#the-docked-layout).
- **OpenEMT**: a scrolling page that follows your system's light or dark mode. Most
  screenshots in this guide show it.

The choice is remembered in your browser. A link can carry one for a single visit
without changing the saved choice: `https://openemt.pro/?skin=openemt`. An unknown
name shows a warning and falls back to your saved choice, or to the default.

### The docked layout

Classic EMT arranges the window as a workbench: nothing scrolls except the panes
themselves. It needs a window at least 1000 px wide and 540 px tall; below that
the page layout described in the rest of this guide is used, in the same colours.
To keep the colours without the panes, untick **View > Docked layout**; the
checkbox is then under **⚙ > Appearance**.

| Where | What |
|---|---|
| **Home** tab | Open, import, save and link a case; undo and redo; cut, copy, paste, duplicate, rotate and delete; automatic layout and **Fit**. |
| **Components** tab | Every block, grouped by function. Click one to place it, or drag it onto the sheet. This replaces the Library drawer. |
| **Simulation** tab | Phases, voltage convention, duration, time step, plot step, **Power flow** and **Init from PF**. |
| **View** tab | Show or hide each pane, put the graphs below or beside the sheet, add a graph, flow arrows, fullscreen, and the skin. |
| Right end of the tabs | **Run** and **Stop**, always visible. |
| Left pane | The case tree. Click a block to find and select it. After a run, click a name under **Results** to open a graph of its voltage or current. **Examples** opens a shipped case. |
| Right pane | Parameters of the selected block, with its description and equations below. |
| Bottom | The graphs, then the **Messages** pane, which keeps every solve summary, warning and error with its time. A block number in a message is a link to that block. An error reopens the pane if you had hidden it. |

![The Components tab of the docked layout](img/ui-classic-components.png)

Drag the bar between two panes to resize them, and double-click it to reset. Your
arrangement is remembered in your browser.

## Touch screens

The canvas works on phones and tablets. Tap a Library item to place it, tap a
terminal then another to wire, drag to move or pan, and **pinch with two
fingers** to zoom and pan the canvas (the page itself does not zoom). A second
finger cancels whatever the first one started, so you cannot drag a block by
accident while zooming. Terminals have a larger hit area for fingers. On iPhone
the fullscreen button uses a full-viewport fallback, because Safari offers the
Fullscreen API only to video. Press-and-hold menus are suppressed on the canvas.

## Keyboard shortcuts

| Key | Action |
|---|---|
| Ctrl+Z, Ctrl+Y (or Ctrl+Shift+Z) | Undo, redo |
| Ctrl+S | Save |
| Ctrl+C, Ctrl+X, Ctrl+V | Copy, cut, paste (keeps the wiring between copied blocks) |
| Ctrl+D | Duplicate the selection in place |
| Ctrl+A | Select every block |
| / | Jump to Find block |
| R | Rotate the selection 90 degrees |
| Arrows (Shift for 10) | Nudge the selection |
| Delete or Backspace | Delete the selection or the selected wire |
| Esc | Cancel a wire, close a popover, or clear the selection |
| ? | Open the help panel |

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| "Singular matrix" naming a node | A node with no path to ground. Current-source blocks (`pq`, `zip`'s P part, `cpl`, `im`, `svc`, `wt4`, `hvdc`, `gfl`) do not ground a node; add a shunt, a line with charging, or a grounded winding. A delta winding with nothing grounded on its side does the same. |
| Power flow converges but Run says singular | The delta-winding case above: positive sequence has no such floating node, EMT does. |
| Voltages diverge to hundreds of pu in the first cycle | Constant-power loads behind impedance at transmission scale. Use `zip` with `az = bz = 1` or a resistive `rlc`. |
| Every voltage is off by 1.73 | The file was written in line-to-line volts and read as phase (or the reverse). Check **V**. |
| A generator swings hard at start, or slips | Cold start. Tick **Init from PF** and give one machine `pfType = slack`. |
| An RMS or power reading wobbles between runs | The window is not a whole number of cycles. Read from a settled run over whole cycles. |
| "Refused in 1-ph mode" | The block is 3-phase only. Switch **Phases** to 3-ph. |
