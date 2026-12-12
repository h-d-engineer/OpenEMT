# Block library

[Wiki home](README.md)

36 block types, grouped the way the **Library** drawer groups them. Each link
goes to the block's section, with what it models, its terminals, typical use,
limitations, its full parameter table (generated from the code), its
verification tier and the checks the test suite runs on it.

**Cross-check priority** comes from the scoreboard in
[VALIDATION.md](../../VALIDATION.md): how much an external reference tool would
establish beyond the in-house checks. **High** means the dynamics have no closed
form, **Medium** means the steady state is pinned but the transient path is not,
**Low** means the block is linear or structural and already checked against an
exact answer. "3-ph only" blocks are refused in 1-phase mode.

| Group | Block | Type key | What it is | Notes |
|---|---|---|---|---|
| Sources | [AC Src](blocks-sources.md#src-ac-source) | `src` | Ideal sinusoidal source behind Rs | |
| | [Sync Gen](blocks-sources.md#syncgen-synchronous-generator) | `syncgen` | Classical synchronous machine, swing equation, governor, AVR | 3-ph only |
| | [GFM Inv](blocks-sources.md#gfm-grid-forming-inverter) | `gfm` | Grid-forming droop or grid-following inverter with DC port | |
| | [GFL Solar](blocks-sources.md#gfl-transmission-grade-gfl-solar-inverter) | `gfl` | Transmission-grade grid-following plant with PLL | 3-ph only |
| | [Wind T4](blocks-sources.md#wt4-type-4-wind-turbine) | `wt4` | Full-converter wind turbine | 3-ph only |
| | [PV](blocks-sources.md#pv-pv-array-with-mppt) | `pv` | PV array with MPPT | DC |
| | [Batt](blocks-sources.md#batt-battery) | `batt` | Battery behind a bidirectional DC/DC, SOC | DC |
| Loads | [AC PQ](blocks-loads.md#pq-ac-constant-power-load) | `pq` | Constant P and Q load | |
| | [ZIP Load](blocks-loads.md#zip-zip-composite-load) | `zip` | Constant Z, I and P composite load | |
| | [Ind Motor](blocks-loads.md#im-induction-motor) | `im` | Third-order induction machine | 3-ph only |
| | [DC CPL](blocks-loads.md#cpl-dc-constant-power-load) | `cpl` | DC constant-power load | DC |
| Passive | [Line](blocks-lines.md#line-rl-or-pi-line) | `line` | RL line, optional mutual coupling or PI shunt C | |
| | [TW Line](blocks-lines.md#tline-bergeron-traveling-wave-line) | `tline` | Bergeron traveling-wave line | |
| | [FD Line](blocks-lines.md#fdline-frequency-dependent-line) | `fdline` | Frequency-dependent (JMarti-class) line | |
| | [Cap](blocks-passives-transformers.md#cap-capacitor) | `cap` | Capacitor | |
| | [Series RLC](blocks-passives-transformers.md#rlc-series-rlc) | `rlc` | R, L, C in series (each optional) | |
| | [Parallel RLC](blocks-passives-transformers.md#rlcp-parallel-rlc) | `rlcp` | R, L, C in parallel (each optional) | |
| | [Xfmr](blocks-passives-transformers.md#xfmr-single-phase-transformer) | `xfmr` | Two-winding transformer, optional saturation | |
| | [Xfmr 3ph](blocks-passives-transformers.md#xfmr3-three-phase-vector-group-transformer) | `xfmr3` | Vector-group transformer (Yy0, Dy1, Dy11, Yd1, Yd11) | 3-ph only |
| | [Xfmr 3W](blocks-passives-transformers.md#xfmr3w-three-winding-transformer) | `xfmr3w` | Three-winding transformer | 3-ph only |
| | [Ph Tap](blocks-passives-transformers.md#tap-single-phase-tap) | `tap` | Single-phase lateral off one phase | |
| | [Scale](blocks-passives-transformers.md#scale-aggregation-coupler) | `scale` | N identical units from one simulated unit | 3-ph only |
| Power electronics | [PFC](blocks-power-electronics.md#pfc-pfc-rectifier) | `pfc` | PFC rectifier, AC to DC bridge | |
| | [DC/DC](blocks-power-electronics.md#dcdc-dcdc-converter) | `dcdc` | Constant-voltage or constant-current DC/DC | DC |
| | [HVDC](blocks-power-electronics.md#hvdc-vsc-hvdc-point-to-point-link) | `hvdc` | Point-to-point VSC-HVDC link | 3-ph only |
| | [SVC](blocks-power-electronics.md#svc-svc-or-statcom) | `svc` | SVC or STATCOM | 3-ph only |
| Protection | [Brk](blocks-protection.md#brk-breaker) | `brk` | Breaker with reclose schedule | |
| | [OC Relay](blocks-protection.md#relay-overcurrent-relay) | `relay` | 50/51 overcurrent relay, IEEE C37.112 curves | |
| | [Dist Relay](blocks-protection.md#zrel-distance-relay) | `zrel` | Distance relay, mho or impedance, out-of-step | 3-ph only |
| | [Gen Trip](blocks-protection.md#gtrip-generation-trip-relay) | `gtrip` | Latching 59/27/81O/81U trip relay | |
| | [Shunt Ctl](blocks-protection.md#vsw-switched-shunt-controller) | `vsw` | Switched-shunt voltage controller | |
| | [Arrester](blocks-protection.md#mov-surge-arrester) | `mov` | Surge arrester clamp | |
| | [Fault](blocks-protection.md#fault-fault) | `fault` | Timed fault to ground | |
| Measurement | [Bus](blocks-measurement.md#bus-bus) | `bus` | Junction bar, auto-monitored | |
| | [GND](blocks-measurement.md#gnd-ground) | `gnd` | Ground | |
| | [V probe](blocks-measurement.md#probe-voltage-probe) | `probe` | Voltage (and frequency) recorder | |

## Conventions that apply to every block

- **Units.** Voltages in volts (RMS for AC, unless the label says peak),
  currents in amps, power in kW and kvar, resistance in ohms, inductance in mH,
  capacitance in µF, times in ms (travel times in µs).
- **AC voltages follow the PH/LL convention.** See
  [run settings](interface.md#run-settings).
- **Power sign.** Positive is absorbed, negative is delivered, for every block.
- **Terminal numbering.** Terminal 0 is the left terminal of an unrotated block,
  terminal 1 the right. One-terminal blocks (ground, probe, fault, arrester, SVC,
  relay sensors) connect at the single pin.
- **The block number is the ID.** `#12` on the canvas is what relays,
  queries, the CLI and the MCP server use. It never changes when you edit
  elsewhere.

The same catalog is available from a terminal (`openemt catalog`) and to agents
(the MCP `list_blocks` tool), generated from the same source.
