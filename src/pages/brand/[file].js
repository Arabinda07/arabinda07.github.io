import { readFileSync } from 'node:fs';
import { preview } from '../../layouts/share-preview.mjs';

export function getStaticPaths() {
  const files = [
    ['lamp.ico', 'favicon.ico'],
    ['lamp-32.png', 'assets/favicon-32x32.png'],
    ['lamp-96.png', 'assets/favicon-96x96.png'],
    ['lamp-180.png', 'assets/apple-touch-icon.png'],
  ];
  for (const art of ['durgapur', 'launch', 'desk', 'shelf']) {
    for (const channel of ['og', 'x']) {
      files.push([preview(art, channel), `assets/${art}-${channel}.png`]);
    }
  }
  return files.map(([file, source]) => ({ params: { file }, props: { source } }));
}

export function GET({ props }) {
  return new Response(readFileSync('public/' + props.source), {
    headers: { 'Content-Type': props.source.endsWith('.ico') ? 'image/x-icon' : 'image/png' },
  });
}
