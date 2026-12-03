/** robots.txt: the live site invites crawlers; a preview or drafts build asks them to stay out. */
import type { APIRoute } from 'astro';
import { NOINDEX, url } from '../lib/site';

export const GET: APIRoute = ({ site }) => {
  const body = NOINDEX
    ? 'User-agent: *\nDisallow: /\n'
    : [
        'User-agent: *',
        'Allow: /',
        // utility pages shown on a projector or sent in a message, not for search
        `Disallow: ${url('checkin/')}`,
        `Disallow: ${url('rsvp/')}`,
        '',
        `Sitemap: ${new URL(url('sitemap-index.xml'), site).href}`,
        '',
      ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
