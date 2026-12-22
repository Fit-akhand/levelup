// Draws every app icon and launch screen from the logo (same shapes as src/components/Logo.tsx).
// Run after changing the logo: node scripts/make-icons.mjs
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const INK = "#141311";
const PAPER = "#f4f1ea";
const NIGHT = "#0e0e0c";
const ORANGE = "#f45b2c";

// The bars and dot, centred in a 32x32 box. scale 1 = same size as in the header logo.
const mark = (bars, scale) => `<g transform="translate(16 16) scale(${scale}) translate(-16 -13.25)">
  <path d="M7 22h5v-4H7v4Zm6.5 0h5v-8.5h-5V22Zm6.5 0h5V9h-5v13Z" fill="${bars}"/>
  <circle cx="22.5" cy="6.5" r="2" fill="${ORANGE}"/></g>`;
const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 32 32">${body}</svg>`);
const tile = ({ radius = 7, scale = 1, back = INK, bars = PAPER } = {}) =>
  svg(`<rect width="32" height="32" rx="${radius}" fill="${back}"/>${mark(bars, scale)}`);
const png = (source, size) => sharp(source).resize(size).png();

// ───────────── Website ─────────────
await png(tile(), 192).toFile("public/icon-192.png");
await png(tile(), 512).toFile("public/icon-512.png");
await png(tile({ radius: 0, scale: 0.9 }), 512).toFile("public/icon-maskable-512.png"); // Android crops this into a circle or square
await png(tile({ radius: 0 }), 180).flatten({ background: INK }).toFile("src/app/apple-icon.png");

// favicon.ico is a small list of PNGs: a header, one 16-byte entry per picture, then the pictures.
const sizes = [16, 32, 48];
const pictures = await Promise.all(sizes.map((s) => png(tile({ scale: 1.15 }), s).ensureAlpha().toBuffer()));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2); // type: icon
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(s, at);
  head.writeUInt8(s, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(pictures[i].length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += pictures[i].length;
});
await writeFile("src/app/favicon.ico", Buffer.concat([head, ...pictures]));

// ───────────── Android ─────────────
// Android 12+ builds the launch screen itself from this icon and the colours in values/ and values-night/.
const res = "android/app/src/main/res";
for (const [density, size] of [["mdpi", 48], ["hdpi", 72], ["xhdpi", 96], ["xxhdpi", 144], ["xxxhdpi", 192]]) {
  const dir = `${res}/mipmap-${density}`;
  await png(tile(), size).toFile(`${dir}/ic_launcher.png`);
  await png(tile({ radius: 16, scale: 0.9 }), size).toFile(`${dir}/ic_launcher_round.png`);
  // The foreground sits on the ink background and Android crops its edges, so the mark is smaller.
  await png(svg(mark(PAPER, 0.7)), size * 2.25).toFile(`${dir}/ic_launcher_foreground.png`);
}

// ───────────── iPhone ─────────────
const assets = "ios/App/App/Assets.xcassets";
// Apple does not accept transparent icons, hence flatten().
await png(tile({ radius: 0 }), 1024).flatten({ background: INK }).toFile(`${assets}/AppIcon.appiconset/AppIcon-512@2x.png`);

// Launch screen: a small logo on a plain colour (LaunchScreen.storyboard), each with a light and a dark version.
// Unlike one full-screen picture, this fits every screen size and keeps the app small.
const LOGO = 88; // points
const dark = { appearances: [{ appearance: "luminosity", value: "dark" }] };
const info = { author: "xcode", version: 1 };
const saveJson = (file, data) => writeFile(file, JSON.stringify(data, null, 2) + "\n");
const images = [];
for (const [name, look, extra] of [["light", {}, {}], ["dark", { back: PAPER, bars: INK }, dark]]) {
  for (const scale of [1, 2, 3]) {
    const filename = `splash-${name}@${scale}x.png`;
    await png(tile(look), LOGO * scale).toFile(`${assets}/Splash.imageset/${filename}`);
    images.push({ idiom: "universal", scale: `${scale}x`, filename, ...extra });
  }
}
await saveJson(`${assets}/Splash.imageset/Contents.json`, { images, info });

const rgb = (hex) => {
  const [red, green, blue] = [1, 3, 5].map((i) => `0x${hex.slice(i, i + 2).toUpperCase()}`);
  return { "color-space": "srgb", components: { red, green, blue, alpha: "1.000" } };
};
await mkdir(`${assets}/SplashBackground.colorset`, { recursive: true });
await saveJson(`${assets}/SplashBackground.colorset/Contents.json`, {
  colors: [
    { idiom: "universal", color: rgb(PAPER) },
    { idiom: "universal", color: rgb(NIGHT), ...dark },
  ],
  info,
});
