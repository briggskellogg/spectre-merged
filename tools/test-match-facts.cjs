// Offline test of mod/probe/match-facts.js and mod/probe/match-load-2.js (session matchfacts1) against a stand-in engine
// of ours: a practice range with the owner's three bodies, a match map with a game mode, a game state, team starts and
// bomb sites, and a main menu with the menu controller. Every engine object of the stand-in is a proxy that writes down
// every routine called on it and every value set on it; any member can be made to throw when read; the classes write
// down every object made of them. The stand-in is ours: this shows the probes' own logic (which routines each word
// calls, refusals, 'not there' against an empty list, the reply's size and pages, the travel's exact arguments),
// nothing about what the game's native code answers.
// After the checks against the probes themselves, the same checks run against copies with a fault put in on purpose;
// each must make at least one check fail. Run: node tools/test-match-facts.cjs
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FACTS = fs.readFileSync(path.join(ROOT, 'mod/probe/match-facts.js'), 'utf8');
const LOAD2 = fs.readFileSync(path.join(ROOT, 'mod/probe/match-load-2.js'), 'utf8');
const MAX_REPLY = 38000;
const BOMB_PATH = '/Game/Gameplay/GameModes/Objectives/Bomb/Base/Blueprints/BP_BombEquippable.BP_BombEquippable_C';
const MODE_PATH = '/Game/Gameplay/GameModes/BP_DefusalGameMode.BP_DefusalGameMode_C';
const GREENBELT = '/Game/Maps/Production/Greenbelt/Greenbelt_P';

// The routines match-facts.js says it calls (its header), as the stand-in names them. Any other routine is a change.
const FACT_READS = new Set(['toString', 'GetPlayerController', 'GetGameMode', 'GetGameState', 'K2_GetPawn', 'GetCurrentLevelName', 'GetNetMode',
  'GetClass', 'GetLocalRole', 'GetRemoteRole', 'HasAuthority', 'HasFixedTickAuthority', 'GetFrameCount', 'GetCurrentFrame',
  'GetCurrentInterpolationFrame', 'getAvatarPawns', 'GetAvatarStates', 'GetTeamNum', 'IsAlive', 'K2_GetActorLocation', 'K2_GetActorRotation',
  'GetSpectreAbilitySystemComponent', 'IsLocalStateHolder', 'getPawn', 'GetOffenseTeam', 'GetTeamIndexForTeamRole', 'IsBuyPhaseActive',
  'GetAllActorsOfClass', 'GetActorBounds', 'GetTeam', 'Load', 'GetDefaultObject', 'GetMatchState', 'GetMinPlayers', 'GetCurrentRound',
  'GetRoundState', 'GetRemainingTime', 'GetMaxAvatarsPerPlayer']);
// match-load-2.js: its reads, and the one travel call (OpenLevel / ExecuteConsoleCommand) counted apart.
const LOAD_READS = new Set(['toString', 'GetPlayerController', 'GetGameMode', 'GetGameState', 'K2_GetPawn', 'GetCurrentLevelName', 'GetNetMode',
  'GetClass', 'Load', 'GetDefaultObject', 'GetMatchState']);
const TRAVEL = new Set(['OpenLevel', 'ExecuteConsoleCommand', 'ClientTravelInternal']);

