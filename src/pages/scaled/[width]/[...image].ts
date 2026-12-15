import type { APIRoute, GetStaticPaths } from 'astro';
import { globSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

// Only these static files get variants. Original URLs stay in the sitemap and img fallbacks.
export const getStaticPaths: GetStaticPaths = () => {
  const groups = [
    { files: ['hero_*.webp', 'demo-guide/**/*.webp'], widths: [720, 1080] },
    { files: ['transcription-guide/*.webp'], widths: [720] },
    { files: ['*-guide/**/*.mobile*.webp'], widths: [600] },
  ];
  return groups.flatMap(({ files, widths }) =>
    globSync(files, { cwd: 'public' }).flatMap(image =>
      widths.map(width => ({
        params: { width: String(width), image },
        props: { file: join('public', image), width },
      }))
    )
  );
};

export const GET: APIRoute = async ({ props: { file, width } }) => {
  const bytes = await sharp(file).resize({ width, withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 }).toBuffer();
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/webp' } });
};
