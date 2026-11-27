"""Render the offline restoration plan without opening a browser or game."""
import html
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
plan = json.loads((root / 'restoration-plan.json').read_text(encoding='utf-8'))
e = html.escape
def items(values):
    return '<ul>' + ''.join('<li>' + e(value) + '</li>' for value in values) + '</ul>'

page = '''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Spectre Merged restoration plan</title><style>body{font:16px/1.6 system-ui;background:#11191d;color:#edf2f4;max-width:1100px;margin:40px auto;padding:0 24px}h1,h2,h3{line-height:1.2}h2{margin-top:40px;color:#eac779}a{color:#8bd5eb}li{margin:8px 0}.state{padding:16px;border-left:4px solid #eac779;background:#202d34}details{border:1px solid #42545f;border-radius:6px;padding:16px;margin:18px 0}summary{cursor:pointer;font-size:20px;font-weight:650}.meta{color:#bbc9d1}@media print{body{background:white;color:black}details{break-inside:avoid}h2{color:black}}</style>'''
page += '<h1>' + e(plan['title']) + '</h1><p class="state">' + e(plan['state']) + '</p><p>' + e(plan['objective']) + '</p>'
page += '<p><strong>Immediate target:</strong> Practice range, one player and the original clone. Human controls the possessed body; one ElevenLabs agent controls the other, with exclusive ownership during swaps.</p>'
page += '<p><strong>Later match roster:</strong> 2 teams × 3 players × 2 avatars = 12 physical bodies (six players and six clones).</p>'
page += '<p><a href="restoration-inventory.html">Detailed feature inventory</a> · <a href="restoration-plan.json">Structured plan</a></p>'
if plan.get('offlineCheckpoint'):
    page += '<p class="state">' + e(plan['offlineCheckpoint']['summary']) + '</p><p><a href="offline-progress.json">Offline checkpoint and next test</a> · <a href="runtime/offline-restoration/weapon-effects-candidate.json">Original weapon evidence</a></p>'
page += '<h2>Constraints and evidence standard</h2>' + items(plan['constraints']) + '<h2>Restoration method</h2>' + items(plan['method'])
for phase in plan['phases']:
    page += '<details open><summary>' + e(phase['id'] + ' — ' + phase['name']) + '</summary><p class="meta">' + e(phase['status']) + ' · Depends on: ' + e(', '.join(phase['dependsOn']) or 'none') + '</p><h3>Work</h3>' + items(phase['tasks']) + '<h3>Acceptance</h3>' + items(phase['acceptance']) + '</details>'
page += '<h2>First offline work</h2>' + items(plan['firstOfflineWork']) + '<h2>Completion standard</h2><p>' + e(plan['definitionOfDone']) + '</p></html>'
(root / 'restoration-plan.html').write_text(page, encoding='utf-8')
print(json.dumps({'phases': len(plan['phases']), 'tasks': sum(len(p['tasks']) for p in plan['phases']), 'gameLaunched': False}))
