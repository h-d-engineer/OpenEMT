# Example: iberian_cascade

[Wiki home](README.md) · [Examples](examples.md)

**Open:** [in the app](https://openemt.pro/?example=iberian_cascade), then press **Run** ·
**Examples… > iberian_cascade** · `openemt run iberian_cascade --pf`
**Mode:** 3-ph only · **Duration:** 12800 ms (about 20 s to run) · **V:** LL

**This is a concept model, not a reproduction.** It is an 11-bus sketch of the Iberian
400 kV grid, built to see whether the kind of cascade described in the official reports on
the blackout of 28 April 2025 can be made to run in a circuit simulation. It has not been
compared with recorded data, and it says nothing about what caused the real event or who
was responsible.

![The schematic, with the buses placed like the regions on a map](img/ex-iberian_cascade-canvas.png)

**Full report:** [Simulating the mechanism of the 28 April 2025 Iberian blackout](https://github.com/h-d-engineer/OpenEMT/releases/download/iberian-cascade-report-1/iberian_cascade_report.pdf)
(PDF, 10 MB, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

## The circuit

Ten buses stand for regions of Spain and Portugal and one for France, joined by 18 lines.
Demand is 24.8 GW. Five synchronous machines supply 10.8 GW and twelve
[grid-following plants](blocks-sources.md#gfl-transmission-grade-gfl-solar-inverter) supply 14.9 GW. France is an ideal source
behind two lines.

Each plant has its own breaker, opened by a [generator trip relay](blocks-protection.md#gtrip-generation-trip-relay)
on overvoltage (59), undervoltage (27) or underfrequency (81U). The two lines to France
have [distance relays](blocks-protection.md#zrel-distance-relay) with an out-of-step element.

**Two things are on a clock** instead of a relay: the first trip (Granada, at 6000 ms) and
the load shed (2.1 GW in three steps, about 1.5 s later). The first six seconds are there
to let the network settle.

## What happens

Times are seconds after the first trip.

| Time (s) | What opens | Breaker | Why |
|---|---|---|---|
| 0.02 | Granada, 355 MW | 67 | scripted |
| 0.18 | Badajoz, 727 MW | 71 | 59 |
| 0.32 | Sevilla, Huelva, Cáceres, 928 MW | 75 | 59 |
| 0.47 | Andalucía east solar, 1200 MW | 87 | 59 |
| 1.53 to 1.65 | Load shed: Madrid 900, Catalonia 700, Levante 500 MW | 143, 147, 151 | scripted |
| 1.83, 1.87 | Lines to France, west and east | 40, 43 | out of step |
| 1.94 | Extremadura solar, 1800 MW | 79 | 59 |
| 4.12, 4.14 | Galicia wind 1400 MW, Portugal wind and solar 1800 MW | 99, 103 | 81U |
| 4.36, 4.37 | Ebro wind 1600 MW, Murcia-Almería solar 1800 MW | 95, 91 | 81U |
| 4.67, 4.67 | Huelva-Cádiz solar 1600 MW, Levante solar 900 MW | 83, 107 | 81U |
| 4.92 | Centre solar, 800 MW | 111 | 81U |
| 5.28 to 5.30 | Catalonia nuclear 3000 MW, Portugal hydro and gas 1800 MW, north-west hydro and thermal 2800 MW | 57, 65, 49 | 81U |
| 6.34, 6.35 | Centre thermal 2100 MW, Cofrentes nuclear 1050 MW | 53, 61 | 27 |

After the last trip all ten Iberian buses are at zero. France stays at 0.996 pu.

![Map of the model 5.8 s after the first trip: Iberia at about half voltage, France normal](img/ex-iberian_cascade-map.png)

*5.8 s after the first trip. Two machines are left and hold the peninsula at about half
voltage for one second, the delay of their undervoltage relays. The map was drawn from the
simulation results outside the app.*

![Bus voltages, frequency, power on the France lines, power of the five machines](img/ex-iberian_cascade-plots.png)

The plots are zoomed to the event (drag on a plot to do the same).

1. **Voltages.** The southern buses step up as each plant takes its reactive absorption
   with it, which is what trips the next one.
2. **Frequency.** Close to 50 Hz while the lines to France are closed, then falling. Each
   81U trip makes the fall faster. The reading after the blackout means nothing: there is
   no voltage left to measure.
3. **Power on the France lines.** About 1.5 GW of export turns into more than 4 GW of
   import, swings back, and the lines open.
4. **Machines.** #46 north-west, #50 Centre, #54 Catalonia, #58 Cofrentes, #62 Portugal.

## What it depends on

These runs change one thing each and are more useful than the blackout itself:

| Change | Result |
|---|---|
| Out-of-step trip off (`OOS trip` = 0 on relays #41 and #44) | The lines stay closed and the system settles. No blackout |
| No load shed (`t open` = -1 on breakers #143, #147, #151) | The lines never open. Four plants are lost and the system settles |
| No first trip (`t open` = -1 on breaker #67) | The load shed alone trips four southern plants, then the system settles |
| Out-of-step swing time 30 ms instead of 50 (relays #41 and #44) | The east line opens at 0.5 s, too early. Same ending, different order |
| Undervoltage relays of the machines off (`27 pickup` = 0 on #165 to #169) | Two machines run on at about half voltage. It never goes dark |

**The blackout needs the scripted load shed.** The model applies it while its frequency is
still normal, which a real scheme would not do. So the model shows how a separated
peninsula collapses. It does not show that the overvoltage trips alone lead to the
separation.

## How far to trust it

- Relay settings are placed around this model's own voltages. They are not real settings.
- Everything happens about five times faster than on the day, because the model has no
  slow voltage drift. The order carries over, the times do not.
- Eleven buses cannot say which real line, substation or plant mattered.
- The machines have no overload limit. Near the end the Centre plant (2.3 GW) delivers
  about 6 GW, which a real one could not.
- France cannot be disturbed, and the DC link between Spain and France is left out.

`smoke_test.js` checks the opening order, the cause of every relay trip and the final
voltages (`fixture:iberian_cascade` in [VALIDATION.md](../../VALIDATION.md)). That guards
against accidental changes. It does not show that the model is right.

The real event is described in the
[ENTSO-E reports](https://www.entsoe.eu/publications/blackout/28-april-2025-iberian-blackout/).
OpenEMT is not connected with ENTSO-E or with any party to the investigations.
