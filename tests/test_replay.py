import csv
from collections import Counter
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ReplayTest(unittest.TestCase):
    def test_trial_counts_match_public_report(self):
        with (ROOT / "evaluation/trials.csv").open() as source:
            rows = list(csv.DictReader(source))
        self.assertEqual(len(rows), 1800)
        self.assertEqual(len({(r["subject"], r["trial"], r["cue_hz"]) for r in rows}), 1800)
        on = [r for r in rows if r["on_menu"] == "true"]
        self.assertEqual(len(on), 600)
        self.assertEqual(sum(r["first_window_hz"] == r["cue_hz"] for r in on), 446)
        self.assertEqual(sum(not r["first_window_hz"] for r in on), 9)
        correct = [r for r in on if r["accepted_hz"] == r["cue_hz"]]
        self.assertEqual(len(correct), 372)
        self.assertEqual(sum(not r["accepted_hz"] for r in on), 223)
        self.assertEqual(sum(r["on_menu"] == "false" and bool(r["accepted_hz"]) for r in rows), 87)
        self.assertEqual(sorted(Counter(r["subject"] for r in correct).values()), [3,5,21,33,49,49,50,50,52,60])
