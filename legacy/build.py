#!/usr/bin/env python3
"""Build the two hand-made pages that live beside the Astro site.

    python3 legacy/build.py

  public/checkin/index.html  - the meeting check-in page behind the QR on the
                               projector, from legacy/checkin/index.html.
                               noindex, no share card.
  public/rsvp/index.html     - the meeting-5 mini-site at EY (RSVP, speaker,
                               map, parking, live ride board), from
                               legacy/rsvp/index.html + legacy/rsvp/route.json.
                               noindex, with a share card (public/rsvp/og.jpg,
                               drawn by legacy/make_rsvp_og.py).
  public/bridgewise/index.html - the Bridgewise meeting mini-site (27.12):
                               RSVP, Bridgewise + agenda, contest teaser, map,
                               parking (no ride board). Cloned from the rsvp
                               page; from legacy/bridgewise/index.html +
                               route.json. noindex, share card drawn by
                               legacy/make_bridgewise_og.py.

Both have every local asset inlined as a data: URI, so each is one file that
needs nothing beside it. Astro copies public/ into the build as it is.
Edit the files under legacy/ - never the built copies under public/.

Moved here from landing/build.py (Dec 2026) so the sources sit in git with the
site. The output is byte-identical to what landing/build.py produced.
"""
import base64, mimetypes, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
PUBLIC = HERE.parent / "public"
CHECKIN_SRC = HERE / "checkin" / "index.html"
CHECKIN = PUBLIC / "checkin" / "index.html"
RSVP_SRC = HERE / "rsvp" / "index.html"
RSVP = PUBLIC / "rsvp" / "index.html"
BW_SRC = HERE / "bridgewise" / "index.html"
BW = PUBLIC / "bridgewise" / "index.html"

SITE_URL = "https://accountech-ai.github.io/"


def data_uri(rel: str, base: pathlib.Path = HERE) -> str:
    path = (base / rel).resolve()
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    if path.suffix == ".svg":
        mime = "image/svg+xml"
    return f"data:{mime};base64,{base64.b64encode(path.read_bytes()).decode('ascii')}"


def inline(html: str, base: pathlib.Path = HERE) -> str:
    seen: dict[str, str] = {}

    def sub(m):
        rel = m.group(2)
        if rel.startswith(("data:", "http:", "https:", "#")):
            return m.group(0)
        seen.setdefault(rel, data_uri(rel, base))
        return f'{m.group(1)}="{seen[rel]}"'

    return re.sub(r'\b(src|href)="([^"]+\.(?:png|jpe?g|webp|svg|ico|woff2?))"', sub, html)


def wrap_checkin(body: str) -> str:
    # reached from the QR in the room, so no description or share card - and kept out of search
    head = f"""<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0E061C">
<meta name="color-scheme" content="dark">
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="{data_uri('assets/favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="{data_uri('assets/favicon.svg')}">
</head>
<body>
"""
    return head + body + "\n</body>\n</html>\n"


RSVP_TITLE = "מפגש 5 ב-EY · כל מה שצריך"
RSVP_DESC = "רן מתוקי · יום ראשון 29.11 · התכנסות 18:30 במידטאון. אישור הגעה, מי זה רן, איך מגיעים, חניה וטרמפים. ומחכה לכם הפתעה חמודה 🎁"


BW_TITLE = "מפגש ב-Bridgewise · 27.12"
BW_DESC = "דור אליגולה, מייסד שותף ב-Bridgewise · יום ראשון 27.12 · 19:00 · אבא הלל 21, רמת גן. אישור הגעה, מה בתוכנית, איך מגיעים וחניה. ובסוף הערב: חשיפת תחרות יזמות חדשה 🔒"


def wrap_rsvp(body: str, path: str = "rsvp/", title: str = RSVP_TITLE, desc: str = RSVP_DESC) -> str:
    # shared in WhatsApp, so unlike checkin it carries a share card - still kept out of search
    url = SITE_URL + path
    head = wrap_checkin("").split("<body>")[0].replace("</head>", f"""<meta property="og:type" content="website">
<meta property="og:site_name" content="Accountech AI">
<meta property="og:locale" content="he_IL">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{url}og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{url}og.jpg">
</head>""")
    return head + "<body>\n" + body + "\n</body>\n</html>\n"


def main() -> int:
    CHECKIN.parent.mkdir(parents=True, exist_ok=True)
    checkin = inline(CHECKIN_SRC.read_text(encoding="utf-8"), CHECKIN_SRC.parent)
    CHECKIN.write_text(wrap_checkin(checkin), encoding="utf-8")

    RSVP.parent.mkdir(parents=True, exist_ok=True)
    rsvp = inline(RSVP_SRC.read_text(encoding="utf-8"), RSVP_SRC.parent)
    # the map's routes, fetched once by rsvp/route.py
    routes = RSVP_SRC.parent / "route.json"
    if routes.exists():
        rsvp = rsvp.replace("/*ROUTES*/null", routes.read_text(encoding="utf-8").strip())
    RSVP.write_text(wrap_rsvp(rsvp), encoding="utf-8")
    # its share card, drawn by make_rsvp_og.py
    (RSVP.parent / "og.jpg").write_bytes((HERE / "assets" / "og-rsvp.jpg").read_bytes())

    BW.parent.mkdir(parents=True, exist_ok=True)
    bw = inline(BW_SRC.read_text(encoding="utf-8"), BW_SRC.parent)
    routes = BW_SRC.parent / "route.json"
    if routes.exists():
        bw = bw.replace("/*ROUTES*/null", routes.read_text(encoding="utf-8").strip())
    BW.write_text(wrap_rsvp(bw, "bridgewise/", BW_TITLE, BW_DESC), encoding="utf-8")
    (BW.parent / "og.jpg").write_bytes((HERE / "assets" / "og-bridgewise.jpg").read_bytes())

    for p in (CHECKIN, RSVP, BW):
        print(f"{p.relative_to(HERE.parent)}  {p.stat().st_size / 1024:.0f} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
