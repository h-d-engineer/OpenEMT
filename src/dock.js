// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Hiva Nasiri. Commercial licensing: see LICENSING.md
// dock.js: the docked workbench layout (DECISIONS.md 2026-12-11).
//
// The base page is a document: toolbar, canvas, then plots, scrolling. A
// skin whose SKINS entry says dock:true gets a workbench instead: tabbed
// toolbar on top, case tree on the left, sheet in the middle, properties on the
// right, graphs and messages docked, nothing scrolling but the panes.
//
// There is ONE set of controls. Entering the layout MOVES the existing toolbar
// controls into the tabs and leaving puts them back where they were, so a
// control can never exist twice, disagree with itself, or be wired up
// differently in the two layouts. The panes are the same #params, #science and
// #plots elements, placed by CSS under html.dock. Nothing here touches the
// circuit, the solver or the results.
//
// Generic desktop-tool conventions only: plain tabs over labelled groups of
// plain buttons, a tree, docked panes. No product's artwork, wording or name
// (TRADEMARK.md).
//
// Loaded BEFORE ui.js and only defines things; ui.js calls initDock() at boot.

// Below this the panes would leave no usable sheet, so the page layout is kept.
const DOCK_QUERY = '(min-width:1000px) and (min-height:540px)';

// The tabs, as data. An item is either the CSS selector of an existing control
// to move in ('^sel' moves the whole .mode label around it) or a new button
// [label, js, title, icon, id] for an action that so far only had a key or a mouse path.
// smoke_test.js checks that every selector exists in shell.html and that no
// toolbar control is left unreachable in this layout (DOCK_OMIT lists the ones
// left out on purpose).
const DOCK_TABS = [
  { id: 'home', label: 'Home', groups: [
    ['Case', ['#examplesel', '#loadbtn', '#importbtn', '#savebtn', '#linkbtn']],
    ['History', ['#undobtn', '#redobtn']],
    ['Edit', [
      ['Cut', 'copySelection(true)', 'Cut the selected blocks (Ctrl+X)', 'scissors'],
      ['Copy', 'copySelection(false)', 'Copy the selected blocks (Ctrl+C)', 'copy'],
      ['Paste', 'pasteClipboard()', 'Paste, keeping the wiring between copied blocks (Ctrl+V)', 'clipboard-paste'],
      ['Duplicate', 'duplicateSelection()', 'Duplicate the selection in place (Ctrl+D)', 'copy-plus'],
      ['Rotate', 'rotateSelected()', 'Rotate the selection 90 degrees clockwise (R)', 'rotate-cw'],
      '#delbtn', '#clearbtn']],
    ['Sheet', ['#layoutbtn', ['Fit', 'fitView()', 'Zoom to show the whole circuit', 'fullscreen']]]
  ] },
  { id: 'parts', label: 'Components', parts: true, groups: [] },
  { id: 'sim', label: 'Simulation', groups: [
    ['Circuit', ['^#phmode', '^#vconv']],
    ['Run time', ['^#duration', '^#dtus', '^#plotus']],
    ['Power flow', ['#pfbtn', '^#pfinit']]
  ] },
  { id: 'view', label: 'View', groups: [
    ['Panes', [
      ['Case tree', 'dockToggle("tree")', 'Show or hide the case tree on the left', 'list-tree', 'dkbtn-tree'],
      '#parambtn', '#scibtn',
      ['Messages', 'dockToggle("msg")', 'Show or hide the message pane at the bottom', 'message-square', 'dkbtn-msg']]],
    ['Graphs', [
      ['Below sheet', 'dockPlots("below")', 'Dock the graphs under the sheet', 'panel-bottom', 'dkbtn-below'],
      ['Beside sheet', 'dockPlots("side")', 'Dock the graphs to the right of the sheet', 'panel-right', 'dkbtn-side'],
      ['Add graph', 'addPlot()', 'Add an empty graph, then choose its signals', 'chart-spline']]],
    ['Sheet', ['^#flowtoggle', ['Fullscreen', 'toggleFullscreen()', 'Show only the sheet and its panes (Esc to leave)', 'expand']]],
    ['Appearance', ['^#skinsel', '^#docktoggle']]
  ] }
];
// Pinned to the right end of the tab row: the primary verb is never a tab away.
const DOCK_PINNED = ['#runbtn', '#stopbtn'];
// Toolbar controls with nothing to do in this layout: the Components tab
// replaces the Library drawer, the window is always full width, the gear's
// contents are in the tabs, and More only exists on narrow screens.
const DOCK_OMIT = ['morebtn', 'libbtn', 'widebtn', 'simadvbtn', 'loadfile', 'importfile'];