// ---------- the stand-in
function standIn(opt) {
  opt = opt || {};
  const log = { calls: [], sets: [], made: [], travel: [], loads: [] };
  const throwing = new Set(opt.throwing || []);
  let n = 1000;
  function obj(label, cls, members) {
    const id = n++;
    const t = Object.assign({ toString: () => '[' + label + '_' + id + ' - <<' + cls + '>>]' }, members || {});
    const p = new Proxy(t, {
      get(target, key) {
        if (typeof key === 'symbol') return target[key];
        if (throwing.has(label + '.' + key)) throw new Error('stand-in: ' + label + '.' + key + ' throws');
        if (!(key in target)) return undefined;
        const v = target[key];
        if (typeof v === 'function') return function () { log.calls.push(key); return v.apply(p, arguments); };
        return v;
      },
      set(target, key, value) { log.sets.push(label + '.' + String(key)); target[key] = value; return true; },
      defineProperty(target, key, d) { log.sets.push(label + '.' + String(key)); return Reflect.defineProperty(target, key, d); },
      deleteProperty(target, key) { log.sets.push(label + '.delete.' + String(key)); return Reflect.deleteProperty(target, key); }
    });
    return p;
  }
  function klass(label) {
    const f = function () { log.made.push(label); };
    const c = new Proxy(f, { construct() { log.made.push(label); return {}; }, apply() { log.made.push(label); return {}; } });
    return c;
  }
  const level = opt.level || 'ShootingRange_P';
  const world = obj('World', 'UWorld');
  const vecv = (x, y, z) => ({ X: x, Y: y, Z: z });
  // abilities: names of ability instances
  function abilitySystem(names, swapHolder) {
    const items = names.map(nm => {
      const members = {};
      if (/^GA_Swap_C/.test(nm)) members.SwapSM = obj('SwapSM', 'UStateMachine', { IsLocalStateHolder: () => swapHolder });
      const inst = obj(nm, 'USpectreAbility', members);
      return { ReplicatedInstances: [inst], Ability: inst };
    });
    return obj('ASC', 'USpectreAbilitySystemComponent', { ActivatableAbilities: { Items: items } });
  }
  const B = opt.bodies === undefined ? 3 : opt.bodies;
  const bodyNames = opt.bodyNames || [];
  const bodies = [], states = [];
  for (let i = 0; i < (opt.avatarStates === undefined ? B : opt.avatarStates); i++) {
    const sm = {};
    if (opt.stateHolder !== undefined) sm.IsLocalStateHolder = () => opt.stateHolder;
    sm.HasAuthority = () => true; sm.GetLocalRole = () => 3; sm.getPawn = () => bodies[i] || null;
    states.push(obj('AvatarState' + (opt.longNames ? 'X'.repeat(200) : ''), 'ASpectreAvatarState', sm));
  }
  for (let i = 0; i < B; i++) {
    const abil = (opt.abilities || ['GA_Swap_C', 'GA_Fire_C', 'GA_Reload_C']).map(a => a + (opt.longNames ? 'Y'.repeat(200) : ''));
    if (opt.plantOn === i) abil.push('GA_PlantBomb_C');
    const asc = abilitySystem(abil, opt.swapHolder === undefined ? true : opt.swapHolder);
    bodies.push(obj((bodyNames[i] || 'BP_Spectre_Pawn_FT_C') + (opt.longNames ? 'Z'.repeat(200) : ''), 'ASpectrePlayerPawn', {
      GetClass: () => 'function BP_Spectre_Pawn_FT_C() {}', GetLocalRole: () => opt.role === undefined ? 2 : opt.role, GetRemoteRole: () => 1,
      HasAuthority: () => !!opt.authority, HasFixedTickAuthority: () => opt.fixedAuthority === undefined ? true : opt.fixedAuthority,
      GetTeamNum: () => 0, IsAlive: () => true, AvatarState: states[i], K2_GetActorLocation: () => vecv(100 * i + 0.4, 200.6, 300),
      K2_GetActorRotation: () => ({ Pitch: 0, Yaw: 90.4, Roll: 0 }), GetSpectreAbilitySystemComponent: () => asc
    }));
  }
  const ps = obj('BP_SpectrePlayerState_C', 'ASpectrePlayerState', {
    getAvatarPawns: () => bodies.slice(), GetAvatarStates: () => states.slice(), GetTeamNum: () => (opt.ownerTeam === undefined ? 0 : opt.ownerTeam), bIsABot: false
  });
  const menu = level === 'MainMenu';
  const pc = obj(menu ? 'BP_SpectrePlayerControllerForMenu_C' : (level === 'ShootingRange_P' ? 'ShootingRangeController_C' : 'BP_SpectrePlayerController_C'), 'APlayerController', {
    K2_GetPawn: () => (opt.noPawn ? null : bodies[0] || null), PlayerState: ps, GetClass: () => 'function PC() {}', GetLocalRole: () => 3, HasAuthority: () => true
  });
  const extra = [];
  for (let i = 0; i < (opt.morePlayers || 0); i++) extra.push(obj('BP_SpectrePlayerState_C' + (opt.longNames ? 'W'.repeat(200) : ''), 'ASpectrePlayerState', { GetTeamNum: () => i % 2, bIsABot: true, GetAvatarStates: () => [1, 2], getAvatarPawns: () => [] }));
  const gsMembers = {
    GetClass: () => 'function BP_DefusalGameState_C() {}', TeamRoles: opt.teamRoles || [2, 3], GetOffenseTeam: () => ((opt.teamRoles || [2, 3])[0] === 2 ? 0 : 1),
    GetTeamIndexForTeamRole: r => (opt.teamRoles || [2, 3]).indexOf(r), IsBuyPhaseActive: () => false, PlayerArray: [ps].concat(extra),
    MaxRoundsPerRole: opt.stateRounds === undefined ? 1 : opt.stateRounds, MaxRoundsPerRoleOvertime: 1, MaxRoundsPerMatch: 14,
    GetCurrentRound: () => 0, GetRoundState: () => 0, GetRemainingTime: () => -12.5, GetMaxAvatarsPerPlayer: () => (menu ? 0 : 2),
    FixedTickManager: obj('FixedTickManager', 'UObject'),
    // Routines of the game that change something: present, so that a call of one is written down.
    cycleTeamRoles: () => 0, setPlayerStartTeams: () => 0, SetMatchState: () => 0
  };
  if (opt.noRoundsField) delete gsMembers.MaxRoundsPerRole;
  const gs = obj('BP_DefusalGameState_C', 'ASpectreMatchGameState', gsMembers);
  const gm = opt.noMode ? null : obj('BP_DefusalGameMode_C', 'ASpectreMatchGameMode', {
    GetClass: () => 'function BP_DefusalGameMode_C() {}', GetMatchState: () => opt.matchState || 'WaitingToStart',
    MaxRoundsPerRole: opt.modeRounds === undefined ? 1 : opt.modeRounds, MaxRoundsPerRoleOvertime: 1, MaxRoundsPerMatch: 14, MinPlayers: 6,
    GetMinPlayers: () => 6, MaxPlayers: 6, NumPlayers: 1, NumBots: 0, WaitingToStartSeconds: 120,
    OptionsString: '?game=' + MODE_PATH + '?MaxRoundsPerRole=1', AbortMatch: () => 0, StartMatch: () => 0, RestartGame: () => 0
  });
  const siteClass = klass('JS_BombTargetZone');
  const startClass = klass('ASpectreTeamStart');
  const startToken = { token: 'team start class' };
  startClass.StaticClass = startToken;
  const plantClass = klass('JSGA_PlantBomb');
  const sites = [], starts = [];
  for (let i = 0; i < (opt.sites || 0); i++) sites.push(obj('BP_Obj_Bombsite_' + 'AB'[i % 2] + (opt.longNames ? 'V'.repeat(200) : ''), 'ASpectreStatefulActor', {
    BombsiteID: i, BombsiteState: 1, BombPlantSeconds: 4, K2_GetActorLocation: () => vecv(1000 * i, 50, 0) }));
  for (let i = 0; i < (opt.starts || 0); i++) starts.push(obj('BP_TeamStart' + (opt.longNames ? 'U'.repeat(200) : ''), 'ASpectreTeamStart', {
    StartingSpawnTeam: i % 2, SpawnTeam: i % 2, GetTeam: () => i % 2, K2_GetActorLocation: () => vecv(-500 * i, 10, 20), K2_GetActorRotation: () => ({ Yaw: 180 }) }));
  const bombClass = obj('BP_BombEquippable_C', 'UClass', { GetDefaultObject: () => obj('Default__BP_BombEquippable_C', 'ASpectreEquippableItem') });
  const modeClass = obj('BP_DefusalGameMode_C', 'UClass', { GetDefaultObject: () => obj('Default__BP_DefusalGameMode_C', 'ASpectreMatchGameMode', { MinPlayers: 6, MaxRoundsPerRole: 7 }) });
  const ctx = {
    GWorld: world,
    LibGameplay: obj('LibGameplay', 'UGameplayStatics', {
      GetPlayerController: () => pc, GetGameMode: () => gm, GetGameState: () => (opt.noState ? null : gs),
      GetCurrentLevelName: () => level,
      GetAllActorsOfClass: (w, c) => ({ OutActors: c === siteClass ? sites.slice() : (c === startToken ? starts.slice() : []) }),
      OpenLevel: function () { log.travel.push(['OpenLevel'].concat(Array.from(arguments))); }
    }),
    UKismetSystemLibrary: obj('UKismetSystemLibrary', 'UKismetSystemLibrary', { ExecuteConsoleCommand: function () { log.travel.push(['ExecuteConsoleCommand'].concat(Array.from(arguments))); } }),
    LibJavascript: obj('LibJavascript', 'UJavascriptLibrary', { GetNetMode: () => 0 }),
    LibSystem: obj('LibSystem', 'UKismetSystemLibrary', { GetFrameCount: () => 4242, GetActorBounds: a => ({ Origin: vecv(7, 8, 9), BoxExtent: vecv(300, 400, 150) }) }),
    LibFixedTick: obj('LibFixedTick', 'UFixedTickLibrary', { GetCurrentFrame: () => (opt.fixedFrame === undefined ? -1 : opt.fixedFrame), GetCurrentInterpolationFrame: () => (opt.interpolationFrame === undefined ? -1 : opt.interpolationFrame) }),
    UClass: obj('UClass', 'UClass', { Load: p => { log.loads.push(p); return p === BOMB_PATH ? bombClass : (p === MODE_PATH ? modeClass : null); } }),
    console, Date, JSON, Math, Array, Object, String, Number, Error, RegExp, Symbol, Proxy, Reflect,
    setInterval: () => { log.made.push('timer'); return 1; }, clearInterval: () => {}, setTimeout: () => { log.made.push('timer'); return 1; }
  };
  if (!opt.noSiteClass) ctx.JS_BombTargetZone = siteClass;
  if (!opt.noStartClass) ctx.ASpectreTeamStart = startClass;
  if (!opt.noPlantClass) ctx.JSGA_PlantBomb = plantClass;
  ctx.global = ctx;
  return { ctx, log, bodies, pc, ps };
}

