'use strict';
// Offline check of mod/candidate/more-sounds.js against a small stand-in for the
// game: LibAudio's stripped functions as the client's script has them
// (shipping-bundle.js 70054-70087, 70396-70399), its loadSounds and
// playLocalSound, a local player state with two pawns, a teammate and an enemy
// dummy. Each part serves what it should and nothing else, refusals are counted
// with their reason, the stripped functions' return values come back unchanged,
// enable and disable, dispose restores everything, and the labels are plain words.
// It cannot say whether the game's local functions then play the right sound, or
// whether ClientPostVOEvent speaks the line: that is for a run in the game and for
// the player's ears.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'mod/candidate/more-sounds.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));
const NAMES=['playSoundToViewer','playSoundToTeam','PostGlobalSound','PostVOEventToTeam','PostVOEventGlobally','loadSounds','unloadSounds','playLocalSound'];

function makeDelegate(){
 const bound=[];
 return {bound,Add(fn){bound.push(fn);},Remove(fn){const i=bound.indexOf(fn);if(i>=0)bound.splice(i,1);},Broadcast(){for(const fn of bound.slice())fn();}};
}

function fixture(options={}){
 let netMode=0;
 const played=[],spoken=[],loaded=[],unloaded=[];
 class ASpectrePlayerPawn{
  constructor(label,team){this.label=label;this.team=team;}
  getTeam(){return this.team;}
  GetTeamNum(){return this.team;}
  static Cast(o){return o instanceof ASpectrePlayerPawn?o:null;}
  toString(){return '['+this.label+']';}
 }
 class ASpectrePlayerState{
  constructor(team,pawns){this.team=team;this.pawns=pawns;this.AvatarStates=pawns.map(p=>({getPawn:()=>p}));this.PendingSponsor=null;this.PlayerSponsor=null;this.OnPlayerSponsorChanged=makeDelegate();}
  getAvatarPawn(){return this.pawns[0]||null;}
  GetTeamNum(){return this.team;}
  static Cast(o){return o instanceof ASpectrePlayerState?o:null;}
 }
 const mine=[new ASpectrePlayerPawn('local-one',0),new ASpectrePlayerPawn('local-two',0)];
 const mate=new ASpectrePlayerPawn('mate',0),dummy=new ASpectrePlayerPawn('dummy',1);
 const ps=new ASpectrePlayerState(0,options.noPawn?[]:mine);
 const mateState=new ASpectrePlayerState(0,[mate]),dummyState=new ASpectrePlayerState(1,[dummy]);
 const sponsorA={SponsorTag:{TagName:'Sponsor.Soldier'},GrantedItemClassesLoaded:[1]};
 const sponsorB={SponsorTag:{TagName:'Sponsor.Guardian'},GrantedItemClassesLoaded:[1]};
 ps.PlayerSponsor=options.noSponsor?null:sponsorA;
 if(options.pending)ps.PendingSponsor=sponsorB;
 ps.ClientPostVOEvent=function(){if(options.voiceThrows)throw Error('voice failed');spoken.push(Array.prototype.slice.call(arguments));};
 const pc={PlayerState:ps,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 const gameState={GetPlayerArrayOfTeam:t=>t===0?[ps,mateState]:[dummyState]};
 // As the client's script has them (70054-70087, 70396-70399, 69970-69996, 70067-70085).
 class _LibAudio{
  static loadSounds(soundAssociationTag,callback){if(options.loadThrows)throw Error('load failed');loaded.push(soundAssociationTag);}
  static unloadSounds(soundAssociationTag){unloaded.push(soundAssociationTag);}
  static playSoundToViewer(sound,playerObject,location,rotation){let PlayingID=0;return PlayingID;}
  static playSoundToTeam(sound,teamNum,location){
   const TeamPlayers=gameState.GetPlayerArrayOfTeam(teamNum);
   TeamPlayers.forEach(player=>{const PlayerPawn=player.getAvatarPawn();if(PlayerPawn){_LibAudio.playSoundToViewer(sound,PlayerPawn,location);}});
  }
  static playLocalSound(sound,location,rotation,force3P=false){
   if(options.localThrows)throw Error('local failed');
   played.push({sound,location,rotation,force3P,args:arguments.length});
   return options.localId===undefined?91:options.localId;
  }
  static PostGlobalSound(AudioEvent,Location){}
  static PostVOEventToTeam(GameplayTag,TeamObject,OverrideVoiceTag,OverrideVoiceData){}
  static PostVOEventGlobally(GameplayTag,OverrideVoiceTag){}
 }
 if(options.without)delete _LibAudio[options.without];
 if(options.locked){const value=_LibAudio[options.locked];Object.defineProperty(_LibAudio,options.locked,{value,writable:false,configurable:false,enumerable:false});}
 const originals={};
 for(const name of NAMES){const d=Object.getOwnPropertyDescriptor(_LibAudio,name);if(d)originals[name]=d;}
 const context={GWorld:{},LocalRangeController:pc,Date,
  LibJavascript:{GetNetMode:()=>netMode,GetName:o=>o&&o.label},
  LibGameplay:{GetPlayerController:()=>pc},
  LibAudio:_LibAudio,ASpectrePlayerPawn,ASpectrePlayerState};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 return {context,LibAudio:_LibAudio,originals,played,spoken,loaded,unloaded,mine,mate,dummy,ps,mateState,dummyState,sponsorA,sponsorB,
  setNetMode:value=>{netMode=value;},
  install:()=>{const text=vm.runInContext(source,context);return text==='Aux'?text:JSON.parse(text);},
  state:()=>context.localMoreSounds,report:()=>plain(context.localMoreSounds.report())};
}
const event=label=>({label});

test('install: every function is wrapped, the database is loaded once for the current sponsor, and nothing is played',()=>{
 const f=fixture();
 const reply=f.install();
 assert.deepEqual(reply.parts.viewer,{wrapped:['to-viewer','to-team','global-sound'],missing:[],unreplaceable:[]});
 assert.deepEqual(reply.parts.voice,{wrapped:['team-voice','global-voice'],missing:[],unreplaceable:[]});
 assert.deepEqual(reply.parts.database.wrapped,['load-watch','unload-watch']);
 assert.equal(reply.parts.database.listening,true);
 assert.deepEqual(reply.parts.database.loads,[{when:'install',sponsor:'Sponsor.Soldier',returned:'nothing'}]);
 assert.deepEqual([reply.installed,reply.candidate,reply.version,reply.errors],[true,true,1,[]]);
 assert.equal(f.loaded.length,1);assert.equal(f.loaded[0],f.sponsorA.SponsorTag,'the game\'s own call with the sponsor\'s own tag');
 assert.deepEqual([f.played.length,f.spoken.length],[0,0]);
 assert.deepEqual(f.install(),{installed:true,alreadyInstalled:true});
 assert.equal(f.loaded.length,1,'a second install does not load again');
});

test('viewer: a sound sent to one of the local pawns is played here with the caller\'s arguments; others are refused',()=>{
 const f=fixture();f.install();
 const sound=event('S_Redeploy_Success'),loc={x:1},rot={p:2};
 assert.equal(f.LibAudio.playSoundToViewer(sound,f.mine[0],loc,rot),0,'the stripped function\'s return value');
 assert.deepEqual(f.played[0],{sound,location:loc,rotation:rot,force3P:false,args:3});
 assert.equal(f.LibAudio.playSoundToViewer('TriggeredNotification',f.mine[1],loc),0);
 assert.deepEqual([f.played[1].sound,f.played[1].force3P,f.played[1].rotation],['TriggeredNotification',false,undefined],'a named sound goes the 1P way');
 assert.equal(f.LibAudio.playSoundToViewer(sound,f.dummy,loc),0);
 assert.equal(f.LibAudio.playSoundToViewer(sound,f.mate,loc),0);
 assert.equal(f.LibAudio.playSoundToViewer(sound,null),0);
 assert.equal(f.LibAudio.playSoundToViewer(null,f.mine[0]),0);
 assert.equal(f.played.length,2,'only the two local pawns were served');
 assert.deepEqual(f.report().parts.viewer.counts['to-viewer'],{calls:6,served:2,refused:4,why:{'not-local':2,'no-viewer':1,'no-sound':1},played:2,silent:0});
});

test('viewer: a team sound plays once when the local player is on that team, through the game\'s own loop; a global sound always',()=>{
 const f=fixture();f.install();
 const sound=event('AKEventChargeUpProjectile'),loc={x:3};
 assert.equal(f.LibAudio.playSoundToTeam(sound,0,loc),undefined);
 assert.equal(f.played.length,1,'once, although the team loop names two members');
 assert.deepEqual(f.played[0],{sound,location:loc,rotation:undefined,force3P:false,args:3});
 assert.equal(f.LibAudio.playSoundToTeam(sound,1,loc),undefined);
 assert.equal(f.played.length,1,'the other team\'s sound is not played');
 const counts=f.report().parts.viewer.counts;
 assert.deepEqual(counts['to-team'],{calls:2,served:1,refused:1,why:{'other-team':1},played:1,silent:0,members:3});
 assert.equal(counts['to-viewer'].calls,0,'the loop\'s inner calls are not counted as single-viewer calls');
 assert.equal(f.LibAudio.PostGlobalSound('AbilitySpray',loc),undefined);
 assert.equal(f.LibAudio.PostGlobalSound(event('BombPlantAlert')),undefined);
 assert.deepEqual(f.played.slice(1).map(p=>[p.sound,p.location]),[['AbilitySpray',loc],[{label:'BombPlantAlert'},undefined]]);
 assert.equal(f.LibAudio.PostGlobalSound(null),undefined);
 assert.deepEqual(f.report().parts.viewer.counts['global-sound'],{calls:3,served:2,refused:1,why:{'no-sound':1},played:2,silent:0});
 const g=fixture({noPawn:true});g.install();
 g.LibAudio.playSoundToTeam(sound,0,loc);
 assert.deepEqual(g.report().parts.viewer.counts['to-team'].why,{'no-viewer':1},'the stripped loop asks for an avatar pawn (70061-70062)');
});

test('voice: team lines go to the local player state\'s ClientPostVOEvent in the order of 80627, own team only',()=>{
 const f=fixture();f.install();
 const tag={TagName:'VO.UTL.Kit2.Primary'},announcer={TagName:'Voice.Announcer'},voiceData={label:'voice'};
 assert.equal(f.LibAudio.PostVOEventToTeam(tag,f.mine[0]),undefined);
 assert.deepEqual(f.spoken[0],[tag,f.mine[0],-1,null]);
 f.LibAudio.PostVOEventToTeam(tag,f.mate);
 assert.deepEqual(f.spoken[1],[tag,f.mate,-1,null]);
 f.LibAudio.PostVOEventToTeam(tag,f.dummy);
 f.LibAudio.PostVOEventToTeam(tag,f.dummyState);
 assert.equal(f.spoken.length,2,'an enemy\'s line is not heard');
 f.LibAudio.PostVOEventToTeam(tag,f.ps,undefined,voiceData);
 assert.deepEqual(f.spoken[2],[tag,f.mine[0],-1,voiceData],'a player state speaks through its avatar pawn, with the voice data fourth');
 f.LibAudio.PostVOEventToTeam(tag,0,announcer);
 assert.deepEqual(f.spoken[3],[tag,f.mine[0],-1,null,announcer],'a team number: the announcer form of 80627');
 f.LibAudio.PostVOEventToTeam(tag,1,announcer);
 f.LibAudio.PostVOEventToTeam(tag,null);
 f.LibAudio.PostVOEventToTeam(null,f.mine[0]);
 f.LibAudio.PostVOEventToTeam(tag,{label:'not a pawn'});
 assert.equal(f.spoken.length,4);
 assert.deepEqual(f.report().parts.voice.counts['team-voice'],{calls:10,served:4,refused:6,why:{'other-team':3,'no-speaker':2,'no-line':1},'own-line':2,'teammate-line':1,'by-team-number':1});
 assert.equal(f.LibAudio.PostVOEventGlobally(tag,announcer),undefined);
 assert.deepEqual(f.spoken[4],[tag,f.mine[0],-1,null,announcer],'exactly the form of 80627');
 f.LibAudio.PostVOEventGlobally(null,announcer);
 assert.deepEqual(f.report().parts.voice.counts['global-voice'],{calls:2,served:1,refused:1,why:{'no-line':1}});
 assert.equal(f.played.length,0,'voice plays no sound through the viewer part');
});

test('database: loads after a sponsor change only where the script has not loaded that sponsor itself',()=>{
 const f=fixture();f.install();
 // The game's own path for a new sponsor (80978-81002): pending, then its own load and unload.
 f.ps.PendingSponsor=f.sponsorB;f.ps.OnPlayerSponsorChanged.Broadcast();
 f.LibAudio.loadSounds(f.sponsorB.SponsorTag);f.LibAudio.unloadSounds(f.sponsorA.SponsorTag);
 f.ps.PlayerSponsor=f.sponsorB;f.ps.PendingSponsor=null;f.ps.OnPlayerSponsorChanged.Broadcast();
 assert.deepEqual(f.loaded.map(t=>t.TagName),['Sponsor.Soldier','Sponsor.Guardian'],'nothing added to the game\'s own load');
 // SetSponsor back to a sponsor whose items are loaded (80933-80935): the game does not load; this does.
 f.ps.PlayerSponsor=f.sponsorA;f.ps.OnPlayerSponsorChanged.Broadcast();
 assert.deepEqual(f.loaded.map(t=>t.TagName),['Sponsor.Soldier','Sponsor.Guardian','Sponsor.Soldier']);
 f.ps.OnPlayerSponsorChanged.Broadcast();
 assert.equal(f.loaded.length,3,'not twice');
 const db=f.report().parts.database;
 assert.deepEqual(db.counts['sponsor-load'],{calls:5,served:2,refused:3,why:{'load-pending':1,'already-loaded':2},'game-loads':1,'game-unloads':1});
 assert.deepEqual(db.loads,[{when:'install',sponsor:'Sponsor.Soldier',returned:'nothing'},{when:'change',sponsor:'Sponsor.Soldier',returned:'nothing'}]);
 assert.deepEqual(db.sponsors,[{sponsor:'Sponsor.Soldier',now:'loaded'},{sponsor:'Sponsor.Guardian',now:'loaded'}]);
 const g=fixture({pending:true});const reply=g.install();
 assert.deepEqual([g.loaded.length,reply.parts.database.loads.length],[0,0],'while the game\'s own load is pending nothing is called');
 const h=fixture({noSponsor:true});h.install();
 assert.deepEqual(h.report().parts.database.counts['sponsor-load'].why,{'no-sponsor':1});
});

test('enable, disable, pause, resume; outside the range nothing is served',()=>{
 const f=fixture();f.install();
 const s=f.state(),sound=event('S_Buy');
 assert.equal(s.disable('viewer'),true);
 f.LibAudio.playSoundToViewer(sound,f.mine[0]);
 assert.equal(f.played.length,0);
 f.LibAudio.PostVOEventToTeam({TagName:'VO.X'},f.mine[0]);
 assert.equal(f.spoken.length,1,'the other parts stay on');
 assert.equal(s.enable('viewer'),true);
 f.LibAudio.playSoundToViewer(sound,f.mine[0]);
 assert.equal(f.played.length,1);
 s.pause();
 f.LibAudio.playSoundToViewer(sound,f.mine[0]);f.LibAudio.PostVOEventGlobally({TagName:'VO.Y'});
 assert.deepEqual([f.played.length,f.spoken.length],[1,1]);
 s.resume();
 f.setNetMode(3);
 f.LibAudio.playSoundToViewer(sound,f.mine[0]);
 f.setNetMode(0);
 assert.equal(f.played.length,1);
 assert.deepEqual(f.report().parts.viewer.counts['to-viewer'].why,{off:1,paused:1,'not-range':1});
 assert.deepEqual(f.report().parts.voice.counts['global-voice'].why,{paused:1});
 // The database part: off, then on again, which looks once more.
 s.disable('database');
 f.unloaded.length=0;f.LibAudio.unloadSounds(f.sponsorA.SponsorTag);
 f.ps.OnPlayerSponsorChanged.Broadcast();
 assert.equal(f.loaded.length,1);
 s.enable('database');
 assert.deepEqual(f.loaded.map(t=>t.TagName),['Sponsor.Soldier','Sponsor.Soldier']);
 assert.equal(f.report().parts.database.loads[1].when,'enable');
 assert.deepEqual([s.enable('nothing-like-this'),s.disable('nothing-like-this')],[false,false]);
 assert.equal(f.report().enabled,true);
});

test('a failure in the stand-in never reaches the game, and the return values stay the stripped ones',()=>{
 const f=fixture({localThrows:true,voiceThrows:true});f.install();
 assert.equal(f.LibAudio.playSoundToViewer(event('S'),f.mine[0]),0);
 assert.equal(f.LibAudio.playSoundToTeam(event('S'),0),undefined);
 assert.equal(f.LibAudio.PostGlobalSound(event('S')),undefined);
 assert.equal(f.LibAudio.PostVOEventToTeam({TagName:'VO.X'},f.mine[0]),undefined);
 assert.equal(f.LibAudio.PostVOEventGlobally({TagName:'VO.X'}),undefined);
 const r=f.report();
 for(const c of [r.parts.viewer.counts['to-viewer'],r.parts.viewer.counts['to-team'],r.parts.viewer.counts['global-sound'],r.parts.voice.counts['team-voice'],r.parts.voice.counts['global-voice']])
  assert.deepEqual([c.served,c.why.failed],[0,1]);
 assert.ok(r.errors.length>0);
 const g=fixture({loadThrows:true});const reply=g.install();
 assert.equal(reply.installed,true);
 assert.deepEqual(g.report().parts.database.counts['sponsor-load'].why,{failed:1});
 const h=fixture({localId:{$:0}});h.install();
 h.LibAudio.playSoundToViewer(event('S'),h.mine[0]);
 assert.deepEqual([h.report().parts.viewer.counts['to-viewer'].served,h.report().parts.viewer.counts['to-viewer'].silent],[1,1],'a playing id of 0 is counted as silent');
});

test('dispose puts every function back exactly and removes the delegate listener; it can be installed again',()=>{
 const f=fixture();f.install();
 assert.equal(f.ps.OnPlayerSponsorChanged.bound.length,1);
 f.state().dispose();
 for(const name of NAMES){
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.LibAudio,name),f.originals[name],name+' is the original again');
 }
 assert.equal(f.ps.OnPlayerSponsorChanged.bound.length,0);
 f.LibAudio.playSoundToViewer(event('S'),f.mine[0]);
 f.LibAudio.PostVOEventToTeam({TagName:'VO.X'},f.mine[0]);
 f.ps.OnPlayerSponsorChanged.Broadcast();
 assert.deepEqual([f.played.length,f.spoken.length,f.loaded.length],[0,0,1]);
 assert.equal(f.report().active,false);
 assert.equal(f.install().installed,true,'it can be installed again after a dispose');
 assert.equal(f.ps.OnPlayerSponsorChanged.bound.length,1);
 // A wrapper someone put on top is left in place.
 const g=fixture();g.install();
 const outer=function(){};g.LibAudio.playSoundToViewer=outer;
 g.state().dispose();
 assert.equal(g.LibAudio.playSoundToViewer,outer);
});

