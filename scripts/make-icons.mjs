// Renders public/icons/icon.svg to the PNG sizes the PWA manifest and iOS need.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const svg = readFileSync(new URL("../public/icons/icon.svg", import.meta.url), "utf8");
const b64 = Buffer.from(svg).toString("base64");
const browser = await chromium.launch();
const page = await browser.newPage();
const jobs = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["apple-touch-icon.png", 180, true],
  ["maskable-512.png", 512, true],
];
for (const [name, size, fullBleed] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  // Full-bleed versions sit inside the safe zone on a solid square (iOS and maskable icons crop corners).
  const inner = fullBleed ? Math.round(size * 0.8) : size;
  await page.setContent(
    `<body style="margin:0;background:${fullBleed ? "#2563eb" : "transparent"};display:grid;place-items:center;width:${size}px;height:${size}px">
     <img src="data:image/svg+xml;base64,${b64}" width="${inner}" height="${inner}"></body>`,
  );
  await page.screenshot({ path: new URL(`../public/icons/${name}`, import.meta.url).pathname, omitBackground: !fullBleed });
}
await browser.close();