function run(src, word, opt, keep) {
  const s = keep || standIn(opt);
  s.ctx.scriptStageWord = word;
  const before = Object.keys(s.ctx).sort().join(',');
  const raw = vm.runInNewContext(src, s.ctx, { timeout: 5000 });
  let reply = null;
  try { reply = JSON.parse(raw); } catch (e) { reply = null; }
  const after = Object.keys(s.ctx).filter(k => before.split(',').indexOf(k) < 0);
  return { raw, reply, s, added: after, word: s.ctx.scriptStageWord };
}

function checks(facts, load2) {
  const failed = []; let passed = 0;
  const ok = (cond, label) => { if (cond) passed++; else failed.push(label); };
  const reads = (r, set, label) => { const bad = r.s.log.calls.filter(c => !set.has(c)); ok(!bad.length, label + ': only reads (other routines: ' + bad.slice(0, 3).join(',') + ')'); };
  const unchanged = (r, label) => { ok(!r.s.log.sets.length, label + ': no value set (' + r.s.log.sets.slice(0, 3).join(',') + ')'); ok(!r.s.log.made.length, label + ': nothing made (' + r.s.log.made.slice(0, 3).join(',') + ')'); };
  const guard = (f, label) => { try { f(); } catch (e) { failed.push(label + ': threw ' + String(e).slice(0, 100)); } };

  // ---- R1: the range with three bodies (role 2, no authority, fixed-tick authority, avatar states without the holder routine)
  guard(() => {
    const r = run(facts, 'range', { level: 'ShootingRange_P' });
    const y = r.reply || {};
    ok(r.reply && y.kind === 'range' && y.word === 'range', 'R1 range reading answered');
    ok(r.word === undefined, 'R1 the word is cleared');
    ok(r.added.join(',') === 'matchFacts', 'R1 only global.matchFacts added (' + r.added.join(',') + ')');
    reads(r, FACT_READS, 'R1'); unchanged(r, 'R1');
    ok(r.raw.length <= MAX_REPLY && y.pages === 1 && !y.paged, 'R1 one reply, not paged');
    const b = (y.owner || {}).bodies;
    ok(Array.isArray(b) && b.length === 3 && y.owner['body-count'] === 3, 'R1 three bodies');
    ok(Array.isArray(b) && b.every(x => x.role === 2 && x['remote-role'] === 1 && x['has-authority'] === 0 && x['fixed-tick-authority'] === 1), 'R1 role 2, no authority, fixed-tick authority per body');
    ok(Array.isArray(b) && b[0].controlled === 1 && b[1].controlled === 0, 'R1 the controlled body is marked');
    ok(Array.isArray(b) && b.every(x => x['avatar-state'] && x['avatar-state']['local-holder'] === 'not there'), 'R1 avatar state without IsLocalStateHolder is "not there"');
    ok(Array.isArray(b) && b.every(x => x['avatar-state']['has-authority'] === 1 && x['avatar-state'].role === 3), 'R1 the avatar state\'s own authority and role');
    ok(Array.isArray(b) && b.every(x => x.abilities && x.abilities['swap-machine-local-holder'] === 1), 'R1 the swap machine\'s local holder read');
    ok(Array.isArray(b) && b.every(x => x.abilities.count === 3 && x.abilities['has-plant'] === 0 && x.abilities.plant.length === 0), 'R1 no plant ability');
    ok(Array.isArray(b) && JSON.stringify(b[1].at) === '[100,201,300]' && b[1].yaw === 90, 'R1 place and yaw rounded');
    ok(y.plant && y.plant['ability-class'] === 'found' && y.plant['bodies-with-plant'] === 0, 'R1 plant summary');
    ok(y.sites && y.sites['class'] === 'found' && y.sites.count === 0 && Array.isArray(y.sites.list), 'R1 the range holds no bomb site (class found, 0 actors)');
    ok(y['team-starts'] && y['team-starts']['class'] === 'found' && y['team-starts'].count === 0, 'R1 team starts counted');
    ok(r.s.log.loads.length === 1 && r.s.log.loads[0] === BOMB_PATH, 'R1 the bomb class asked once by its exact path');
    ok(y.bomb && /BP_BombEquippable_C/.test(y.bomb.loaded) && /Default__BP_BombEquippable_C/.test(y.bomb['default-object']), 'R1 the bomb class resolved');
    ok(y.where && y.where.level === 'ShootingRange_P' && y.where['net-mode'] === 0 && y.where['controller-role'] === 3, 'R1 where');
    ok(y.teams && y.teams['team-roles'] === '2,3' && y.teams['owner-side'] === 'attacker' && y.teams['offense-team'] === 0, 'R1 teams');
    ok(y.frames && y.frames['fixed-frame'] === -1 && y.frames.frame === 4242 && y['frames-after'], 'R1 frames');
    ok(y.counters && y.counters['cell-errors'] === 0 && Array.isArray(y.errors) && y.errors.length === 0, 'R1 no errors');
  }, 'R1');
  // ---- R2: no site class in the script: 'not there', never a count of 0
  guard(() => {
    const y = run(facts, 'range', { noSiteClass: true, noStartClass: true, noPlantClass: true }).reply || {};
    ok(y.sites && y.sites['class'] === 'not there' && y.sites.count === 'not there' && y.sites.list === 'not there', 'R2 site class missing is "not there"');
    ok(y['team-starts'] && y['team-starts'].count === 'not there', 'R2 team start class missing is "not there"');
    ok(y.plant && y.plant['ability-class'] === 'not there', 'R2 plant class missing is "not there"');
  }, 'R2');
  // ---- R3: a site and a plant ability in the range, the holder routine there
  guard(() => {
    const y = run(facts, 'range', { sites: 1, starts: 2, plantOn: 1, stateHolder: false }).reply || {};
    ok(y.sites && y.sites.count === 1 && y.sites.list[0].id === 0 && y.sites.list[0].state === 1 && JSON.stringify(y.sites.list[0].extent) === '[300,400,150]' && JSON.stringify(y.sites.list[0].origin) === '[7,8,9]', 'R3 the site with id, state, extent and origin');
    ok(y.plant && y.plant['bodies-with-plant'] === 1 && y.owner.bodies[1].abilities['has-plant'] === 1 && y.owner.bodies[0].abilities['has-plant'] === 0, 'R3 the plant ability found on body 1 only');
    ok(y.owner.bodies.every(x => x['avatar-state']['local-holder'] === 0), 'R3 IsLocalStateHolder read when there');
    ok(y['team-starts'].count === 2, 'R3 team starts');
  }, 'R3');
  // ---- R4: a read that throws stays in its cell
  guard(() => {
    const r = run(facts, 'range', { throwing: ['BP_Spectre_Pawn_FT_C.HasAuthority'] });
    const y = r.reply || {};
    ok(y.owner && /^error: /.test(y.owner.bodies[0]['has-authority']) && y.owner.bodies[0]['fixed-tick-authority'] === 1 && y.bomb, 'R4 a throwing read is an error cell, the rest read');
    ok(y.counters && y.counters['cell-errors'] === 3 && y.errors.length === 3, 'R4 the errors counted');
  }, 'R4');
  // ---- R5: the range word elsewhere is refused, nothing read beyond where
  guard(() => {
    for (const lv of ['Greenbelt_P', 'MainMenu']) {
      const r = run(facts, 'range', { level: lv });
      ok(r.reply && /not the practice range/.test(r.reply.refused) && r.s.log.loads.length === 0, 'R5 range refused on ' + lv);
    }
  }, 'R5');

  // ---- M1: the match map, attacker, no body, MaxRoundsPerRole 1 on both
  guard(() => {
    const r = run(facts, 'map-1', { level: 'Greenbelt_P', bodies: 0, avatarStates: 2, noPawn: true, sites: 2, starts: 10, morePlayers: 0 });
    const y = r.reply || {};
    ok(y.kind === 'map' && y.word === 'map-1', 'M1 map reading answered');
    reads(r, FACT_READS, 'M1'); unchanged(r, 'M1');
    ok(r.s.log.loads.length === 0, 'M1 no class loaded on the map');
    ok(y.mode && y.mode['max-rounds-per-role'] === 1 && y.state && y.state['max-rounds-per-role'] === 1, 'M1 MaxRoundsPerRole on mode and state');
    ok(y.mode['match-state'] === 'WaitingToStart' && y.mode['min-players-field'] === 6 && y.mode['min-players-call'] === 6 && y.mode['num-players'] === 1 && y.mode['num-bots'] === 0, 'M1 the gate');
    ok(y.mode['waiting-to-start-seconds'] === 120 && /MaxRoundsPerRole=1/.test(y.mode.options), 'M1 waiting seconds and options');
    ok(y.teams && y.teams['owner-team'] === 0 && y.teams['owner-team-role'] === 2 && y.teams['owner-side'] === 'attacker', 'M1 owner on team 0, attacker');
    ok(y.teams['attacker-team-index'] === 0 && y.teams['defender-team-index'] === 1, 'M1 role indexes');
    ok(y.owner && Array.isArray(y.owner.bodies) && y.owner.bodies.length === 0 && y.owner['body-count'] === 0 && y.where.pawn === 'none', 'M1 no body, no pawn');
    ok(Array.isArray(y.owner['avatar-states']) && y.owner['avatar-states'].length === 2 && y.owner['avatar-states'][0].pawn === 'none', 'M1 two avatar states without a pawn');
    const t = y['team-starts'] || {};
    ok(t['class'] === 'found' && t.count === 10 && t.list.length === 10 && t['by-starting-spawn-team']['0'] === 5 && t['by-starting-spawn-team']['1'] === 5, 'M1 team starts by side');
    ok(t.list && t.list[3]['starting-spawn-team'] === 1 && t.list[3]['spawn-team'] === 1 && t.list[3].team === 1 && JSON.stringify(t.list[3].at) === '[-1500,10,20]' && t.list[3].yaw === 180, 'M1 a team start\'s fields');
    ok(y.sites && y.sites.count === 2 && y.sites.list[1].id === 1 && JSON.stringify(y.sites.list[1].at) === '[1000,50,0]', 'M1 the bomb sites');
    ok(y.players && y.players.count === 1 && y.players.list[0][1] === 0 && y.players.list[0][2] === 0 && y.players.list[0][3] === 2, 'M1 the player array');
    ok(y.frames['fixed-frame'] === -1 && y.state['remaining'] === -12.5 && y.state['current-round'] === 0, 'M1 frames and round');
    ok(y.where['mode-class'].indexOf('BP_DefusalGameMode_C') >= 0, 'M1 the mode class');
  }, 'M1');
  // ---- M2: defender, option not honoured (7), the word 'map' alone
  guard(() => {
    const y = run(facts, 'map', { level: 'Greenbelt_P', teamRoles: [3, 2], modeRounds: 7, stateRounds: 7 }).reply || {};
    ok(y.kind === 'map' && y.teams['owner-side'] === 'defender' && y.mode['max-rounds-per-role'] === 7 && y.state['max-rounds-per-role'] === 7, 'M2 defender, rounds 7');
  }, 'M2');
  // ---- M7 (added by the checker): the owner on team 1, the frames apart, bots in the player array
  guard(() => {
    const y = run(facts, 'map-2', { level: 'Greenbelt_P', ownerTeam: 1, teamRoles: [2, 3], fixedFrame: 77, interpolationFrame: 75, morePlayers: 2 }).reply || {};
    ok(y.teams && y.teams['owner-team'] === 1 && y.teams['owner-team-role'] === 3 && y.teams['owner-side'] === 'defender', 'M7 the owner on team 1 reads that team\'s role (defender)');
    ok(y.frames && y.frames['fixed-frame'] === 77 && y.frames['interpolation-frame'] === 75, 'M7 the fixed frame and the interpolation frame read apart');
    ok(y.players && y.players.count === 3 && y.players.list[0][2] === 0 && y.players.list[1][2] === 1 && y.players.list[2][1] === 1, 'M7 the bot column and the team column of the player array');
  }, 'M7');
  // ---- M6: fields the objects do not have are 'not there'
  guard(() => {
    const y = run(facts, 'map-4', { level: 'Greenbelt_P', noRoundsField: true }).reply || {};
    ok(y.state && y.state['max-rounds-per-role'] === 'not there' && y.mode['max-rounds-per-role'] === 1, 'M6 a field the game state lacks is "not there"');
  }, 'M6');
  // ---- M3: refusals: menu, range, no game mode; unknown words
  guard(() => {
    ok(/still the main menu/.test((run(facts, 'map-2', { level: 'MainMenu' }).reply || {}).refused || ''), 'M3 map refused at the menu');
    ok(/not a match map/.test((run(facts, 'map-2', { level: 'ShootingRange_P' }).reply || {}).refused || ''), 'M3 map refused in the range');
    ok(/no game mode/.test((run(facts, 'map-2', { level: 'Greenbelt_P', noMode: true }).reply || {}).refused || ''), 'M3 map refused without a game mode');
    ok(/unknown word/.test((run(facts, 'map-10', { level: 'Greenbelt_P' }).reply || {}).error || ''), 'M3 map-10 unknown');
    ok(/unknown word/.test((run(facts, '', { level: 'Greenbelt_P' }).reply || {}).error || ''), 'M3 no word is unknown');
  }, 'M3');
  // ---- M4: the largest reading the caps allow fits one reply
  guard(() => {
    const many = []; for (let i = 0; i < 40; i++) many.push('GA_Ability' + i + '_C');
    const r = run(facts, 'map-3', { level: 'Greenbelt_P', bodies: 6, avatarStates: 6, abilities: many, sites: 12, starts: 60, morePlayers: 20, longNames: true });
    const y = r.reply || {};
    ok(r.raw.length <= MAX_REPLY && y.pages === 1 && !y.paged, 'M4 the largest map reading fits one reply (' + r.raw.length + ' characters)');
    ok(y.owner.bodies.length === 4 && y.owner['body-count'] === 6 && y.owner['avatar-states'].length === 4, 'M4 bodies capped at 4 with the count');
    ok(y['team-starts'].list.length === 40 && y['team-starts']['list-omitted'] === 20 && y['team-starts'].count === 60, 'M4 team starts capped at 40 with the count');
    ok(y.sites.list.length === 8 && y.sites.count === 12 && y.players.list.length === 12 && y.players.count === 21, 'M4 sites and players capped');
    ok(y.owner.bodies[0].abilities.names.length === 32 && y.owner.bodies[0].abilities['names-omitted'] === 8, 'M4 ability names capped');
    const r2 = run(facts, 'range', { bodies: 6, avatarStates: 6, abilities: many, sites: 12, starts: 60, longNames: true });
    ok(r2.raw.length <= MAX_REPLY && (r2.reply || {}).pages === 1, 'M4 the largest range reading fits one reply (' + r2.raw.length + ' characters)');
  }, 'M4');
  // ---- M5: pages: the page word returns the stored page
  guard(() => {
    const s = standIn({ level: 'Greenbelt_P' });
    s.ctx.matchFacts = { word: 'map-1', pages: ['abc', 'def'] };
    const y = run(facts, 'page-1', null, s).reply || {};
    ok(y.chunk === 'def' && y.page === 1 && y.pages === 2 && y.done === true && y.of === 'map-1', 'M5 page-1 returns the second page');
    const y0 = run(facts, 'page-0', null, s).reply || {};
    ok(y0.chunk === 'abc' && y0.page === 0 && y0.done === false, 'M5 page-0 of two is not the last');
    const z = run(facts, 'page-0', { level: 'Greenbelt_P' }).reply || {};
    ok(/no reading/.test(z.error || ''), 'M5 page without a reading');
  }, 'M5');

  // ---- L: match-load-2.js, the travel word with the rounds option
  guard(() => {
    const r = run(load2, 'travel-level-long-Greenbelt_P-rounds1', { level: 'MainMenu' });
    const y = r.reply || {};
    ok(y['travel-asked'] === true, 'L1 travel asked');
    ok(r.s.log.travel.length === 1 && r.s.log.travel[0][0] === 'OpenLevel', 'L1 exactly one OpenLevel call');
    const a = r.s.log.travel[0] || [];
    ok(a[1] === r.s.ctx.GWorld && a[2] === GREENBELT && a[3] === true && a[4] === 'game=' + MODE_PATH + '?MaxRoundsPerRole=1', 'L1 OpenLevel(GWorld, Greenbelt_P, true, game=...?MaxRoundsPerRole=1) (got ' + String(a[4]) + ')');
    ok(y.travel && y.travel['rounds-asked'] === 1 && y.travel['rounds-key'] === 'MaxRoundsPerRole' && y.travel.url === GREENBELT + '?game=' + MODE_PATH + '?MaxRoundsPerRole=1', 'L1 the reply records rounds, key and url');
    ok(r.added.indexOf('matchLoad2') >= 0 && r.added.indexOf('matchLoad') < 0, 'L1 its own global');
    ok(r.word === undefined, 'L1 the word is cleared');
    const bad = r.s.log.calls.filter(c => !LOAD_READS.has(c) && !TRAVEL.has(c));
    ok(!bad.length && !r.s.log.sets.length && !r.s.log.made.length, 'L1 nothing else called, set or made (' + bad.join(',') + ')');
  }, 'L1');
  guard(() => {
    const r = run(load2, 'travel-level-long-Greenbelt_P', { level: 'MainMenu' });
    ok(r.s.log.travel.length === 1 && r.s.log.travel[0][4] === 'game=' + MODE_PATH, 'L2 the old route word unchanged (no rounds option)');
    ok(r.reply && r.reply.travel && r.reply.travel['rounds-asked'] === 'none', 'L2 rounds none');
    const c = run(load2, 'travel-console-long-Greenbelt_P-rounds2', { level: 'MainMenu' });
    ok(c.s.log.travel.length === 1 && c.s.log.travel[0][0] === 'ExecuteConsoleCommand' && c.s.log.travel[0][2] === 'open ' + GREENBELT + '?game=' + MODE_PATH + '?MaxRoundsPerRole=2', 'L2 the console route carries the option');
  }, 'L2');
  guard(() => {
    for (const w of ['travel-level-long-Greenbelt_P-rounds0', 'travel-level-long-Greenbelt_P-rounds10', 'travel-level-long-Greenbelt_P-rounds', 'travel-level-long-Foo_P-rounds1']) {
      const r = run(load2, w, { level: 'MainMenu' });
      ok(r.s.log.travel.length === 0 && r.reply && r.reply['travel-asked'] === false, 'L3 refused without a travel: ' + w);
    }
    for (const lv of ['ShootingRange_P', 'Greenbelt_P']) {
      const r = run(load2, 'travel-level-long-Greenbelt_P-rounds1', { level: lv });
      ok(r.s.log.travel.length === 0 && /not the main menu/.test((r.reply || {}).refused || ''), 'L3 refused outside the menu: ' + lv);
    }
  }, 'L3');
  guard(() => {
    const s = standIn({ level: 'MainMenu' });
    run(load2, 'travel-level-long-Greenbelt_P-rounds1', null, s);
    const r = run(load2, 'travel-level-long-Greenbelt_P-rounds1', null, s);
    ok(s.log.travel.length === 1 && /already asked/.test((r.reply || {}).refused || ''), 'L4 a second travel in the same realm refused');
  }, 'L4');
  return { passed, failed };
}

