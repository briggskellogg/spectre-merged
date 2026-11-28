"""Offline test of tools/count-aim-backsteps.py. File-only; writes a small recording to a temporary folder."""
import importlib.util
import json
import os
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('counter', HERE.parent / 'count-aim-backsteps.py')
counter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(counter)

COLUMNS = ['at', 'opticX', 'adsFrac', 'viewAdsFrac']


def rows_of(triples):
    return [[i, optic, ads, view] for i, (view, ads, optic) in enumerate(triples)]


class CountAimBacksteps(unittest.TestCase):
    def test_rule(self):
        # An aim-in (sight offset -0.30 -> 0) with one frame on which adsFrac and opticX drop back, a hold,
        # then an aim-out with one frame on which both run the wrong way. Rows at or outside 0.05 / 0.95
        # and rows on which viewAdsFrac does not change are not transition frames.
        rows = rows_of([
            (0.00, 0.00, -0.30), (0.04, 0.01, -0.29),                       # below 0.05: not counted
            (0.20, 0.10, -0.25), (0.40, 0.30, -0.18), (0.60, 0.25, -0.20),  # third of these: backward
            (0.80, 0.70, -0.05), (0.80, 0.60, -0.10),                       # unchanged view: not counted, even though both fell
            (0.96, 0.99, -0.01), (1.00, 1.00, 0.00), (1.00, 1.00, 0.00),
            (0.90, 0.95, -0.02), (0.70, 0.96, -0.01), (0.50, 0.40, -0.15),  # second of these: backward
            (0.30, 0.39995, -0.15001),                                      # within the tolerances: not backward
            (0.02, 0.00, -0.30),
        ])
        result = counter.count(COLUMNS, rows)
        self.assertEqual(result['frames'], 8)
        self.assertEqual(result['adsBack'], 2)
        self.assertEqual(result['runs'], 2)
        self.assertEqual(result['opticFrames'], 8)
        self.assertEqual(result['opticBack'], 2)
        self.assertEqual(counter.line('x', result), 'x: 8 frames inside aim transitions (2 runs, 15 rows); adsFrac backward on 2 of 8; opticX backward on 2 of 8')

    def test_pages_and_missing_columns(self):
        folder = tempfile.mkdtemp(prefix='aim-backsteps-test-')
        first = os.path.join(folder, 'feel-t-aim.json')
        with open(first, 'w', encoding='utf-8') as handle:
            json.dump({'columns': ['viewAdsFrac', 'adsFrac'], 'rows': [[0, 0], [0.2, 0.1]]}, handle)
        with open(os.path.join(folder, 'feel-t-aim.p1.json'), 'w', encoding='utf-8') as handle:
            json.dump({'rows': [[0.4, 0.05], [0.6, None]]}, handle)
        columns, rows = counter.load(first)
        self.assertEqual(len(rows), 4)
        result = counter.count(columns, rows)
        self.assertEqual((result['frames'], result['adsBack'], result['opticFrames']), (3, 1, 0))
        self.assertIn('(no opticX column)', counter.line('t-aim', result))
        self.assertIn('nothing counted', counter.line('t', counter.count(['at'], [[0], [1]])))

    def test_measured_recording(self):
        # The figure of November 27, 2026. Skipped where the recording is not on disk.
        first = HERE.parent.parent / 'logs' / 'feel-ver59-aim-toggle.json'
        if not first.exists():
            self.skipTest('logs/feel-ver59-aim-toggle.json is not here')
        result = counter.count(*counter.load(str(first)))
        self.assertEqual((result['adsBack'], result['frames']), (87, 380))


if __name__ == '__main__':
    unittest.main(verbosity=2)
