"""Offline test of tools/read-aim-trace.py. File-only; writes its traces to a temporary folder.

The column names are taken from the file the C++ harness (test-aimtrace.exe, draft of November 27) wrote,
kept as fixtures/aim-trace-harness.tsv, so the reader
is tested against the header the diagnostic really produces. Three synthetic sessions at 240
rendered frames a second, 60 simulation steps a second, an aim-in and an aim-out:
  knock   x advances every frame; on the first frame after a step the comparison value is the
          holder's progress (ahead of x by about a step), so w is pulled the wrong way
  sound   x advances every frame; the comparison value is always the previous frame's x
  stall   x does not advance on the first frame after a step (a history fault), comparison sound
"""
import importlib.util
import io
import math
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('reader', HERE.parent / 'read-aim-trace.py')
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)

HARNESS = HERE / 'fixtures' / 'aim-trace-harness.tsv'
OUT = Path(tempfile.mkdtemp(prefix='aim-trace-test-'))


def header():
    return HARNESS.read_text(encoding='utf-8').splitlines()[0].split('\t')


def synthesise(kind, counted):
    names = header()
    dt = 1.0 / 240
    per_frame = 1.0 / 48          # the holder's progress per rendered frame: 0.2 s for the whole transition
    rows = []
    x = 0.0
    w = 0.0
    holder = 0.0
    frame_number = 1000
    target = 0.0
    for i in range(260):
        if i == 20:
            target = 1.0
        if i == 140:
            target = 0.0
        stepped = i % 4 == 0
        if stepped:
            frame_number += 1
        previous_holder = holder
        previous_x = x
        if holder < target:
            holder = min(target, holder + per_frame)
        elif holder > target:
            holder = max(target, holder - per_frame)
        # The copy trails the holder by one step (four rendered frames).
        wanted = min(1.0, max(0.0, holder - 4 * per_frame)) if target == 1.0 else max(0.0, min(1.0, holder + 4 * per_frame))
        if target == 1.0 and holder >= 1.0:
            wanted = min(1.0, x + per_frame)
        if target == 0.0 and holder <= 0.0:
            wanted = max(0.0, x - per_frame)
        if kind == 'stall' and stepped:
            wanted = x
        x = wanted
        old = previous_x
        stored = float('nan')
        if stepped:
            stored = previous_holder
            if kind == 'knock':
                old = previous_holder
        w = reader.next_w(w, x, old, dt)
        row = {name: '0' for name in names}
        row.update({
            'row': str(i), 'ms': '%.4f' % (i * dt * 1000), 'tick': str(1000 + int(i * dt * 1000)), 'deltaArgument': repr(dt), 'tickType': '0', 'fault': '0',
            'managerDelta': repr(dt), 'step': repr(1 / 60), 'accumulator': repr((i % 4) * dt), 'remaining': repr((i % 4) * dt),
            'simulationFrame': str(frame_number), 'interpolationFrame': '0', 'interpolationRemaining': '0', 'authority': '1',
            'x': repr(x), 'w': repr(w), 'field1bc': repr(x ** 4), 'fieldFc': '0', 'fieldFcBits': '00000000',
            'holderAuthority': '1', 'holderLocal': '0', 'holderProgress': repr(holder), 'copyPresent': '1', 'copyProgress': repr(x),
            'gatePresent': '1', 'gateAuthority': '1', 'gateLocal': '0', 'groupB8': '1', 'groupB9': '0', 'groupOwnsHistory': '1',
            'historyCount': '256', 'historyOldest': str(frame_number - 255), 'historyNewest': str(frame_number),
            'historyRequested': str(frame_number), 'historyApplied': str(frame_number), 'historyFlags': '00010101',
        })
        if counted:
            row.update({'stepStartCalls': '1' if stepped else '0', 'stepStartFrame': str(frame_number) if stepped else '-1',
                        'stepStartStored': repr(stored) if stepped else 'nan', 'interpolateCalls': '1', 'interpolateFrame': str(frame_number),
                        'interpolateOldX': repr(old), 'interpolateOldW': '0', 'interpolateDelta': repr(dt), 'interpolatePercent': repr((i % 4) / 4)})
        else:
            row.update({'stepStartCalls': '-1', 'stepStartFrame': '-1', 'stepStartStored': 'nan', 'interpolateCalls': '-1', 'interpolateFrame': '-1',
                        'interpolateOldX': 'nan', 'interpolateOldW': 'nan', 'interpolateDelta': 'nan', 'interpolatePercent': 'nan'})
        rows.append('\t'.join(row[name] for name in names))
    OUT.mkdir(exist_ok=True)
    path = OUT / ('%s-%s.tsv' % (kind, 'calls' if counted else 'reads'))
    path.write_text('\t'.join(names) + '\n' + '\n'.join(rows) + '\n', encoding='utf-8')
    return path


