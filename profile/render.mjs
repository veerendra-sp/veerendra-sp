import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderIcon } from "./lib/icons.mjs";
import { textToBitmap } from "./lib/pixelfont.mjs";
import { buildPortraitGrid } from "./lib/portrait.mjs";
import { buildSampleData } from "./lib/sample.mjs";
import { cardHeader, esc, wrapCard, wrapText } from "./lib/svg.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const configPath = path.join(__dirname, "config.json");
const dataPath = path.join(__dirname, "data", "github.json");
const cardsDir = path.join(__dirname, "cards");

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const ghData = fs.existsSync(dataPath)
  ? { isSample: false, ...JSON.parse(fs.readFileSync(dataPath, "utf8")) }
  : buildSampleData(config);

const avatarFullPath = path.join(rootDir, config.avatar);
const portraitGrid = await buildPortraitGrid(avatarFullPath, 40);

function shortHash(text) {
  return crypto.createHash("sha256").update(text).digest("hex").slice(0, 7);
}

function computeStreaks(days) {
  let longest = { len: 0, start: null, end: null };
  let curLen = 0;
  let curStart = null;

  for (const d of days) {
    if (d.contributionCount > 0) {
      if (curLen === 0) curStart = d.date;
      curLen++;
      if (curLen >= longest.len) {
        longest = { len: curLen, start: curStart, end: d.date };
      }
    } else {
      curLen = 0;
      curStart = null;
    }
  }

  let current = { len: 0, start: null, end: null };
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) {
    idx--;
  }
  while (idx >= 0 && days[idx].contributionCount > 0) {
    current.end = current.end || days[idx].date;
    current.start = days[idx].date;
    current.len++;
    idx--;
  }

  return { longest, current };
}

function formatDateRange(start, end) {
  if (!start || !end) return "No streak yet";
  const fmt = (iso) => {
    const d = new Date(iso + "T00:00:00Z");
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  };
  return start === end ? fmt(start) : `${fmt(start)} - ${fmt(end)}`;
}

function allocatePercentages(languages) {
  const total = languages.reduce((acc, l) => acc + l.size, 0);
  if (!total) {
    return [{ name: "Code", pct: 100 }];
  }
  const top = languages.slice(0, 5);
  const otherSize = languages.slice(5).reduce((acc, l) => acc + l.size, 0);
  if (otherSize > 0) top.push({ name: "Other", size: otherSize });

  const exact = top.map((l) => ({
    name: l.name,
    raw: (l.size / total) * 100,
    pct: Math.floor((l.size / total) * 100),
  }));
  let remainder = 100 - exact.reduce((a, b) => a + b.pct, 0);
  const byFrac = [...exact].sort((a, b) => (b.raw % 1) - (a.raw % 1));
  for (let i = 0; i < remainder; i++) {
    byFrac[i % byFrac.length].pct++;
  }
  return exact.filter((x) => x.pct > 0);
}

