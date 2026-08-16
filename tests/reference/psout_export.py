#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (C) 2026 Hiva Nasiri. Commercial licensing: see LICENSING.md
"""Export an EMTDC .psout run to the flat CSV the promotion step consumes.

WHY PYTHON IS ALLOWED HERE AND NOWHERE ELSE IN THE CROSS-CHECK.
The gate (tests/reference/run.js) must run on any machine, in CI, with no PSCAD
and no Python: it reads a committed CSV and compares it against OpenEMT. Case
PROMOTION is already manual, already machine-specific, and already requires a
PSCAD installation, so a Python dependency there costs nothing in portability.
The boundary was already drawn in the right place; this sits on the PSCAD side
of it and the committed artifact is unchanged.

WHY .psout RATHER THAN .out.
  - It is MHI's own published reader (`mhi-psout` on PyPI), so this is a vendor
    API and not reverse engineering. That removes the EULA section 8 concern
    that made the ASCII path preferable in the first place.
  - The file is roughly 3x smaller (measured: 1.82 MB against 5.30 MB for the
    same run) and stays usable inside PSCAD as a plot resource, so a case can be
    re-examined without re-running it.
  - The structure is self-describing. Channels arrive as named calls with their
    per-phase traces nested underneath, so nothing depends on reconstructing
    column positions from a `dim` attribute, which is the one place the ASCII
    reader can silently put a scalar on the wrong data.

The ASCII reader (pscad_out.js) is kept. It is the fallback when Python is not
available, and having two independent paths to the same numbers is how this
exporter was verified in the first place.

Usage: python psout_export.py <file.psout> <out.csv> [--run N]
"""

import sys
import csv
import argparse

try:
    import mhi.psout
except ImportError:
    sys.exit("mhi.psout is not installed. In a venv:  pip install mhi-psout")

# A three-wide output channel is labelled A/B/C, matching the phase naming used
# everywhere else in this project and the names pscad_out.js produces, so a case
# can switch between the two readers without touching its channel map.
PHASE_SUFFIX = ["A", "B", "C"]


def collect(file, run):
    """Return (time, [(name, values)]) for every trace in the run."""
    out = []
    domain = None

    def walk(call):
        nonlocal domain
        kids = list(call.calls())
        # Call metadata is reached through get(), not through attributes: a Call
        # has no .source or .name, and getattr(call, "source", None) therefore
        # returns None for every node and silently matches nothing. That failure
        # mode reported "this run contains no traces" on a file that plainly had
        # six of them, which is the same shape as the guards this project has
        # shipped that could never fire.
        if call.get("Source") == "PGB":
            name = call.get("Name")
            traces = []
            for rec in kids:
                traces.extend(rec.calls())
            for i, tc in enumerate(traces):
                tr = run.trace(tc)
                if domain is None:
                    domain = list(tr.domain.data)
                if len(traces) == 1:
                    label = name
                elif len(traces) == 3:
                    label = "%s:%s" % (name, PHASE_SUFFIX[i])
                else:
                    label = "%s:%d" % (name, i + 1)
                out.append((label, list(tr.data)))
            return
        for k in kids:
            walk(k)

    walk(file.call("Root"))
    if domain is None:
        sys.exit(
            "This run contains no traces, so it recorded no data.\n"
            "  In PSCAD a signal is only recorded if an Output Channel component is\n"
            "  placed and wired to it and shown on a graph. Enabling a monitoring\n"
            "  output on a component creates the signal but does not record it."
        )
    return domain, out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("psout")
    ap.add_argument("csv")
    ap.add_argument("--run", type=int, default=0)
    a = ap.parse_args()

    with mhi.psout.File(a.psout) as f:
        run = f.run(a.run)
        t, chans = collect(f, run)

    n = len(t)
    bad = [nm for nm, v in chans if len(v) != n]
    if bad:
        sys.exit("trace length disagrees with the time domain for: " + ", ".join(bad))

    with open(a.csv, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["time"] + [nm for nm, _ in chans])
        for i in range(n):
            w.writerow(["%.17g" % t[i]] + ["%.17g" % v[i] for _, v in chans])

    print("psout_export: %d samples, %d channels -> %s" % (n, len(chans), a.csv))
    for nm, _ in chans:
        print("  " + nm)


if __name__ == "__main__":
    main()
