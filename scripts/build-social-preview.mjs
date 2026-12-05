import fs from 'node:fs/promises';
import sharp from 'sharp';

const mark = await fs.readFile('assets/brand/lattices-symbol-metal.svg');
const symbol = `data:image/svg+xml;base64,${mark.toString('base64')}`;
const waferImage = await sharp('assets/native/layouts/pentimento-wafer.webp').resize({width:840}).png().toBuffer();
const wafer = `data:image/png;base64,${waferImage.toString('base64')}`;
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>
  <linearGradient id="wafer-fade">
    <stop offset=".44" stop-color="#101113"/>
    <stop offset=".72" stop-color="#101113" stop-opacity="0"/>
  </linearGradient>
</defs>
<rect width="1200" height="630" fill="#101113"/>
<image href="${wafer}" x="554" y="-109" width="840" height="840"/>
<rect width="1200" height="630" fill="url(#wafer-fade)"/>
<image href="${symbol}" x="766" y="159" width="300" height="300"/>
<g font-family="Segoe UI, Arial, sans-serif">
  <text x="85" y="327" font-size="104" font-weight="600" letter-spacing="2" fill="#efede8">LATTICES</text>
  <text x="91" y="386" font-size="27" font-weight="500" fill="#c5b79e">LatticesByGene.com</text>
</g></svg>`;
await sharp(Buffer.from(artwork)).png().toFile('assets/social-preview.png');
console.log('Rendered the Lattices share image with the silver mark and native wafer artwork.');