test('a function the library lacks, or will not let be replaced, is named in the reply; refusals of the range',()=>{
 const f=fixture({without:'PostGlobalSound'});
 assert.deepEqual(f.install().parts.viewer,{wrapped:['to-viewer','to-team'],missing:['global-sound'],unreplaceable:[]});
 const g=fixture({locked:'PostVOEventToTeam'});
 const reply=g.install();
 assert.deepEqual(reply.parts.voice,{wrapped:['global-voice'],missing:[],unreplaceable:['team-voice']});
 assert.equal(reply.errors.length,1);
 const h=fixture({without:'loadSounds'});
 const hr=h.install();
 assert.deepEqual([hr.parts.database.missing,hr.parts.database.enabled,hr.parts.database.loads],[['load-watch'],false,[]]);
 const k=fixture();k.setNetMode(1);
 assert.throws(()=>k.install(),/standalone range/);
 assert.equal(fixture({noWorld:true}).install(),'Aux');
});

test('every label in the reply and the report is a lower-case or hyphenated plain word; no forbidden local names',()=>{
 const f=fixture();const reply=f.install();
 f.LibAudio.playSoundToViewer(event('S'),f.mine[0]);f.LibAudio.playSoundToViewer(event('S'),f.dummy);
 f.LibAudio.playSoundToTeam(event('S'),0);f.LibAudio.PostGlobalSound('X');
 f.LibAudio.PostVOEventToTeam({TagName:'VO.X'},f.mine[0]);f.LibAudio.PostVOEventToTeam({TagName:'VO.X'},f.dummy);
 f.LibAudio.PostVOEventGlobally({TagName:'VO.X'});
 f.ps.OnPlayerSponsorChanged.Broadcast();
 const bad=[];
 const walk=(value,where)=>{
  if(Array.isArray(value)){value.forEach((v,i)=>walk(v,where+'['+i+']'));return;}
  if(value&&typeof value==='object')for(const k of Object.keys(value)){if(!/^[a-z]+(-[a-z]+)*$/.test(k))bad.push(where+'.'+k);walk(value[k],where+'.'+k);}
 };
 walk(reply,'reply');walk(f.report(),'report');
 assert.deepEqual(bad,[]);
 const code=source.split('\n').filter(line=>!/^\s*\/\//.test(line)).join('\n');
 assert.ok(!/\b(listeners|method|pos|property|size)\b/.test(code),'none of the five reflected lower-case words is used in the code');
 assert.ok(!/\r/.test(source),'LF line endings');
});
test('the script the range setup would load is the same code as the candidate, from the first code line on',()=>{
 const file=path.join(root,'mod/restore-local-more-sounds.js');
 if(!fs.existsSync(file))return;
 const adapter=fs.readFileSync(file,'utf8'),from=text=>text.slice(text.indexOf('(function(){'));
 assert.equal(from(adapter),from(source));
 assert.ok(!/^\/\/ CANDIDATE/m.test(adapter));
});