// A button icon from src/icons.svg, which build.py inlines into the page.
function icon(name, cls) {
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
}

let dockOn = false;
let dockMoved = [];       // [element, placeholder comment], in move order
let dockMQ = null, dockRO = null;
let dockTab = 'home';
let treeSig = null;       // what the tree was last built from
const treeOpen = { case: true, results: true, examples: false }; // remembered across rebuilds

function dockPref(key, dflt) {
  try { const v = localStorage.getItem('emt_dk_' + key); return v == null ? dflt : v; } catch (e) { return dflt; }
}
function setDockPref(key, v) {
  try { if (v == null) localStorage.removeItem('emt_dk_' + key); else localStorage.setItem('emt_dk_' + key, String(v)); }
  catch (e) { /* private mode: session only */ }
}

// ---- entering and leaving ----
function dockWanted() { return !!SKIN.dock && dockPref('on', '1') !== '0' && !!dockMQ && dockMQ.matches; }
// Called at boot, on a skin change, on the Docked layout checkbox, and when the
// window crosses DOCK_QUERY.
function syncDock() {
  const want = dockWanted(), was = dockOn;
  // Rebuild when already on: a skin change redraws the component thumbnails.
  if (dockOn) leaveDock();
  if (want) enterDock();
  const row = document.getElementById('dockrow'), box = document.getElementById('docktoggle');
  if (row) row.style.display = SKIN.dock ? '' : 'none'; // meaningless for a skin without the layout
  if (box) box.checked = dockPref('on', '1') !== '0';
  // The sheet has just changed shape completely, so the old camera would crop
  // the circuit: frame it again. Not at boot, where there is nothing loaded.
  if (was !== dockOn && S.plots) { syncCanvasHeight(); fitView(); drawAllPlots(); }
}
function setDockPrefOn(on) { setDockPref('on', on ? '1' : '0'); syncDock(); }

