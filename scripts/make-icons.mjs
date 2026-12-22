// Draws the app icons from the logo. Run once after changing the logo: node scripts/make-icons.mjs
import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import sharp from "sharp";

const svg = (radius, scale) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="${radius}" fill="#10b981"/>
  <g transform="translate(16 16) scale(${scale}) translate(-16 -16)">
    <path d="m9 15 7-6 7 6M9 22l7-6 7 6" fill="none" stroke="#022c22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </g></svg>`;

const mark = (scale) => svg(0, scale).replace(/<rect[^>]*>/, ""); // just the arrows, see-through behind

const draw = (radius, scale, size, file) => sharp(Buffer.from(svg(radius, scale))).resize(size).png().toFile(file);
await draw(9, 1, 192, "public/icon-192.png");
await draw(9, 1, 512, "public/icon-512.png");
await draw(0, 0.85, 512, "public/icon-maskable-512.png"); // Android crops this into a circle or square
await draw(0, 1, 180, "src/app/apple-icon.png");

// ───────────── Android and iPhone apps ─────────────
const res = "android/app/src/main/res";
for (const [density, size] of [["mdpi", 48], ["hdpi", 72], ["xhdpi", 96], ["xxhdpi", 144], ["xxxhdpi", 192]]) {
  await draw(9, 1, size, `${res}/mipmap-${density}/ic_launcher.png`);
  await draw(16, 0.85, size, `${res}/mipmap-${density}/ic_launcher_round.png`);
  // The foreground sits on a green background and Android crops its edges, so the mark is smaller.
  await sharp(Buffer.from(mark(0.62))).resize(size * 2.25).png().toFile(`${res}/mipmap-${density}/ic_launcher_foreground.png`);
}
// Apple does not accept transparent icons, hence flatten().
await sharp(Buffer.from(svg(0, 1))).resize(1024).flatten({ background: "#10b981" }).png().toFile("ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png");

// Splash screens: the logo in the middle of the app's dark background, at each size already present.
const logo = (size) => sharp(Buffer.from(svg(9, 1))).resize(size).png().toBuffer();
const splashes = [
  ...(await readdir(res)).filter((d) => d.startsWith("drawable")).map((d) => `${res}/${d}/splash.png`),
  ...["", "-1", "-2"].map((n) => `ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732${n}.png`),
];
for (const file of splashes.filter(existsSync)) {
  const { width, height } = await sharp(file).metadata();
  const image = await sharp({ create: { width, height, channels: 3, background: "#0a0f0d" } })
    .composite([{ input: await logo(Math.round(Math.min(width, height) * (file.startsWith("ios") ? 0.12 : 0.25))) }])
    .png()
    .toBuffer();
  await sharp(image).toFile(file);
}
