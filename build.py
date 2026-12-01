#!/usr/bin/env python3
"""Build the Unlocking Luhmann explorer: one web page with the 65 entries of the book
Unlocking Luhmann (Baraldi, Corsi and Esposito, 2021), joined by the book's own cross-references.

  python3 build.py page [--out dist/index.html] [--fathom SITE_ID]
      Builds one self-contained HTML file from src/explorer.html, src/lanes-ui/ and
      data/explorer.json. The file works offline and needs no server.

  python3 build.py extract --pdf unlocking-luhmann.pdf
      Reads the 65 entries and the chapter "Ways to Read this Book" from the open-access PDF
      into data/explorer.json, keeping italics, bold and paragraphs. It joins words split at a
      line end, turns the book's arrows into links and checks every entry letter by letter
      against an independent pdftotext extraction. Needs poppler (pdftohtml, pdftotext, pdftoppm).

The book is licensed under CC BY-ND 4.0, so its text must stay unchanged. See LICENSE-BOOK.md.
"""
import argparse
import base64
import html as H
import json
import os
import re
import subprocess
import sys
import unicodedata
from collections import Counter

ROOT = os.path.dirname(os.path.abspath(__file__))
MANIFEST = os.path.join(ROOT, "data", "manifest.json")
DATA = os.path.join(ROOT, "data", "explorer.json")
TEMPLATE = os.path.join(ROOT, "src", "explorer.html")
UI = os.path.join(ROOT, "src", "lanes-ui")
TMP = os.path.join(ROOT, ".cache")
PDF_URL = "https://bielefeld-university-press.de/downloads/baraldi_corsi_espositio_unlocking_luhmann.pdf"
PDF = None  # set with --pdf

HEADER_TOP = 63
TEXT_FONTS_SIZE = {14, 13}


def xml_pages():
    os.makedirs(TMP, exist_ok=True)
    out = os.path.join(TMP, "book")
    if not os.path.exists(out + ".xml"):
        subprocess.run(["pdftohtml", "-xml", "-i", "-q", "-f", "1", "-l", "277", PDF, out], check=True)
    x = open(out + ".xml", encoding="utf-8").read()
    fonts = {fid: (int(sz), fam) for fid, sz, fam in re.findall(r'<fontspec id="(\d+)" size="(\d+)" family="([^"]+)"', x)}
    pages = {}
    for num, body in re.findall(r'<page number="(\d+)"[^>]*>(.*?)</page>', x, re.S):
        segs = []
        for top, left, w, hgt, font, inner in re.findall(r'<text top="(\d+)" left="(\d+)" width="(\d+)" height="(\d+)" font="(\d+)">(.*?)</text>', body, re.S):
            segs.append({"top": int(top), "left": int(left), "w": int(w), "font": font, "size": fonts[font][0], "fam": fonts[font][1], "html": inner})
        pages[int(num)] = segs
    return pages


def runs_of(inner):
    """<i>, <b> markup of one pdftohtml segment -> [(text, flags)]."""
    out, flags, pos = [], set(), 0
    for m in re.finditer(r"</?[ib]>", inner):
        if m.start() > pos:
            out.append((H.unescape(inner[pos:m.start()]), "".join(sorted(flags))))
        tag = m.group(0)
        f = tag.strip("</>")
        if tag.startswith("</"):
            flags.discard(f)
        else:
            flags.add(f)
        pos = m.end()
    if pos < len(inner):
        out.append((H.unescape(inner[pos:]), "".join(sorted(flags))))
    return [r for r in out if r[0]]


