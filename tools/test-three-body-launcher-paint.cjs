// Helper of tools/test-three-body-launcher-paint.ps1 (the offline test of the launcher change in
// tools/pending/three-body/stage10/launcher-paint.patch). It is not a test of its own: the PowerShell test writes a
// JSON file of tasks and reads back one JSON array of checks ({name, ok, detail}) from this helper's output.
//
// Tasks:
//   limits    {bridge}                          the bridge's limits for the setup list, read from its source
//   manifest  {bridge, file, project, lines}    the list read the way the bridge reads it (lifeLoadManifest)
//   small     {label, file, folder, check}      the small step under node, outside and inside a world
//   paint     {label, file, folder, check, smallCheck, full, paint, standIn}
//             the small step, then the paint step with no word, in the stand-in engine of
//             tools/test-three-body-puck-paint.cjs (its makeGame is taken from that file's text, read only)
// Nothing is written anywhere; no game is started; no file outside the arguments is read.
// usage: node tools/test-three-body-launcher-paint.cjs <tasks.json>
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');

const out = [];
const check = (name, ok, detail) => out.push({ name, ok: !!ok, detail: ok || detail === undefined ? '' : String(detail).slice(0, 240) });
const guard = (name, f) => { try { f(); } catch (e) { check(name + ': threw', false, String(e && e.stack || e)); } };

