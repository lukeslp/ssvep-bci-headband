#!/bin/sh
# Build the report: render ssvep-report.md to HTML with md2html.py, put head.html in front,
# and fill each <!--NAME--> placeholder with its figure from parts/.
set -e
cd "$(dirname "$0")"
python3 - <<'PY'
import pathlib, re, importlib.util
here = pathlib.Path.cwd()
spec = importlib.util.spec_from_file_location('md2html', here / 'md2html.py')
md2html = importlib.util.module_from_spec(spec)
spec.loader.exec_module(md2html)
parts = here / 'parts'
subs = {
  'FIG-SPECTRUM': 'fig-spectrum.html', 'FIG-CHAIN': 'fig-chain.html', 'FIG-HEAD': 'fig-head.html',
  'FIG-STATES': 'fig-states.html', 'FIG-HINTS': 'fig-hints.html', 'FIG-SPELLER': 'fig-speller.html',
  'CALC': 'calc.html', 'FIG-EVIDENCE': 'fig-evidence.html', 'FIG-RECORDINGS': 'fig-recordings.html',
}
body = md2html.convert((here / 'ssvep-report.md').read_text())
for key, fname in subs.items():
    f = parts / fname
    body = body.replace(f'<!--{key}-->', f.read_text() if f.exists() else f'<!-- missing {fname} -->')
html = ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        + (parts / 'head.html').read_text() + '\n</head><body><main>\n'
        + body + '\n</main></body></html>\n')
missing = re.findall(r'<!-- missing ([^ ]+) -->', html)
left = re.findall(r'<!--([A-Z0-9-]+)-->', html)
print('written', len(html), 'bytes; missing:', missing, 'unfilled:', left)
if missing or left:
    raise SystemExit('build incomplete: a figure is missing or a placeholder was not filled')
(here / 'ssvep-report.html').write_text(html)
offline = here.parent / 'offline'
offline.mkdir(exist_ok=True)
(offline / 'report.html').write_text(html)
PY