def text_of(result):
    out = io.StringIO()
    reader.report(result, False, 6, out)
    return out.getvalue()


class ReadAimTrace(unittest.TestCase):
    def test_reads_the_file_the_harness_wrote(self):
        rows = reader.load(str(HARNESS))
        self.assertEqual(len(rows), 6)
        self.assertEqual(rows[1]['stepStartCalls'], 1.0)
        self.assertAlmostEqual(rows[1]['interpolateOldX'], 0.32, places=6)
        self.assertEqual(rows[1]['historyFlags'], '00010101')
        result = reader.analyse(rows)
        self.assertTrue(result['counted'])
        self.assertEqual(result['seen']['step'], [0, 2])     # both step frames: the routine saw a different "previous" x
        self.assertEqual(result['seen']['other'], [3, 0])
        text_of(result)

    def test_knock_is_recognised_without_call_counting(self):
        result = reader.analyse(reader.load(str(synthesise('knock', False))))
        self.assertGreater(result['flags']['W-KNOCK'], 20)
        self.assertEqual(result['where']['W-KNOCK'][1], 0)     # only on step frames
        self.assertEqual(result['flags']['NO-ADVANCE'], 0)
        fit = result['fit']
        self.assertGreater(sum(fit['previous-x']['step']) / len(fit['previous-x']['step']), 0.005)
        self.assertLess(max(fit['step-start']['step']), 1e-6)
        self.assertLess(max(fit['previous-x']['other']), 1e-6)
        self.assertIn('the knock is the step-start write', text_of(result))
        self.assertIn('the history lookup is not the fault', text_of(result))

    def test_knock_is_recognised_with_call_counting(self):
        result = reader.analyse(reader.load(str(synthesise('knock', True))))
        self.assertGreater(result['seen']['step'][1], 20)
        self.assertEqual(result['seen']['other'][1], 0)
        self.assertLess(max(result['fit']['step-start']['step']), 1e-6)

    def test_sound_trace_is_not_blamed(self):
        result = reader.analyse(reader.load(str(synthesise('sound', True))))
        self.assertEqual(result['flags']['W-KNOCK'], 0)
        self.assertEqual(result['flags']['NO-ADVANCE'], 0)
        self.assertLess(max(result['fit']['previous-x']['step']), 1e-6)
        self.assertIn('NOT being replaced', text_of(result))

    def test_stalled_x_is_flagged_as_a_history_matter(self):
        result = reader.analyse(reader.load(str(synthesise('stall', False))))
        self.assertGreater(result['flags']['NO-ADVANCE'], 20)
        self.assertEqual(result['where']['NO-ADVANCE'][1], 0)
        self.assertIn('x itself stalled or went back', text_of(result))

    def test_missing_entry_and_copy_mismatch_are_flagged(self):
        rows = reader.load(str(synthesise('sound', False)))
        rows[50]['historyNewest'] = rows[50]['simulationFrame'] - 1
        rows[60]['copyProgress'] = rows[60]['x'] + 0.01
        result = reader.analyse(rows)
        self.assertEqual(result['flags']['NO-ENTRY'], 1)
        self.assertEqual(result['flags']['COPY!=X'], 1)

    def test_rule_matches_the_notes(self):
        # x 0.4268, a full 240 Hz frame of the falling rule from w 0.531 (worked by hand in the notes).
        self.assertAlmostEqual(reader.next_w(0.531, 0.4268, 0.5, 1 / 240), 0.531 * math.exp(-2.3025851 / 240 / (0.4268 * 0.15)), places=9)
        self.assertAlmostEqual(reader.eased(0.5, 0.5), 0.5, places=9)


if __name__ == '__main__':
    unittest.main(verbosity=2)