// ---- the bridge's limits, read from its source (tools/LocalRangeBridge.cpp)
function bridgeLimits(file) {
  const src = fs.readFileSync(file, 'utf8');
  const lines = src.split('\n');
  const find = (what, re) => {
    for (let i = 0; i < lines.length; i++) { const m = lines[i].match(re); if (m) return { line: i + 1, m }; }
    throw new Error('the bridge source has no ' + what);
  };
  const st = find('struct LifeStep', /struct LifeStep\{char kind;bool wait;char target\[(\d+)\];char check\[2\]\[(\d+)\];\};/);
  const arr = find('lifeSteps array', /static LifeStep lifeSteps\[(\d+)\];/);
  const cnt = find('step count bound', /if\(lifeStepCount>=(\d+)\)\{valid=false;break;\}/);
  const ln = find('line buffer', /char line\[(\d+)\];bool valid=true;/);
  const fields = find('field split', /while\(count<(\d+)\)\{fields\[count\+\+\]=cursor;/);
  const rule = find('kind and target rule', /\(fields\[0\]\[0\]!='S'&&fields\[0\]\[0\]!='C'\)\|\|fields\[0\]\[1\]\|\|strlen\(fields\[2\]\)>=sizeof\(step\.target\)\|\|strstr\(fields\[2\],"\.\."\)\|\|strchr\(fields\[2\],':'\)/);
  const nocheck = find('script step needs a check', /if\(step\.kind=='S'&&!step\.check\[0\]\[0\]\)valid=false;/);
  const srcBuf = find('script buffer', /static char source\[(\d+)\];static wchar_t script\[(\d+)\];/);
  const outBuf = find('reply buffer', /static char lifeOutput\[(\d+)\];/);
  const cut = find('reply cut', /if\(keep>capacity\/(\d+)\)keep=capacity\/(\d+);/);
  const aux = find('Aux passed over', /wcscmp\(params\.result\.data,L"Aux"\)!=0/);
  const hold = find('check text searched anywhere', /if\(step\.check\[i\]\[0\]&&!strstr\(lifeOutput,step\.check\[i\]\)\)return false;/);
  const L = {
    target: +st.m[1], check: +st.m[2], steps: +arr.m[1], count: +cnt.m[1], line: +ln.m[1], fields: +fields.m[1],
    source: +srcBuf.m[1], output: +outBuf.m[1], cutDiv: +cut.m[1],
    read: [st, arr, cnt, ln, fields, rule, nocheck, srcBuf, outBuf, cut, aux, hold].map(x => x.line)
  };
  if (+cut.m[1] !== +cut.m[2]) throw new Error('the reply cut reads two different divisors');
  return L;
}

// ---- lifeLoadManifest, step for step: fgets(line, size), cut at \r or \n, skip empty, at most `count` steps, up to
// `fields` fields split at tabs (the last keeps the rest), the kind S or C alone, the target under `target` bytes with
// no ".." and no ":", each check under `check` bytes, a script step with a first check.
function loadManifest(buf, L) {
  const steps = [];
  const raw = [];
  let pos = 0;
  while (pos < buf.length) {
    let end = pos;
    while (end < buf.length && end - pos < L.line - 1 && buf[end] !== 0x0a) end++;
    if (end < buf.length && buf[end] === 0x0a && end - pos < L.line - 1) end++;
    raw.push(buf.slice(pos, end)); pos = end;
  }
  for (const piece of raw) {
    let s = piece;
    const cr = s.findIndex(b => b === 0x0d || b === 0x0a);
    if (cr >= 0) s = s.slice(0, cr);
    if (!s.length) continue;
    if (steps.length >= L.count) return { valid: false, why: 'more than ' + L.count + ' steps', steps };
    const fields = [];
    let start = 0;
    while (fields.length < L.fields) {
      const tab = s.indexOf(0x09, start);
      if (tab < 0) { fields.push(s.slice(start)); break; }
      if (fields.length === L.fields - 1) { fields.push(s.slice(start)); break; }
      fields.push(s.slice(start, tab)); start = tab + 1;
    }
    const f = fields.map(b => b.toString('latin1'));
    if (f.length < 3 || (f[0][0] !== 'S' && f[0][0] !== 'C') || f[0].length !== 1 || fields[2].length >= L.target ||
        f[2].includes('..') || f[2].includes(':')) return { valid: false, why: 'bad kind or target: ' + f.join(' | '), steps };
    const st = { kind: f[0], wait: f[1] === '1' || (f[1] || '')[0] === '1', target: f[2], check: [] };
    for (let i = 0; i < 2; i++) if (f.length > 3 + i) {
      if (fields[3 + i].length >= L.check) return { valid: false, why: 'check too long: ' + f[3 + i], steps };
      st.check.push(fields[3 + i].toString('utf8'));
    }
    if (st.kind === 'S' && !st.check[0]) return { valid: false, why: 'script step with no check: ' + f[2], steps };
    steps.push(st);
  }
  if (!steps.length) return { valid: false, why: 'no step', steps };
  return { valid: true, steps, raw: raw.length };
}

// The reply as the bridge keeps it: UTF-8 into the buffer (capacity - 1 bytes); longer, only the first
// capacity / cutDiv UTF-16 units.
function bridgeKeeps(reply, L) {
  if (typeof reply !== 'string' || reply.length < 1 || reply === 'Aux') return null;
  if (Buffer.byteLength(reply, 'utf8') <= L.output - 1) return reply;
  return reply.slice(0, Math.floor(L.output / L.cutDiv));
}
const holds = (reply, text) => typeof reply === 'string' && reply.indexOf(text) >= 0;

// ---- the stand-in engine of tools/test-three-body-puck-paint.cjs, taken from its text (read only, not changed)
function standIn(testFile, rootDir) {
  const src = fs.readFileSync(testFile, 'utf8');
  const A = 'const hueOf = ', B = '\n// ---- helpers';
  const a = src.indexOf(A), b = src.indexOf(B);
  if (a < 0 || b < a || src.indexOf(A, a + 1) >= 0 || src.indexOf(B, b + 1) >= 0)
    throw new Error('the paint test no longer holds its stand-in between "' + A + '" and "// ---- helpers" once');
  const body = src.slice(a, b);
  if (!/function makeGame\(opt = \{\}\)/.test(body)) throw new Error('the paint test no longer defines makeGame there');
  const f = new Function('require', 'vm', 'fs', 'path', 'ROOT_DIR', '"use strict";\n' + body + '\nreturn { makeGame, NAMES, BCL };');
  return f(require, vm, fs, path, rootDir);
}

function smallTask(t) {
  const P = 'small step [' + t.label + ']: ';
  const buf = fs.readFileSync(t.file);
  const text = buf.toString('utf8');
  check(P + 'no byte order mark, only ASCII (tab, LF, printable)', !(buf[0] === 0xef && buf[1] === 0xbb) && buf.every(c => c === 0x0a || c === 0x09 || (c >= 0x20 && c <= 0x7e)),
    'first bytes ' + Array.from(buf.slice(0, 3)).join(','));
  check(P + 'under 65,535 bytes', buf.length < 65535, buf.length);
  const back = t.folder.replace(/\//g, '\\');
  const leaf = t.folder.split('/').pop();
  check(P + 'the folder is not in clear text (whole, with backslashes, its last part)',
    !text.includes(t.folder) && !text.includes(back) && !(leaf.length >= 4 && text.includes(leaf)));
  // Outside the world: 'Aux', nothing set.
  const c0 = { console: undefined }; c0.global = c0; vm.createContext(c0);
  let r0, e0 = null;
  try { r0 = vm.runInContext(text, c0); } catch (e) { e0 = e; }
  check(P + "outside a world (GWorld undefined) it answers 'Aux' and sets nothing",
    !e0 && r0 === 'Aux' && !('threeBodyPaintRoot' in c0) && !('threeBodyPaintLight' in c0), e0 ? String(e0) : JSON.stringify(r0));
  // In a world.
  const c1 = { GWorld: { world: 'w' } }; c1.global = c1; vm.createContext(c1);
  let r1, e1 = null;
  try { r1 = vm.runInContext(text, c1); } catch (e) { e1 = e; }
  check(P + 'in a world it sets global.threeBodyPaintRoot to the folder (forward slashes, no trailing slash)',
    !e1 && c1.threeBodyPaintRoot === t.folder, e1 ? String(e1) : 'got length ' + String(c1.threeBodyPaintRoot || '').length + ', wanted ' + t.folder.length);
  check(P + "in a world it sets global.threeBodyPaintLight to 'emissive-top'", !e1 && c1.threeBodyPaintLight === 'emissive-top', String(c1.threeBodyPaintLight));
  const want = JSON.stringify({ step: 'three-body-paint-root', installed: true, length: t.folder.length });
  check(P + 'its reply is ' + want.replace(/\d+\}$/, 'N}') + ' with N the folder\'s length', r1 === want, String(r1).slice(0, 120));
  check(P + 'its reply holds the list\'s check text for it', holds(r1, t.check), 'check ' + t.check);
  // In a world where an earlier run left other values: both are set again, not kept (added by the checker).
  const c2 = { GWorld: { world: 'w' }, threeBodyPaintRoot: 'elsewhere/old', threeBodyPaintLight: 'both' }; c2.global = c2; vm.createContext(c2);
  let e2 = null;
  try { vm.runInContext(text, c2); } catch (e) { e2 = e; }
  check(P + 'in a world that already holds another folder and light, it sets both again',
    !e2 && c2.threeBodyPaintRoot === t.folder && c2.threeBodyPaintLight === 'emissive-top', e2 ? String(e2) : 'light ' + String(c2.threeBodyPaintLight));
}

function paintTask(t, L) {
  const P = 'paint step [' + t.label + ']: ';
  const S = standIn(t.standIn, t.rootDir);
  const small = fs.readFileSync(t.file, 'utf8');
  const paint = fs.readFileSync(t.paint, 'utf8');
  const prefix = '{"step":"three-body-puck-paint","installed":true,"bodies":3,';
  const READY = t.folder + '/runtime/puck-textures/ready/';
  const game = opt => {
    const g = S.makeGame(opt || {});
    g.files = {};
    for (const b of S.NAMES) g.files[READY + b + '/' + S.BCL + '.png'] = { w: 2048, h: 2048 };
    g.calls = [];
    return g;
  };
  const runSmall = g => vm.runInContext(small, g.ctx);
  const runPaint = g => { delete g.ctx.scriptStageWord; delete g.ctx.scriptStageLogs; return vm.runInContext(paint, g.ctx); };
  const parse = s => { try { return JSON.parse(s); } catch (e) { return {}; } };

  const g = game();
  const rs = runSmall(g);
  check(P + 'the small step ran first in the same world and its reply holds its check text', holds(rs, t.smallCheck), String(rs).slice(0, 100));
  const r = runPaint(g);
  const o = parse(r);
  check(P + 'with no word it installs; the reply starts ' + prefix, typeof r === 'string' && r.startsWith(prefix), String(r).slice(0, 100));
  check(P + 'the reply holds the list\'s check text for it', holds(r, t.check), 'check ' + t.check);
  check(P + 'kept the way the bridge keeps a reply, it still holds the check text', holds(bridgeKeeps(r, L), t.check));
  check(P + 'cut to the first ' + Math.floor(L.output / L.cutDiv) + ' characters (the bridge\'s cut of a long reply), it still holds the check text',
    holds(String(r).slice(0, Math.floor(L.output / L.cutDiv)), t.check));
  check(P + 'the folder source is three-body-paint-root', o['folder-source'] === 'three-body-paint-root', String(o['folder-source']));
  const lt = o.report && o.report.light;
  check(P + 'the light is emissive-top, taken from the global', o.light === 'emissive-top' && lt && lt.mode === 'emissive-top' && lt.source === 'three-body-paint-light',
    JSON.stringify([o.light, lt && lt.source]));
  const imports = g.calls.filter(c => c[0] === 'import').map(c => String(c[1]));
  const bodiesAsked = new Set(imports.filter(p => p.startsWith(READY)).map(p => p.slice(READY.length).split('/')[0]));
  check(P + 'every picture is asked for under <folder>/runtime/puck-textures/ready/<body>/, all three bodies',
    imports.length > 0 && imports.every(p => p.startsWith(READY) && S.NAMES.includes(p.slice(READY.length).split('/')[0])) && bodiesAsked.size === 3,
    imports.length + ' asked; first not under the folder: ' + (imports.find(p => !p.startsWith(READY)) || '-').replace(/^.*\/(runtime\/)/, '.../$1'));
  check(P + 'each body\'s top-half picture loaded', o.loaded && S.NAMES.every(n => o.loaded[n] >= 1), JSON.stringify(o.loaded));
  check(P + 'one timer', g.timers.length === 1, g.timers.length);
  if (!t.full) return;

  // A second start in the same world: both steps again.
  runSmall(g);
  const r2 = runPaint(g), o2 = parse(r2);
  check(P + 'run a second time in the same world: installed again, the first ended, one timer',
    holds(r2, t.check) && o2['disposed-earlier'] === true && g.timers.length === 1, g.timers.length + ' timers');
  // Two bodies.
  const g2 = game({ bodies: 2 });
  runSmall(g2);
  const r3 = runPaint(g2);
  check(P + 'with two bodies the reply does not hold the check text (whole or cut), no timer',
    !holds(r3, t.check) && !holds(bridgeKeeps(r3, L), t.check) && g2.timers.length === 0, String(r3).slice(0, 100));
  // Neither folder global.
  const g3 = game();
  const r4 = runPaint(g3);
  check(P + 'with neither folder global set the reply does not hold the check text, nothing asked for, no timer',
    !holds(r4, t.check) && !g3.calls.some(c => c[0] === 'import') && g3.timers.length === 0, String(r4).slice(0, 100));
  // An exception at install (the timer cannot be made).
  const g4 = game();
  runSmall(g4);
  g4.ctx.setInterval = () => { throw new Error('stand-in: no timer'); };
  let r5 = null, e5 = null;
  try { r5 = runPaint(g4); } catch (e) { e5 = e; }
  check(P + 'after an exception at install the reply does not hold the check text, no timer',
    !e5 && !holds(r5, t.check) && /ERROR/.test(String(r5)) && g4.timers.length === 0, e5 ? String(e5) : String(r5).slice(0, 100));
}

function manifestTask(t, L) {
  const P = 'list [' + t.label + ']: ';
  const buf = fs.readFileSync(t.file);
  const m = loadManifest(buf, L);
  check(P + 'read the way the bridge reads it, valid', m.valid, m.why);
  check(P + 'no line reaches the bridge\'s line buffer (each under ' + (L.line - 1) + ' bytes with its LF)',
    buf.toString('latin1').split('\n').every(x => Buffer.byteLength(x, 'latin1') < L.line - 1));
  check(P + 'the bridge reads as many steps as the list has lines', m.steps.length === t.lines, m.steps.length + ' vs ' + t.lines);
  for (const target of t.targets || []) {
    const s = m.steps.find(x => x.target === target);
    let size = -1;
    try { size = fs.statSync(path.join(t.project, target)).size; } catch (e) { }
    check(P + target + ': a script step the bridge waits on, its file read whole (under ' + (L.source - 1) + ' bytes)',
      s && s.kind === 'S' && s.wait && size >= 0 && size <= L.source - 1, JSON.stringify(s) + ' size ' + size);
  }
}

const tasks = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let L = null;
for (const t of tasks) {
  guard(t.kind + ' ' + (t.label || ''), () => {
    if (t.kind === 'limits' || !L) {
      L = bridgeLimits(t.bridge || tasks[0].bridge);
      if (t.kind === 'limits') {
        check('bridge source lines read: ' + L.read.join(', ') + ' (target under ' + L.target + ', check under ' + L.check +
          ', ' + L.steps + ' steps, line buffer ' + L.line + ', reply ' + L.output + ' bytes cut to 1/' + L.cutDiv + ', script ' + L.source + ')',
          L.steps === L.count && L.target === 160 && L.check === 96 && L.steps === 48 && L.line === 512 && L.output === 8192 && L.cutDiv === 4 && L.fields === 5,
          JSON.stringify(L));
        return;
      }
    }
    if (t.kind === 'manifest') manifestTask(t, L);
    else if (t.kind === 'small') smallTask(t);
    else if (t.kind === 'paint') paintTask(t, L);
    else throw new Error('unknown task ' + t.kind);
  });
}
process.stdout.write(JSON.stringify(out).replace(/[^\x00-\x7e]/g, c => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4)) + '\n');
