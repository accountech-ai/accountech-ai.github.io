#!/usr/bin/env python3
"""Draw the 1200x630 share card for the Bridgewise page (/bridgewise/),
so the link pasted into WhatsApp shows what it is. Cloned from make_rsvp_og.py.

    python3 legacy/make_bridgewise_og.py

Same recipe as make_og.py: an HTML card from the real brand assets, shot with
headless Chrome. The copy lives in CARD below - keep it in step with EVENT in
src/pages/bridgewise/index.astro. Writes public/og/bridgewise.jpg, the page's og:image.
"""
import base64, pathlib, subprocess, sys, tempfile

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent  # the Accountech folder (club-site/legacy -> Accountech), for the logo sources
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

CARD = {
    "eyebrow": "הרצאת חוץ · אישור הגעה · מה בתוכנית · איך מגיעים",
    "place":   "Bridgewise",
    "speaker": "דור אליגולא · מייסד שותף, Bridgewise",
    "when":    "יום ראשון 27.12 · 19:00 · אבא הלל 21, רמת גן",
    "gift":    "🔒 בסוף הערב: חשיפת תחרות היזמות",
}


def b64(path, mime):
    return f"data:{mime};base64,{base64.b64encode(pathlib.Path(path).read_bytes()).decode()}"


def main() -> int:
    heebo = {w: b64(ROOT / f"deck/fonts/Heebo-{w}.ttf", "font/ttf") for w in (400, 700, 900)}
    disc = b64(HERE / "assets/club-disc-320.png", "image/png")
    ey = b64(HERE / "assets/bridgewise-white.svg", "image/svg+xml")
    dor = b64(HERE.parent / "src/assets/people/dor-eligula.jpg", "image/jpeg")
    band = b64(HERE.parent / "public/logos/partners-band-site.svg", "image/svg+xml")  # the site band, with AI Finance
    c = CARD

    html = f"""<!doctype html><html lang="he"><head><meta charset="utf-8"><style>
@font-face{{font-family:Heebo;font-weight:400;src:url({heebo[400]}) format('truetype')}}
@font-face{{font-family:Heebo;font-weight:700;src:url({heebo[700]}) format('truetype')}}
@font-face{{font-family:Heebo;font-weight:900;src:url({heebo[900]}) format('truetype')}}
*{{box-sizing:border-box;margin:0}}
html,body{{width:1200px;height:630px;overflow:hidden}}
/* LTR root pinned at 0,0: an RTL root in a headless viewport narrower than the page shifts the shot */
body{{position:absolute;left:0;top:0}}
.pad{{direction:rtl}}
body{{font-family:Heebo,sans-serif;color:#fff;
  background:
    radial-gradient(120% 80% at 84% 4%,#3E1655 0%,transparent 60%),
    radial-gradient(110% 76% at 8% 24%,#241040 0%,transparent 58%),
    radial-gradient(130% 88% at 92% 88%,#4C1246 0%,transparent 58%),
    linear-gradient(165deg,#1B0D31 0%,#150929 48%,#1E0B2E 100%)}}
.bloom{{position:absolute;border-radius:50%;filter:blur(70px)}}
.b1{{width:620px;height:620px;top:-260px;right:-160px;background:radial-gradient(circle,rgba(150,74,190,.5),transparent 66%)}}
.b2{{width:640px;height:640px;bottom:-330px;left:-180px;background:radial-gradient(circle,rgba(97,165,250,.2),transparent 66%)}}
.pad{{position:relative;height:630px;padding:54px 72px 40px;display:flex;flex-direction:column}}
.lock{{display:flex;align-items:center;gap:26px}}
.lock .disc{{width:96px;height:96px;filter:drop-shadow(0 0 18px rgba(192,130,226,.45))}}
.lock .x{{font-size:34px;font-weight:400;color:#9F90BC}}
.lock .ey{{height:46px}}
.eyebrow{{margin-top:22px;font-size:26px;font-weight:700;color:#C082E2;letter-spacing:.01em}}
h1{{font-size:68px;font-weight:900;line-height:1.04;letter-spacing:-.025em;margin-top:6px}}
h1 .g{{background:linear-gradient(95deg,#C082E2,#61A5FA);-webkit-background-clip:text;color:transparent}}
.meta{{margin-top:18px;border-inline-start:3px solid #C082E2;padding-inline-start:20px}}
.meta b{{display:block;font-size:31px;font-weight:700}}
.meta span{{display:block;font-size:25px;color:#D2C6E6;margin-top:2px}}
bdi{{direction:ltr}}
.gift{{display:inline-block;align-self:flex-start;margin-top:18px;padding:8px 20px;border-radius:99px;font-size:24px;font-weight:700;
  background:rgba(255,214,107,.12);border:2px solid rgba(255,214,107,.45)}}
.foot{{margin-top:auto;display:flex;align-items:center;gap:28px}}
.rule{{flex:1;height:1px;background:linear-gradient(270deg,#C082E2,#61A5FA 60%,transparent)}}
.band{{height:40px;opacity:.85}}
.dor{{position:absolute;left:84px;top:150px;width:270px;height:270px;border-radius:50%;padding:5px;background:linear-gradient(135deg,#61A5FA,#C082E2);box-shadow:0 30px 60px -24px rgba(192,130,226,.75)}}
.dor img{{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}}
</style></head><body>
<div class="bloom b1"></div><div class="bloom b2"></div>
<div class="dor"><img src="{dor}"></div>
<div class="pad">
  <div class="lock"><img class="disc" src="{disc}"><span class="x">×</span><img class="ey" src="{ey}"></div>
  <p class="eyebrow">{c['eyebrow']}</p>
  <h1>מפגש משותף עם<br><span class="g"><bdi>{c['place']}</bdi></span></h1>
  <div class="meta"><b>{c['speaker']}</b><span>{c['when']}</span></div>
  <p class="gift">{c['gift']}</p>
  <div class="foot"><div class="rule"></div><img class="band" src="{band}"></div>
</div></body></html>"""

    png = HERE / "assets" / "og-bridgewise.png"
    with tempfile.TemporaryDirectory() as tmp:
        src = pathlib.Path(tmp) / "og.html"
        src.write_text(html, encoding="utf-8")
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                        "--window-size=1200,630", "--force-device-scale-factor=1", f"--screenshot={png}", f"file://{src}"],
                       check=True, capture_output=True)

    from PIL import Image
    jpg = HERE.parent / "public" / "og" / "bridgewise.jpg"
    Image.open(png).convert("RGB").save(jpg, quality=88, optimize=True, progressive=True)
    print(f"{png.name} {png.stat().st_size // 1024} KB   {jpg.name} {jpg.stat().st_size // 1024} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
