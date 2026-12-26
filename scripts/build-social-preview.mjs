import fs from 'node:fs/promises';
import sharp from 'sharp';

const mark = await fs.readFile('assets/brand/lattices-symbol-diafano.svg');
const symbol = `data:image/svg+xml;base64,${mark.toString('base64')}`;
const windowCapture = await sharp('assets/hero/diafano-1229.webp').resize({width:660}).png().toBuffer();
const desktop = `data:image/png;base64,${windowCapture.toString('base64')}`;
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>
  <clipPath id="desktop"><rect x="482" y="95" width="660" height="440" rx="10"/></clipPath>
</defs>
<rect width="1200" height="630" fill="#f7f8fa"/>
<rect x="482" y="95" width="660" height="440" rx="10" fill="#ebeef0"/>
<image href="${desktop}" x="482" y="95" width="660" height="440" clip-path="url(#desktop)"/>
<rect x="481.5" y="94.5" width="661" height="441" rx="10.5" fill="none" stroke="#b2bec8"/>
<image href="${symbol}" x="54" y="100" width="77" height="77"/>
<g font-family="Segoe UI, Arial, sans-serif">
  <text x="57" y="279" font-size="87" font-weight="600" fill="#202931">LATTICES</text>
  <text x="60" y="333" font-size="29" fill="#475661">Built against inefficiency.</text>
  <text x="60" y="517" font-size="23" font-weight="500" fill="#335a73">LatticesByGene.com</text>
</g></svg>`;
await sharp(Buffer.from(artwork)).png().toFile('assets/social-preview.png');
console.log('Rendered the Lattices share image with the native Home capture.');
