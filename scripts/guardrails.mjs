#!/usr/bin/env node
/**
 * Guardrails for the built site. Runs after `astro build` (npm run build).
 *
 * BLOCK  fails the build: a banned phrase or name, a page without the partner band,
 *        an <img> without alt, market content without the disclaimer, a broken
 *        internal link, anchor or share image, a meeting that hasn't happened yet.
 * FLAG   printed for a human: titles the speaker hasn't confirmed yet.
 *
 * The phrase list ports the club's standing content rules (social/engine/guardrails.py).
 * This repo is public, so names the site must not show are kept as hashes, not spelled
 * out. The old /checkin and /rsvp pages are byte-for-byte copies of what is live, so
 * they are checked in warn-only mode.
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, resolve, dirname, posix } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const DIST = join(ROOT, 'dist');
const BASE = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
const SITE_ORIGIN = 'https://accountech-ai.github.io'; // astro.config.mjs → site
const LEGACY = /^(checkin|rsvp)\//;

const BLOCK = [
  [/ההרשמה פתוחה|הלינק בביו|הקישור בביו|רשימת המתנה|להרשמה למועדון/, 'Registration is closed: no registration call to action.'],
  [/התכנית לחשבונאות/, 'Not "התכנית לחשבונאות".'],
  [/אריסון ליד/, 'Arison Lead is written in Latin letters.'],
  [/נותנת החסות הרשמית|השותפה הרשמית/, 'InBalance is "נותנת חסות", without "הרשמית".'],
  [/המועדון הרשמי|מועדון הסטודנטים הרשמי/, 'Accountech AI is "מועדון רשמי" under Arison Lead, without "ה": it is not the only official club.'],
  [/מנוי\s*(?:ל-?)?Claude|Claude\s+(?:Pro|Max)\b|מנוי חינם/i, 'No Claude-subscription promise.'],
  [/#AIinFinance|🤖/u, 'No #AIinFinance or 🤖 on the site.'],
];

/**
 * Names the site doesn't show: the first 16 hex of sha256(lowercased word or two-word name).
 * Add one with
 *   node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1].toLowerCase()).digest('hex').slice(0,16))" "<name>"
 */
const HIDDEN = new Set(['371d38fb6747117c', '03a8f0dd8edb3378', 'f8cd6e21c52f3044', '64d8b295d23ef266']);
const sha16 = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
/** A hidden name in the text, also with Hebrew prefixes (ו/ה/ב/ל/מ/ש/כ) glued on: the word as found, or null. */
function hiddenName(text) {
  const words = text.toLowerCase().match(/[a-z\u05d0-\u05ea]+/g) ?? [];
  const bare = (w) => [w, w.replace(/^[והבלמשכ]/, ''), w.replace(/^[והבלמשכ]{2}/, '')];
  for (let i = 0; i < words.length; i++) {
    for (const w of bare(words[i])) {
      if (HIDDEN.has(sha16(w))) return words[i];
      if (i + 1 < words.length && HIDDEN.has(sha16(`${w} ${words[i + 1]}`))) return `${words[i]} ${words[i + 1]}`;
    }
  }
  return null;
}
const DISCLAIMER = 'אינו מהווה ייעוץ השקעות';

if (!existsSync(DIST)) {
  console.error('guardrails: no dist/ (run astro build first)');
  process.exit(1);
}

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const pages = walk(DIST).filter((f) => f.endsWith('.html'));
const htmlCache = new Map();
const read = (f) => {
  if (!htmlCache.has(f)) htmlCache.set(f, readFileSync(f, 'utf8'));
  return htmlCache.get(f);
};

const errors = [];
const warnings = [];
const fail = (page, msg, legacy) => (legacy ? warnings : errors).push(`${page}: ${msg}`);

/** Visible text and attribute values, without scripts and styles. */
const textOf = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');

/** A URL inside the site → the file in dist/ that serves it (or null if it's external). */
function target(fromFile, raw) {
  const href = raw.trim().replace(/&amp;/g, '&');
  if (!href || /^(https?:|mailto:|tel:|data:|javascript:)/i.test(href) || href.startsWith('//')) return null;
  const [pathPart, hash = ''] = href.split('#');
  const path = pathPart.split('?')[0];
  if (!path) return { file: fromFile, hash }; // "#id" on the same page
  let abs;
  if (path.startsWith('/')) {
    if (!path.startsWith(BASE)) return { file: null, hash, reason: `outside the base ${BASE}` };
    abs = join(DIST, decodeURIComponent(path.slice(BASE.length)));
  } else {
    abs = join(dirname(fromFile), decodeURIComponent(path));
  }
  if (path.endsWith('/')) abs = join(abs, 'index.html');
  return { file: abs, hash };
}

