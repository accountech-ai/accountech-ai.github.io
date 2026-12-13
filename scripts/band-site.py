#!/usr/bin/env python3
"""The site footer's partner band: the three-mark band plus AI Finance, in two shapes.

    python3 -I scripts/band-site.py      (needs opencv-python and numpy)

Reads   public/logos/partners-band-white.svg   (Reichman · InBalance · Arison Lead; posts use it as is)
        public/logos/aifinance-white.png       (traced here into vector paths)
Writes  public/logos/partners-band-site.svg       one row, for wide screens
        public/logos/partners-band-site-2row.svg  two rows, for phones

Reading order, right to left: Reichman, InBalance, AI Finance, Arison Lead.
"""
import pathlib, re
import cv2
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
LOGOS = ROOT / 'public' / 'logos'
GAP = 110          # between marks, as in the three-mark band
ROW_GAP = 46       # between the two rows
AIF_H = 70         # AI Finance height; the dense maze reads heavier than the other wordmarks

# the three marks, lifted whole from the existing band
band = (LOGOS / 'partners-band-white.svg').read_text(encoding='utf-8')
marks = {}
for m in re.finditer(r'<svg x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" (viewBox="[^"]+">.*?</svg>)', band, re.S):
    x, y, w, h = map(float, m.group(1, 2, 3, 4))
    marks[x] = dict(y=y, w=w, h=h, body=m.group(5))
assert len(marks) == 3, f'expected 3 marks, found {len(marks)}'
arison, inbalance, reichman = (marks[k] for k in sorted(marks))
BAND_H = reichman['h']  # 145: Reichman is the tallest mark, top to bottom
for mark in (arison, reichman):
    mark.update(dx=0.0, dw=mark['w'])
# the band spaces InBalance by its lockup; the LEAD WITH NUMBERS line under it runs wider on both sides
lockup_x = arison['w'] + GAP
inbalance.update(dx=sorted(marks)[1] - lockup_x, dw=inbalance['w'], w=sorted(marks)[2] - GAP - lockup_x)


# AI Finance: alpha, doubled for smoother edges, thresholded, outlined; holes come out of evenodd
a = cv2.imread(str(LOGOS / 'aifinance-white.png'), cv2.IMREAD_UNCHANGED)[..., 3].astype(np.float32)
H0, W0 = a.shape
K = 2
a = cv2.resize(a, (W0 * K, H0 * K), interpolation=cv2.INTER_CUBIC)
mask = (a > 128).astype(np.uint8) * 255
contours, _ = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
parts = []
for c in contours:
    if cv2.contourArea(c) < K * K * 2:
        continue
    p = cv2.approxPolyDP(c, K * 0.3, True)[:, 0, :] / K
    parts.append('M' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in p) + 'Z')
aif_w = AIF_H * W0 / H0
aif = dict(w=aif_w, dw=aif_w, dx=0.0, h=AIF_H,
           body=f'viewBox="0 0 {W0} {H0}"><path fill="#FFFFFF" fill-rule="evenodd" d="{"".join(parts)}"/></svg>')


def top_in(mark, row_top, row_h):
    # InBalance keeps its place in the band: the lockup centred, the tag line hanging below it
    if mark is inbalance:
        return row_top + (row_h - BAND_H) / 2 + inbalance['y']
    return row_top + (row_h - mark['h']) / 2


def lay(row, row_top, row_h):
    """Space a row of marks left to right; return the pieces and the drawn left/right extent."""
    x, out = 0.0, []
    for mark in row:
        out.append((mark, x + mark['dx'], top_in(mark, row_top, row_h)))
        x += mark['w'] + GAP
    left = min(px for _, px, _ in out)
    right = max(px + m['dw'] for m, px, _ in out)
    return out, left, right


def svg(pieces, shift, w, h):
    body = ''.join(f'<svg x="{px + shift:.1f}" y="{py:.1f}" width="{m["dw"]:.1f}" height="{m["h"]:.1f}" {m["body"]}'
                   for m, px, py in pieces)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.1f}" width="{w:.0f}" height="{h:.0f}">{body}</svg>'


# one row, left to right in drawing order: Arison Lead, AI Finance, InBalance, Reichman
pieces, left, right = lay((arison, aif, inbalance, reichman), 0, BAND_H)
W1 = right - left
(LOGOS / 'partners-band-site.svg').write_text(svg(pieces, -left, W1, BAND_H), encoding='utf-8')

# two rows, each centred on what it draws: Reichman and InBalance on top, AI Finance and Arison Lead below
h_bottom = max(arison['h'], aif['h'])
rows = [lay((inbalance, reichman), 0, BAND_H), lay((arison, aif), BAND_H + ROW_GAP, h_bottom)]
W2 = max(r - l for _, l, r in rows)
H2 = BAND_H + ROW_GAP + h_bottom
pieces2 = [(m, px + (W2 - (r - l)) / 2 - l, py) for row, l, r in rows for m, px, py in row]
(LOGOS / 'partners-band-site-2row.svg').write_text(svg(pieces2, 0, W2, H2), encoding='utf-8')

for name in ('partners-band-site.svg', 'partners-band-site-2row.svg'):
    f = LOGOS / name
    print(name, f'{f.stat().st_size // 1024} KB')
print(f'AI Finance: {len(parts)} shapes, {aif_w:.1f} x {AIF_H}; one row {W1:.1f} x {BAND_H}; two rows {W2:.1f} x {H2:.1f}')
