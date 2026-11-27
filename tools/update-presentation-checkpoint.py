"""Record completed offline work and pending live acceptance; no game actions."""
import hashlib,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def load(name):return json.loads((root/name).read_text(encoding='utf-8'))
def save(name,value):(root/name).write_text(json.dumps(value,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
progress=load('offline-progress.json')
launcher=load('runtime/native/latest-build.json')
progress['desktopLauncherBuild']=f"v{launcher['version']}; automatically selects newest completed build, including candidates, per user preference"
progress['launcherPolicy']={'alwaysNewestCompletedBuild':True,'includesCandidates':True,'manifest':'runtime/native/latest-build.json','liveAcceptanceStillRequired':True,'gameLaunchedForUpdate':False}
progress['candidate'].update({
 'purpose':'Keep original loading screen and input restrictions through initialization, then synchronize original audio phase from actual game state.',
 'isolatedTestsPassed':21,
 'limitations':['Lifecycle and original loading predicate delivery across real travel remain unverified.',
 'Offline readiness does not establish correct simulation/camera, audibility or removal of movement blackouts.']})
progress['nativeCandidates']={
 'v48':{'switch':'-CandidateWeaponEffects','scope':'Original Niagara weapon-effects update'},
 'v49':{'switch':'-CandidateWeaponPresentation','scope':'v48 plus original ViewState firing impulse and sound start/update/stop; original pre-travel loop stop'},
 'build':'tools/build-presentation-candidate.ps1 [-FiringPresentation]',
 'status':'Both compiled; not launched or attached; gameplay unverified',
 'evidence':'runtime/offline-restoration/weapon-effects-candidate.json',
 'isolatedNativeAssertionsPassed':45,'testLog':'logs/weapon-native-copy-tests.txt',
 'testLimit':'Synthetic unwind metadata in isolated test memory; no copied game function executed. Actual runtime hashes/unwind still must match.',
 'runtimeGuards':['exact original code/branch/vtable identity','complete original unwind coverage',
 'local authoritative weapon ownership','both-body bindings before input release',
 'failed verification latched','original stop and table restoration before explicit travel'],
 'hashes':{name:hashlib.sha256((root/'runtime/native'/name).read_bytes()).hexdigest() for name in
  ['LocalRangeBridge-v47.dll','LocalRangeBridge-v48-candidate.dll','LocalRangeBridge-v49-candidate.dll']}}
progress['preparedRecording']={
 'start':'mod/candidate/record-original-presentation.js','collect':'mod/candidate/collect-original-presentation.js',
 'analyze':'tools/summarize-presentation-recording.cjs','durationMs':15000,'maxSamples':300,
 'executedInGame':False,'audioVideoRecorded':False,'injectsInput':False,
 'limits':'Manual aim affects camera angles; sampling gaps are not input latency; teleports can be legitimate. Missing data stays unknown.'}
new_evidence=[
 {'finding':'Authority skips the original weapon Niagara update, ViewState firing impulse and local sound delivery. Separate candidates preserve the original function bodies except the selected presentation branches.',
  'source':'runtime/offline-restoration/weapon-effects-candidate.json',
  'limit':'Static code evidence only. Native event reachability, live unwind coverage, rendering, recoil fidelity and audible output remain unverified.'},
 {'finding':'The original controller ShouldShowLoadingScreen returns its initialization predicate. Candidate adds only its pending local setup condition and preserves the original result after release.',
  'source':'shipping-bundle.js:79458; mod/candidate/arm-practice-readiness.js',
  'limit':'Original screen display and lifecycle delivery require a later fresh launch.'},
 {'finding':'The last saved bridge session retained at most 257 history frames at its last two periodic checkpoints, with frame counter advancing.',
  'source':'logs/range-bridge.log',
  'limit':'This does not identify the blackout cause or establish continuous history correctness; history scheduling was not changed.'}]
progress['confirmedOfflineEvidence']=[r for r in progress['confirmedOfflineEvidence'] if r.get('source') not in {x['source'] for x in new_evidence}]+new_evidence
progress['nextAuthorizedLiveChecks']=[
 'Do not execute until the user explicitly permits launch.',
 'Fresh v49 candidate session: runtime hashes/unwind and both-body weapon bindings must verify before input is released. Use v48 for effects-only comparison if needed.',
 'Confirm the original loading screen remains through setup, then original movement/input rules resume. Record candidate loading query count.',
 'Read inspect-gun-presentation once: compare authored/native recoil, view kick/shake, preferences, SFX/master volume, attenuation, phase, firing-skin state and viewer/RPC components.',
 'Manually tap, burst and hold pistol/automatic fire; verify original audible start/sustain/stop, muzzle effects, view kick, actual recoil pattern and ADS modes.',
 'Release, reload, change weapon/body, die and return to menu; check no stuck or doubled sound/effects. Both original inventories must work after reentry.',
 'If useful, manually arm the bounded presentation recorder during shooting/movement, collect and analyze the saved JSON. Do not infer audible/visual acceptance from numerical samples.',
 'Long physical movement still needs explicit visual acceptance for rare blackouts. No fix is claimed from offline work.',
 'After original gameplay feels correct, recover the inactive-avatar input executor and connect the tested voice ownership router. No microphone/ElevenLabs session is configured or running.']
save('offline-progress.json',progress)

plan=load('restoration-plan.json')
def fix_encoding(value):
 if isinstance(value,str) and '\u00e2' in value:
  try:return value.encode('cp1252').decode('utf-8')
  except (UnicodeEncodeError,UnicodeDecodeError):return value
 if isinstance(value,list):return [fix_encoding(v) for v in value]
 if isinstance(value,dict):return {k:fix_encoding(v) for k,v in value.items()}
 return value
plan=fix_encoding(plan)
plan['constraints']=[
 'Keep the desktop launcher on the newest completed build, including candidates, as explicitly requested. Preserve runtime checks and honest live-acceptance status. Do not re-enable the retired three-body prototype.'
 if value.startswith("Keep experimental match work separate from the desktop launcher's known baseline") else value for value in plan['constraints']]
states={
 'P1':'Failed live acceptance; original loading/input readiness candidate prepared offline',
 'P2':'Failed live acceptance; v48/v49 original effects/view impulse candidates compiled offline',
 'P3':'Failed live acceptance; v49 original firing sound start/update/stop candidate compiled offline',
 'P12':'Ownership router tested offline; original inactive-avatar executor and voice connection not implemented'}
for phase in plan['phases']:
 if phase['id'] in states:phase['status']=states[phase['id']]
 phase['tasks']=['Automatically select the newest completed build in the desktop launcher per user preference; retain runtime guards and separate live acceptance.' if t=='Promote the candidate to the desktop launcher only after its acceptance gates pass.' else t for t in phase['tasks']]
plan['offlineCheckpoint']={
 'summary':f"v48/v49 candidates compiled; original loading predicate extended; 21 isolated behavior tests and 45 native-copy assertions passed. No game launch or attachment. Launcher selects v{launcher['version']} and follows newest completed builds per user preference. All reported fidelity failures still require live acceptance.",
 'progress':'offline-progress.json','nativeEvidence':'runtime/offline-restoration/weapon-effects-candidate.json'}
save('restoration-plan.json',plan)
print(json.dumps({'gameLaunched':False,'processAttached':False,'behaviorTests':21,'nativeCopyAssertions':45,'defaultBuild':f"v{launcher['version']}"}))
