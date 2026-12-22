"""Generate the report's electrode map (report/parts/fig-head.html).

Usage: ../.venv/bin/python -I gen_headmap.py "POz,PO3,PO4,Oz" forehead|mastoids
The first argument is the four-contact fallback set, drawn filled; the other band contacts are outlined.
Geometry: top view, nose up, head radius 150 around (210, 210), the same projection as the earlier map.
"""
import math, os, sys

FOUR = sys.argv[1].split(",")
REF = sys.argv[2]
EIGHT = ["POz", "PO3", "PO4", "PO5", "PO6", "Oz", "O1", "O2"]
POS = {  # (x, y)
    "Fpz": (210.0, 60.0), "Fz": (210.0, 135.0), "Cz": (210.0, 210.0), "C3": (135.0, 210.0), "C4": (285.0, 210.0),
    "T7": (60.0, 210.0), "T8": (360.0, 210.0), "Pz": (210.0, 285.0), "P3": (161.4, 282.1), "P4": (258.6, 282.1),
    "POz": (210.0, 322.5), "PO3": (161.2, 319.6), "PO4": (258.8, 319.6), "PO5": (137.9, 330.0), "PO6": (282.1, 330.0),
    "O1": (163.6, 352.7), "Oz": (210.0, 360.0), "O2": (256.4, 352.7),
}
CTX = ["Fz", "Cz", "C3", "C4", "Pz", "P3", "P4"] + ([] if REF == "forehead" else ["Fpz"])
R = 180.0  # drawn head radius; positions above are on a radius-150 head and are scaled here
CX, CY = 205.0, 215.0
K = R / 150.0
POS = {c: (CX + (x - 210.0) * K, CY + (y - 210.0) * K) for c, (x, y) in POS.items()}

def arc(r, a0, a1, cx=None, cy=None, steps=40):
    """Polyline along a circle; angles in degrees from straight down (back of head), positive to the left."""
    cx = CX if cx is None else cx
    cy = CY if cy is None else cy
    r = r * K
    pts = []
    for i in range(steps + 1):
        a = math.radians(a0 + (a1 - a0) * i / steps)
        pts.append((cx - r * math.sin(a), cy + r * math.cos(a)))
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts)

parts = []
add = parts.append
four_txt = ", ".join(FOUR)
other = [c for c in EIGHT if c not in FOUR]
ref_txt = ("Reference and bias on the forehead (Fpz), where both published dry-headband studies put them; the strap that "
           "holds the back pad carries them" if REF == "forehead" else "Reference and bias on the mastoid bones behind the ears")
desc = (f"Top view of a head with the nose at the top. A wide pad across the back of the head holds eight contacts at "
        f"POz, PO3, PO4, PO5, PO6, Oz, O1 and O2, the layout of the 102-person public headband dataset. Four of them, "
        f"{four_txt}, are drawn filled: the set to keep if a build must drop to four. {ref_txt}.")
add('<figure id="fig-head">')
add('  <div class="frame">')
add('    <svg class="fit" viewBox="0 0 680 440" role="img" aria-labelledby="head-t head-d" style="max-width: 42rem; margin: 0 auto;">')
add('      <title id="head-t">Electrode positions, seen from above</title>')
add(f'      <desc id="head-d">{desc}</desc>')
add('''      <style>
        #fig-head .ctx { fill: var(--rule); }
        #fig-head .core { fill: var(--accent); stroke: var(--accent); stroke-width: 2; }
        #fig-head .core-t { fill: var(--accent-ink); }
        #fig-head .dev { fill: var(--surface); stroke: var(--accent); stroke-width: 2; }
        #fig-head .ref { fill: var(--warn-soft); stroke: var(--warn); stroke-width: 2; }
        #fig-head .head { fill: var(--bg); stroke: var(--muted); stroke-width: 2; }
        #fig-head .band { stroke: var(--band); fill: none; stroke-linecap: butt; }
      </style>''')
add(f'      <path class="head" d="M{CX - 13} {CY - R - 2} L{CX} {CY - R - 18} L{CX + 13} {CY - R - 2}"/>')
add(f'      <ellipse class="head" cx="{CX - R - 6}" cy="{CY}" rx="10" ry="28"/>')
add(f'      <ellipse class="head" cx="{CX + R + 6}" cy="{CY}" rx="10" ry="28"/>')
add(f'      <circle class="head" cx="{CX}" cy="{CY}" r="{R}"/>')
# back pad: a wide band across the occiput, PO row to O row
add(f'      <path class="band" style="stroke-width: 66" d="{arc(130, -42, 42)}"/>')
if REF == "forehead":
    # strap from the pad's ends, above the ears, to the forehead
    add(f'      <path class="band" style="stroke-width: 16" d="{arc(146, 40, 180)}"/>')
    add(f'      <path class="band" style="stroke-width: 16" d="{arc(146, -40, -180)}"/>')
