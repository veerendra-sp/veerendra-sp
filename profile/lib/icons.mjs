import * as simpleIcons from "simple-icons";

const LINE_ICONS = {
  linkedin: `<g fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="4"/>
    <path d="M8 11v5M8 8v.01M12 16v-5M16 16v-3a2 2 0 0 0-4 0"/>
  </g>`,
  portfolio: `<g fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="9"/>
    <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>
  </g>`,
  email: `<g fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="5" width="18" height="14" rx="2.5"/>
    <path d="m4 7 8 6 8-6"/>
  </g>`,
  fallback: `<g fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="4" y="4" width="16" height="16" rx="3"/>
    <path d="m9 9 6 6M15 9l-6 6"/>
  </g>`,
};

function hexLuminance(hex) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function renderIcon(slug, { size = 34, theme = "dark", palette, forceAccent = false }) {
  if (LINE_ICONS[slug]) {
    const color = forceAccent ? palette.squares[3] : palette.text;
    const inner = LINE_ICONS[slug].replace(/COLOR/g, color);
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}">${inner}</svg>`;
  }

  const key = "si" + slug.charAt(0).toUpperCase() + slug.slice(1);
  const icon = simpleIcons[key];
  if (!icon) {
    const color = palette.squares[3];
    const inner = LINE_ICONS.fallback.replace(/COLOR/g, color);
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}">${inner}</svg>`;
  }

  let fill = `#${icon.hex}`;
  const lum = hexLuminance(icon.hex);
  if (theme === "dark" && lum < 0.2) {
    fill = palette.text;
  } else if (theme === "light" && lum > 0.85) {
    fill = palette.text;
  }
  if (forceAccent) {
    fill = palette.squares[3];
  }

  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="${icon.path}" fill="${fill}"/></svg>`;
}
