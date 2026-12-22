"""Uncertainty on the electrode-site comparison across the three wet-cap sets.

For each dataset and reference, resamples people (2,000 times) and reports:
- the rank of O1+Oz+O2+POz among all 210 four-site sets (FBCCA, 1 s), with a 95% interval;
- the paired difference in accuracy between POz+PO3+PO4+Oz and POz+O1+Oz+O2, for FBCCA and
  for calibrated TDCA (leave-one-block-out), with a 95% interval;
- how much POz adds: the best four-site set that includes it against the best that does not.

It also gives the same paired difference on the wearable headband's own named sets, dry and wet.

Reads results/sites_<dataset>/S#.json and results/zhu_sets/S#.json; writes
results/site-rank-intervals.json.
Usage: ../.venv/bin/python -I site_rank_intervals.py
"""
import glob, json, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
CORE, REC = "POz+O1+Oz+O2", "POz+PO3+PO4+Oz"
rng = np.random.default_rng(7)
rng_poz = np.random.default_rng(8)  # separate, so the POz comparison does not shift the other intervals
out = {}
for ds in ("benchmark", "beta", "eldbeta"):
    subj = [json.load(open(p)) for p in sorted(glob.glob(os.path.join(HERE, "results", "sites_" + ds, "S*.json")))]
    for ref in ("vertex", "mastoids", "forehead"):
        fours = [k for k in subj[0][ref] if k.count("+") == 3]
        A = np.array([[s[ref][k]["fbcca"] for k in fours] for s in subj])  # people x sets
        ci_ = fours.index(CORE) if CORE in fours else [i for i, k in enumerate(fours) if set(k.split("+")) == set(CORE.split("+"))][0]
        ri_ = [i for i, k in enumerate(fours) if set(k.split("+")) == set(REC.split("+"))][0]

        def rank(m):
            return int((m > m[ci_]).sum()) + 1

        n = len(subj)
        ranks, dfb = [], []
        for _ in range(2000):
            ix = rng.integers(0, n, n)
            m = A[ix].mean(0)
            ranks.append(rank(m))
            dfb.append(m[ri_] - m[ci_])
        # How much does POz matter? Best four-site set with POz against the best without it (FBCCA).
        m_all = A.mean(0)
        with_poz = [i for i, k in enumerate(fours) if "POz" in k.split("+")]
        without = [i for i, k in enumerate(fours) if "POz" not in k.split("+")]
        bw, bo = with_poz[int(np.argmax(m_all[with_poz]))], without[int(np.argmax(m_all[without]))]
        dp = A[:, bw] - A[:, bo]
        dpb = [dp[rng_poz.integers(0, n, n)].mean() for _ in range(2000)]
        singles = {k: float(np.mean([s[ref][k]["fbcca"] for s in subj])) for k in subj[0][ref] if "+" not in k}
        poz_single_rank = sorted(singles, key=singles.get, reverse=True).index("POz") + 1
        td = {k: np.array([s[ref][k]["tdca"] for s in subj], float) for k in subj[0][ref] if subj[0][ref][k].get("tdca") is not None}
        kc = [k for k in td if set(k.split("+")) == set(CORE.split("+"))][0]
        kr = [k for k in td if set(k.split("+")) == set(REC.split("+"))][0]
        d = td[kr] - td[kc]
        dtd = [d[rng.integers(0, n, n)].mean() for _ in range(2000)]
        row = {"n": n, "sets": len(fours), "core_rank": rank(A.mean(0)),
               "core_rank_ci": [int(np.percentile(ranks, 2.5)), int(np.percentile(ranks, 97.5))],
               "rec_minus_core_fbcca": float(A[:, ri_].mean() - A[:, ci_].mean()),
               "rec_minus_core_fbcca_ci": [float(np.percentile(dfb, 2.5)), float(np.percentile(dfb, 97.5))],
               "rec_minus_core_tdca": float(d.mean()),
               "rec_minus_core_tdca_ci": [float(np.percentile(dtd, 2.5)), float(np.percentile(dtd, 97.5))],
               "best_with_poz": fours[bw], "best_without_poz": fours[bo], "poz_gain": float(dp.mean()),
               "poz_gain_ci": [float(np.percentile(dpb, 2.5)), float(np.percentile(dpb, 97.5))],
               "poz_single_rank_of_10": poz_single_rank}
        out[f"{ds}/{ref}"] = row
        print(f"{ds:9} {ref:8} n={n:3}  O-row rank {row['core_rank']:3} of {row['sets']} (95% {row['core_rank_ci'][0]} to {row['core_rank_ci'][1]})  "
              f"rec-core FBCCA {100 * row['rec_minus_core_fbcca']:+5.1f} ({100 * row['rec_minus_core_fbcca_ci'][0]:+.1f} to {100 * row['rec_minus_core_fbcca_ci'][1]:+.1f})  "
              f"TDCA {100 * row['rec_minus_core_tdca']:+5.1f} ({100 * row['rec_minus_core_tdca_ci'][0]:+.1f} to {100 * row['rec_minus_core_tdca_ci'][1]:+.1f})  "
              f"| POz gain {100 * row['poz_gain']:+.1f} ({100 * row['poz_gain_ci'][0]:+.1f} to {100 * row['poz_gain_ci'][1]:+.1f}), POz alone ranks {poz_single_rank} of 10")
# The same paired difference on the wearable headband itself (named sets, 1 s windows).
Z = [json.load(open(p)) for p in sorted(glob.glob(os.path.join(HERE, "results", "zhu_sets", "S*.json")))]
for el in ("dry", "wet"):
    row = {"n": len(Z)}
    for m in ("fbcca", "tdca_3", "tdca_9"):
        d = np.array([s[el]["PO-mid+Oz"]["1.0"][m] - s[el]["CORE4"]["1.0"][m] for s in Z])
        boot = [d[rng.integers(0, len(d), len(d))].mean() for _ in range(2000)]
        row[m] = float(d.mean())
        row[m + "_ci"] = [float(np.percentile(boot, 2.5)), float(np.percentile(boot, 97.5))]
    out[f"zhu/{el}"] = row
    print(f"headband  {el:8} n={len(Z):3}  rec-core FBCCA {100 * row['fbcca']:+5.1f} ({100 * row['fbcca_ci'][0]:+.1f} to {100 * row['fbcca_ci'][1]:+.1f})  "
          f"TDCA 3 blocks {100 * row['tdca_3']:+5.1f} ({100 * row['tdca_3_ci'][0]:+.1f} to {100 * row['tdca_3_ci'][1]:+.1f})  "
          f"TDCA 9 blocks {100 * row['tdca_9']:+5.1f} ({100 * row['tdca_9_ci'][0]:+.1f} to {100 * row['tdca_9_ci'][1]:+.1f})")
json.dump(out, open(os.path.join(HERE, "results", "site-rank-intervals.json"), "w"), indent=1)