add(f'      <text x="{CX}" y="{CY + R + 30}" text-anchor="middle" font-size="12" class="muted">back pad across the occiput' +
    (', strap to the forehead' if REF == 'forehead' else '') + '</text>')
for c in CTX:
    x, y = POS[c]
    add(f'      <g><circle cx="{x:.1f}" cy="{y:.1f}" r="4" class="ctx"/><text x="{x:.1f}" y="{y - 9:.1f}" text-anchor="middle" font-size="11" class="muted mono">{c}</text></g>')
for c in other:
    x, y = POS[c]
    add(f'      <g><circle cx="{x:.1f}" cy="{y:.1f}" r="14" class="dev"/><text x="{x:.1f}" y="{y + 3:.1f}" text-anchor="middle" font-size="8.2" class="mono">{c}</text></g>')
for c in FOUR:
    x, y = POS[c]
    add(f'      <g><circle cx="{x:.1f}" cy="{y:.1f}" r="14" class="core"/><text x="{x:.1f}" y="{y + 3:.1f}" text-anchor="middle" font-size="8.2" font-weight="700" class="mono core-t">{c}</text></g>')
if REF == "forehead":
    x, y = POS["Fpz"]
    add(f'      <g><rect x="{x - 25:.1f}" y="{y - 4:.1f}" width="22" height="22" rx="3" class="ref"/><rect x="{x + 3:.1f}" y="{y - 4:.1f}" width="22" height="22" rx="3" class="ref"/>'
        f'<text x="{x:.1f}" y="{y + 34:.1f}" text-anchor="middle" font-size="10" class="mono">REF  BIAS</text></g>')
else:
    for lab, sx in (("M1", -1), ("M2", 1)):
        mx, my = CX + sx * (R + 2) - 11, CY + 0.36 * R - 11
        add(f'      <g><rect x="{mx:.1f}" y="{my:.1f}" width="22" height="22" rx="3" class="ref"/><text x="{mx + 11:.1f}" y="{my + 15:.1f}" text-anchor="middle" font-size="10" class="mono">{lab}</text></g>')
add('      <g transform="translate(445 70)" font-size="13">')
add('        <text x="0" y="0" font-weight="700" font-size="14">Key</text>')
add(f'        <circle cx="12" cy="30" r="10.5" class="core"/><text x="32" y="26">If only four:</text><text x="32" y="42" class="muted">{four_txt}</text>')
add(f'        <circle cx="12" cy="72" r="10" class="dev"/><text x="32" y="68">The other four of eight:</text><text x="32" y="84" class="muted">{", ".join(other)}</text>')
ref_label = ("on the forehead (Fpz)" if REF == "forehead" else "on the mastoids (M1, M2)")
add(f'        <rect x="1" y="102" width="22" height="22" rx="3" class="ref"/><text x="32" y="112">Reference and bias</text><text x="32" y="128" class="muted">{ref_label}</text>')
add('        <circle cx="12" cy="154" r="4" class="ctx"/><text x="32" y="158" class="muted">Other 10-20 sites, for orientation</text>')
add('        <line x1="0" y1="188" x2="24" y2="188" class="band" style="stroke-width: 14"/><text x="32" y="192">Band</text>')
add('      </g>')
add('    </svg>')
add('  </div>')
ref_note = (" Reference and bias sit on the forehead: in the cap recordings a forehead reference scored within about a point of linked mastoids, "
            "and a band that circles the head already passes the forehead, as in both published dry headbands."
            if REF == "forehead" else "")
add('  <figcaption>Where the contacts go, revised after the recordings. Shape carries the meaning (filled circle, outlined circle, '
    'square), so the map reads the same without color. Eight contacts is the baseline for any dry build; the filled four are the '
    'fallback if a build must drop to four, chosen from the site search under <a href="#recordings">What the recordings say</a>.'
    + ref_note + '</figcaption>')
add('</figure>')
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "report", "parts", "fig-head.html")
open(out, "w").write("\n".join(parts) + "\n")
print("wrote", out)
