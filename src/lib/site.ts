/** Site-wide helpers: base-aware links, draft visibility, Hebrew dates, bidi-safe text. */

const BASE = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : import.meta.env.BASE_URL + '/';

/** A link inside the site that still works when the site is built under /preview/. */
export function url(path = ''): string {
  if (/^(https?:|mailto:|tel:|#)/.test(path)) return path;
  return BASE + path.replace(/^\/+/, '');
}

/** Drafts show in `astro dev` and in `npm run build:drafts`, never in the live build. */
export const SHOW_DRAFTS: boolean = import.meta.env.DEV || process.env.SHOW_DRAFTS === '1';
export const NOINDEX: boolean = process.env.NOINDEX === '1' || SHOW_DRAFTS;

export function visible<T extends { published?: boolean }>(x: T | undefined | null): x is T {
  return !!x && (x.published === true || SHOW_DRAFTS);
}

/* ───────── dates (the club lives in Israel time) ───────── */

const DAYS = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'];
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

const parts = (d: string) => d.split('-').map(Number) as [number, number, number];
const pad = (n: number) => String(n).padStart(2, '0');

export const pad2 = (n: number) => pad(n);
/** "01.11" */
export const ddmm = (d: string) => { const [, m, day] = parts(d); return `${pad(day)}.${pad(m)}`; };
/** "01.11.2026" */
export const ddmmyyyy = (d: string) => { const [y, m, day] = parts(d); return `${pad(day)}.${pad(m)}.${y}`; };
/** "1 בנובמבר 2026" */
export const longDate = (d: string) => { const [y, m, day] = parts(d); return `${day} ב${MONTHS[m - 1]} ${y}`; };
/** "יום ראשון" */
export const weekday = (d: string) => { const [y, m, day] = parts(d); return DAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()]; };

/** Today in Israel, as YYYY-MM-DD. */
export function todayIL(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date());
}

/** Now in Israel, as "YYYY-MM-DD HH:MM": it sorts like a meeting's own date and time. */
export function nowIL(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date());
}

/** "0:42" */
export function fmtDuration(s?: number): string {
  if (!s && s !== 0) return '';
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${pad(t % 60)}`;
}

/* ───────── text ───────── */

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

/** Hebrew typography: an ASCII " between Hebrew letters is a gershayim (סמנכ"ל → סמנכ״ל). */
export const heb = (s: string) => s.replace(/(\p{Script=Hebrew})"(\p{Script=Hebrew})/gu, '$1״$2').replace(/(\p{Script=Hebrew})'(\s|$)/gu, '$1׳$2');

// a Latin run: words, numbers and the punctuation that lives between them ("Make · Sell · Monetize" stays one run)
const LATIN_RUN = /[A-Za-z$][A-Za-z0-9$%+&.,'’:/·\- ]*[A-Za-z0-9%+]|[A-Za-z]/g;
// a number that carries a sign the bidi algorithm would throw to the wrong side: "25+", "81%"
const NUM_RUN = /\d[\d.,]*[%+]+/g;
const RUN = new RegExp(`${LATIN_RUN.source}|${NUM_RUN.source}`, 'g');

/**
 * Escape and wrap every Latin run in <bdi>, so "AI", "CFO" or "$650M+" keep
 * their place inside Hebrew lines. "|" becomes a line break (or a space).
 */
export function bidi(s: string, opts: { breaks?: boolean } = {}): string {
  const text = heb(s);
  let out = '';
  let last = 0;
  for (const m of text.matchAll(RUN)) {
    out += esc(text.slice(last, m.index));
    // a bare number has no strong letter, so it gets an explicit direction
    const short = m[0].length <= 24 ? ' class="nw"' : '';
    out += /[A-Za-z]/.test(m[0]) ? `<bdi${short}>${esc(m[0])}</bdi>` : `<bdi dir="ltr"${short}>${esc(m[0])}</bdi>`;
    last = m.index! + m[0].length;
  }
  out += esc(text.slice(last));
  return out.replace(/\s*\|\s*/g, opts.breaks ? '<br>' : ' ');
}

/** The plain one-line version of a title ("|" → space). */
export const oneLine = (s: string) => heb(s).replace(/\s*\|\s*/g, ' ');

/** True when a string is Latin from its first letter (it should read LTR). */
export const isLatin = (s: string) => /^[^\p{L}]*[A-Za-z]/u.test(s);
