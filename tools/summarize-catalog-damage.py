"""Summarize bounded original-input tests; no game mutation."""
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
files=['catalog-damage-body1-v44a.txt','catalog-damage-prototype-v44a.txt','catalog-damage-body2-v44a.txt']
results=[]
for name in files:
    test=next(json.loads(s) for s in (root/'logs'/name).read_text(encoding='utf-8-sig').splitlines() if s.startswith('{'))
    assert test['done'] and not test['errors'],name
    for trial in test['rounds']:
        previous={};loss=0;deaths=0
        for event in trial['events']:
            for target in event['dummies']:
                old=previous.get(target['name'])
                if old:
                    loss+=max(0,old['health']+old['armor']-target['health']-target['armor'])
                    deaths+=int(target['dead'] and not old['dead'])
                previous[target['name']]=target
        rounds=trial['events'][0]['ammo']-trial['events'][-1]['ammo']
        results.append({'weaponId':trial['weaponId'],'roundsConsumed':rounds,'observedHealthArmorLoss':loss,'deathTransitions':deaths,'pass':rounds>0 and loss>0,'source':'logs/'+name,'stateBeforeFire':trial.get('stateBeforeFire')})
passed={r['weaponId'] for r in results if r['pass']}
summary={'uniqueWeaponsWithRealDamage':len(passed),'trials':results,'scope':'Close-range torso shots, original shop and original input. Not full reload/ADS/animation/falloff/penetration acceptance. The first quick Prototype-OP trial consumed no ammunition; a ready-state retest passed.'}
(root/'logs/catalog-damage-summary-v44a.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
print(json.dumps(summary,indent=2))
