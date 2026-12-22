import json
import sys
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/"scripts"))
from render import calculate, read, matrix


class TestOE(unittest.TestCase):
    def setUp(self):
        self.cfg = json.loads((root/"assets/example.json").read_text())
        self.d = read(root/"assets/counts.csv")
        self.a = read(root/"assets/assignments.csv")

    def test_aggregation(self):
        z, meta = calculate(self.d, self.a, self.cfg)
        _, m = matrix(z, self.cfg)
        self.assertEqual(meta["unassigned"], 1)
        np.testing.assert_allclose(m, [[2/3, 2, np.nan], [np.nan, 1, np.nan]])
        shuffled, _ = calculate(self.d, self.a.iloc[::-1], self.cfg)
        pd.testing.assert_frame_equal(z, shuffled)

    def test_subset(self):
        cfg = dict(self.cfg, pool=["Myeloid","Mast"])
        z, meta = calculate(self.d, self.a, cfg)
        self.assertEqual(meta["assigned_without_pool"], 1)
        np.testing.assert_allclose(matrix(z,cfg)[1], [[1,np.nan],[1,np.nan]])
        self.assertEqual(z.centers.iloc[0], 2)
        self.assertEqual(z.valid_centers.iloc[0], 1)

    def test_bad_assignment(self):
        for key, value in [("obs_name","b"),("obs_name","x"),("sample_roi","A"),
                           (self.cfg["namespace"],"other::RCN1")]:
            a = self.a.copy()
            a.loc[0,key] = value
            with self.assertRaises(ValueError):
                calculate(self.d, a, self.cfg)

    def test_foreign_counts(self):
        self.d.loc[3,"Epithelial"] = "1"
        with self.assertRaises(ValueError):
            calculate(self.d, self.a, self.cfg)

    def test_long_table(self):
        z, _ = calculate(self.d,self.a,self.cfg)
        for bad in [z.iloc[:-1],pd.concat([z,z]),z.assign(oe=-1)]:
            with self.assertRaises(ValueError):
                matrix(bad,self.cfg)

    def test_true_zero(self):
        self.d.loc[0,["Epithelial","Myeloid"]] = ["1","0"]
        z, _ = calculate(self.d,self.a,self.cfg)
        self.assertEqual(matrix(z,self.cfg)[1].loc["RCN1","Myeloid"],0)


if __name__ == "__main__":
    unittest.main()
