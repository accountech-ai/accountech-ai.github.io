/**
 * The site's content model. Every entry is a JSON file under src/content/.
 *
 * Rules the schemas carry (the build fails when they break):
 * - every item has `published`. Unpublished items never reach the live site;
 *   `npm run dev` and `npm run build:drafts` show them with a draft badge.
 * - titles are the approved wording, word for word. "|" marks a preferred line break.
 * - photos are paths under src/assets/ and need alt text.
 * - reels are ids in src/data/media.json, made by scripts/add-video.mjs.
 */
import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD');

const reel = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  kind: z.enum(['recap', 'promo', 'essence', 'clip', 'intro']),
  title: z.string().min(2),
  published: z.boolean(),
  /** internal note for the managers; never rendered */
  note: z.string().optional(),
});

const photo = z.object({
  src: z.string().min(3),
  alt: z.string().min(4, 'every photo needs alt text'),
  published: z.boolean().default(true),
});

/** a post about the meeting; label says which one ("פוסט ההכרזה", "ריל הסיכום") */
const link = z.object({ href: z.url(), label: z.string().min(2) });
const links = z
  .object({
    instagram: z.array(link).default([]),
    linkedin: z.array(link).default([]),
  })
  .prefault({});

const meetings = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/meetings' }),
  schema: z.object({
    n: z.number().int().positive(),
    date,
    /** start time, Israel; the meeting shows on the site only once it has started */
    time: z.string().regex(/^\d{2}:\d{2}$/, 'time must be HH:MM').default('19:00'),
    published: z.boolean(),
    /** "הרצאת אורח", "סדנת AI", "הרצאת חוץ"... */
    kicker: z.string(),
    /** the episode's headline; for a guest lecture usually the speaker's name */
    title: z.string(),
    /** a theme line under the headline, e.g. a workshop's name */
    theme: z.string().optional(),
    speakers: z.array(reference('people')).default([]),
    location: z.object({
      name: z.string(),
      offCampus: z.boolean().default(false),
    }),
    hosts: z.array(reference('partners')).default([]),
    /** the topics as they were published (the reveal card or the caption) */
    topics: z.array(z.string()).default([]),
    topicsLabel: z.string().default('על מה דיברנו'),
    /** a short recap, taken from the published caption */
    summary: z.array(z.string()).default([]),
    reels: z.array(reel).default([]),
    album: reference('albums').optional(),
    /** a 9:16 still under src/assets/ for the card of a meeting that has no reel */
    cover: z.string().optional(),
    links,
    /** touches markets or investing: the page carries the "not investment advice" line */
    market: z.boolean().default(false),
    note: z.string().optional(),
  }),
});

const people = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/people' }),
  schema: z.object({
    name: z.string(),
    /** exact approved title; "|" = preferred line break */
    title: z.string(),
    titleConfirmed: z.boolean().default(false),
    org: z.string().optional(),
    photo: z.string().optional(),
    photoAlt: z.string().optional(),
    bio: z.array(z.string()).default([]),
    links: z
      .object({ linkedin: z.url().optional(), site: z.url().optional() })
      .prefault({}),
    published: z.boolean().default(true),
  }),
});

const partners = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/partners' }),
  schema: z.object({
    name: z.string(),
    order: z.number(),
    published: z.boolean(),
    /** the approved one-liner, e.g. "נותנת חסות של המועדון" */
    role: z.string(),
    about: z.array(z.string()).default([]),
    /** files under public/logos/, white on transparent; h = display height in px */
    logos: z.array(z.object({ src: z.string(), alt: z.string(), h: z.number().default(40) })).default([]),
    url: z.url().optional(),
    people: z.array(z.object({ name: z.string(), title: z.string() })).default([]),
    reels: z.array(reel).default([]),
    /** touches markets or investing: the card carries the "not investment advice" line */
    market: z.boolean().default(false),
    note: z.string().optional(),
  }),
});

const library = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/library' }),
  schema: z.object({
    type: z.enum(['podcast', 'reel', 'series', 'paper', 'webinar']),
    title: z.string(),
    date,
    published: z.boolean(),
    order: z.number().default(0),
    kicker: z.string().optional(),
    /** the show, for a podcast episode ("Lead With Numbers") */
    show: z.string().optional(),
    description: z.array(z.string()).default([]),
    /** a short list (the three stories of a news episode, the five lessons…) */
    points: z.array(z.string()).default([]),
    sources: z.string().optional(),
    credit: z.string().optional(),
    /** a still under src/assets/ (a paper's cover…) */
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    market: z.boolean().default(false),
    meeting: z.number().optional(),
    partner: reference('partners').optional(),
    reels: z.array(reel).default([]),
    url: z.url().optional(),
    urlLabel: z.string().optional(),
    /** a Spotify episode id: the page plays the episode inside it (video when it has one) */
    spotify: z.string().regex(/^[A-Za-z0-9]{22}$/, 'a Spotify episode id').optional(),
    duration: z.string().optional(),
    featured: z.boolean().default(false),
    note: z.string().optional(),
  }),
});

const albums = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/albums' }),
  schema: z.object({
    title: z.string(),
    date,
    published: z.boolean(),
    order: z.number().default(0),
    meeting: z.number().optional(),
    place: z.string().optional(),
    cover: z.string(),
    photos: z.array(photo).min(1),
  }),
});

export const collections = { meetings, people, partners, library, albums };