async function renderHeaderCard(theme, palette) {
  const width = 1280;
  const height = 420;

  // Left 40x40 portrait
  const pSize = 40;
  const pPitch = 9;
  const pSquare = 7.2;
  const px0 = 36;
  const py0 = 30;
  let portraitRects = "";

  for (let r = 0; r < pSize; r++) {
    for (let c = 0; c < pSize; c++) {
      const lvl = portraitGrid[r][c];
      const x = (px0 + c * pPitch).toFixed(1);
      const y = (py0 + r * pPitch).toFixed(1);
      const color =
        lvl === 0
          ? palette.portrait[0]
          : theme === "dark"
          ? palette.portrait[lvl]
          : palette.portrait[7 - lvl];

      if (lvl === 0) {
        portraitRects += `<rect x="${x}" y="${y}" width="${pSquare}" height="${pSquare}" rx="1.6" fill="${color}"/>`;
      } else {
        const delay = ((r + c) * 0.016).toFixed(3);
        portraitRects += `<rect class="anim-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${pSquare}" height="${pSquare}" rx="1.6" fill="${color}"/>`;
      }
    }
  }

  // Right 5x7 pixel font name on contribution grid
  const bitmap = textToBitmap(config.shortName);
  const bRows = bitmap.length; // 7
  const bCols = bitmap[0].length;
  const gridCols = Math.max(27, bCols + 8);
  const gridRows = 9;
  const padLeft = Math.floor((gridCols - bCols) / 2);
  const padTop = 1;

  const gx0 = 432;
  const gy0 = 34;
  const availW = width - gx0 - 36;
  const cellPitch = Math.min(27, Math.floor(availW / gridCols));
  const cellSize = cellPitch - 5;
  const gridOffsetX = gx0 + Math.floor((availW - gridCols * cellPitch) / 2);

  let nameGridRects = "";
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const x = gridOffsetX + c * cellPitch;
      const y = gy0 + r * cellPitch;
      const br = r - padTop;
      const bc = c - padLeft;
      const isLetter =
        br >= 0 && br < bRows && bc >= 0 && bc < bCols && bitmap[br][bc];

      // Base empty contribution square
      nameGridRects += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="4" fill="${palette.squares[0]}"/>`;

      const h = ((r * 37 + c * 53 + 11) * 2654435761) >>> 0;
      const randLevel = 1 + (h % 2);
      if (!isLetter && h % 11 < 4) {
        const sDelay = ((h % 9) * 0.03).toFixed(2);
        nameGridRects += `<rect class="bg-shimmer" opacity="0" style="animation-delay:${sDelay}s" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="4" fill="${palette.squares[randLevel]}"/>`;
      }

      if (isLetter) {
        const lDelay = (c * 0.045).toFixed(3);
        const sweepDelay = (1.1 + c * 0.035).toFixed(3);
        nameGridRects += `<rect class="name-sq" style="animation-delay:${lDelay}s" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="4" fill="${palette.squares[3]}"/>`;
        nameGridRects += `<rect class="name-sweep" opacity="0" style="animation-delay:${sweepDelay}s" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="4" fill="${palette.squares[4]}"/>`;
      }
    }
  }

  const textX = gridOffsetX;
  const roleY = gy0 + gridRows * cellPitch + 44;
  const locY = roleY + 34;

  const extraCss = `
    .bg-shimmer {
      animation: bgShimmer 12s ease-in-out infinite both;
    }
    @keyframes bgShimmer {
      0% { opacity: 0.85; }
      14% { opacity: 0.85; }
      22%, 82% { opacity: 0; }
      92%, 100% { opacity: 0.85; }
    }
    .name-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: nameBuild 12s ease-in-out infinite both;
    }
    @keyframes nameBuild {
      0%, 8% { opacity: 0; transform: scale(0.45); }
      16% { opacity: 1; transform: scale(1.08); }
      20%, 76% { opacity: 1; transform: scale(1); }
      82%, 100% { opacity: 0; transform: scale(0.45); }
    }
    .name-sweep {
      animation: nameSweep 12s ease-in-out infinite both;
      pointer-events: none;
    }
    @keyframes nameSweep {
      0%, 14% { opacity: 0; }
      22% { opacity: 0.65; }
      32%, 100% { opacity: 0; }
    }
  `;

  const body = `
    ${portraitRects}
    ${nameGridRects}
    <text x="${textX}" y="${roleY}" font-size="21" font-weight="700" fill="${palette.text}">${esc(config.role)}</text>
    <rect x="${textX}" y="${locY - 10}" width="10" height="10" rx="2" fill="${palette.squares[3]}"/>
    <text x="${textX + 18}" y="${locY}" font-size="14" font-weight="400" fill="${palette.secondary}">${esc(config.location)}</text>
  `;

  return wrapCard({
    width,
    height,
    palette,
    title: `${config.shortName} - Profile Header`,
    fontChars: config.role + config.location,
    extraCss,
    body,
  });
}

async function renderAboutCard(theme, palette) {
  const width = 1280;
  const commits = config.about;
  const rowH = 40;
  const startY = 78;
  const height = startY + commits.length * rowH + 18;
  const lineEnd = startY + (commits.length - 1) * rowH;
  const lineLen = lineEnd - startY;

  let rowsSvg = "";
  let chars = "about git log --graph (HEAD -> main)";

  commits.forEach((item, idx) => {
    const y = startY + idx * rowH;
    const hash = shortHash(item.message + item.date);
    const delay = (idx * 0.16).toFixed(2);
    const isHead = idx === 0;
    const headTag = isHead ? `(HEAD -> main) ` : "";
    const msgX = isHead ? 156 + headTag.length * 8.4 : 156;

    chars += hash + item.message + item.date;

    rowsSvg += `
      <g class="commit-row" style="animation-delay:${delay}s">
        <circle cx="52" cy="${y - 4}" r="6" fill="${isHead ? palette.squares[3] : palette.card}" stroke="${palette.squares[3]}" stroke-width="2.5"/>
        <text x="76" y="${y}" font-size="13.5" font-weight="400" fill="${palette.squares[4]}">${hash}</text>
        ${
          isHead
            ? `<text x="150" y="${y}" font-size="13.5" font-weight="700" fill="${palette.squares[3]}">${esc(headTag)}</text>`
            : ""
        }
        <text x="${isHead ? 280 : 150}" y="${y}" font-size="14" font-weight="400" fill="${palette.text}">${esc(item.message)}</text>
        <text x="${width - 36}" y="${y}" text-anchor="end" font-size="13" font-weight="400" fill="${palette.secondary}">${esc(item.date)}</text>
      </g>
    `;
  });

  const extraCss = `
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawLine 12s ease-in-out infinite both;
    }
    @keyframes drawLine {
      0%, 2% { stroke-dashoffset: ${lineLen}; opacity: 0.2; }
      18%, 74% { stroke-dashoffset: 0; opacity: 1; }
      82%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0.2; }
    }
    .commit-row {
      animation: fadeSlide 12s ease-in-out infinite both;
    }
  `;

  const body = `
    ${cardHeader({ width, title: "about", cmd: "git log --graph", palette })}
    <line class="branch-line" x1="52" y1="${startY - 4}" x2="52" y2="${lineEnd - 4}" stroke="${palette.squares[2]}" stroke-width="2.2" stroke-linecap="round"/>
    ${rowsSvg}
  `;

  return wrapCard({
    width,
    height,
    palette,
    title: "About - git log",
    fontChars: chars,
    extraCss,
    body,
  });
}

async function renderStackCard(theme, palette) {
  const width = 1280;
  const cols = 8;
  const items = config.stack.slice(0, 16);
  const rows = Math.ceil(items.length / cols);
  const padX = 32;
  const gap = 16;
  const tileW = Math.floor((width - padX * 2 - gap * (cols - 1)) / cols); // 138
  const tileH = 110;
  const startY = 64;
  const height = startY + rows * tileH + (rows - 1) * gap + 28;

  let tilesSvg = "";
  let chars = `stack ls ~/stack | wc -l ${items.length}`;

  items.forEach((tool, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = padX + c * (tileW + gap);
    const y = startY + r * (tileH + gap);
    const delay = (idx * 0.065).toFixed(3);
    const iconSvg = renderIcon(tool.slug, { size: 36, theme, palette });
    chars += tool.name;

    tilesSvg += `
      <g class="stack-tile" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${palette.tile}" stroke="${palette.border}" stroke-width="1"/>
        <g transform="translate(${x + Math.floor((tileW - 36) / 2)}, ${y + 22})">${iconSvg}</g>
        <text x="${x + tileW / 2}" y="${y + 84}" text-anchor="middle" font-size="12" font-weight="700" fill="${palette.text}">${esc(tool.name)}</text>
      </g>
    `;
  });

  const extraCss = `
    .stack-tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: tileFlip 12s ease-in-out infinite both;
    }
    @keyframes tileFlip {
      0%, 2% { opacity: 0; transform: scaleX(0.15) scaleY(0.85); }
      8% { opacity: 1; transform: scaleX(1.04) scaleY(1.02); }
      11%, 74% { opacity: 1; transform: scaleX(1) scaleY(1); }
      80%, 100% { opacity: 0; transform: scaleX(0.15) scaleY(0.85); }
    }
  `;

  const body = `
    ${cardHeader({
      width,
      title: "stack",
      cmd: `ls ~/stack | wc -l ${items.length}`,
      palette,
    })}
    ${tilesSvg}
  `;

  return wrapCard({
    width,
    height,
    palette,
    title: "Tech Stack",
    fontChars: chars,
    extraCss,
    body,
  });
}

async function renderStatsCard(theme, palette) {
  const width = 630;
  const height = 350;
  const stats = [
    { label: "Commits", value: ghData.stats.commits },
    { label: "PRs", value: ghData.stats.prs },
    { label: "Issues", value: ghData.stats.issues },
    { label: "Stars", value: ghData.stats.stars },
    { label: "Repos", value: ghData.stats.repos },
  ];

  const maxBlocks = 10;
  const logs = stats.map((s) => Math.log10(Math.max(0, s.value) + 1));
  const maxLog = Math.max(1, ...logs);

  const areaX = 48;
  const colW = (width - areaX * 2) / stats.length;
  const baseLineY = 290;
  const blockW = 46;
  const blockH = 16;
  const blockGap = 4;
  const stepY = blockH + blockGap;

  let towersSvg = "";
  let chars = "stats gh stats --log Sample data";

  stats.forEach((s, i) => {
    const cx = areaX + i * colW + colW / 2;
    const blocks =
      s.value <= 0
        ? 1
        : Math.min(maxBlocks, Math.max(2, Math.round((logs[i] / maxLog) * maxBlocks)));

    chars += s.label + String(s.value);

    for (let b = 0; b < blocks; b++) {
      const bx = cx - blockW / 2;
      const by = baseLineY - (b + 1) * stepY;
      const delay = (i * 0.14 + b * 0.055).toFixed(3);
      const shadeIdx = Math.min(
        4,
        1 + Math.floor((b / Math.max(1, maxBlocks - 1)) * 3.8)
      );
      const fill = s.value === 0 ? palette.squares[0] : palette.squares[shadeIdx];

      towersSvg += `<rect class="drop-block" style="animation-delay:${delay}s" x="${bx.toFixed(
        1
      )}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${fill}"/>`;
    }

    const numY = baseLineY - blocks * stepY - 12;
    const numDelay = (i * 0.14 + blocks * 0.055 + 0.06).toFixed(3);
    towersSvg += `
      <text class="drop-num" style="animation-delay:${numDelay}s" x="${cx.toFixed(
        1
      )}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" fill="${palette.text}">${s.value}</text>
      <text x="${cx.toFixed(1)}" y="${baseLineY + 22}" text-anchor="middle" font-size="12.5" font-weight="400" fill="${palette.secondary}">${s.label}</text>
    `;
  });

  const extraCss = `
    .drop-block {
      animation: blockDrop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes blockDrop {
      0%, 2% { opacity: 0; transform: translateY(-28px); }
      8%, 74% { opacity: 1; transform: translateY(0); }
      80%, 100% { opacity: 0; transform: translateY(10px); }
    }
    .drop-num {
      animation: fadeSlide 12s ease-in-out infinite both;
    }
  `;

  const body = `
    ${cardHeader({
      width,
      title: "stats",
      cmd: "gh stats --log",
      palette,
      badge: ghData.isSample ? "Sample data" : "",
    })}
    <line x1="36" y1="${baseLineY}" x2="${width - 36}" y2="${baseLineY}" stroke="${palette.border}" stroke-width="1"/>
    ${towersSvg}
  `;

  return wrapCard({
    width,
    height,
    palette,
    title: "GitHub Stats",
    fontChars: chars,
    extraCss,
    body,
  });
}

