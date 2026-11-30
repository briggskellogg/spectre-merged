"""Plain-assert tests for read-timeslice.py on tiny synthetic recordings. Run: python tools/pending/sprint/test-read-timeslice.py
Writes only in a temporary folder of its own, which it removes."""
import importlib.util
import json
import os
import shutil
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('read_timeslice', os.path.join(HERE, 'read-timeslice.py'))
rt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rt)

MOVE_COLUMNS = ['at', 'frame', 'ctrlY', 'posX', 'posY', 'posZ', 'simX', 'simY', 'simZ', 'camX', 'camY', 'camZ', 'speed', 'velZ', 'fov', 'eframe']
FORWARD_INPUTS = [{'at': 700, 'axis': 'MoveForward', 'value': 1}, {'at': 2200, 'axis': 'MoveForward', 'value': 0}]
SPRINT_COLUMNS = ['ms', 'fwd', 'speed', 'max-speed', 'sprinting', 'walking', 'block-sprint', 'sprint-effects', 'firing', 'ads',
                  'vaulting', 'jumping', 'wants-crouch', 'ability', 'ability-active', 'machine-active', 'machine-state']


def move_rows(staircase, fps=240.0, speed=504.0, x0=1000.0):
    """One row per rendered frame from 700 to 2400 ms; the fixed tick counts 16 ms steps. In the staircase the drawn
    position follows the simulation's steps only; otherwise it moves on every rendered frame."""
    rows = []
    for i in range(int(2.4 * fps)):
        at = i * 1000.0 / fps
        frame = int(at // 16)
        t = max(0.0, at - 700) / 1000.0
        if staircase:
            t = max(0.0, frame * 16 - 700) / 1000.0
        x = round(x0 + speed * min(t, 1.5), 1)
        rows.append([round(at, 3), frame, 0, x, -100.0, 90.3, x, -100.0, 90.3, x, -100.0, 154.3, speed if 700 <= at <= 2200 else 0, 0, 103, 5000 + i])
    return rows


def sprint_rows(rise_after_ms):
    """50 ms rows; sprinting from 1000 to 2200 ms; max-speed 670.3 from rise_after_ms after the window's first row
    (None: never), back to 504 at 2300 ms."""
    rows = []
    for ms in range(0, 3000, 50):
        sprinting = 1 if 1000 <= ms <= 2200 else 0
        top = 504
        if sprinting and rise_after_ms is not None and ms - 1000 >= rise_after_ms:
            top = 670.3
        if 2200 < ms < 2300 and rise_after_ms is not None:
            top = 600.5
        speed = 504 if not sprinting else min(670.3, top)
        rows.append([ms, 1, speed, top, sprinting, 0, 0, sprinting, 0, 0, 0, 0, 0, 'hold', sprinting, sprinting, 'sprinting' if sprinting else 'idle'])
    return rows


def write(folder, name, data):
    with open(os.path.join(folder, name), 'w', encoding='utf-8') as handle:
        json.dump(data, handle)


def main():
    folder = tempfile.mkdtemp(prefix='read-timeslice-test-')
    try:
        # steady view
        steady = rt.smoothness({'columns': MOVE_COLUMNS, 'rows': move_rows(False), 'inputs': FORWARD_INPUTS})
        assert abs(steady['frame-rate'] - 240) < 1, steady['frame-rate']
        for kind in ('cam', 'pos', 'sim'):
            k = steady[kind]
            assert k['ref'] == 'median', k
            assert abs(k['median'] - 2.1) < 0.06, k
            assert k['stalls'] == 0 and k['backward'] == 0, k
            assert 0.9 <= k['p5'] <= 1.0 <= k['p95'] <= 1.1, k
            assert k['largest'] < 1.1, k
            assert 0.9 < k['tick']['median'] < 1.1 and 0.9 < k['between']['median'] < 1.1, k
        assert steady['frames-per-row'] == 1, steady

        # 62.5-step staircase at 240 frames a second
        stair = rt.smoothness({'columns': MOVE_COLUMNS, 'rows': move_rows(True), 'inputs': FORWARD_INPUTS})
        k = stair['pos']
        assert k['ref'] == 'mean', k
        assert 0.68 <= k['stalls'] <= 0.78, k
        assert k['between']['stalls'] == 1 and k['between']['median'] == 0, k
        assert 3.4 <= k['tick']['median'] <= 4.2, k
        assert 3.4 <= k['largest'] <= 4.2, k
        assert k['backward'] == 0, k

        # sprint window that rises 50 ms after its first row
        rise = rt.sprint_windows(SPRINT_COLUMNS, sprint_rows(50))
        assert len(rise['windows']) == 1, rise
        w = rise['windows'][0]
        assert w['first-ms'] == 1000 and w['rise-ms'] == 50, w
        assert w['longest-above-600'] == 24, w      # 1050 .. 2200
        assert w['top-max-speed'] == 670.3 and w['top-speed-600ms'] == 670.3, w
        assert w['pre'] == 504 and w['back-ms'] == 100 and w['back-value'] == 504, w
        assert rise['sprinting-rows'] == 25 and rise['sprinting-rows-at-504'] == 1, rise

        # sprint window that never rises
        flat = rt.sprint_windows(SPRINT_COLUMNS, sprint_rows(None))
        w = flat['windows'][0]
        assert w['rise-ms'] is None and w['longest-above-600'] == 0 and w['top-max-speed'] == 504, w
        assert w['back-ms'] == 50, w
        assert flat['sprinting-rows-at-504'] == 25, flat

        # (f) response: rest until 700, a row on change only; the body moves from the first frame after 708 ms
        rows = [[0, 0, 0, 1000.0, -100.0, 90.3, 1000.0, -100.0, 90.3, 1000.0, -100.0, 154.3, 0, 0, 103, 5000]]
        for k in range(1, 400):
            at = 704 + 4 * k
            x = 1000.0 + 2.1 * max(0, k - 1)
            rows.append([at, at // 16, 0, x, -100.0, 90.3, x - 2.1 if k > 1 else x, -100.0, 90.3, x, -100.0, 154.3, min(504, 20 * (k - 1)), 0, 103, 5000 + k])
        rows.append([2300, 143, 0, 1900.0, -100.0, 90.3, 1900.0, -100.0, 90.3, 1900.0, -100.0, 154.3, 300, 0, 103, 5500])
        res = rt.response({'columns': MOVE_COLUMNS, 'rows': rows, 'inputs': [{'at': 700, 'axis': 'MoveForward', 'value': 1}, {'at': 2200, 'axis': 'MoveForward', 'value': 0}]})
        press, release = res['changes']
        assert press['input'] == 'press' and press['pos-ms'] == 12 and press['cam-ms'] == 12 and press['sim-ms'] == 16, press
        assert press['speed-ms'] == 12 and press['row-ms'] == 4, press
        assert release['input'] == 'release' and release['pos-ms'] is None and release['speed-ms'] == 100, release
        # a release when the body is already still (the wall): not measured
        still = [r[:] for r in rows]
        for r in still:
            if 2000 <= r[0] < 2200:
                r[12] = 0
        res = rt.response({'columns': MOVE_COLUMNS, 'rows': still, 'inputs': [{'at': 700, 'axis': 'MoveForward', 'value': 1}, {'at': 2200, 'axis': 'MoveForward', 'value': 0}]})
        assert res['changes'][1]['speed-ms'] is None and 'note' in res['changes'][1], res

        # (g) jump: base posZ 90.3, a 46.5 cm arc from 3108 to 3460, rows every 4 ms; sim and cam follow pos
        rows = []
        for k in range(0, 300):
            at = 3000 + 4 * k
            z = 90.3
            if 3108 <= at <= 3460:
                u = (at - 3108) / 352.0
                z = 90.3 + 46.5 * 4 * u * (1 - u)
            rows.append([at, at // 16, 0, 0, 0, round(z, 1), 0, 0, round(z, 1), 0, 0, round(z + 64, 1), 0, 0, 103, k])
        res = rt.jump({'columns': MOVE_COLUMNS, 'rows': rows, 'inputs': [{'at': 3100, 'action': 'Jump', 'event': 0}, {'at': 3200, 'action': 'Jump', 'event': 1}]})
        assert abs(res['pos-height'] - 46.5) <= 0.1 and abs(res['cam-height'] - 46.5) <= 0.1 and abs(res['sim-height'] - 46.5) <= 0.1, res
        assert res['leave-ms'] == 12 and 340 <= res['air-ms'] <= 352 and res['row-ms'] == 4, res

        # (h) crouch camera: 154.3 down to 107.3 linearly over 400 ms from 716, back up over 320 ms from 2216, 16 ms rows;
        # one bump against the drop at 916
        rows = []
        for at in range(4, 4000, 16):
            if at < 716:
                z = 154.3
            elif at < 1116:
                z = 154.3 - 47 * (at - 716) / 400.0
            elif at < 2216:
                z = 107.3
            elif at < 2536:
                z = 107.3 + 47 * (at - 2216) / 320.0
            else:
                z = 154.3
            if at == 916:
                z += 3
            rows.append([at, at // 16, 0, 0, 0, 90.3, 0, 0, 90.3, 0, 0, round(z, 2), 0, 0, 103, at // 4])
        res = rt.crouch_camera({'columns': MOVE_COLUMNS, 'rows': rows, 'inputs': [{'at': 700, 'action': 'UseCrouchHold', 'event': 0}, {'at': 2200, 'action': 'UseCrouchHold', 'event': 1}]})
        assert res['camZ-before'] == 154.3 and res['camZ-lowest'] == 107.3 and res['drop'] == 47, res
        assert res['down-ms']['10%'] == 56 and res['down-ms']['50%'] == 232 and res['down-ms']['90%'] == 376, res['down-ms']
        assert res['down-against'] == 1 and res['row-ms'] == 16, res
        assert res['rise'] == 47 and res['up-ms']['50%'] == 188 and res['up-against'] == 0, res

        # the whole reader on files: entry 1 rises, entry 2 never; transcript boundary at 'stage: reenter'
        tag = 'synth'
        start = {'word': 'start', 'started': True}
        write(folder, 'feel-%s-script-1-sprint-facts-start.json' % tag, start)
        write(folder, 'feel-%s-script-2-sprint-facts-collect-0.json' % tag, {'columns': SPRINT_COLUMNS, 'rows': sprint_rows(50)})
        write(folder, 'feel-%s-script-3-sprint-facts-stop.json' % tag, {'stopped': True})
        write(folder, 'feel-%s-script-4-fixed-tick-movement-on.json' % tag, {'word': 'on', 'bodies': [{'name': '[BP_A_C_1 - x]', 'possessed': True, 'before': False, 'after': True, 'took': True}], 'all-took': True, 'problems': []})
        write(folder, 'feel-%s-script-5-sprint-facts-start.json' % tag, start)
        write(folder, 'feel-%s-script-6-sprint-facts-collect-0.json' % tag, {'columns': SPRINT_COLUMNS, 'rows': sprint_rows(None)})
        rows = move_rows(False)
        write(folder, 'feel-%s-move-forward.json' % tag, {'columns': MOVE_COLUMNS, 'rows': rows[:300], 'inputs': FORWARD_INPUTS, 'total': len(rows), 'next': 300})
        write(folder, 'feel-%s-move-forward.p1.json' % tag, {'rows': rows[300:]})
        with open(os.path.join(folder, 'hands-off-%s.txt' % tag), 'w', encoding='utf-8') as handle:
            handle.write('[00:00:01.000] saved feel-synth-script-1-sprint-facts-start.json (10 chars)\n'
                         '[00:00:02.000] stage: reenter\n'
                         '[00:00:03.000] saved feel-synth-script-4-fixed-tick-movement-on.json (10 chars)\n'
                         '[00:00:04.000] damage feedback from the range setup (feedback-2): PASS - six hits told\n')
        report = rt.read_run(tag, folder)
        e1, e2 = report['entries'][1], report['entries'][2]
        assert e1['sprint'][0]['windows'][0]['rise-ms'] == 50, e1['sprint']
        assert e2['sprint'][0]['windows'][0]['rise-ms'] is None, e2['sprint']
        assert e2['candidate'][0]['bodies'][0]['after'] is True and e2['candidate'][0]['script'] == 4, e2['candidate']
        assert e1['smoothness']['move-forward']['steps'] > 200, e1['smoothness']   # pages joined
        hold = e1['speeds']['move-forward']['holds'][0]
        assert hold['steady'] == 504 and hold['max'] == 504, hold
        assert e2['speeds']['move-forward-2'] == 'not found', e2['speeds']
        assert report['transcript']['launcher'] is None
        # the candidate's 'report' answer, in the format of mod/candidate/fixed-tick-movement.js
        write(folder, 'feel-%s-script-7-fixed-tick-movement-report.json' % tag, {'word': 'report', 'net-mode': 0,
              'controller': {'name': '[ShootingRangeController_C_1 - x]', 'role': 3},
              'bodies': [{'name': '[BP_Spectre_Pawn_FT_C_2 - <<ASpectrePlayerPawn>>]', 'role': 3, 'possessed': True, 'value': False,
                          'value-type': 'boolean', 'fixed-tick-authority': True, 'actor-location': [1, 2, 3], 'state-location': [1, 2, 3]},
                         {'name': '[BP_Spectre_Pawn_FT_C_3 - <<ASpectrePlayerPawn>>]', 'role': 3, 'possessed': False, 'value': 'error',
                          'value-type': 'error', 'fixed-tick-authority': True, 'actor-location': [4, 5, 6], 'state-location': [4, 5, 6]}],
              'fixed-frame': 1234, 'problems': ['body-1 value: x']})
        a = rt.candidate_answer(os.path.join(folder, 'feel-%s-script-7-fixed-tick-movement-report.json' % tag))
        assert a['bodies'][0]['value'] is False and a['bodies'][0]['value-type'] == 'boolean' and a['bodies'][0]['possessed'] is True, a
        assert a['bodies'][1]['value-type'] == 'error' and a['bodies'][0]['state-location'] == [1, 2, 3] and a['fixed-frame'] == 1234, a
        assert a['bodies'][0]['body'] == 'BP_Spectre_Pawn_FT_C_2' and a['bodies'][0]['role'] == 3, a
        assert any('feedback-2' in line for line in report['transcript']['hands-off'])
        print('test-read-timeslice: all assertions passed')
    finally:
        shutil.rmtree(folder, ignore_errors=True)


if __name__ == '__main__':
    main()