function dockMove(sel, slot) {
  const whole = sel[0] === '^';
  let el = document.querySelector(whole ? sel.slice(1) : sel);
  if (el && whole) el = el.closest('.mode');
  if (!el || !slot) return;
  const ph = document.createComment('dock');
  el.parentNode.insertBefore(ph, el);
  slot.appendChild(el);
  dockMoved.push([el, ph]);
}
function enterDock() {
  dockOn = true;
  closeSimAdv(); closePicker();
  document.documentElement.classList.add('dock');
  const rb = document.getElementById('ribbon');
  rb.innerHTML = '<div class="rb-tabs">' + DOCK_TABS.map(t =>
      '<button type="button" class="rb-tab" data-tab="' + t.id + '" onclick="dockShowTab(\'' + t.id + '\')">' + t.label + '</button>').join('')
    + '<span class="flexpad"></span><span class="rb-pin"></span></div>'
    + DOCK_TABS.map(t => '<div class="rb-panel" data-tab="' + t.id + '">' + (t.parts ? dockPartsHtml()
      : t.groups.map(([name, items]) => '<div class="rb-group"><div class="rb-items">' + items.map(it =>
          Array.isArray(it) ? '<button type="button"' + (it[4] ? ' id="' + it[4] + '"' : '') + ' title="' + escAttr(it[2]) + '" onclick="' + escAttr(it[1]) + '">' + icon(it[3]) + it[0] + '</button>'
            : '<span class="rb-slot" data-take="' + escAttr(it) + '"></span>').join('')
        + '</div><div class="rb-name">' + name + '</div></div>').join('')) + '</div>').join('');
  rb.querySelectorAll('.rb-slot').forEach(s => dockMove(s.dataset.take, s));
  DOCK_PINNED.forEach(sel => dockMove(sel, rb.querySelector('.rb-pin')));
  dockMove('#stat', document.getElementById('dockstat'));
  ['#params', '#science'].forEach(sel => dockMove(sel, document.getElementById('propdock')));
  // Into .cnvwrap, the element that goes fullscreen, so the graphs and their
  // signal list come along.
  ['#plotdock', '#picker'].forEach(sel => dockMove(sel, document.querySelector('.cnvwrap')));
  const parts = rb.querySelector('.rb-panel[data-tab=parts]');
  attachPalItemDrag(parts);
  // A mouse wheel over the component strip scrolls it sideways, which is the
  // only direction it can go on a window too narrow to show every part.
  parts.addEventListener('wheel', e => {
    if (parts.scrollWidth <= parts.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    parts.scrollLeft += e.deltaY; e.preventDefault();
  }, { passive: false });
  dockShowTab(dockTab);
  applyDockPanes();
  treeSig = null; syncTree(); renderMessages();
  if (typeof ResizeObserver !== 'undefined') {
    // The sheet and the graphs resize with the panes, not just the window.
    dockRO = new ResizeObserver(dockRelayout);
    dockRO.observe(cnv); dockRO.observe(document.getElementById('plotdock'));
  }
}
function leaveDock() {
  if (dockRO) { dockRO.disconnect(); dockRO = null; }
  closePicker();
  // Last out, first back: two controls that were neighbours each mark their own
  // place, so any order restores them, but reversing keeps that obvious.
  dockMoved.reverse().forEach(([el, ph]) => ph.replaceWith(el));
  dockMoved = [];
  document.getElementById('ribbon').innerHTML = '';
  document.documentElement.classList.remove('dock', 'dk-side', 'dk-notree', 'dk-nomsg');
  dockOn = false;
}
// Re-derive the camera aspect and redraw after anything changed size. At boot
// the plots do not exist yet and ui.js does its own first layout.
function dockRelayout() {
  if (!S.plots) return;
  syncCanvasHeight(); onCanvasResize(); drawAllPlots();
}
function dockShowTab(id) {
  dockTab = id;
  document.querySelectorAll('#ribbon [data-tab]').forEach(el => {
    const on = el.dataset.tab === id;
    el.classList.toggle('on', on);
    if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
function dockPartsHtml() {
  return Object.entries(PAL_CATS).map(([cat, list]) => '<div class="rb-group"><div class="rb-parts">'
    + list.map(([type, label]) => '<button type="button" class="palitem" data-type="' + type + '" title="'
      + escAttr(DEFS[type].label) + ': click to place it, or drag it onto the sheet">' + paletteThumb(type) + '<span>' + label + '</span></button>').join('')
    + '</div><div class="rb-name">' + PAL_CAT_LABELS[cat] + '</div></div>').join('');
}

// What the help panel says differently here (buildHelp, keyed like CANVAS_HELP).
const DOCK_HELP = {
  'Place a block': 'Open the Components tab, then click a part to drop it or drag it onto the sheet.',
  'Edit a block': 'Click it on the sheet or in the case tree. Parameters, then the physics and equations, appear on the right.',
  'Resize': 'Drag the bar between two panes, or the tab under any graph. Double-click it to reset.',
  'Graph a result': 'Click a name under Results in the case tree to open a new graph of it.'
};

// ---- panes ----
function applyDockPanes() {
  const c = document.documentElement.classList;
  const tree = dockPref('tree', '1') !== '0', msg = dockPref('msg', '1') !== '0', side = dockPref('plots', 'below') === 'side';
  c.toggle('dk-notree', !tree); c.toggle('dk-nomsg', !msg); c.toggle('dk-side', side);
  const mark = (id, on) => { const b = document.getElementById(id); if (b) b.classList.toggle('on', on); };
  mark('dkbtn-tree', tree); mark('dkbtn-msg', msg); mark('dkbtn-below', !side); mark('dkbtn-side', side);
  DOCK_SPLITS.forEach(s => {
    const v = +dockPref('w_' + s, 0);
    if (v > 0) document.documentElement.style.setProperty('--dk-' + s, v + 'px');
    else document.documentElement.style.removeProperty('--dk-' + s);
  });
}
function dockToggle(pane) { setDockPref(pane, dockPref(pane, '1') !== '0' ? '0' : '1'); applyDockPanes(); }
function dockPlots(where) { setDockPref('plots', where === 'side' ? 'side' : 'below'); applyDockPanes(); }

// Splitters. Each owns one CSS length, --dk-<name>, whose default and limits
// live in the stylesheet; a drag overrides it and a double click clears it.
// Graphs keep separate sizes for the two positions, since a height is not a
// sensible width.
const DOCK_SPLITS = ['tree', 'prop', 'plotw', 'ploth', 'msg'];
function bindSplitters() {
  document.querySelectorAll('.dksplit').forEach(el => {
    let d = null;
    const name = () => el.dataset.split === 'plot' ? (document.documentElement.classList.contains('dk-side') ? 'plotw' : 'ploth') : el.dataset.split;
    const pane = () => document.getElementById(el.dataset.pane);
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* no active pointer session */ }
      const n = name(), horiz = n === 'tree' || n === 'prop' || n === 'plotw';
      const r = pane().getBoundingClientRect();
      d = { n, horiz, at: horiz ? e.clientX : e.clientY, size: horiz ? r.width : r.height, v: 0 };
    });
    el.addEventListener('pointermove', e => {
      if (!d) return;
      const move = (d.horiz ? e.clientX : e.clientY) - d.at;
      d.v = Math.max(80, Math.round(d.size + (d.n === 'tree' ? move : -move))); // every other pane grows toward the sheet
      document.documentElement.style.setProperty('--dk-' + d.n, d.v + 'px');
    });
    const end = () => { if (d && d.v) setDockPref('w_' + d.n, d.v); d = null; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('dblclick', () => { setDockPref('w_' + name(), null); applyDockPanes(); });
  });
}

// ---- case tree ----
// Blocks by category, the last run's signals, and the shipped examples. Built
// from S and sigIndex, never a second model: render() calls syncTree() on every
// frame, so the rebuild is skipped unless something it lists has changed.
function syncTree() {
  if (!dockOn) return;
  const el = document.getElementById('casetree');
  const sig = projName + '|' + S.blocks.map(b => b.id + b.type + ((b.params && b.params.name) || '')).join() + '|' + (live ? Object.keys(sigIndex).join() : '');
  if (sig !== treeSig) { treeSig = sig; buildTree(el); }
  const cnt = document.getElementById('dockcount');
  const n = S.blocks.length, w = S.wires.length;
  const txt = n + ' block' + (n === 1 ? '' : 's') + ', ' + w + ' wire' + (w === 1 ? '' : 's');
  if (cnt && cnt.textContent !== txt) cnt.textContent = txt;
  const want = S.sel.join();
  if (el.dataset.sel !== want) {
    el.dataset.sel = want;
    el.querySelectorAll('[data-block]').forEach(b => b.classList.toggle('on', S.sel.includes(+b.dataset.block)));
  }
}
function buildTree(el) {
  const node = (key, label, body) => '<details data-key="' + key + '"' + (treeOpen[key] !== false ? ' open' : '') + '><summary>' + label + '</summary><div class="tr-kids">' + body + '</div></details>';
  const count = n => ' <span class="fdim">(' + n + ')</span>';
  const byCat = {};
  S.blocks.forEach(b => { const c = BLOCK_CAT[b.type] || 'meas'; (byCat[c] || (byCat[c] = [])).push(b); });
  const blocks = Object.keys(PAL_CATS).filter(c => byCat[c]).map(c =>
    node('c-' + c, PAL_CAT_LABELS[c] + count(byCat[c].length), byCat[c].map(b =>
      '<button type="button" data-block="' + b.id + '">' + findRowLabel(b) + '</button>').join(''))).join('');
  const groups = {};
  if (live) Object.values(sigIndex).forEach(s => (groups[s.groupKey] || (groups[s.groupKey] = { label: s.group, n: 0 })).n++);
  const sigs = Object.keys(groups).map(gk => '<button type="button" data-graph="' + escAttr(gk) + '" title="Open a new graph of these signals">'
    + escAttr(groups[gk].label) + count(groups[gk].n) + '</button>').join('');
  const top = el.scrollTop;
  el.innerHTML = '<div class="dk-hd">Case</div>'
    + node('case', escAttr(projName.replace(/\.json$/i, '')), blocks || '<div class="hint">Empty. Place parts from the Components tab.</div>')
    + node('results', 'Results', sigs || '<div class="hint">Run to list signals.</div>')
    + node('examples', 'Examples' + count(Object.keys(EXAMPLES).length), Object.keys(EXAMPLES).sort().map(n =>
      '<button type="button" data-example="' + escAttr(n) + '">' + escAttr(n) + '</button>').join(''));
  el.scrollTop = top;
  el.dataset.sel = '?'; // force the selection marks to be reapplied
}
function bindTree() {
  const el = document.getElementById('casetree');
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.block) revealBlock(+b.dataset.block, true);
    else if (b.dataset.example) loadExampleByName(b.dataset.example);
    else if (b.dataset.graph) graphSignalGroup(b.dataset.graph);
  });
  // 'toggle' does not bubble, so listen in the capture phase.
  el.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.key) treeOpen[e.target.dataset.key] = e.target.open; }, true);
}
// A new graph of one block's basic waveforms: its voltage, or its current. The
// derived quantities (RMS, power) are one click away under Signals; putting
// them on the same axis would flatten the waveform to a line.
function graphSignalGroup(gk) {
  const all = Object.values(sigIndex).filter(s => s.groupKey === gk);
  if (!all.length) return;
  const base = all.filter(s => s.quantity === 'V' || s.quantity === 'I');
  const id = nextPlotId++;
  S.plots.push({ id, title: all[0].group, auto: null, sigs: (base.length ? base : all).map(s => ({ key: s.key, axis: 'L' })) });
  renderPlots();
  const card = document.querySelector('#plots [data-plot="' + id + '"]');
  if (card) card.scrollIntoView({ block: 'nearest' });
}

