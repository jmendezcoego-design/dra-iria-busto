import type { APIRoute } from 'astro';
import general from '../content/ajustes/general.json';
export const GET: APIRoute = ({ site }) => new Response(general.sitio_publico
  ? `User-agent: *\nDisallow: /admin/\n\nSitemap: ${new URL('/sitemap-index.xml', site)}\n`
  : 'User-agent: *\nDisallow: /\n');
