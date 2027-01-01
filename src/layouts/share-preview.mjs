import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export function preview(art, channel, site) {
  const file = `assets/${art}-${channel}.png`;
  const hash = createHash('sha256').update(readFileSync('public/' + file)).digest('hex').slice(0, 12);
  return new URL(`/${file}?v=${hash}`, site).href;
}