async function renderLanguagesCard(theme, palette) {
  const width = 630;
  const height = 350;
  const langs = allocatePercentages(ghData.languages);

  const langPalette =
    theme === "dark"
      ? ["#257AFD", "#58B4FF", "#00D4FF", "#7B61FF", "#184F9E", "#122D52"]
      : ["#1D72F3", "#0A43B5", "#0284C7", "#4F46E5", "#58A6FF", "#93C5FD"];

  const squares = [];
  langs.forEach((l, i) => {
    const color = langPalette[i % langPalette.length];
    for (let k = 0; k < l.pct; k++) {
      squares.push(color);
    }
  });
  while (squares.length < 100) squares.push(palette.squares[0]);

  const gx = 42;
  const gy = 78;
  const pitch = 23;
  const sqSize = 19;
  let gridSvg = "";

  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gx + c * pitch;
    const y = gy + r * pitch;
    const delay = (i * 0.016).toFixed(3);
    gridSvg += `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3.5" fill="${palette.squares[0]}"/>`;
    gridSvg += `<rect class="anim-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3.5" fill="${squares[i]}"/>`;
  }

  let legendSvg = "";
  let chars = "languages 10x10 1% / sq Sample data";
  const lx = 314;
  const ly0 = 96;
  const lStep = 40;

  langs.forEach((l, i) => {
    const y = ly0 + i * lStep;
    const color = langPalette[i % langPalette.length];
    const delay = (0.2 + i * 0.14).toFixed(2);
    chars += l.name + String(l.pct) + "%";
    legendSvg += `
      <g class="legend-row" style="animation-delay:${delay}s">
        <rect x="${lx}" y="${y - 12}" width="14" height="14" rx="3" fill="${color}"/>
        <text x="${lx + 24}" y="${y}" font-size="14" font-weight="700" fill="${palette.text}">${esc(l.name)}</text>
        <text x="${width - 42}" y="${y}" text-anchor="end" font-size="14" font-weight="400" fill="${palette.secondary}">${l.pct}%</text>
      </g>
    `;
  });

  const extraCss = `
    .legend-row {
      animation: fadeSlide 12s ease-in-out infinite both;
    }
  `;

  const body = `
    ${cardHeader({
      width,
      title: "languages",
      cmd: "10x10 • 1% / sq",
      palette,
      badge: ghData.isSample ? "Sample data" : "",
    })}
    ${gridSvg}
    ${legendSvg}
  `;

  return wrapCard({
    width,
    height,
    palette,
    title: "Languages Breakdown",
    fontChars: chars,
    extraCss,
    body,
  });
}

