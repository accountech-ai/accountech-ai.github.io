#!/usr/bin/env node
/**
 * Share cards (1200×630) for link previews on WhatsApp, LinkedIn and the rest:
 *   public/og.jpg          the site card (club disc, the slogan, the partner band)
 *   public/og/ep-NN.jpg    one per published episode (the speaker's real photo,
 *                          number, kicker, title, theme, date and place)
 *
 *   npm run og             every card
 *   npm run og -- 05       the site card and episode 05 only
 *
 * Cards are drawn as HTML and shot by headless Chrome, so Hebrew and RTL come out
 * exactly as on the site; sharp writes the JPEG. They carry only published facts and
 * never a speaker's job title: titles change and wait for approval, the page has them.
 * Run it again whenever a meeting is added or its title, theme, date or place changes.
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, rmSync, mkdtempSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const W = 1200;
const H = 630;
const only = process.argv[2];

if (!existsSync(CHROME)) {
  console.error(`og: Chrome not found at ${CHROME} (set CHROME=/path/to/chrome)`);
  process.exit(1);
}

const file = (p) => pathToFileURL(join(ROOT, p)).href;
const json = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Latin runs and "25+" numbers in their own direction, as bidi() does on the site. */
const RUN = /[A-Za-z$][A-Za-z0-9$%+&.,'’:/·\- ]*[A-Za-z0-9%+]|[A-Za-z]|\d[\d.,]*[%+]+/g;
const bidi = (text) => {
  let out = '';
  let last = 0;
  for (const m of text.matchAll(RUN)) {
    out += esc(text.slice(last, m.index));
    out += /[A-Za-z]/.test(m[0]) ? `<bdi>${esc(m[0])}</bdi>` : `<bdi dir="ltr">${esc(m[0])}</bdi>`;
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
};
const oneLine = (s) => s.replace(/\s*\|\s*/g, ' ');
const dmy = (iso) => iso.split('-').reverse().join('.');

/* ───────── the card ───────── */

const FONT_CSS = `
@font-face { font-family: 'Heebo'; font-weight: 100 900; src: url(${file('node_modules/@fontsource-variable/heebo/files/heebo-hebrew-wght-normal.woff2')}) format('woff2'); unicode-range: U+0307-0308, U+0590-05FF, U+200C-2010, U+20AA, U+25CC, U+FB1D-FB4F; }
@font-face { font-family: 'Heebo'; font-weight: 100 900; src: url(${file('node_modules/@fontsource-variable/heebo/files/heebo-latin-wght-normal.woff2')}) format('woff2'); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Rubik'; font-weight: 900; src: url(${file('node_modules/@fontsource/rubik/files/rubik-hebrew-900-normal.woff2')}) format('woff2'); unicode-range: U+0307-0308, U+0590-05FF, U+200C-2010, U+20AA, U+25CC, U+FB1D-FB4F; }
@font-face { font-family: 'Rubik'; font-weight: 900; src: url(${file('node_modules/@fontsource/rubik/files/rubik-latin-900-normal.woff2')}) format('woff2'); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Poppins'; font-weight: 600; src: url(${file('node_modules/@fontsource/poppins/files/poppins-latin-600-normal.woff2')}) format('woff2'); }
`;

const CSS = `
* { box-sizing: border-box; margin: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #07051A; }
body { position: relative; font-family: 'Heebo', sans-serif; color: #D2C6E6; -webkit-font-smoothing: antialiased; }
bdi { unicode-bidi: isolate; }
/* the site's ground: three blooms, a vignette, a little grain */
.ground { position: absolute; inset: 0;
  background:
    radial-gradient(62.5% 52% at 30% 22%, rgba(192, 130, 226, .24), transparent 70%),
    radial-gradient(52.5% 50% at 94% 80%, rgba(97, 165, 250, .16), transparent 70%),
    radial-gradient(47.5% 40% at 18% 86%, rgba(110, 16, 80, .38), transparent 70%),
    radial-gradient(125% 110% at 50% 6%, #100C2D 0%, #07051A 72%); }
.ground::before { content: ''; position: absolute; inset: 0; background: radial-gradient(108% 92% at 50% 45%, transparent 46%, rgba(0, 0, 0, .55) 100%); }
.ground::after { content: ''; position: absolute; inset: 0; opacity: .06; mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); }

.text { position: absolute; right: 72px; top: 0; bottom: 118px; width: 680px; display: flex; flex-direction: column; justify-content: center; gap: 0; }
.wm { height: 30px; width: auto; align-self: flex-start; margin-bottom: 34px; }
.eyebrow { font-family: 'Poppins', 'Heebo', sans-serif; font-weight: 600; font-size: 19px; letter-spacing: .16em; color: #DDB0F2; display: flex; align-items: center; gap: 14px; }
.eyebrow .he { font-family: 'Heebo'; font-weight: 600; letter-spacing: .02em; font-size: 21px; }
.eyebrow::after { content: ''; width: 46px; height: 2px; background: linear-gradient(90deg, #61A5FA, #C082E2); border-radius: 2px; }
h1 { font-family: 'Rubik', 'Heebo', sans-serif; font-weight: 900; color: #F3ECFB; letter-spacing: -.012em; line-height: 1.02; margin-top: 18px; }
.grad { background: linear-gradient(100deg, #F6D9FF 0%, #E3A7F2 46%, #A9C8FF 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.sub { font-size: 29px; line-height: 1.38; color: #D2C6E6; margin-top: 20px; max-width: 640px; }
.meta { font-size: 25px; color: #9F90BC; margin-top: 18px; display: flex; gap: 14px; }
.meta .dot { color: #6d5c8c; }

.art { position: absolute; left: 76px; top: 0; bottom: 118px; width: 400px; display: grid; place-items: center; }
.disc { position: relative; width: 360px; height: 360px; border-radius: 50%; overflow: hidden;
  background: radial-gradient(70% 70% at 50% 38%, rgba(221, 176, 242, .55), rgba(110, 16, 80, .35) 62%, rgba(27, 13, 49, .9) 100%);
  box-shadow: 0 0 0 2px rgba(192, 130, 226, .30), 0 40px 90px -30px rgba(192, 130, 226, .65); }
.disc img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 12%; }
.duo { position: relative; width: 420px; height: 360px; }
.duo .disc { position: absolute; width: 250px; height: 250px; }
.duo .disc:nth-child(1) { right: 0; top: 8px; }
.duo .disc:nth-child(2) { left: 0; bottom: 8px; }
.logo { width: 340px; height: 340px; border-radius: 50%; box-shadow: 0 40px 100px -30px rgba(192, 130, 226, .7), 0 0 0 1px rgba(255,255,255,.12); }

.band { position: absolute; left: 0; right: 0; bottom: 0; height: 118px; display: flex; align-items: center; justify-content: center;
  border-top: 1px solid rgba(255, 255, 255, .09); background: linear-gradient(180deg, rgba(7, 5, 26, .0), rgba(7, 5, 26, .55)); }
.band img { height: 50px; width: auto; opacity: .95; }
`;

const page = (body) => `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${FONT_CSS}${CSS}</style></head>
<body><div class="ground"></div>${body}
<div class="band"><img src="${file('public/logos/partners-band-white.svg')}" alt=""></div></body></html>`;

/* ───────── the cards ───────── */

const about = json('src/data/about.json');
const siteCard = () => {
  const [l1, l2] = about.statement.split(/(?<=\.)\s+/);
  return page(`
    <div class="art"><img class="logo" src="${file('public/logos/club-disc-640.png')}" alt=""></div>
    <div class="text">
      <h1 style="font-size: 64px">${bidi(l1)}<br><span class="grad">${bidi(l2)}</span></h1>
      <p class="sub">${bidi('המועדון הרשמי תחת Arison Lead, בבית הספר למנהל עסקים באוניברסיטת רייכמן.')}</p>
    </div>`);
};

const people = Object.fromEntries(
  readdirSync(join(ROOT, 'src/content/people')).filter((f) => f.endsWith('.json')).map((f) => [f.replace(/\.json$/, ''), json(`src/content/people/${f}`)]),
);

const epCard = (m) => {
  const faces = m.speakers.map((id) => people[id]).filter((p) => p && p.published !== false && p.photo);
  const disc = (p) => `<div class="disc"><img src="${file(`src/assets/${p.photo}`)}" alt=""></div>`;
  const art = faces.length === 0
    ? `<img class="logo" src="${file('public/logos/club-disc-640.png')}" alt="">`
    : faces.length === 1 ? disc(faces[0]) : `<div class="duo">${faces.slice(0, 2).map(disc).join('')}</div>`;
  const title = oneLine(m.title);
  const size = title.length <= 12 ? 96 : title.length <= 20 ? 80 : 64;
  const sub = m.theme ? oneLine(m.theme) : '';
  const n = String(m.n).padStart(2, '0');
  return page(`
    <div class="art">${art}</div>
    <div class="text">
      <img class="wm" src="${file('public/logos/wordmark-sweep.svg')}" alt="">
      <div class="eyebrow"><span>EP ${n}</span>${m.kicker ? `<span class="he">· ${esc(m.kicker)}</span>` : ''}</div>
      <h1 style="font-size: ${size}px">${bidi(title)}</h1>
      ${sub ? `<p class="sub">${bidi(sub)}</p>` : ''}
      <p class="meta"><span>${dmy(m.date)}</span><span class="dot">·</span><span>${bidi(m.location.name)}</span></p>
    </div>`);
};

/* ───────── render ───────── */

const tmp = mkdtempSync(join(tmpdir(), 'og-'));
async function shoot(html, out) {
  const src = join(tmp, 'card.html');
  const png = join(tmp, 'card.png');
  writeFileSync(src, html);
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--allow-file-access-from-files', `--window-size=${W},${H}`, '--virtual-time-budget=6000',
    `--screenshot=${png}`, pathToFileURL(src).href,
  ], { stdio: 'ignore' });
  mkdirSync(dirname(out), { recursive: true });
  await sharp(png).resize(W, H, { fit: 'cover', position: 'top' }).jpeg({ quality: 86, mozjpeg: true }).toFile(out);
  console.log(`og: ${out.replace(ROOT + '/', '')}`);
}

try {
  await shoot(siteCard(), join(ROOT, 'public/og.jpg'));
  const meetings = readdirSync(join(ROOT, 'src/content/meetings'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => json(`src/content/meetings/${f}`))
    .filter((m) => m.published && (!only || String(m.n).padStart(2, '0') === only.padStart(2, '0')));
  for (const m of meetings) await shoot(epCard(m), join(ROOT, `public/og/ep-${String(m.n).padStart(2, '0')}.jpg`));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
