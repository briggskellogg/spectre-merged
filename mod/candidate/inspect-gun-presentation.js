// A single read-only snapshot for a later authorized live test. No timers,
// audio events, input injection, volume changes, spawning or simulation writes.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 if(LibJavascript.GetNetMode(GWorld)!==0||LibGameplay.GetCurrentLevelName(GWorld,true)!=='ShootingRange_P')throw Error('Original standalone Practice required');
 const pc=LocalRangeController,pawn=pc&&pc.K2_GetPawn();
 if(!pc||!pawn||global.Merged)throw Error('Original local avatar required');
 const r={readOnly:true,audibilityVerified:false,errors:{}};
 const copy=value=>JSON.parse(JSON.stringify(value));
 const read=(name,fn)=>{try{const value=fn();r[name]=value===undefined?null:value;}catch(error){r.errors[name]=String(error);}};
 const weapon=ASpectreWeapon.Cast(pawn.GetPrimaryEquippedItem()),gs=LibGameplay.GetGameState(GWorld);
 read('phase',()=>({round:gs.RoundState,match:String(gs.MatchState)}));
 read('avatar',()=>({pawn:String(pawn),firstPerson:pawn.IsFirstPerson(),role:pawn.Role,authority:pawn.HasFixedTickAuthority(),position:copy(pawn.K2_GetActorLocation())}));
 read('camera',()=>({rotation:copy(pc.PlayerCameraManager.K2_GetActorRotation()),control:copy(pawn.GetControlRotation()),fov:pc.PlayerCameraManager.GetFOVAngle()}));
 read('vision',()=>({viewer:String(pawn.GetVisionManagerViewerComponent()),rpc:String(pc.VisionManagerRPCComponent),controlledRpc:String(pawn.TryGetControlledVisionManagerRPCComponent())}));
 read('audioOutput',()=>String(USpectreAudioSettings.GetDefaultObject().CurrentAudioOutputConfigurationTag.TagName));
 read('inputPreferences',()=>copy(pc.GetInputPreferences()));
 const settings=USpectreGameUserSettings.Cast(UGameUserSettings.GetGameUserSettings());
 read('savedRecoilPreferences',()=>({behavior:settings.GetRecoilBehavior(),pitchCorrection:settings.GetRecoilPitchCorrectionEnabled()}));
 read('savedSfxVolume',()=>settings.GetSFXVolume());
 read('savedMasterVolume',()=>settings.GetVolumeMaster());
 read('loadingReadiness',()=>({required:pc.ShouldShowLoadingScreen(),originalInitialized:pc.bIsPlayerClientFullyInitialized,
  candidatePending:!!(global.practiceReadinessCandidate&&global.practiceReadinessCandidate.pending)}));
 if(weapon){
  read('weapon',()=>({name:String(weapon),role:weapon.Role,authority:weapon.HasFixedTickAuthority(),clip:weapon.GetCurrentAmmoInClip(),state:weapon.GetCurrentState(),nextFire:weapon.GetNextFireTime()}));
  read('originalConfig',()=>copy({recoil:weapon.LocalWeaponConfig.recoil,recoilSpring:weapon.LocalWeaponConfig.recoilSpring,
   recenterSpring:weapon.LocalWeaponConfig.recenterSpring,compactShakeConfig:weapon.LocalWeaponConfig.compactShakeConfig,rateOfFire:weapon.LocalWeaponConfig.rateOfFire}));
  // Shipped MakeFWeaponConfig (202896..202920) applies these separately. Read
  // each independently so an unavailable binding cannot hide the other results.
  for(const field of ['Recoil','RecoilSpring','RecenterSpring','RecenterDuration','RecenterDelay','WeaponShake','ViewShake','ViewKick'])
   read('native'+field,()=>copy(weapon.WeaponConfig[field]));
  read('firingAttenuation',()=>weapon.GetFiringAttenuation());
  read('firingSkinAudioState',()=>String(weapon.GetOverrideFiringUpgradeAkState()));
  read('controllerFiringSkinAudioState',()=>String(pc.AkEquippedFiringUpgradeState));
  read('originalWeaponFXConfig',()=>copy(weapon.WeaponFXConfig));
  // Field names correlate logs/optic-properties.tsv with the saved original
  // rifle components; these are observations, never writes to hidden fields.
  for(const [label,field] of [['muzzleSystem','^AAUJUpT2PMQfQaNs+xM4lwyA6'],['niagara14e8','^AAiIo3ajT++i4sLIXqE6tGXKs'],['niagara1568','^AAeJ6E-rZWCBGKIOJ1kyfqcWK']])
   read(label,()=>String(weapon[field]));
  read('effectsUpdatePending',()=>weapon['^AAeB3ataQdptpYHfZL2pki6EY']);
 }
 return JSON.stringify(r);
})();