async function renderStreakCard(theme, palette) {
  const width = 1280;
  const height = 310;
  const weeks = ghData.calendar.weeks.slice(-53);
  const days = weeks.flatMap((w) => w.contributionDays);
  const { longest, current } = computeStreaks(days);
  const maxCount = Math.max(1, ...days.map((d) => d.contributionCount));

  const gx0 = 36;
  const gy0 = 104;
  const pitch = 16;
  const sqSize = 13;

  // Month labels
  let monthLabels = "";
  let lastMonth = -1;
  let chars =
    "streak 52w contribution graph Total Contributions Current Streak Longest Streak days Sample data";

  weeks.forEach((w, wi) => {
    const firstDay = w.contributionDays[0];
    if (!firstDay) return;
    const m = new Date(firstDay.date + "T00:00:00Z").getUTCMonth();
    if (m !== lastMonth) {
      lastMonth = m;
      const label = new Date(firstDay.date + "T00:00:00Z").toLocaleDateString(
        "en-US",
        { month: "short", timeZone: "UTC" }
      );
      chars += label;
      monthLabels += `<text x="${gx0 + wi * pitch}" y="${gy0 - 12}" font-size="11.5" font-weight="400" fill="${palette.secondary}">${label}</text>`;
    }
  });

  // Track day index within longest streak for sequential highlight
  let streakStep = 0;
  let graphSvg = "";

  weeks.forEach((w, wi) => {
    w.contributionDays.forEach((d, di) => {
      const x = gx0 + wi * pitch;
      const y = gy0 + di * pitch;
      const count = d.contributionCount;
      let lvl = 0;
      if (count > 0) {
        lvl = Math.min(4, Math.max(1, Math.ceil((count / maxCount) * 4)));
      }
      const inLongest =
        longest.start &&
        longest.end &&
        d.date >= longest.start &&
        d.date <= longest.end;

      const baseDelay = (wi * 0.02 + di * 0.015).toFixed(3);
      graphSvg += `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.5" fill="${palette.squares[0]}"/>`;

      if (lvl > 0) {
        graphSvg += `<rect class="anim-sq" style="animation-delay:${baseDelay}s" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.5" fill="${palette.squares[lvl]}"/>`;
      }

      if (inLongest) {
        const sDelay = (1.35 + streakStep * 0.055).toFixed(3);
        streakStep++;
        graphSvg += `<rect class="streak-lit" style="animation-delay:${sDelay}s" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.5" fill="${palette.squares[4]}" stroke="#FFFFFF" stroke-width="1.2"/>`;
      }
    });
  });

  const firstIso = days[0]?.date;
  const lastIso = days[days.length - 1]?.date;
  const totalRange = formatDateRange(firstIso, lastIso);
  const currentRange =
    current.len > 0 ? formatDateRange(current.start, current.end) : "Start coding today";
  const longestRange = formatDateRange(longest.start, longest.end);

  const metrics = [
    {
      title: "Total Contributions",
      value: String(ghData.calendar.totalContributions),
      sub: totalRange,
      accent: false,
    },
    {
      title: "Current Streak",
      value: `${current.len} days`,
      sub: currentRange,
      accent: false,
    },
    {
      title: "Longest Streak",
      value: `${longest.len} days`,
      sub: longestRange,
      accent: true,
    },
  ];

  const statsX = 918;
  const statsW = width - statsX - 36;
  let metricsSvg = "";
  metrics.forEach((m, idx) => {
    const my = 72 + idx * 72;
    chars += m.title + m.value + m.sub;
    metricsSvg += `
      <rect x="${statsX}" y="${my}" width="${statsW}" height="60" rx="10" fill="${palette.tile}" stroke="${m.accent ? palette.squares[3] : palette.border}" stroke-width="${m.accent ? 1.5 : 1}"/>
      <text x="${statsX + 16}" y="${my + 24}" font-size="11.5" font-weight="400" fill="${palette.secondary}">${esc(m.title)}</text>
      <text x="${statsX + 16}" y="${my + 46}" font-size="18" font-weight="700" fill="${m.accent ? palette.squares[4] : palette.text}">${esc(m.value)}</text>
      <text x="${statsX + statsW - 14}" y="${my + 44}" text-anchor="end" font-size="11.5" font-weight="400" fill="${palette.secondary}">${esc(m.sub)}</text>
    `;
  });

  const extraCss = `
    .streak-lit {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakLit 12s ease-in-out infinite both;
    }
    @keyframes streakLit {
      0%, 10% { opacity: 0; transform: scale(0.8); }
      14% { opacity: 1; transform: scale(1.22); }
      18%, 74% { opacity: 1; transform: scale(1); }
      80%, 100% { opacity: 0; transform: scale(0.8); }
    }
  `;

  const body = `
    ${cardHeader({
      width,
      title: "streak",
      cmd: "52w contribution graph",
      palette,
      badge: ghData.isSample ? "Sample data" : "",
    })}
    ${monthLabels}
    ${graphSvg}
    ${metricsSvg}
  `;

  return wrapCard({
    width,
    height,
    palette,
    title: "Contribution Streak",
    fontChars: chars,
    extraCss,
    body,
  });
}

