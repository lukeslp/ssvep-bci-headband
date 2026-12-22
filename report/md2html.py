"""Render the report's Markdown to HTML with no dependencies.

Covers the subset the report uses: ATX headings (an optional {#id} sets the
anchor), paragraphs, bold, italic, inline code, links, bullet and numbered
lists (with indented continuation lines and one nested level), pipe tables
with alignment, block quotes, horizontal rules and raw HTML blocks. A raw HTML
block is any run of lines that starts with "<" at the left margin; it passes
through unchanged, which is how figures and placeholders get in.
"""
import html
import re
import sys

LIST_ITEM = re.compile(r"^( *)([-*]|\d+\.)\s+(.*)$")


def slug(text):
    text = re.sub(r"<[^>]+>", "", text).lower()
    text = re.sub(r"[^a-z0-9 -]", "", text)
    return re.sub(r"[ -]+", "-", text).strip("-")


def inline(text):
    out = []
    for part in re.split(r"(`[^`]+`)", text):
        if len(part) > 1 and part.startswith("`") and part.endswith("`"):
            out.append("<code>" + html.escape(part[1:-1], quote=False) + "</code>")
            continue
        part = html.escape(part, quote=False)
        part = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)",
                      lambda m: '<a href="' + m.group(2).replace('"', "%22") + '">' + m.group(1) + "</a>", part)
        part = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", part)
        part = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", part)
        out.append(part)
    return "".join(out)


def table(rows):
    def cells(row):
        return [c.strip() for c in row.strip().strip("|").split("|")]

    head, rule, body = cells(rows[0]), cells(rows[1]), [cells(r) for r in rows[2:]]
    aligns = []
    for r in rule:
        if r.startswith(":") and r.endswith(":"):
            aligns.append(' style="text-align:center"')
        elif r.endswith(":"):
            aligns.append(' class="n"')
        else:
            aligns.append("")
    lines = ['<div class="table-wrap">', "<table>", "<thead><tr>"]
    lines += ["<th%s>%s</th>" % (aligns[i], inline(c)) for i, c in enumerate(head)]
    lines += ["</tr></thead>", "<tbody>"]
    for row in body:
        lines.append("<tr>" + "".join("<td%s>%s</td>" % (aligns[i], inline(c)) for i, c in enumerate(row)) + "</tr>")
    lines += ["</tbody>", "</table>", "</div>"]
    return "\n".join(lines)


def list_block(lines):
    first_marker = LIST_ITEM.match(lines[0]).group(2)
    ordered = first_marker[0].isdigit()
    items = []
    for line in lines:
        m = LIST_ITEM.match(line)
        if m and not m.group(1):
            width = len(m.group(2)) + 1
            items.append([m.group(3)])
        else:
            items[-1].append(line[width:] if line[:width].strip() == "" else line.lstrip())
    tag = "ol" if ordered else "ul"
    start = int(first_marker[:-1]) if ordered else 1
    out = ["<%s%s>" % (tag, ' start="%d"' % start if start != 1 else "")]
    for item in items:
        text = "\n".join(item).strip("\n")
        if "\n\n" in text:
            body = convert(text)
        else:
            nested = next((k for k, l in enumerate(item) if k > 0 and LIST_ITEM.match(l)
                           and not LIST_ITEM.match(l).group(1)), None)
            head = item if nested is None else item[:nested]
            body = inline(" ".join(l.strip() for l in head if l.strip()))
            if nested is not None:
                body += "\n" + convert("\n".join(item[nested:]))
        out.append("<li>" + body + "</li>")
    out.append("</%s>" % tag)
    return "\n".join(out)


def convert(md):
    lines = md.split("\n")
    out, i, n = [], 0, len(lines)
    while i < n:
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        if line.startswith("<"):
            block = []
            while i < n and lines[i].strip():
                block.append(lines[i])
                i += 1
            out.append("\n".join(block))
            continue
        m = re.match(r"^(#{1,4})\s+(.*?)(?:\s+\{#([\w-]+)\})?\s*$", line)
        if m:
            level, text = len(m.group(1)), m.group(2)
            anchor = m.group(3) or slug(text)
            out.append('<h%d id="%s">%s</h%d>' % (level, anchor, inline(text), level))
            i += 1
            continue
        if re.match(r"^-{3,}\s*$", line):
            out.append("<hr>")
            i += 1
            continue
        if line.startswith(">"):
            block = []
            while i < n and lines[i].startswith(">"):
                block.append(lines[i][1:].lstrip())
                i += 1
            out.append("<blockquote>\n" + convert("\n".join(block)) + "\n</blockquote>")
            continue
        if line.startswith("|"):
            rows = []
            while i < n and lines[i].startswith("|"):
                rows.append(lines[i])
                i += 1
            out.append(table(rows))
            continue
        if LIST_ITEM.match(line) and not LIST_ITEM.match(line).group(1):
            kind = LIST_ITEM.match(line).group(2)[0].isdigit()

            def same_kind_item(l):
                m2 = LIST_ITEM.match(l)
                return bool(m2) and not m2.group(1) and m2.group(2)[0].isdigit() == kind

            block = []
            while i < n:
                cur = lines[i]
                if cur.strip() == "":
                    nxt = next((l for l in lines[i + 1:] if l.strip()), "")
                    if nxt.startswith(" ") or same_kind_item(nxt):
                        block.append("")
                        i += 1
                        continue
                    break
                top = LIST_ITEM.match(cur) and not LIST_ITEM.match(cur).group(1)
                if top and not same_kind_item(cur):
                    break
                if block and not cur.startswith(" ") and not top and block[-1] == "":
                    break
                block.append(cur)
                i += 1
            while block and block[-1] == "":
                block.pop()
            out.append(list_block(block))
            continue
        para = []
        while i < n and lines[i].strip() and not lines[i].startswith(("<", "#", ">", "|")) \
                and not (LIST_ITEM.match(lines[i]) and not LIST_ITEM.match(lines[i]).group(1)):
            para.append(lines[i].strip())
            i += 1
        out.append("<p>" + inline(" ".join(para)) + "</p>")
    return "\n".join(out)


if __name__ == "__main__":
    sys.stdout.write(convert(open(sys.argv[1], encoding="utf-8").read()) + "\n")
