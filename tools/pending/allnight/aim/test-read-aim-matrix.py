"""Checks of read-aim-matrix.py on made-up recordings with known timings.

run: python tools/pending/allnight/aim/test-read-aim-matrix.py
The recordings are written to a temporary folder as the runner would save them
(feel-<tag>-script-<n>-aim-matrix-<word>.json). A body is modelled whose weapon
progress follows the button (200 ms in, 170 ms out, one row every 4 ms) and whose
sight follows 16 ms later, with the faults put in by hand.
"""
import importlib.util
import io
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('read_aim_matrix', os.path.join(HERE, 'read-aim-matrix.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)


def model(trials, freeze=(), step=4, sight_hook=None, aim_hook=None, answer_delay=0):
    """Rows for trials [{'name','press':[..],'release':[..],'start','end'}]: [ms, frame, button, key, aim, sight, view, speed, sprint, state, weapon, trial]."""
    end = max(t['end'] for t in trials) + 400
    presses = sorted(p for t in trials for p in t['press'])
    releases = sorted(r for t in trials for r in t['release'])
    rows, aim, history, sight = [], 0.0, [], 0.0
    for ms in range(0, end, step):
        down = sum(1 for p in presses if p <= ms) > sum(1 for r in releases if r <= ms)
        effective = sum(1 for p in presses if p + answer_delay <= ms) > sum(1 for r in releases if r <= ms)
        aim = min(1.0, aim + step / 200.0) if effective else max(0.0, aim - step / 170.0)
        if aim_hook:
            aim = aim_hook(ms, aim)
        history.append(aim)
        if not any(a <= ms < b for a, b in freeze):
            sight = history[max(0, len(history) - 5)]
        if sight_hook:
            sight = sight_hook(ms, sight)
        trial = max([i for i, t in enumerate(trials) if ms >= t['start'] - 120] or [0])
        rows.append([ms, ms // step, 1 if down else 0, 1 if down else 0, round(aim * 1000), round(sight * 1000), round(aim * 1000), 0, 0, 4, 0, trial])
    return rows


def trial(name, press, hold=700, start=None):
    presses = press if isinstance(press, list) else [press]
    releases = [p + hold for p in presses] if not isinstance(hold, list) else hold
    return {'name': name, 'quiet': 0, 'start': start if start is not None else presses[0], 'end': releases[-1] + 900, 'press': presses, 'release': releases}


def save(folder, tag, set_name, trials, rows, pages=1, reads='s', why='duration', first_number=1, weapons=('BP_Pistol_SemiAuto_C',), drop_page=None, verdicts=None):
    number = first_number
    def write(word, reply):
        nonlocal number
        with open(os.path.join(folder, 'feel-%s-script-%d-aim-matrix-%s.json' % (tag, number, word)), 'w', encoding='utf-8') as handle:
            json.dump(reply, handle)
        number += 1
    write('run-' + set_name + ('' if reads == 's' else '-' + reads), {'word': 'run-' + set_name, 'run': {'started': True, 'set': set_name, 'reads': reads, 'trials': [t['name'] for t in trials], 'duration-ms': 9999,
                                    'facts': {'in-hand': weapons[0], 'ads-in-ms': 200, 'ads-out-ms': 170}}})
    size = (len(rows) + pages - 1) // pages
    for page in range(pages):
        part = rows[page * size:(page + 1) * size]
        reply = {'word': 'collect' if page == 0 else 'collect-%d' % (page + 1), 'set': set_name, 'page': page + 1, 'pages': pages, 'from': page * size, 'to': page * size + len(part), 'total': len(rows), 'rows': part}
        if page == 0:
            reply.update({'reads': reads, 'why': why, 'ended': 9999, 'facts': {'in-hand': weapons[0], 'ads-in-ms': 200, 'ads-out-ms': 170}, 'weapons': list(weapons), 'missing': [],
                          'columns': reader.COLUMNS, 'trials': trials, 'verdicts': verdicts or [], 'counts': {}, 'inputs': [], 'samples': len(rows), 'dropped': 0, 'errors': []})
        if drop_page != page + 1:
            write(reply['word'], reply)
        else:
            number += 1
    return number


def read(folder, tag, **options):
    out = io.StringIO()
    code = reader.report(tag, folder, options.get('stuck_ms', 400), options.get('late_ms', 80), options.get('rows'), out)
    return code, out.getvalue()


def one(folder, tag, index=0, press=0):
    run = reader.load_runs(tag, folder)[0]
    return reader.analyse_run(run)[index]['presses'][press]


class ReadAimMatrix(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.folder = self.temp.name

    def tearDown(self):
        self.temp.cleanup()

    def test_normal_holds(self):
        trials = [trial('stand', 1000), trial('stand', 3000), trial('stand', 5000)]
        save(self.folder, 'n1', 'stand', trials, model(trials))
        for index in range(3):
            got = one(self.folder, 'n1', index)
            self.assertEqual(got.get('flags', []), [])
            self.assertLessEqual(got['delay'], 8)
            self.assertLessEqual(got['key'], 4)
            self.assertTrue(196 <= got['in'] <= 204, got['in'])
            self.assertTrue(8 <= got['s-first'] - got['delay'] <= 24, got)
            self.assertTrue(212 <= got['s-in'] <= 220, got['s-in'])
            self.assertTrue(166 <= got['out'] <= 176, got['out'])
            self.assertTrue(182 <= got['s-out'] <= 192, got['s-out'])
            self.assertEqual(got['back-in'] + got['back-out'] + got['back-w-in'] + got['back-w-out'], 0)
            self.assertTrue(0.05 <= got['lag'] <= 0.1, got['lag'])
            self.assertEqual(got['weapon'], 'BP_Pistol_SemiAuto_C')
        code, text = read(self.folder, 'n1')
        self.assertEqual(code, 0)
        self.assertIn('no press was flagged', text)
        self.assertIn('n=3', text)
        self.assertNotIn('PROBLEM', text)

    def test_late_sight_as_in_the_owners_recording(self):
        # The rifle of November 28: the weapon done at 220 ms, the sight at 0 until 379 ms, then at 1 at once.
        trials = [trial('first-after-take', 1000, hold=1800), trial('stand', 5000)]
        save(self.folder, 'late', 'first', trials, model(trials, freeze=[(990, 1379)]))
        got = one(self.folder, 'late', 0)
        self.assertEqual(got['flags'], ['LATE'])
        self.assertTrue(376 <= got['s-first'] <= 384, got['s-first'])
        self.assertTrue(got['lag'] >= 0.99)
        self.assertEqual(one(self.folder, 'late', 1).get('flags', []), [])
        code, text = read(self.folder, 'late')
        self.assertIn('FLAGGED: 1 presses', text)
        self.assertIn('LATE 1', text)
        # A wider threshold than the freeze takes the flag away: the threshold is what the flag rests on.
        self.assertIn('no press was flagged', read(self.folder, 'late', late_ms=500)[1])

    def test_stuck_sight_and_stuck_weapon(self):
        trials = [trial('stand', 1000), trial('stand', 4000)]
        # After the release at 1700 the sight stands at its value until 2900 (the weapon is at 0 by 1870).
        save(self.folder, 'stuck', 'stand', trials, model(trials, freeze=[(1750, 2900)]))
        got = one(self.folder, 'stuck', 0)
        self.assertEqual(got['flags'], ['STUCK'])
        self.assertTrue(got['s-out'] >= 1190, got['s-out'])
        self.assertEqual(one(self.folder, 'stuck', 1).get('flags', []), [])
        # 300 ms of standing still is under the stated time.
        save(self.folder, 'short', 'stand', trials, model(trials, freeze=[(1750, 2150)]))
        self.assertEqual(one(self.folder, 'short', 0).get('flags', []), [])
        self.assertEqual(one(self.folder, 'short', 0, 0)['back-out'], 0)
        # The weapon's own progress not coming down counts as stuck too.
        save(self.folder, 'weapon', 'stand', trials, model(trials, aim_hook=lambda ms, a: 1.0 if 1700 <= ms < 2600 else a))
        self.assertIn('STUCK', one(self.folder, 'weapon', 0)['flags'])

    def test_backward_steps_and_no_answer(self):
        trials = [trial('stand', 1000), trial('stand', 4000)]
        # The sight steps back by 0.05 on every fourth row of the first aim-in (the shake of before v60).
        save(self.folder, 'back', 'stand', trials, model(trials, sight_hook=lambda ms, s: max(0, s - 0.05) if 1040 <= ms < 1200 and (ms // 4) % 4 == 0 else s))
        got = one(self.folder, 'back', 0)
        self.assertGreaterEqual(got['back-in'], 8)
        self.assertEqual(got['back-w-in'], 0)
        self.assertEqual(one(self.folder, 'back', 1)['back-in'], 0)
        # The weapon answers 400 ms after the press: NOANSWER (a bolt action after a shot does this).
        save(self.folder, 'deaf', 'stand', trials, model(trials, answer_delay=400))
        self.assertEqual(one(self.folder, 'deaf', 0)['flags'], ['NOANSWER'])
        self.assertTrue(396 <= one(self.folder, 'deaf', 0)['delay'] <= 408)
        # A slow answer of 100 ms is not flagged, and is printed.
        save(self.folder, 'slow', 'stand', trials, model(trials, answer_delay=100))
        self.assertEqual(one(self.folder, 'slow', 0).get('flags', []), [])
        self.assertTrue(100 <= one(self.folder, 'slow', 0)['delay'] <= 108)

    def test_taps_and_two_presses(self):
        trials = [trial('tap-60', 1000, hold=60), trial('press-mid-out', [3000, 3684], hold=[3600, 4284])]
        save(self.folder, 'taps', 'taps', trials, model(trials))
        tap = one(self.folder, 'taps', 0)
        self.assertIsNone(tap['in'])
        self.assertEqual(tap.get('flags', []), [])
        self.assertTrue(44 <= tap['out'] <= 58, tap['out'])       # 60 ms in at 1/200 a ms is 0.3; out at 1/170 a ms takes 51 ms
        self.assertTrue(60 <= tap['s-out'] <= 76, tap['s-out'])
        run = reader.load_runs('taps', self.folder)[0]
        second = reader.analyse_run(run)[1]['presses']
        self.assertEqual(len(second), 2)
        self.assertIsNone(second[0]['out'])            # pressed again before the weapon reached 0
        self.assertEqual(second[0].get('flags', []), [])
        self.assertTrue(second[1]['in'] is not None and second[1]['in'] < 140, second[1]['in'])   # it started from about a half
        self.assertTrue(166 <= second[1]['out'] <= 176)

    def test_pages_missing_cut_or_out_of_order(self):
        trials = [trial('stand', 1000), trial('stand', 3000)]
        rows = model(trials)
        save(self.folder, 'p3', 'stand', trials, rows, pages=3)
        code, text = read(self.folder, 'p3')
        self.assertNotIn('PROBLEM', text)
        self.assertIn('rows %d' % len(rows), text)
        # A spare collect stage beyond the last page is not a problem.
        with open(os.path.join(self.folder, 'feel-p3-script-9-aim-matrix-collect-4.json'), 'w') as handle:
            json.dump({'word': 'collect-4', 'set': 'stand', 'page': 4, 'pages': 3, 'error': 'no such page'}, handle)
        self.assertNotIn('PROBLEM', read(self.folder, 'p3')[1])
        save(self.folder, 'gap', 'stand', trials, rows, pages=3, drop_page=2)
        text = read(self.folder, 'gap')[1]
        self.assertIn('PROBLEM', text)
        self.assertIn('pages missing', text)
        last = save(self.folder, 'cut', 'stand', trials, rows)
        with open(os.path.join(self.folder, 'feel-cut-script-%d-aim-matrix-collect-2.json' % last), 'w') as handle:
            handle.write('{"word":"collect-2","rows":[[1,2')
        self.assertIn('not readable as JSON', read(self.folder, 'cut')[1])
        self.assertEqual(read(self.folder, 'nothing')[0], 2)

    def test_runs_that_did_not_start_or_ended_early_and_two_runs(self):
        trials = [trial('stand', 1000)]
        with open(os.path.join(self.folder, 'feel-two-script-1-aim-matrix-run-stand.json'), 'w') as handle:
            json.dump({'word': 'run-stand', 'run': {'started': False, 'error': 'a feel probe is running'}}, handle)
        save(self.folder, 'two', 'taps', trials, model(trials), first_number=2, why='player-input-detected', reads='w')
        code, text = read(self.folder, 'two')
        self.assertIn('the run did not start: a feel probe is running', text)
        self.assertIn('NOT A FULL RUN (ended by: player-input-detected)', text)
        self.assertIn('run 2: set taps, reads w', text)
        runs = reader.load_runs('two', self.folder)
        self.assertEqual(len(runs), 2)

    def test_the_probes_own_verdict_is_compared(self):
        trials = [trial('stand', 1000)]
        save(self.folder, 'v', 'stand', trials, model(trials, freeze=[(990, 1379)]), verdicts=[{'trial': 0, 'sight-late': 0}])
        self.assertIn('differs from this reading', read(self.folder, 'v')[1])
        save(self.folder, 'v2', 'stand', trials, model(trials, freeze=[(990, 1379)]), verdicts=[{'trial': 0, 'sight-late': 1}])
        self.assertNotIn('differs from this reading', read(self.folder, 'v2')[1])


if __name__ == '__main__':
    unittest.main(argv=[sys.argv[0]])