async function renderProjectsHeading(theme, palette) {
  const width = 1280;
  const height = 64;
  let dots = "";
  for (let i = 0; i < 4; i++) {
    dots += `<rect class="anim-sq" style="animation-delay:${(i * 0.12).toFixed(2)}s" x="${
      width - 104 + i * 18
    }" y="26" width="12" height="12" rx="2.5" fill="${palette.squares[i + 1]}"/>`;
  }
  const body = `
    ${cardHeader({
      width,
      y: 38,
      title: "projects",
      cmd: "ls ~/repos | head -4",
      palette,
    })}
    ${dots}
  `;
  return wrapCard({
    width,
    height,
    palette,
    title: "Projects",
    fontChars: "projects ls ~/repos | head -4",
    body,
  });
}

async function renderProjectCard(project, index, theme, palette) {
  const width = 630;
  const height = 210;
  const lines = wrapText(project.description, 52).slice(0, 2);
  let chars = project.name + project.language + lines.join("") + project.tags.join("") + "↗";

  const langColors = {
    Python: "#3572A5",
    JavaScript: "#F1E05A",
    HTML: "#E34C26",
    CSS: "#563D7C",
    Java: "#B07219",
    TypeScript: "#3178C6",
  };
  const langDot = langColors[project.language] || palette.squares[3];

  let decorSquares = "";
  for (let i = 0; i < 4; i++) {
    const delay = (index * 0.12 + i * 0.08).toFixed(2);
    decorSquares += `<rect class="anim-sq" style="animation-delay:${delay}s" x="${
      width - 98 + i * 16
    }" y="28" width="11" height="11" rx="2.5" fill="${palette.squares[i + 1]}"/>`;
  }

  let tagsSvg = "";
  let tx = 165;
  project.tags.slice(0, 3).forEach((tag, ti) => {
    const tw = Math.max(54, tag.length * 8 + 20);
    const delay = (0.2 + ti * 0.1).toFixed(2);
    tagsSvg += `
      <g class="anim-sq" style="animation-delay:${delay}s">
        <rect x="${tx}" y="150" width="${tw}" height="24" rx="6" fill="${palette.tile}" stroke="${palette.border}" stroke-width="1"/>
        <text x="${tx + tw / 2}" y="166" text-anchor="middle" font-size="11.5" font-weight="400" fill="${palette.secondary}">${esc(tag)}</text>
      </g>
    `;
    tx += tw + 10;
  });

  const body = `
    <g class="proj-wrap" style="animation-delay:${(index * 0.12).toFixed(2)}s">
      <rect x="32" y="28" width="12" height="12" rx="2.5" fill="${palette.squares[3]}"/>
      <text x="54" y="39" font-size="16" font-weight="700" fill="${palette.text}">${esc(project.name)}</text>
      ${decorSquares}
      <text x="32" y="84" font-size="13.5" font-weight="400" fill="${palette.secondary}">${esc(lines[0] || "")}</text>
      <text x="32" y="106" font-size="13.5" font-weight="400" fill="${palette.secondary}">${esc(lines[1] || "")}</text>
      <rect x="32" y="156" width="11" height="11" rx="2.5" fill="${langDot}"/>
      <text x="51" y="166" font-size="13" font-weight="700" fill="${palette.text}">${esc(project.language)}</text>
      ${tagsSvg}
    </g>
  `;

  const extraCss = `
    .proj-wrap {
      animation: fadeSlide 12s ease-in-out infinite both;
    }
  `;

  return wrapCard({
    width,
    height,
    palette,
    title: project.name,
    fontChars: chars,
    extraCss,
    body,
  });
}

