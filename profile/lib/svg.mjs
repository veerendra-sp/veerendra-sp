import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const fontRegularPath = path.join(
  rootDir,
  "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2"
);
const fontBoldPath = path.join(
  rootDir,
  "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2"
);

const fontRegularBuf = fs.readFileSync(fontRegularPath);
const fontBoldBuf = fs.readFileSync(fontBoldPath);

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function buildFontCss(chars) {
  const uniqueChars = [...new Set([" ", ...chars])].join("");
  const [subRegular, subBold] = await Promise.all([
    subsetFont(fontRegularBuf, uniqueChars, { targetFormat: "woff2" }),
    subsetFont(fontBoldBuf, uniqueChars, { targetFormat: "woff2" }),
  ]);

  return `
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 400;
      src: url(data:font/woff2;base64,${subRegular.toString("base64")}) format('woff2');
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 700;
      src: url(data:font/woff2;base64,${subBold.toString("base64")}) format('woff2');
    }
  `;
}

export function cardHeader({
  x = 32,
  y = 32,
  width = 1280,
  title,
  cmd,
  palette,
  badge = "",
}) {
  const badgeSvg = badge
    ? `<g transform="translate(${width - 32}, ${y - 2})">
         <rect x="-106" y="-14" width="106" height="22" rx="6" fill="${palette.tile}" stroke="${palette.border}" stroke-width="1"/>
         <text x="-53" y="1" text-anchor="middle" font-size="11" font-weight="400" fill="${palette.secondary}">${esc(badge)}</text>
       </g>`
    : "";

  return `
    <g>
      <rect x="${x}" y="${y - 11}" width="10" height="10" rx="2" fill="${palette.squares[3]}"/>
      <text x="${x + 20}" y="${y - 1}" font-size="14" font-weight="700" fill="${palette.text}">${esc(title)}</text>
      <text x="${x + 28 + title.length * 9}" y="${y - 1}" font-size="13" font-weight="400" fill="${palette.secondary}">${esc(cmd)}</text>
      ${badgeSvg}
    </g>
  `;
}

export async function wrapCard({
  width,
  height,
  palette,
  title,
  fontChars,
  extraCss = "",
  body,
}) {
  const fontCss = await buildFontCss(fontChars);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    ${fontCss}
    svg {
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      shape-rendering: geometricPrecision;
    }
    text {
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    .anim-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqPop 12s ease-in-out infinite both;
    }
    @keyframes sqPop {
      0%, 2% { opacity: 0; transform: scale(0.35); }
      7% { opacity: 1; transform: scale(1.08); }
      10%, 74% { opacity: 1; transform: scale(1); }
      80%, 100% { opacity: 0; transform: scale(0.35); }
    }
    @keyframes fadeSlide {
      0%, 2% { opacity: 0; transform: translateY(6px); }
      8%, 74% { opacity: 1; transform: translateY(0); }
      80%, 100% { opacity: 0; transform: translateY(-4px); }
    }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
      .bg-shimmer, .name-sweep {
        opacity: 0 !important;
      }
    }
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="${palette.card}" stroke="${palette.border}" stroke-width="1"/>
  ${body}
</svg>
`;
}

export function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
