"""Build two self-contained HTML files using only the Python standard library."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
web = ROOT / "web"
output = ROOT / "offline"
output.mkdir(exist_ok=True)
for page, modules in {"index": ["decoder", "app"], "presentation": ["presentation"]}.items():
    html = (web / f"{page}.html").read_text()
    css = (web / "style.css").read_text()
    code = []
    for name in modules:
        module = (web / f"{name}.mjs").read_text()
        code.extend(line for line in module.splitlines() if not line.startswith("import "))
    html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>\n{css}\n</style>")
    src = modules[-1]
    html = html.replace(f'<script type="module" src="{src}.mjs"></script>',
                        '<script type="module">\n' + '\n'.join(code) + '\n</script>')
    (output / f"{page}.html").write_text(html)