async function renderLinkCard(link, index, theme, palette) {
  const width = 296;
  const height = 86;
  const iconSvg = renderIcon(link.icon, {
    size: 24,
    theme,
    palette,
    forceAccent: false,
  });
  const chars = link.name + link.label;
  const delay = (index * 0.1).toFixed(2);

  const body = `
    <g class="link-wrap" style="animation-delay:${delay}s">
      <rect x="16" y="19" width="48" height="48" rx="10" fill="${palette.tile}" stroke="${palette.border}" stroke-width="1"/>
      <g transform="translate(28, 31)">${iconSvg}</g>
      <text x="78" y="38" font-size="15" font-weight="700" fill="${palette.text}">${esc(link.name)}</text>
      <text x="78" y="59" font-size="11.5" font-weight="400" fill="${palette.secondary}">${esc(link.label)}</text>
      <rect class="anim-sq" style="animation-delay:${delay}s" x="${width - 26}" y="16" width="8" height="8" rx="2" fill="${palette.squares[3]}"/>
    </g>
  `;

  const extraCss = `
    .link-wrap {
      animation: fadeSlide 12s ease-in-out infinite both;
    }
  `;

  return wrapCard({
    width,
    height,
    palette,
    title: link.name,
    fontChars: chars,
    extraCss,
    body,
  });
}

