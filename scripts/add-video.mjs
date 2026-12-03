#!/usr/bin/env node
/**
 * Encode a reel for the site.
 *
 *   node scripts/add-video.mjs <source.mp4> <id> [--cover cover.png] [--poster-at 1.2]
 *                              [--preview-at 0.5] [--to 41.5] [--no-preview]
 *
 * Writes, under public/media/:
 *   <id>.mp4          H.264 + AAC, 720 wide (portrait) or 1280 wide (landscape), +faststart
 *   <id>.jpg          poster: the Instagram cover if --cover is given, else a frame
 *   <id>-preview.mp4  5 s, 360 wide, silent - the moving thumbnail on episode cards
 * and records size/duration in src/data/media.json, which the site reads (and
 * the guardrails check: a published reel whose id is missing there fails the build).
 *
 * --to cuts the reel short, e.g. to drop an ending that no longer applies.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'media');
const MANIFEST = path.join(ROOT, 'src', 'data', 'media.json');

const argv = process.argv.slice(2);
const flags = {};
const pos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--no-preview') flags.noPreview = true;
  else if (a.startsWith('--')) flags[a.slice(2)] = argv[++i];
  else pos.push(a);
}
const [src, id] = pos;
if (!src || !id || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error('usage: add-video.mjs <source.mp4> <id: lowercase-with-dashes> [--cover png] [--poster-at s] [--preview-at s] [--to s] [--no-preview]');
  process.exit(2);
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) {
    console.error(r.stderr?.slice(-2000));
    throw new Error(`${cmd} failed`);
  }
  return r.stdout;
}

const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', src]));
const v = probe.streams.find((s) => s.codec_type === 'video');
const hasAudio = probe.streams.some((s) => s.codec_type === 'audio');
let duration = parseFloat(probe.format.duration);
if (flags.to) duration = Math.min(duration, parseFloat(flags.to));
const portrait = v.height >= v.width;
const scale = portrait ? 'scale=720:-2:flags=lanczos' : 'scale=1280:-2:flags=lanczos';

fs.mkdirSync(OUT, { recursive: true });
const mp4 = path.join(OUT, `${id}.mp4`);
const jpg = path.join(OUT, `${id}.jpg`);
const prev = path.join(OUT, `${id}-preview.mp4`);

// the reel
run('ffmpeg', [
  '-y', '-v', 'error', '-i', src,
  ...(flags.to ? ['-to', String(flags.to)] : []),
  '-map', '0:v:0', ...(hasAudio ? ['-map', '0:a:0'] : []),
  '-vf', `${scale},format=yuv420p`,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-maxrate', '1800k', '-bufsize', '3600k',
  '-profile:v', 'high', '-level', '4.0',
  ...(hasAudio ? ['-c:a', 'aac', '-b:a', '96k', '-ac', '2', '-ar', '44100'] : ['-an']),
  '-movflags', '+faststart', mp4,
]);

// the poster
if (flags.cover) {
  run('ffmpeg', ['-y', '-v', 'error', '-i', flags.cover, '-vf', scale, '-q:v', '4', jpg]);
} else {
  run('ffmpeg', ['-y', '-v', 'error', '-ss', String(flags['poster-at'] ?? 0.8), '-i', src, '-frames:v', '1', '-vf', scale, '-q:v', '4', jpg]);
}

// the moving thumbnail
let previewBytes = 0;
if (!flags.noPreview) {
  const at = parseFloat(flags['preview-at'] ?? 0.5);
  run('ffmpeg', [
    '-y', '-v', 'error', '-ss', String(at), '-t', '5', '-i', src, '-an',
    '-vf', `${portrait ? 'scale=360:-2' : 'scale=640:-2'}:flags=lanczos,fps=24,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-profile:v', 'high', '-movflags', '+faststart', prev,
  ]);
  previewBytes = fs.statSync(prev).size;
} else if (fs.existsSync(prev)) {
  fs.rmSync(prev);
}

const outProbe = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', mp4]));
const { width: w, height: h } = outProbe.streams[0];

const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};
manifest[id] = {
  w, h,
  duration: Math.round(duration * 10) / 10,
  bytes: fs.statSync(mp4).size,
  preview: !flags.noPreview,
  previewBytes,
  source: path.basename(src),
};
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
fs.writeFileSync(MANIFEST, JSON.stringify(sorted, null, 2) + '\n');

console.log(`${id}: ${w}x${h} ${manifest[id].duration}s ${(manifest[id].bytes / 1e6).toFixed(1)} MB` + (previewBytes ? ` + preview ${(previewBytes / 1e3).toFixed(0)} KB` : ''));