def page_lines(segs):
    """Group segments into lines (same top within 3 px), in reading order, without the page header."""
    segs = [s for s in segs if s["top"] != HEADER_TOP]
    segs.sort(key=lambda s: (s["top"], s["left"]))
    lines = []
    for s in segs:
        if lines and abs(lines[-1]["top"] - s["top"]) <= 3:
            lines[-1]["segs"].append(s)
        else:
            lines.append({"top": s["top"], "segs": [s]})
    for ln in lines:
        ln["segs"].sort(key=lambda s: s["left"])
        ln["left"] = ln["segs"][0]["left"]
        ln["fam"] = ln["segs"][0]["fam"]
        ln["right"] = max(s["left"] + s["w"] for s in ln["segs"])
        ln["size"] = ln["segs"][0]["size"]
    return lines


def word_stats(pages):
    """Counts of words and hyphenated compounds that occur inside lines (not split at a line end)."""
    joined, hyph = Counter(), Counter()
    for segs in pages.values():
        for s in segs:
            t = H.unescape(re.sub(r"<[^>]+>", "", s["html"]))
            for w in re.findall(r"[A-Za-z]+(?:-[A-Za-z]+)+", t):
                hyph[w.lower()] += 1
            for w in re.findall(r"[A-Za-z]+", t):
                joined[w.lower()] += 1
    return joined, hyph


MARKER = re.compile(r"^(\(\d+\)|[a-z]\)|•)(\s|$)")
DICT = set()
if os.path.exists("/usr/share/dict/words"):
    DICT = {w.strip().lower() for w in open("/usr/share/dict/words", encoding="utf-8", errors="ignore")}
OVERRIDE = {"function-free": "hyphen"}
KEEP_PREFIX = {"self", "second", "first", "non", "meaning", "other", "well", "decision", "system", "world", "no", "quasi"}


def join_decision(a_word, b_word, stats, log):
    joined, hyph = stats
    j = (a_word + b_word).lower()
    hy = (a_word + "-" + b_word).lower()
    n = max(4, len(b_word) - 3)
    sj, sh = (a_word + b_word[:n]).lower(), (a_word + "-" + b_word[:n]).lower()
    fj = sum(c for w, c in joined.items() if w.startswith(sj))
    fh = sum(c for w, c in hyph.items() if w.startswith(sh))
    if hy in OVERRIDE:
        d = OVERRIDE[hy]
    elif hyph[hy] > joined[j]:
        d = "hyphen"
    elif joined[j] > 0:
        d = "join"
    elif fh > fj:
        d = "hyphen"
    elif fj > 0:
        d = "join"
    elif j in DICT:
        d = "join"
    elif a_word.lower() in KEEP_PREFIX:
        d = "hyphen"
    else:
        d = "join"
    log.append((a_word + "-|" + b_word, d))
    return d


def add_text(par, text, flags):
    if par["runs"] and par["runs"][-1][1] == flags:
        par["runs"][-1][0] += text
    else:
        par["runs"].append([text, flags])


