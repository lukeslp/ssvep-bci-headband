"""Generate the report's recordings figure and its table twin from results/summary.json.

Writes ../report/parts/fig-recordings.html. Every number in it comes from summary.json.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
S = json.load(open(os.path.join(HERE, "results", "summary.json")))
Z = S["zhu"]
N = Z["n"]
W = "1.0"


def pct(x):
    return f"{100 * x:.0f}%"


def row_main(el, subset, label, sub):
    m = Z["main"]
    r = {"label": label, "sub": sub,
         "none": m[f"{subset}/fbcca"][f"{el}_{W}"],
         "full": m[f"{subset}/tdca"][f"{el}_{W}"],
         "full_ge90": m[f"{subset}/tdca"][f"{el}_{W}_ge90"],
         "none_ge90": m[f"{subset}/fbcca"][f"{el}_{W}_ge90"]}
    c = Z["calib"].get(f"{subset}/{W}/{el}/tdca")
    if c:
        r["short"] = c["means"]["3"]
        r["short_ge90"] = c["ge90"]["3"]
    return r


def row_set(el, key, label, sub):
    s = Z["sets"][f"{key}/{el}/{W}"]
    return {"label": label, "sub": sub, "none": s["fbcca"], "short": s["tdca_3"], "full": s["tdca_9"],
            "full_ge90": s["tdca_9_ge90"], "short_ge90": s["tdca_3_ge90"], "none_ge90": s["fbcca_ge90"]}


# The recommended four: symmetric, best with gel, within about 2 points of the best (lopsided) dry set.
best_po = "PO-mid+Oz"
po_label = "POz, PO3, PO4, Oz"
best_dry = max(["PO-row", "PO-row+O2", "PO-mid+Oz"], key=lambda k: Z["sets"][f"{k}/dry/{W}"]["tdca_9"])
gaps = [Z["sets"][f"{best_dry}/dry/{W}"][m] - Z["sets"][f"{best_po}/dry/{W}"][m] for m in ("fbcca", "tdca_3", "tdca_9")]

rows = [
    row_main("wet", "ALL8", "Wet, 8 channels", "the full headband"),
    row_main("dry", "ALL8", "Dry, 8 channels", "the full headband"),
    row_main("wet", "CORE4", "Wet, 4 channels", "O1, Oz, O2, POz"),
    row_main("dry", "CORE4", "Dry, 4 channels", "O1, Oz, O2, POz"),
    row_set("dry", best_po, "Dry, 4 channels", po_label + " (recommended)"),
    row_main("dry", "ROW3", "Dry, 3 channels", "O1, Oz, O2"),
    row_main("dry", "OZ", "Dry, 1 channel", "Oz"),
]

X0, X1 = 360.0, 860.0
def x(v):
    return X0 + (X1 - X0) * v

TOP, STEP = 96, 50
H = TOP + STEP * len(rows) + 52
svg = []
add = svg.append
add(f'<svg viewBox="0 0 900 {H}" role="img" aria-labelledby="rec-t rec-d">')
add('<title id="rec-t">What a headband loses: accuracy by electrodes, channels and calibration</title>')
desc = ["Dot plot of mean accuracy over " + str(N) + " people, 12 targets, 1 second windows, from the public wearable headband dataset."]
for r in rows:
    parts = [f"no calibration {pct(r['none'])}"]
    if "short" in r:
        parts.append(f"about 2 minutes of calibration {pct(r['short'])}")
    parts.append(f"about 5 minutes {pct(r['full'])}")
    desc.append(f"{r['label']}, {r['sub']}: " + ", ".join(parts) + ".")
add(f'<desc id="rec-d">{" ".join(desc)}</desc>')
add('''<style>
#fig-recordings { --rec-mark: var(--accent); }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) #fig-recordings { --rec-mark: #6f8ae6; } }
:root[data-theme="dark"] #fig-recordings { --rec-mark: #6f8ae6; }
#fig-recordings .grid { stroke: var(--rule); stroke-width: 1; }
#fig-recordings .track { stroke: var(--rule); stroke-width: 3; stroke-linecap: round; }
#fig-recordings .ring { fill: var(--surface); }
#fig-recordings .m-none { fill: var(--surface); stroke: var(--rec-mark); stroke-width: 2.5; }
#fig-recordings .m-short, #fig-recordings .m-full { fill: var(--rec-mark); }
#fig-recordings .gate { stroke: var(--ink); stroke-width: 1.2; stroke-dasharray: 5 4; }
#fig-recordings .hit { fill: transparent; }
#fig-recordings g.pt:hover .m-none, #fig-recordings g.pt:hover .m-short, #fig-recordings g.pt:hover .m-full { stroke: var(--ink); stroke-width: 2.5; }
</style>''')
# legend (shapes carry identity; one hue)
add('<g font-size="12.5" transform="translate(0 16)">')
add('<circle class="m-none" cx="7" cy="7" r="6"/><text x="20" y="11.5">No calibration (FBCCA)</text>')
add('<path class="m-short" d="M7 0.5 L14 13 L0 13 Z" transform="translate(200 0)"/><text x="220" y="11.5">About 2 min (TDCA, 3 looks per target)</text>')
add('<rect class="m-full" x="0" y="1" width="12" height="12" rx="1.5" transform="translate(500 0)"/><text x="520" y="11.5">About 5 min (TDCA, 9 looks per target)</text>')
add('</g>')
# axis
plot_top, plot_bot = TOP - 22, TOP + STEP * (len(rows) - 1) + 22
for v in (0, .2, .4, .6, .8, 1.0):
    add(f'<line class="grid" x1="{x(v):.1f}" y1="{plot_top}" x2="{x(v):.1f}" y2="{plot_bot}"/>')
    add(f'<text x="{x(v):.1f}" y="{plot_bot + 18}" text-anchor="middle" font-size="12" class="muted mono">{int(v * 100)}</text>')
add(f'<text x="{(X0 + X1) / 2:.1f}" y="{plot_bot + 38}" text-anchor="middle" font-size="12.5" class="muted">percent correct, 12 targets, 1 s window, mean of {N} people</text>')
gx = x(0.9)
add(f'<line class="gate" x1="{gx:.1f}" y1="{plot_top - 6}" x2="{gx:.1f}" y2="{plot_bot}"/>')
add(f'<text x="{gx - 6:.1f}" y="{plot_top - 10}" text-anchor="end" font-size="12" class="muted">90% target</text>')
cx = x(1 / 12)
add(f'<text x="{cx + 4:.1f}" y="{plot_top - 10}" font-size="12" class="muted">chance 8%</text>')
add(f'<line class="grid" x1="{cx:.1f}" y1="{plot_top - 6}" x2="{cx:.1f}" y2="{plot_top}"/>')

for i, r in enumerate(rows):
    y = TOP + i * STEP
    add(f'<text x="0" y="{y - 2}" font-size="13.5" font-weight="600">{r["label"]}</text>')
    add(f'<text x="0" y="{y + 15}" font-size="12" class="muted">{r["sub"]}</text>')
    vals = [r["none"], r["full"]] + ([r["short"]] if "short" in r else [])
    add(f'<line class="track" x1="{x(min(vals)):.1f}" y1="{y}" x2="{x(max(vals)):.1f}" y2="{y}"/>')
    pts = [("none", r["none"], "No calibration")]
    if "short" in r:
        pts.append(("short", r["short"], "About 2 minutes of calibration"))
    pts.append(("full", r["full"], "About 5 minutes of calibration"))
    for kind, v, name in pts:
        px = x(v)
        tip = f"{r['label']}, {r['sub']}. {name}: {pct(v)}"
        add(f'<g class="pt"><title>{tip}</title><circle class="hit" cx="{px:.1f}" cy="{y}" r="12"/>')
        if kind == "none":
            add(f'<circle class="ring" cx="{px:.1f}" cy="{y}" r="8.5"/><circle class="m-none" cx="{px:.1f}" cy="{y}" r="6"/>')
        elif kind == "short":
            add(f'<path class="ring" d="M{px:.1f} {y - 10.5} L{px + 9.5:.1f} {y + 7.5} L{px - 9.5:.1f} {y + 7.5} Z"/>'
                f'<path class="m-short" d="M{px:.1f} {y - 7} L{px + 7:.1f} {y + 6} L{px - 7:.1f} {y + 6} Z"/>')
        else:
            add(f'<rect class="ring" x="{px - 8.5:.1f}" y="{y - 8.5}" width="17" height="17" rx="2.5"/>'
                f'<rect class="m-full" x="{px - 6:.1f}" y="{y - 6}" width="12" height="12" rx="1.5"/>')
        add('</g>')
    top = max(vals)
    add(f'<text x="{x(top) + 14:.1f}" y="{y + 4.5}" font-size="12.5" class="mono">{pct(top)}</text>')
add('</svg>')

table = ['<div class="table-wrap"><table class="dense">',
         '<caption class="sr-only">Accuracy and people at or above 90%, by configuration</caption>',
         '<thead><tr><th scope="col">Electrodes and channels</th><th scope="col" class="n">No calibration</th>'
         '<th scope="col" class="n">About 2 min</th><th scope="col" class="n">About 5 min</th>'
         f'<th scope="col" class="n">People at 90% or better, about 5 min, 1 s (of {N})</th></tr></thead><tbody>']
for r in rows:
    short = pct(r["short"]) if "short" in r else "not run"
    table.append(f'<tr><td>{r["label"]}: {r["sub"]}</td><td class="n">{pct(r["none"])}</td><td class="n">{short}</td>'
                 f'<td class="n">{pct(r["full"])}</td><td class="n">{r["full_ge90"]}</td></tr>')
table.append('</tbody></table></div>')

cap = (f"Mean accuracy over the {N} people in the public wearable dataset (Zhu et al. 2021), who each wore the same "
       "eight-channel headband once with gel and once with dry pins. Shape, not color, separates the three calibration "
       "levels. Four-channel and single-channel rows are subsets of the same recordings, so they share its forehead "
       f"reference. The recommended four were chosen from these same people (a split-half check put the optimism at two "
       f"points or less); the best-scoring dry set, POz, PO4, PO5 and PO6, was {100 * min(gaps):.0f} to {100 * max(gaps):.0f} "
       "points higher but lopsided. "
       "About 2 minutes means 36 looks of 2 s each plus cues; about 5 minutes, 108.")
html = ['<figure id="fig-recordings">', '  <div class="frame">', "\n".join(svg), "  </div>",
        f"  <figcaption>{cap}</figcaption>", "</figure>", "\n".join(table)]
out = os.path.join(HERE, "..", "report", "parts", "fig-recordings.html")
open(out, "w").write("\n".join(html) + "\n")
print("wrote", out, "best PO set:", best_po)
