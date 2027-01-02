#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (C) 2026 Hiva Nasiri. Commercial licensing: see LICENSING.md
"""Assemble standalone index.html from src/. Run: python3 build.py"""
import json
import pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'
shell = (src / 'shell.html').read_text(encoding='utf-8')
blocks_js = (src / 'blocks.js').read_text(encoding='utf-8')
solver_js = (src / 'solver.js').read_text(encoding='utf-8')
import_js = (src / 'import.js').read_text(encoding='utf-8')

# Worker script = blocks.js + solver.js (both pure, no DOM refs) + a small
# bootstrap. `simulate()` in solver.js is the shared numeric core: this is
# the ONLY place its output is streamed cross-thread, so the bootstrap must
# only postMessage plain data (never live element objects, which hold
# closures postMessage cannot clone). See SPEC.md section 1.
worker_bootstrap = """
var S = { blocks: [], wires: [] };
self.onmessage = function (ev) {
  try {
    var d = ev.data;
    S.blocks = d.blocks; S.wires = d.wires; S.vconv = (d.vconv === 'll') ? 'll' : 'ph';
    var r = simulate(d.nph, d.Tms, function (chunk) { self.postMessage({ type: 'chunk', chunk: chunk }); }, d.dtUs, d.plotUs);
    if (r && r.err) { self.postMessage({ type: 'error', message: r.err }); return; }
    self.postMessage({ type: 'done', stat: r.stat });
  } catch (err) {
    self.postMessage({ type: 'error', message: String((err && err.stack) || err) });
  }
};
"""
worker_src = blocks_js + '\n' + solver_js + '\n' + worker_bootstrap

# Shipped examples are embedded in the bundle rather than fetched, so the
# Examples menu and ?example= deep links work from file:// and offline, not
# only when served. Minified (no indentation) because the on-disk files are
# saved with indent=1 purely for git-diff readability, which the browser has no
# use for. Sorted so the build stays reproducible across filesystems.
examples = {}
for f in sorted((root / 'examples').glob('*.json')):
    examples[f.stem] = json.loads(f.read_text(encoding='utf-8'))

# pfInit/pfV are DERIVED state: a saved power-flow operating point. Committing
# them makes an example ship one session's solve instead of a model, and the EMT
# run STARTS from it, so results silently change. The rule already exists for
# examples/ but was only ever enforced by memory; embedding them in the shipped
# artifact is exactly where that failure would become invisible, so the build
# refuses it.
polluted = [
    f'{name}: block {b.get("id")} ({b.get("type")}) has {k}'
    for name, d in examples.items()
    for b in d.get('blocks', [])
    for k in ('pfInit', 'pfV')
    if k in b
]
if polluted:
    raise SystemExit(
        'BUILD ABORTED: derived power-flow state found in examples/:\n  '
        + '\n  '.join(polluted)
        + '\nStrip pfInit/pfV before committing: they are one session\'s solve, not\n'
          'part of the model, and the EMT run starts from them.')
examples_json = json.dumps(examples, separators=(',', ':'), sort_keys=True)

# Per-block verification tier, parsed out of the VALIDATION.md scoreboard so the
# app and the document cannot disagree. Deliberately NOT a second copy of the
# list in src/: a hand-maintained duplicate of an accuracy claim is exactly the
# kind of thing that goes stale silently, and a stale accuracy claim is worse
# than none because someone relies on it. smoke_test.js separately asserts the
# scoreboard covers every DEFS type exactly once; this only has to fail loudly
# if the section it parses stops being there at all.
import re
_val = (root / 'VALIDATION.md').read_text(encoding='utf-8')
_scb = _val.split('## Scoreboard')[1].split('## Harness')[0] if '## Scoreboard' in _val else ''
tiers = {}
for _tier in ('High', 'Medium', 'Low'):
    _m = re.search(r'\*\*' + _tier + r'\*\*\s*\|([^|]*)\|', _scb)
    if _m:
        for _t in re.findall(r'`([a-z0-9_]+)`', _m.group(1)):
            tiers[_t] = _tier
if len(tiers) < 20 or not all(t in tiers.values() for t in ('High', 'Medium', 'Low')):
    raise SystemExit(
        f'BUILD ABORTED: could not parse the VALIDATION.md scoreboard (got {len(tiers)} blocks).\n'
        'The app shows each block\'s verification tier from that table. If the table moved or\n'
        'changed shape, fix this parser rather than shipping an app with no accuracy status.')
tiers_json = json.dumps(tiers, separators=(',', ':'), sort_keys=True)

