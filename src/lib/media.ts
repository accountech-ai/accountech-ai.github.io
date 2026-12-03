/** Photos (optimised by Astro at build) and reels (pre-encoded by scripts/add-video.mjs). */
import type { ImageMetadata } from 'astro';
import manifest from '../data/media.json';
import { url } from './site';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/**/*.{jpg,jpeg,png,webp}', { eager: true });

/** A photo by its path under src/assets/, e.g. "photos/m05/ran-hall.jpg". The build fails if it is missing. */
export function img(path: string): ImageMetadata {
  const hit = files['../assets/' + path];
  if (!hit) throw new Error(`[content] missing image: src/assets/${path}`);
  return hit.default;
}

export interface Video {
  id: string;
  src: string;
  poster: string;
  preview: string | null;
  w: number;
  h: number;
  duration: number;
  portrait: boolean;
}

type Entry = { w: number; h: number; duration: number; bytes: number; preview: boolean };

/** A reel by its id, or null when it has not been encoded yet. */
export function video(id: string): Video | null {
  const m = (manifest as Record<string, Entry>)[id];
  if (!m) return null;
  return {
    id,
    src: url(`media/${id}.mp4`),
    poster: url(`media/${id}.jpg`),
    preview: m.preview ? url(`media/${id}-preview.mp4`) : null,
    w: m.w,
    h: m.h,
    duration: m.duration,
    portrait: m.h >= m.w,
  };
}

/* ───────── partner logos (white on transparent, in public/logos/) ───────── */

const LOGOS: Record<string, [number, number]> = {
  'aifinance-white.png': [760, 210],
  'arison-lead-full-white.svg': [733, 157],
  'arison-school-white.png': [1000, 1000],
  'ey-white.png': [1005, 1028],
  'habait.png': [420, 164],
  'inbalance-white-tag.svg': [1856, 514],
  'leumi.png': [240, 237],
  'reichman-he-white.svg': [287, 184],
};

/** A logo at a display height, with its true width (no layout shift). */
export function logo(file: string, h: number) {
  const d = LOGOS[file];
  if (!d) throw new Error(`[content] unknown logo: public/logos/${file} (add its size to LOGOS in src/lib/media.ts)`);
  return { src: url(`logos/${file}`), w: Math.round((h * d[0]) / d[1]), h };
}
