/**
 * Queries over the content collections. Every page reads content through here,
 * so the draft rule ("published or it doesn't exist") lives in one place.
 */
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { visible, nowIL, pad2, url, SHOW_DRAFTS, oneLine, ddmm } from './site';
import { video, type Video } from './media';

export type Meeting = CollectionEntry<'meetings'>;
export type Person = CollectionEntry<'people'>;
export type Partner = CollectionEntry<'partners'>;
export type LibItem = CollectionEntry<'library'>;
export type Album = CollectionEntry<'albums'>;
type ReelData = Meeting['data']['reels'][number];
export type Reel = ReelData & { video: Video; draft: boolean };

/* ───────── reels ───────── */

const KIND_ORDER = { recap: 0, essence: 1, clip: 2, intro: 3, promo: 4 } as const;

/**
 * The reels that may show, with their encoded video. A published reel that was
 * never encoded fails the build; a draft one is skipped quietly.
 */
export function reels(list: ReelData[]): Reel[] {
  const out: Reel[] = [];
  for (const r of list) {
    if (!r.published && !SHOW_DRAFTS) continue;
    const v = video(r.id);
    if (!v) {
      if (r.published) throw new Error(`[content] reel "${r.id}" is published but missing from src/data/media.json (run npm run add-video)`);
      continue;
    }
    out.push({ ...r, video: v, draft: !r.published });
  }
  return out.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
}

/* ───────── meetings ───────── */

/** A meeting counts once it has started (its date and time, Israel time). */
export const isHeld = (m: Meeting, now = nowIL()) => `${m.data.date} ${m.data.time}` <= now;

/**
 * The season so far, in order. A meeting that hasn't happened yet is never on the
 * site, not even as a draft (and its file stays out of the repo: the guardrails block it).
 */
export async function getMeetings(): Promise<Meeting[]> {
  const now = nowIL();
  const all = await getCollection('meetings', (e) => visible(e.data) && isHeld(e, now));
  return all.sort((a, b) => a.data.n - b.data.n);
}

export const epSlug = (n: number) => pad2(n);
export const epHref = (n: number) => url(`cohort-a/${epSlug(n)}/`);

/** The meeting the home page leads with: the last one held. */
export async function getLatest(): Promise<Meeting | null> {
  return (await getMeetings()).filter((m) => m.data.published).at(-1) ?? null;
}

/** The video that stands for a meeting on its card: the recap, else the promo. */
export function coverReel(m: Meeting): Reel | null {
  return reels(m.data.reels)[0] ?? null;
}

export async function speakersOf(m: Meeting): Promise<Person[]> {
  const out: Person[] = [];
  for (const ref of m.data.speakers) {
    const p = await getEntry(ref);
    if (!p) throw new Error(`[content] meeting ${m.data.n}: unknown speaker "${ref.id}"`);
    if (visible(p.data)) out.push(p);
  }
  return out;
}

export async function hostsOf(m: Meeting): Promise<Partner[]> {
  const out: Partner[] = [];
  for (const ref of m.data.hosts) {
    const p = await getEntry(ref);
    if (p && visible(p.data)) out.push(p);
  }
  return out;
}

/** The line under an episode's title: who spoke, in their approved title. */
export async function subOf(m: Meeting): Promise<string> {
  const people = await speakersOf(m);
  if (people.length === 0) return '';
  if (people.length === 1) {
    const p = people[0].data;
    // a guest lecture is titled with the speaker's name: then the line is just the title
    return oneLine(m.data.title) === oneLine(p.name) ? oneLine(p.title) : `${p.name} · ${oneLine(p.title)}`;
  }
  // a duo from one company: "טל ורועי ולנשטין · AI Finance"
  const orgs = [...new Set(people.map((p) => p.data.org ?? p.data.title))];
  return `${people.map((p) => p.data.name).join(' ו')}${orgs.length === 1 ? ` · ${orgs[0]}` : ''}`;
}

/* ───────── albums ───────── */

export async function getAlbums(): Promise<Album[]> {
  const all = await getCollection('albums', (e) => visible(e.data));
  return all.sort((a, b) => a.data.date.localeCompare(b.data.date) || a.data.order - b.data.order);
}

export async function albumOf(m: Meeting): Promise<Album | null> {
  if (!m.data.album) return null;
  const a = await getEntry(m.data.album);
  return a && visible(a.data) ? a : null;
}

export const photosOf = (a: Album) => a.data.photos.filter((p) => p.published || SHOW_DRAFTS);

/* ───────── partners, people, library ───────── */

export async function getPartners(): Promise<Partner[]> {
  const all = await getCollection('partners', (e) => visible(e.data));
  return all.sort((a, b) => a.data.order - b.data.order);
}

export async function getLibrary(): Promise<LibItem[]> {
  const all = await getCollection('library', (e) => visible(e.data));
  return all.sort((a, b) => a.data.order - b.data.order || b.data.date.localeCompare(a.data.date));
}

/** People shown with a title they haven't confirmed yet (the build prints them). */
export async function unconfirmedTitles(): Promise<string[]> {
  const people = await getCollection('people', (e) => visible(e.data));
  return people.filter((p) => !p.data.titleConfirmed).map((p) => `${p.data.name}: ${oneLine(p.data.title)}`);
}

/* ───────── links ───────── */

/** "הריל באינסטגרם" / "הפוסט באינסטגרם" / "בלינקדאין", from the URL itself. */
export function linkLabel(href: string): string {
  if (/instagram\.com\/reel\//.test(href)) return 'הריל באינסטגרם';
  if (/instagram\.com\/p\//.test(href)) return 'הפוסט באינסטגרם';
  if (/instagram\.com/.test(href)) return 'באינסטגרם';
  if (/linkedin\.com/.test(href)) return 'הפוסט בלינקדאין';
  return 'קישור';
}

/* ───────── the ticker ───────── */

export interface TickerItem { label?: string; text: string; href?: string }

/** Built from published content only, newest first. */
export async function tickerItems(extra: { text: string; href?: string; published: boolean }[] = []): Promise<TickerItem[]> {
  const items: TickerItem[] = [];
  for (const e of extra) if (e.published) items.push({ text: e.text, href: e.href });

  const held = (await getMeetings()).filter((m) => m.data.published).reverse();
  const lib = (await getLibrary()).filter((l) => l.data.published);
  const podcast = lib.find((l) => l.data.type === 'podcast');
  const series = lib.filter((l) => l.data.type === 'series').sort((a, b) => b.data.date.localeCompare(a.data.date));

  held.forEach((m, i) => {
    const place = m.data.location.offCampus ? ` · ${m.data.location.name}` : '';
    items.push({ label: `EP ${pad2(m.data.n)}`, text: `${oneLine(m.data.title)}${place} · ${ddmm(m.data.date)}`, href: epHref(m.data.n) });
    if (i === 0 && podcast) items.push({ label: 'PODCAST', text: `${podcast.data.show ?? 'פודקאסט'} · ${oneLine(podcast.data.title)}`, href: url('content/#podcast') });
    if (i === 1 && series[0]) items.push({ label: 'NEWS', text: `${series[0].data.kicker ?? ''}`, href: url('content/#series') });
  });
  return items;
}