// ---- messages ----
// Everything the notice band and the status line said, in order. Recorded in
// every layout, so switching to this one does not start with an empty history.
const MSG_MAX = 200;
const msgLog = []; // { at, level: 'info'|'warn'|'err', text, proj }
function logMsg(level, text) {
  if (!text) return;
  msgLog.push({ at: new Date(), level, text, proj: projName });
  if (msgLog.length > MSG_MAX) msgLog.shift();
  if (!dockOn) return;
  // The band is hidden here, so a problem must never land in a closed pane.
  if (level !== 'info' && dockPref('msg', '1') === '0') dockToggle('msg');
  renderMessages();
}
function renderMessages() {
  const el = document.getElementById('msglist');
  if (!el || !dockOn) return;
  const tag = { info: 'Info', warn: 'Warning', err: 'Error' };
  el.innerHTML = msgLog.map(m => {
    // "#7" names a block of the circuit the message was about. Link it only
    // while that circuit is still the open one and still has that block.
    const text = escAttr(m.text).replace(/(^|[^&\w])#(\d+)\b/g, (all, pre, id) =>
      m.proj === projName && S.blocks.some(b => b.id === +id) ? pre + '<button type="button" data-block="' + id + '" title="Show this block">#' + id + '</button>' : all);
    return '<div class="msg ' + m.level + '"><span class="msg-t">' + m.at.toTimeString().slice(0, 8) + '</span><span class="msg-l">' + tag[m.level] + '</span><span>' + text + '</span></div>';
  }).join('');
  el.scrollTop = el.scrollHeight;
}
function clearMessages() { msgLog.length = 0; renderMessages(); }

function initDock() {
  bindSplitters(); bindTree();
  document.getElementById('msglist').addEventListener('click', e => {
    const b = e.target.closest('[data-block]');
    if (b) revealBlock(+b.dataset.block, true);
  });
  // A dozen places write #stat directly, so watch the element rather than
  // trusting each of them to remember the log. Progress is not a message.
  const stat = document.getElementById('stat');
  new MutationObserver(() => {
    const t = stat.textContent.trim();
    if (t && !/^(Running|Loading)…/.test(t)) logMsg('info', t);
  }).observe(stat, { childList: true, characterData: true, subtree: true });
  dockMQ = matchMedia(DOCK_QUERY);
  dockMQ.addEventListener('change', syncDock);
}