# Which blocks have a REFERENCE-TOOL cross-check, parsed from the same scoreboard
# section so the app cannot claim something the document does not. Until
# 2026-08-16 the in-app verification note told every user, for every block, that
# no block had been cross-checked against a commercial EMT program. That was true
# when it was written and stopped being true the moment the first case landed,
# and a hardcoded accuracy claim that has quietly gone stale is worse than none
# because someone relies on it. Rows look like:
#   | `case_id` | `src`, `rlc` | PSCAD 5.1 Free / EMTDC, ... | result... |
# Regex-free on the row split for the same reason the C37.112 drift guard was
# rewritten: a pattern that silently matches nothing passes forever.
xcheck = {}
for _line in _scb.splitlines():
    if not _line.strip().startswith('|'):
        continue
    _cells = [c.strip() for c in _line.strip().strip('|').split('|')]
    if len(_cells) < 4 or not _cells[0].startswith('`'):
        continue                      # header, separator, or the priority table
    _case = _cells[0].strip('`')
    _tool = _cells[2].split('/')[0].strip()
    for _b in re.findall(r'`([a-z0-9_]+)`', _cells[1]):
        xcheck[_b] = {'case': _case, 'tool': _tool}
# No assertion on the count: zero is a legitimate state (it was the state for
# months) and will be again for any fork that strips the cases. But every block
# named here must exist in the tier table, or the row is naming something that
# is not a block.
_unknown = sorted(set(xcheck) - set(tiers))
if _unknown:
    raise SystemExit(
        'BUILD ABORTED: the VALIDATION.md cross-check table names block(s) that are not in\n'
        f'the tier table: {", ".join(_unknown)}.\n'
        'Either the name is wrong or the scoreboard is inconsistent; the app would show a\n'
        'cross-check badge for a block that does not exist.')
xcheck_json = json.dumps(xcheck, separators=(',', ':'), sort_keys=True)

out = (shell
       .replace('<!--__ICONS__-->', (src / 'icons.svg').read_text(encoding='utf-8').rstrip())
       .replace('/*__BLOCKS_JS__*/', blocks_js)
       .replace('/*__SOLVER_JS__*/', solver_js)
       .replace('/*__IMPORT_JS__*/', import_js)
       .replace('/*__DOCK_JS__*/', (src / 'dock.js').read_text(encoding='utf-8'))
       .replace('/*__UI_JS__*/', (src / 'ui.js').read_text(encoding='utf-8'))
       .replace('/*__EXAMPLES_JSON__*/', examples_json)
       .replace('/*__VALIDATION_TIERS__*/', tiers_json)
       .replace('/*__VALIDATION_XCHECK__*/', xcheck_json)
       .replace('/*__WORKER_SRC__*/', json.dumps(worker_src)))
# newline='\n' is deliberate: write_text() defaults to text mode, which on
# Windows translates '\n' to '\r\n'. That made every build emit CRLF while the
# repo stores LF (.gitattributes), so a rebuild always showed index.html as
# modified with a phantom line-ending-only diff. Writing LF explicitly keeps
# the build byte-identical on Windows, macOS, and Linux.
# index.html is the artifact users actually receive: a single file, often saved
# and passed around detached from the repository. If it ships without the
# licence notice, the thing in the user's hands carries no licence at all. The
# notice lives in src/shell.html (so it cannot drift from an injected copy) and
# this guard fails the build loudly if it ever stops arriving.
#
# It deliberately checks the notice BLOCK, in the file's opening bytes, and not
# the bare SPDX tag. Every module under src/ carries its own SPDX header, so
# those tags are concatenated into the bundle regardless; a guard looking for
# one would pass even with the top-level notice deleted, which is exactly the
# failure it exists to catch. First version of this guard had that bug.
HEAD = out[:2000]
for required in ('SPDX-License-Identifier: AGPL-3.0-only',
                 'Copyright (C) 2026 Hiva Nasiri',
                 'GNU\n  Affero General Public License, version 3 only'):
    if required not in HEAD:
        raise SystemExit(
            f'BUILD ABORTED: {required!r} missing from the first 2000 bytes of index.html.\n'
            'The licence notice must survive into the distributed artifact and must be\n'
            'visible at the top of it. Restore the comment block after <!DOCTYPE html>\n'
            'in src/shell.html.')

with open(root / 'index.html', 'w', encoding='utf-8', newline='\n') as f:
    f.write(out)
FLOPPY = 1474560  # 1.44 MB, 3.5-inch HD. Yes, really: it still fits.
print(f'index.html written ({len(out):,} bytes, licence notice present, '
      f'{len(examples)} examples embedded, {100 * len(out) / FLOPPY:.0f}% of a floppy)')