async function renderFooterCard(theme, palette) {
  const width = 1280;
  const height = 126;
  const cmd = "$ git push origin main";
  const doneText = "Everything up-to-date";
  const barCount = 42;
  const bx0 = 36;
  const by = 68;
  const pitch = 19;
  const sq = 14;

  let barSvg = "";
  for (let i = 0; i < barCount; i++) {
    const x = bx0 + i * pitch;
    const delay = (0.2 + i * 0.035).toFixed(3);
    const shade = 1 + Math.floor((i / barCount) * 3.9);
    barSvg += `<rect x="${x}" y="${by}" width="${sq}" height="${sq}" rx="3" fill="${palette.squares[0]}"/>`;
    barSvg += `<rect class="anim-sq" style="animation-delay:${delay}s" x="${x}" y="${by}" width="${sq}" height="${sq}" rx="3" fill="${palette.squares[shade]}"/>`;
  }

  const doneX = bx0 + barCount * pitch + 18;
  const extraCss = `
    .done-msg {
      animation: doneReveal 12s ease-in-out infinite both;
    }
    @keyframes doneReveal {
      0%, 14% { opacity: 0; transform: translateX(-6px); }
      20%, 74% { opacity: 1; transform: translateX(0); }
      80%, 100% { opacity: 0; transform: translateX(-6px); }
    }
  `;

  const body = `
    <rect x="36" y="28" width="10" height="10" rx="2" fill="${palette.squares[3]}"/>
    <text x="56" y="38" font-size="14" font-weight="700" fill="${palette.text}">${esc(cmd)}</text>
    ${barSvg}
    <text class="done-msg" x="${doneX}" y="${by + 12}" font-size="14" font-weight="700" fill="${palette.squares[4]}">${esc(doneText)}</text>
  `;

  return wrapCard({
    width,
    height,
    palette,
    title: "Footer - git push origin main",
    fontChars: cmd + doneText,
    extraCss,
    body,
  });
}