for (const file of pages) {
  const rel = relative(DIST, file).split('\\').join('/');
  const legacy = LEGACY.test(rel);
  const html = read(file);
  const text = textOf(html);

  for (const [re, why] of BLOCK) {
    const m = text.match(re);
    if (m) fail(rel, `banned "${m[0]}". ${why}`, legacy);
  }
  const hidden = hiddenName(text);
  if (hidden) fail(rel, `"${hidden}" is on the list of names the site doesn't show.`, legacy);

  if (!legacy && !/data-partner-band/.test(html)) fail(rel, 'no partner band (InBalance appears on every page).');

  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    // alt= (decorative) is serialised as a bare `alt`; both are fine, a missing one is not
    if (!/\salt(?:=|[\s/>])/.test(tag)) fail(rel, `<img> without alt: ${tag.slice(0, 120)}`, legacy);
  }

  if (/data-market/.test(html) && !text.includes(DISCLAIMER)) {
    fail(rel, `market content without the line "התוכן לצורכי לימוד בלבד ואינו מהווה ייעוץ השקעות".`);
  }

  if (legacy) continue; // the old pages link to Google Forms etc.; leave them as they are

  // share cards and canonical URLs are absolute (https://accountech-ai.github.io/...): check the file is there
  const shares = new Set([...html.matchAll(/<meta\s+(?:property|name)="(?:og:image|twitter:image)"\s+content="([^"]+)"/g)].map((m) => m[1]));
  for (const share of shares) {
    const u = new URL(share);
    if (u.origin !== SITE_ORIGIN) continue;
    const t = target(file, u.pathname);
    if (!t?.file || !existsSync(t.file)) fail(rel, `share image ${share} is not in dist/ (run npm run og)`);
  }

  const refs = [];
  for (const m of html.matchAll(/\s(?:href|src|poster|data-src)="([^"]+)"/g)) refs.push(m[1]);
  for (const m of html.matchAll(/\ssrcset="([^"]+)"/g)) for (const part of m[1].split(',')) refs.push(part.trim().split(/\s+/)[0]);
  for (const raw of refs) {
    const t = target(file, raw);
    if (!t) continue;
    if (!t.file) { fail(rel, `link ${raw} points ${t.reason}`); continue; }
    if (!existsSync(t.file)) { fail(rel, `broken link ${raw}`); continue; }
    if (t.hash && t.file.endsWith('.html')) {
      const ids = read(t.file);
      if (!new RegExp(`\\sid="${t.hash.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(ids)) fail(rel, `missing anchor ${raw}`);
    }
  }
}

/* ───────── the content itself ───────── */

// A meeting goes into the repo only after it took place: the repo is public, so even
// an unpublished file would show the next speaker before the club announces anything.
const meetingsDir = join(ROOT, 'src/content/meetings');
const nowIL = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}).format(new Date()); // "2026-12-03 14:05"
if (existsSync(meetingsDir)) {
  for (const f of readdirSync(meetingsDir).filter((x) => x.endsWith('.json'))) {
    const m = JSON.parse(readFileSync(join(meetingsDir, f), 'utf8'));
    if (`${m.date} ${m.time ?? '19:00'}` > nowIL) {
      errors.push(`src/content/meetings/${f}: meeting ${m.n} (${m.date}) hasn't happened yet. A meeting goes in only after it takes place; keep the draft outside the repo until then.`);
    }
  }
}

const peopleDir = join(ROOT, 'src/content/people');
if (existsSync(peopleDir)) {
  for (const f of readdirSync(peopleDir).filter((x) => x.endsWith('.json'))) {
    const p = JSON.parse(readFileSync(join(peopleDir, f), 'utf8'));
    if (p.published !== false && !p.titleConfirmed) warnings.push(`FLAG ${f}: "${p.name}: ${p.title.replace('|', ' ')}" is shown but the title isn't confirmed.`);
  }
}

const head = `guardrails: ${pages.length} pages checked (base ${BASE})`;
if (warnings.length) console.warn(`\n${head}\n${warnings.map((w) => `  ⚠ ${w}`).join('\n')}`);
if (errors.length) {
  console.error(`\n${errors.map((e) => `  ✖ ${e}`).join('\n')}\n\nguardrails: ${errors.length} problem(s). The build is blocked.\n`);
  process.exit(1);
}
console.log(`${warnings.length ? '' : '\n'}${head}: all clear.`);