def block_from_lines(lines, base, stats, log):
    """Lines of one entry (title removed) -> blocks: paragraphs, works list, table marker."""
    blocks = []
    cur = None
    prev_end = ""
    prev_short = False
    full = {}
    for ln in lines:
        if "Alegreya" in ln["fam"] and "Sans" not in ln["fam"]:
            full[ln.get("page")] = max(full.get(ln.get("page"), 0), ln["right"])
    for ln in lines:
        fam, size = ln["fam"], ln["size"]
        kind = "works" if "AlegreyaSans" in fam and size == 14 else ("table" if "AlegreyaSans" in fam and size == 12 else "p")
        new_par = cur is None or cur["type"] != kind
        line_txt = H.unescape(re.sub(r"<[^>]+>", "", " ".join(s["html"] for s in ln["segs"]))).strip()
        if kind == "p" and not new_par:
            indent = ln["left"] - ln["base"] > 15
            cur_txt = "".join(r[0] for r in cur["runs"]).lstrip()
            in_item = bool(MARKER.match(cur_txt))
            if prev_short or MARKER.match(line_txt) or re.match(r"^Table \d+$", line_txt):
                new_par = True
            elif indent and not in_item and re.search(r"[.!?:”\")]$", cur_txt.rstrip()):
                new_par = True
            if prev_end == "caption":
                new_par = True
            if cur_txt.startswith("•"):
                new_par = True
        if kind == "table":
            if not cur or cur["type"] != "table":
                cur = {"type": "table", "runs": []}
                blocks.append(cur)
            continue
        if new_par:
            cur = {"type": kind, "runs": []}
            blocks.append(cur)
            prev_end = ""
        line_runs = []
        prev_seg = None
        for s in ln["segs"]:
            rs = runs_of(s["html"])
            if prev_seg is not None and rs and line_runs:
                gap = s["left"] - (prev_seg["left"] + prev_seg["w"])
                if gap > 1.5 and not line_runs[-1][0].endswith(" ") and not rs[0][0].startswith(" "):
                    line_runs[-1][0] += " "
            for t, f in rs:
                line_runs.append([t, f])
            prev_seg = s
        # join with the previous line of the same block
        if cur["runs"]:
            last = cur["runs"][-1][0]
            first = line_runs[0][0] if line_runs else ""
            m1 = re.search(r"([A-Za-z]+)-$", last)
            m2 = re.match(r"([a-z][A-Za-z]*)", first)
            if m1 and m2 and not last.endswith("--"):
                d = join_decision(m1.group(1), m2.group(1), stats, log)
                if d == "join":
                    cur["runs"][-1][0] = last[:-1]
            elif last.endswith(("—", "–", "/")) or first.startswith(("—", "–")):
                pass
            elif last.endswith("-") and m2 is None:
                pass
            else:
                add_text(cur, " ", cur["runs"][-1][1])
        for t, f in line_runs:
            add_text(cur, t, f)
        if kind == "p" and len(line_runs) == 1 and re.match(r"^Table \d+$", line_runs[0][0].strip()):
            prev_end = "caption"
        prev_short = ln["right"] < full.get(ln.get("page"), ln["right"]) - 12
    for b in blocks:
        for r in b["runs"]:
            r[0] = re.sub(r"[ \t]+", " ", r[0])
        if b["runs"]:
            b["runs"][0][0] = b["runs"][0][0].lstrip()
            b["runs"][-1][0] = b["runs"][-1][0].rstrip()
    return [b for b in blocks if b["type"] == "table" or "".join(r[0] for r in b["runs"]).strip()]


def letters(s):
    s = unicodedata.normalize("NFKC", s)
    return "".join(ch for ch in s.lower() if ch.isalnum())


def pdftotext_page(p):
    return subprocess.run(["pdftotext", "-raw", "-f", str(p), "-l", str(p), PDF, "-"], capture_output=True, text=True).stdout


def link_arrows(blocks, entry, slugs_by_term):
    """Mark italic runs that hold the book's arrows (→X) with the target entry."""
    asw = {}
    for c in entry.get("cross_refs", []) or []:
        k = letters(c.get("as_written", ""))
        if c.get("target_slug"):
            asw.setdefault(k, []).append(c["target_slug"])
    for b in blocks:
        new = []
        for t, f in b["runs"]:
            if "→" not in t:
                new.append([t, f])
                continue
            parts = re.split(r"(→[^\]\[;→]+)", t)
            for part in parts:
                if not part:
                    continue
                if part.startswith("→"):
                    tail = re.search(r"[\s,.;:]*$", part).group(0)
                    part = part[:len(part) - len(tail)] if tail else part
                    key = letters(part)
                    tgt = (asw.get(key) or [None])[0]
                    if not tgt:
                        name = part[1:].strip(" ,.;:").lower()
                        tgt = slugs_by_term.get(name)
                    new.append([part, f, tgt] if tgt else [part, f])
                    if tail:
                        new.append([tail, f])
                else:
                    new.append([part, f])
        b["runs"] = new


