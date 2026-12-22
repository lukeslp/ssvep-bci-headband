"""Export raw Zhu 2021 windows (no filtering) as float32 for the JavaScript kit's decoder.
Usage: ../.venv/bin/python -I export_for_kit.py OUTDIR SECONDS [HISTORY_SECONDS]
With history, each window is preceded by that much earlier data, for the kit's filters to settle on."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import datasets as D
out, secs = sys.argv[1], float(sys.argv[2])
hist = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
n = int(secs * 250)
h = int(hist * 250)
tag = f"zhu-{secs}s" + (f"-h{hist}" if h else "")
os.makedirs(out, exist_ok=True)
meta = {"fs": 250, "n": n + h, "history": h, "channels": D.ZHU_CH, "freqs": D.ZHU_FREQS.tolist(), "items": []}
with open(os.path.join(out, tag + ".f32"), "wb") as f:
    for p in D.zhu_subjects():
        for el in ("dry", "wet"):
            ep = D.load_zhu(p, el)
            w = ep.x[:, :, 160 - h:160 + n]
            w = w - w.mean(axis=-1, keepdims=True)  # remove DC offset (tens of mV on dry contacts)
            f.write(w.astype(np.float32).tobytes())
            meta["items"].append({"subject": os.path.basename(p)[:-4], "electrode": el, "y": ep.y.tolist()})
json.dump(meta, open(os.path.join(out, tag + ".json"), "w"))
print("trials", sum(len(i["y"]) for i in meta["items"]))
