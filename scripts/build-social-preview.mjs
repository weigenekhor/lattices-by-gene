import fs from 'node:fs/promises';
import sharp from 'sharp';

const mark = await fs.readFile('assets/brand/lattices-symbol-metal.svg');
const symbol = `data:image/svg+xml;base64,${mark.toString('base64')}`;
const heroImage = await sharp('assets/hero/tenebrismo-1229.webp').resize({width:810}).png().toBuffer();
const hero = `data:image/png;base64,${heroImage.toString('base64')}`;
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>
  <clipPath id="hero-window"><rect x="195" y="73" width="810" height="540" rx="10"/></clipPath>
</defs>
<rect width="1200" height="630" fill="#101113"/>
<image href="${symbol}" x="193" y="20" width="44" height="44"/>
<g font-family="Segoe UI, Arial, sans-serif">
  <text x="244" y="55" font-size="45" font-weight="600" letter-spacing="1.5" fill="#efede8">LATTICES</text>
  <text x="1005" y="52" text-anchor="end" font-size="23" font-weight="500" fill="#c5b79e">LatticesByGene.com</text>
</g>
<image href="${hero}" x="195" y="73" width="810" height="540" clip-path="url(#hero-window)"/>
<rect x="194.5" y="72.5" width="811" height="541" rx="10.5" fill="none" stroke="#414548"/>
</svg>`;
await sharp(Buffer.from(artwork)).png().toFile('assets/social-preview.png');
console.log('Rendered the Lattices share image with the homepage hero.');