def extract():
    """PDF -> data/explorer.json. Returns the number of problems found."""
    man = json.load(open(MANIFEST, encoding="utf-8"))["entries"]
    if not DICT:
        print("Warning: /usr/share/dict/words is missing. A few line-end joins can differ from the version in the repository.")
    pages = xml_pages()
    stats = word_stats(pages)
    slugs_by_term = {m["term_en"].lower(): m["slug"] for m in man}
    log, report, items = [], [], []
    for m in man:
        a, b = [int(x) for x in m["pdf_pages"].split("-")]
        lines = []
        for p in range(a, b + 1):
            pl = page_lines(pages.get(p, []))
            base = min([ln["left"] for ln in pl if "Alegreya" in ln["fam"] and "Sans" not in ln["fam"]] or [0])
            for ln in pl:
                ln["base"] = base
                ln["page"] = p
            lines += pl
        title = lines[0] if lines and ("Barlow" in lines[0]["fam"]) else None
        if not title:
            report.append(f"{m['slug']}: no title line found")
        body = [ln for ln in lines if "Barlow" not in ln["fam"]]
        blocks = block_from_lines(body, 0, stats, log)
        link_arrows(blocks, m, slugs_by_term)
        head = []
        if title:
            prev_seg = None
            for sg in title["segs"]:
                rs = runs_of(sg["html"])
                if prev_seg is not None and rs and head and sg["left"] - (prev_seg["left"] + prev_seg["w"]) > 1.5 and not head[-1][0].endswith(" ") and not rs[0][0].startswith(" "):
                    head[-1][0] += " "
                for t, f in rs:
                    head.append([t, f.replace("b", "")])
                prev_seg = sg
        for bl in blocks:
            if bl["type"] == "table":
                continue
            txt = "".join(r[0] for r in bl["runs"])
            known = txt.lstrip().startswith("by the event that enabled the transition")   # the book itself breaks the line here (printed p. 245)
            if not known and (re.search(r"[A-Za-z]-$", txt.rstrip()) or (re.match(r"^[a-z]", txt.lstrip()) and not MARKER.match(txt.lstrip()))):
                report.append(f"{m['slug']}: paragraph looks broken: '{txt[:60]}' … '{txt[-40:]}'")
        # letter check against pdftotext, page by page, without headers, title and table
        ours = letters("".join(r[0] for bl in blocks if bl["type"] != "table" for r in bl["runs"]))
        ref = ""
        for p in range(a, b + 1):
            hdr = "".join(re.sub(r"<[^>]+>", "", s["html"]) for s in pages.get(p, []) if s["top"] == HEADER_TOP)
            tbl = "".join(re.sub(r"<[^>]+>", "", s["html"]) for s in pages.get(p, []) if "AlegreyaSans" in s["fam"] and s["size"] == 12)
            ttl = "".join(re.sub(r"<[^>]+>", "", s["html"]) for s in pages.get(p, []) if "Barlow" in s["fam"] and s["top"] != HEADER_TOP)
            t = letters(pdftotext_page(p))
            for cut in (letters(H.unescape(hdr)), letters(H.unescape(ttl)), letters(H.unescape(tbl))):
                if cut and cut in t:
                    t = t.replace(cut, "", 1)
                elif cut:
                    # remove piecewise (pdftotext may order the header parts differently)
                    for piece in re.findall(r"[a-z0-9]+", cut):
                        t = t.replace(piece, "", 1)
            ref += t
        ok = ours == ref
        if not ok:
            i = next((q for q in range(min(len(ours), len(ref))) if ours[q] != ref[q]), min(len(ours), len(ref)))
            report.append(f"{m['slug']}: letter check FAILED at {i}: ours '{ours[max(0,i-30):i+30]}' ref '{ref[max(0,i-30):i+30]}'")
        table_img = None
        if any(bl["type"] == "table" for bl in blocks):
            table_img = table_png(pages, a, b)
        items.append({"k": m["slug"], "t": m["term_en"], "de": m["term_de"], "pg": m["printed_pages"],
                      "au": m["author"], "paths": m["reading_paths"], "head": head, "blocks": blocks, "table": table_img,
                      "check": "ok" if ok else "fail"})
    ways = extract_ways(pages, stats, log, slugs_by_term)
    json.dump({"items": items, "ways": ways, "joins": log}, open(DATA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    open(DATA, "a", encoding="utf-8").write("\n")
    print(f"{len(items)} entries, letter check passed for {sum(1 for i in items if i['check'] == 'ok')}")
    print(f"line-end joins: {len(log)}, kept hyphens: {sum(1 for x in log if x[1] == 'hyphen')}")
    for r in report[:20]:
        print(r)
    return len(report)


def table_png(pages, a, b):
    for p in range(a, b + 1):
        segs = [s for s in pages.get(p, []) if "AlegreyaSans" in s["fam"] and s["size"] == 12]
        if not segs:
            continue
        cap = [s for s in pages[p] if re.sub(r"<[^>]+>", "", s["html"]).strip().startswith("Table")]
        y0 = min(s["top"] for s in segs) - 22
        y1 = max(s["top"] for s in segs) + 24
        if cap:
            y0 = cap[0]["top"] + 22
        out = os.path.join(TMP, f"table-{p}")
        # pdftohtml coordinates are at 1.5 x the PDF points; render at 144 dpi = 2 x points
        scale = 144 / 72 / 1.5
        subprocess.run(["pdftoppm", "-png", "-r", "144", "-f", str(p), "-l", str(p), "-x", str(int(60 * scale)), "-y", str(int(y0 * scale)),
                        "-W", str(int(510 * scale)), "-H", str(int((y1 - y0) * scale)), "-singlefile", PDF, out], check=True)
        return "data:image/png;base64," + base64.b64encode(open(out + ".png", "rb").read()).decode()
    return None


def extract_ways(pages, stats, log, slugs_by_term):
    """The chapter 'Ways to Read this Book' (PDF pages 22 to 27): intro paragraphs, then seven ways, each a paragraph and a list."""
    lines = []
    for p in range(22, 28):
        pl = page_lines(pages.get(p, []))
        base = min([ln["left"] for ln in pl if "Alegreya" in ln["fam"]] or [0])
        for ln in pl:
            ln["base"] = base
            ln["page"] = p
        lines += pl
    body = [ln for ln in lines if "Barlow" not in ln["fam"]]
    blocks = block_from_lines(body, 0, stats, log)
    # bullets: pdftohtml writes the bullet and the term as separate segments on one line, so list lines show as paragraphs starting with •
    out, cur = {"intro": [], "ways": []}, None
    for bl in blocks:
        txt = "".join(r[0] for r in bl["runs"]).strip()
        if txt.startswith("•"):
            if cur is not None:
                cur["terms"].append(txt.lstrip("• ").strip())
            continue
        if re.match(r"^The (first|second|third|fourth|fifth|sixth|seventh)", txt):
            cur = {"n": len(out["ways"]) + 1, "text": bl["runs"], "terms": []}
            out["ways"].append(cur)
        elif cur is None:
            out["intro"].append(bl["runs"])
        else:
            cur["text"] = cur["text"] + [[" ", ""]] + bl["runs"] if not txt.startswith("•") else cur["text"]
    return out


CSS_LINK = '<link rel="stylesheet" href="lanes-ui/lanes-ui.css">'
JS_TAG = '<script src="lanes-ui/lanes-ui.js"></script>'


def strip_comments(part):
    part = re.sub(r"/\*.*?\*/", "", part, flags=re.S)
    return re.sub(r"(?m)^\s*//[^\n]*$", "", part)


def inline(html):
    """Put Lanes UI and its display font into the page, then drop the code comments outside the data block."""
    def font(m):
        data = base64.b64encode(open(os.path.join(UI, m.group(1)), "rb").read()).decode("ascii")
        return f'url("data:font/woff2;base64,{data}")'
    css = re.sub(r'url\("(fonts/[^"]+\.woff2)"\)', font, open(os.path.join(UI, "lanes-ui.css"), encoding="utf-8").read())
    js = open(os.path.join(UI, "lanes-ui.js"), encoding="utf-8").read().replace("</script", "<\\/script")
    if html.count(CSS_LINK) != 1 or html.count(JS_TAG) != 1:
        raise SystemExit("The template must link lanes-ui/lanes-ui.css and lanes-ui/lanes-ui.js exactly once each.")
    html = html.replace(CSS_LINK, "<style>\n" + css + "\n</style>").replace(JS_TAG, "<script>\n" + js + "\n</script>")
    a = html.index('<script type="application/json" id="ln-data">')
    b = html.index("</script>", a)
    return strip_comments(html[:a]) + html[a:b] + strip_comments(html[b:])


def page(out, fathom=None, link_ui=None):
    """data/explorer.json + template -> one HTML file. With link_ui the page links Lanes UI at that path instead."""
    data = json.load(open(DATA, encoding="utf-8"))
    data.pop("joins", None)
    ways = json.load(open(MANIFEST, encoding="utf-8"))["ways"]
    book_terms = {w["n"]: w["terms"] for w in data["ways"]["ways"]}
    paths = []
    for w in ways:
        printed, slugs = book_terms.get(w["n"], []), w["slugs"]
        if len(printed) != len(slugs):
            raise SystemExit(f"way {w['n']}: the book lists {len(printed)} terms, the manifest has {len(slugs)}")
        paths.append({"n": w["n"], "seq": [x for x in slugs if x], "map": [[t, k] for t, k in zip(printed, slugs)]})
    payload = {"kind": "book", "name": "An explorer for the book Unlocking Luhmann", "paths": paths, "ways": data["ways"], "items": data["items"]}
    blob = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    tpl = open(TEMPLATE, encoding="utf-8").read()
    if tpl.count("__DATA__") != 1:
        raise SystemExit("The template must hold the placeholder for the data exactly once.")
    html = tpl.replace("__DATA__", blob)
    if link_ui is not None:
        html = html.replace(CSS_LINK, CSS_LINK.replace("lanes-ui/", link_ui)).replace(JS_TAG, JS_TAG.replace("lanes-ui/", link_ui))
    else:
        html = inline(html)
    if fathom:
        if not re.fullmatch(r"[A-Z0-9]{4,16}", fathom):
            raise SystemExit("A Fathom site ID has only capital letters and digits.")
        html = html.replace("</head>", f'<script src="https://cdn.usefathom.com/script.js" data-site="{fathom}" defer></script>\n</head>', 1)
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    open(out, "w", encoding="utf-8").write(html)
    print(f"page -> {out} ({len(html.encode('utf-8')) // 1024} KB)")


def main():
    global PDF
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("extract", help="read the book's text from the PDF into data/explorer.json")
    e.add_argument("--pdf", required=True, help="the open-access PDF of the book, from " + PDF_URL)
    p = sub.add_parser("page", help="build the page")
    p.add_argument("--out", default=os.path.join(ROOT, "dist", "index.html"), help="where to write the page (default: dist/index.html)")
    p.add_argument("--fathom", help="add the Fathom Analytics tag for this site ID (the live site only)")
    p.add_argument("--link-ui", metavar="PATH/", help="link Lanes UI at this path instead of putting it into the page")
    a = ap.parse_args()
    if a.cmd == "extract":
        PDF = os.path.abspath(a.pdf)
        if not os.path.exists(PDF):
            raise SystemExit(f"No PDF at {PDF}. Download it from {PDF_URL}")
        sys.exit(1 if extract() else 0)
    page(a.out, a.fathom, a.link_ui)


if __name__ == "__main__":
    main()
