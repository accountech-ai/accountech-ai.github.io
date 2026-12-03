/** Site settings (links, ticker extras, approved numbers). Edited by hand or, later, from /admin. */
import { z } from 'astro/zod';
import raw from '../data/settings.json';

/**
 * One cut of the home hero: a still under src/assets/ and, optionally, a silent loop
 * (an id in media.json). With a loop, the still is the loop's first frame, so the
 * video fades in over it without a jump.
 */
const heroCut = z.object({ photo: z.string(), video: z.string().nullable() });

const Settings = z.object({
  links: z.object({
    instagram: z.url(),
    linkedin: z.url(),
    spotify: z.url().nullable(),
    community: z.url().nullable(),
  }),
  email: z.email().nullable(),
  adminEnabled: z.boolean(),
  /** the home hero: the wide cut on landscape screens, the tall one on portrait screens (phones) */
  hero: z.object({ wide: heroCut, tall: heroCut.nullable() }),
  ticker: z.array(z.object({ text: z.string(), href: z.string().optional(), published: z.boolean() })),
  numbers: z.array(z.object({ value: z.string(), label: z.string(), published: z.boolean(), note: z.string().optional() })),
});

export const settings = Settings.parse(raw);