function buildReadme() {
  const picture = (fileBase, alt, widthAttr) => {
    return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${fileBase}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${fileBase}-light.svg" />
  <img alt="${esc(alt)}" src="profile/cards/${fileBase}-dark.svg" width="${widthAttr}" />
</picture>`;
  };

  const projectPair = (idxA, idxB) => {
    const pA = config.projects[idxA];
    const pB = config.projects[idxB];
    return `<p align="center">
  <a href="${esc(pA.url)}">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="profile/cards/project-${idxA + 1}-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="profile/cards/project-${idxA + 1}-light.svg" />
      <img alt="${esc(pA.name)} project card" src="profile/cards/project-${idxA + 1}-dark.svg" width="49%" />
    </picture>
  </a>
  <a href="${esc(pB.url)}">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="profile/cards/project-${idxB + 1}-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="profile/cards/project-${idxB + 1}-light.svg" />
      <img alt="${esc(pB.name)} project card" src="profile/cards/project-${idxB + 1}-dark.svg" width="49%" />
    </picture>
  </a>
</p>`;
  };

  const linksRow = config.links
    .map(
      (link, idx) => `  <a href="${esc(link.url)}">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="profile/cards/link-${idx + 1}-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="profile/cards/link-${idx + 1}-light.svg" />
      <img alt="${esc(link.name)} link button" src="profile/cards/link-${idx + 1}-dark.svg" width="23%" />
    </picture>
  </a>`
    )
    .join("\n");

  return `<p align="center">
  ${picture("header", `${config.shortName} animated contribution-square profile header`, "100%")}
</p>

<p align="center">
  ${picture("about", "About me git log timeline", "100%")}
</p>

<p align="center">
  ${picture("stack", "Tech stack grid", "100%")}
</p>

<p align="center">
  ${picture("stats", "GitHub stats towers", "49%")}
  ${picture("languages", "Programming languages 10x10 square breakdown", "49%")}
</p>

<p align="center">
  ${picture("streak", "Yearly contribution graph and streak stats", "100%")}
</p>

<p align="center">
  ${picture("projects-heading", "Projects section header", "100%")}
</p>

${projectPair(0, 1)}

${projectPair(2, 3)}

<p align="center">
${linksRow}
</p>

<p align="center">
  ${picture("footer", "git push origin main footer", "100%")}
</p>
`;
}

async function main() {
  fs.mkdirSync(cardsDir, { recursive: true });

  for (const theme of ["light", "dark"]) {
    const palette = config.colors[theme];

    const outputs = [
      ["header", await renderHeaderCard(theme, palette)],
      ["about", await renderAboutCard(theme, palette)],
      ["stack", await renderStackCard(theme, palette)],
      ["stats", await renderStatsCard(theme, palette)],
      ["languages", await renderLanguagesCard(theme, palette)],
      ["streak", await renderStreakCard(theme, palette)],
      ["projects-heading", await renderProjectsHeading(theme, palette)],
      ["footer", await renderFooterCard(theme, palette)],
    ];

    for (let i = 0; i < config.projects.length; i++) {
      outputs.push([
        `project-${i + 1}`,
        await renderProjectCard(config.projects[i], i, theme, palette),
      ]);
    }

    for (let i = 0; i < config.links.length; i++) {
      outputs.push([
        `link-${i + 1}`,
        await renderLinkCard(config.links[i], i, theme, palette),
      ]);
    }

    for (const [name, svg] of outputs) {
      const filePath = path.join(cardsDir, `${name}-${theme}.svg`);
      fs.writeFileSync(filePath, svg, "utf8");
    }
  }

  fs.writeFileSync(path.join(rootDir, "README.md"), buildReadme(), "utf8");
  console.log(
    `Rendered ${fs.readdirSync(cardsDir).length} SVG cards and README.md (${
      ghData.isSample ? "sample data" : "live GitHub data"
    }).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
