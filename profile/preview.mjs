import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const config = JSON.parse(
  fs.readFileSync(path.join(__dirname, "config.json"), "utf8")
);

function renderColumn(theme) {
  const bg = theme === "dark" ? "#0d1117" : "#ffffff";
  const border = theme === "dark" ? "#30363d" : "#d0d7de";
  const text = theme === "dark" ? "#e6edf3" : "#1f2328";
  const muted = theme === "dark" ? "#8b949e" : "#656d76";

  const projectPairs = [
    [0, 1],
    [2, 3],
  ]
    .map(
      ([a, b]) => `
      <div class="pair">
        <a href="${config.projects[a].url}" target="_blank" rel="noreferrer">
          <img src="/profile/cards/project-${a + 1}-${theme}.svg" alt="${config.projects[a].name}" />
        </a>
        <a href="${config.projects[b].url}" target="_blank" rel="noreferrer">
          <img src="/profile/cards/project-${b + 1}-${theme}.svg" alt="${config.projects[b].name}" />
        </a>
      </div>`
    )
    .join("");

  const linksRow = config.links
    .map(
      (link, idx) => `
      <a href="${link.url}" target="_blank" rel="noreferrer">
        <img src="/profile/cards/link-${idx + 1}-${theme}.svg" alt="${link.name}" />
      </a>`
    )
    .join("");

  return `
    <section class="gh-frame" style="background:${bg};border-color:${border};color:${text}">
      <div class="gh-bar" style="border-color:${border};color:${muted}">
        <span>${config.username} / <strong>README.md</strong></span>
        <span class="mode-pill">${theme.toUpperCase()} MODE</span>
      </div>
      <div class="stack">
        <img class="full" src="/profile/cards/header-${theme}.svg" alt="Header" />
        <img class="full" src="/profile/cards/about-${theme}.svg" alt="About" />
        <img class="full" src="/profile/cards/stack-${theme}.svg" alt="Stack" />
        <div class="pair">
          <img src="/profile/cards/stats-${theme}.svg" alt="Stats" />
          <img src="/profile/cards/languages-${theme}.svg" alt="Languages" />
        </div>
        <img class="full" src="/profile/cards/streak-${theme}.svg" alt="Streak" />
        <img class="full" src="/profile/cards/projects-heading-${theme}.svg" alt="Projects heading" />
        ${projectPairs}
        <div class="links">${linksRow}</div>
        <img class="full" src="/profile/cards/footer-${theme}.svg" alt="Footer" />
      </div>
    </section>
  `;
}

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.username} — Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 20px 60px;
      background: #090d13;
      color: #e6edf3;
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    }
    .toolbar {
      max-width: 920px;
      margin: 0 auto 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .tabs {
      display: flex;
      gap: 8px;
    }
    button {
      background: #161b22;
      color: #e6edf3;
      border: 1px solid #30363d;
      padding: 8px 14px;
      border-radius: 8px;
      cursor: pointer;
      font-weight: 600;
    }
    button.active {
      background: #1d72f3;
      border-color: #1d72f3;
      color: #fff;
    }
    .container {
      max-width: 920px;
      margin: 0 auto;
      display: grid;
      gap: 32px;
    }
    .container.side-by-side {
      max-width: 1840px;
      grid-template-columns: 1fr 1fr;
    }
    .gh-frame {
      width: 100%;
      max-width: 896px;
      margin: 0 auto;
      border: 1px solid;
      border-radius: 10px;
      padding: 16px;
    }
    .gh-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      padding-bottom: 12px;
      margin-bottom: 14px;
      border-bottom: 1px solid;
    }
    .mode-pill {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      opacity: 0.8;
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .full {
      width: 100%;
      display: block;
    }
    .pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .pair a, .pair img {
      width: 100%;
      display: block;
    }
    .links {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
    }
    .links a, .links img {
      width: 100%;
      display: block;
    }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>${config.username}</strong> — GitHub README Preview (896px width)</div>
    <div class="tabs">
      <button id="btn-both" class="active" onclick="setMode('both')">Dark + Light</button>
      <button id="btn-dark" onclick="setMode('dark')">Dark only</button>
      <button id="btn-light" onclick="setMode('light')">Light only</button>
    </div>
  </div>
  <div id="wrap" class="container side-by-side">
    <div id="col-dark">${renderColumn("dark")}</div>
    <div id="col-light">${renderColumn("light")}</div>
  </div>
  <script>
    function setMode(mode) {
      const wrap = document.getElementById('wrap');
      const d = document.getElementById('col-dark');
      const l = document.getElementById('col-light');
      document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
      document.getElementById('btn-' + mode).classList.add('active');
      if (mode === 'both') {
        wrap.classList.add('side-by-side');
        d.classList.remove('hidden');
        l.classList.remove('hidden');
      } else if (mode === 'dark') {
        wrap.classList.remove('side-by-side');
        d.classList.remove('hidden');
        l.classList.add('hidden');
      } else {
        wrap.classList.remove('side-by-side');
        d.classList.add('hidden');
        l.classList.remove('hidden');
      }
    }
  </script>
</body>
</html>`;

const port = Number(process.env.PORT || 4321);

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  if (urlPath === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
    return;
  }

  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(rootDir, safePath);
  if (filePath.startsWith(rootDir) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const mime =
      ext === ".svg"
        ? "image/svg+xml; charset=utf-8"
        : ext === ".png"
        ? "image/png"
        : "application/octet-stream";
    res.writeHead(200, { "Content-Type": mime });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Preview server running at http://127.0.0.1:${port}`);
});
