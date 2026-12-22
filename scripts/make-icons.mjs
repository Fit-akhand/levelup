// Draws the app icons from the logo. Run once after changing the logo: node scripts/make-icons.mjs
import sharp from "sharp";

const svg = (radius, scale) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="${radius}" fill="#10b981"/>
  <g transform="translate(16 16) scale(${scale}) translate(-16 -16)">
    <path d="m9 15 7-6 7 6M9 22l7-6 7 6" fill="none" stroke="#022c22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </g></svg>`;

const draw = (radius, scale, size, file) => sharp(Buffer.from(svg(radius, scale))).resize(size).png().toFile(file);
await draw(9, 1, 192, "public/icon-192.png");
await draw(9, 1, 512, "public/icon-512.png");
await draw(0, 0.85, 512, "public/icon-maskable-512.png"); // Android crops this into a circle or square
await draw(0, 1, 180, "src/app/apple-icon.png");