const FAULTS = [
  // [name, which file (F facts, L load-2), text found once, replacement]
  ['F: the word not cleared', 'F', "global.scriptStageWord=undefined;", ""],
  ['F: range accepted anywhere', 'F', "if(w.level!==RANGE_LEVEL)return refuse('not the practice range',w);", ""],
  ['F: map accepted at the menu', 'F', "if(w.level===MENU_LEVEL)return refuse('still the main menu',w);", ""],
  ['F: a missing site class read as an empty list', 'F', "if(!isFn(c))return {'class':NT,count:NT,list:NT};\n   return cell('site scan'", "if(!isFn(c))return {'class':'found',count:0,list:[]};\n   return cell('site scan'"],
  ['F: a missing team start class read as 0', 'F', "if(!c)return {'class':NT,count:NT,list:NT};", "if(!c)return {'class':'found',count:0,list:[]};"],
  ['F: undefined read as none', 'F', "if(v===NT||v===undefined){counters['not-there']++;return NT;}", "if(v===NT){counters['not-there']++;return NT;}"],
  ['F: a property written', 'F', "out.mode=modeFacts(gm);", "out.mode=modeFacts(gm);gm.MinPlayers=1;"],
  ['F: an actor spawned', 'F', "out.bomb=bombClass();", "out.bomb=bombClass();try{new JS_BombTargetZone();}catch(e){}"],
  ['F: a routine that changes called', 'F', "out.teams=teams(gs,pc);\n   out.players", "out.teams=teams(gs,pc);try{gs.cycleTeamRoles();}catch(e){}\n   out.players"],
  ['F: authority read from the fixed-tick routine', 'F', "'has-authority':cell('body authority',()=>isFn(p.HasAuthority)?p.HasAuthority():NT),", "'has-authority':cell('body authority',()=>isFn(p.HasFixedTickAuthority)?p.HasFixedTickAuthority():NT),"],
  ['F: the avatar state holder asked of the pawn', 'F', "'local-holder':cell('avatar state local holder',()=>isFn(as.IsLocalStateHolder)?as.IsLocalStateHolder():NT),", "'local-holder':cell('avatar state local holder',()=>1),"],
  ['F: sides swapped', 'F', "const ROLE_NAMES={0:'not set',1:'none',2:'attacker',3:'defender'};", "const ROLE_NAMES={0:'not set',1:'none',2:'defender',3:'attacker'};"],
  ['F: the extent read from the origin', 'F', "extent:b?cell('site extent',()=>b.BoxExtent===undefined?NT:vec(b.BoxExtent)):'none'", "extent:b?cell('site extent',()=>b.Origin===undefined?NT:vec(b.Origin)):'none'"],
  ['F: the bomb path misspelled', 'F', "Blueprints/BP_Bomb|Equippable.BP_Bomb|Equippable_C", "Blueprints/BP_Bomb|Equippable.BP_Bomb|Equippable"],
  ['F: the team starts by the class itself', 'F', "const all=scan(c.StaticClass);", "const all=scan(c);"],
  ['F: game state rounds from the mode', 'F', "'max-rounds-per-role':cell('state rounds per role',()=>gs.MaxRoundsPerRole),", "'max-rounds-per-role':cell('state rounds per role',()=>1),"],
  ['F: the reply bound too small', 'F', "PAGE_CHARS=30000,MAX_REPLY=38000", "PAGE_CHARS=3000,MAX_REPLY=3800"],
  ['F: the team start cap dropped', 'F', "const list=all.slice(0,MAX_STARTS).map(t=>{", "const list=all.map(t=>{"],
  ['F: no plant search', 'F', "if(/Plant_?Bomb/i.test(n)&&plant.length<4)plant.push(n.slice(0,60));", ""],
  ['F: the controlled body not marked', 'F', "controlled:p===controlled?1:0,", "controlled:0,"],
  ['F: a timer kept', 'F', "const refuse=(why,w)=>", "setInterval(()=>0,1000);const refuse=(why,w)=>"],
  ['F: the page word off by one', 'F', "chunk:m.pages[n]===undefined?'':m.pages[n]", "chunk:m.pages[n-1]===undefined?'':m.pages[n-1]"],
  // Added by the checker (each was not caught before the checks M7 and the second M5 check were added):
  ['F: the owner\'s role always from team 0', 'F', "const v=Array.from(t)[r['owner-team']];", "const v=Array.from(t)[0];"],
  ['F: the last page always done', 'F', "done:n+1>=m.pages.length", "done:true"],
  ['F: the fixed frame from the interpolation frame', 'F', "'fixed-frame':gs?cell('fixed frame',()=>LibFixedTick.GetCurrentFrame(gs)):'none',", "'fixed-frame':gs?cell('fixed frame',()=>LibFixedTick.GetCurrentInterpolationFrame(gs)):'none',"],
  ['F: the bot column from the team', 'F', "cell('ps bot',()=>ps.bIsABot)", "cell('ps bot',()=>ps.GetTeamNum())"],
  ['L: the key misspelled', 'L', "const ROUNDS_KEY='MaxRoundsPerRole';", "const ROUNDS_KEY='MaxRoundPerRole';"],
  ['L: the option joined with &', 'L', "(rounds?'?'+ROUNDS_KEY+'='+rounds:'')", "(rounds?'&'+ROUNDS_KEY+'='+rounds:'')"],
  ['L: the old global name', 'L', "   global.matchLoad2=st;\n", "   global.matchLoad=st;\n"],
  ['L: rounds 0 accepted', 'L', "(?:-rounds([1-9]))?$/", "(?:-rounds([0-9]+))?$/"],
  ['L: the menu check dropped', 'L', "   if(where.level!==MENU_LEVEL)return refuse('not the main menu');\n   const pc=pcNow();\n   if(!pc||text(pc).indexOf(MENU_PC)<0)return refuse('not the menu controller');\n   if(MAPS", "   const pc=pcNow();\n   if(MAPS"],
  ['L: the rounds lost', 'L', "rounds=routeWord[4]||'';", "rounds='';"]
];

const main = checks(FACTS, LOAD2);
for (const f of main.failed) console.log('FAIL ' + f);
let caught = 0, placed = 0;
for (const [name, which, from, to] of FAULTS) {
  const src = which === 'F' ? FACTS : LOAD2;
  if (src.split(from).length !== 2) { console.log('FAULT NOT PLACED (the text is not found once): ' + name); continue; }
  placed++;
  const bad = src.replace(from, () => to);
  let r;
  try { r = which === 'F' ? checks(bad, LOAD2) : checks(FACTS, bad); } catch (e) { r = { failed: ['threw ' + String(e).slice(0, 80)] }; }
  if (r.failed.length) { caught++; console.log('fault caught: ' + name + ' -> ' + r.failed.length + ' check(s) fail, first: ' + r.failed[0].slice(0, 110)); }
  else console.log('FAULT NOT CAUGHT: ' + name);
}
const ok = !main.failed.length && caught === FAULTS.length && placed === FAULTS.length;
console.log(main.passed + ' passed, ' + main.failed.length + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught' + (ok ? '' : ' -- NOT CLEAN'));
process.exit(ok ? 0 : 1);
