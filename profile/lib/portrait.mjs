import sharp from "sharp";

/**
 * Crops the avatar photo tightly around face & collar, resizes to 40x40,
 * detects outer plain background via border flood-fill, and quantizes
 * foreground luminance into levels 1..6 (0 = background).
 */
export async function buildPortraitGrid(avatarPath, size = 40) {
  const image = sharp(avatarPath);
  const meta = await image.metadata();
  const w = meta.width;
  const h = meta.height;

  // Tight square crop centered on face (hair to upper collar)
  const cropSide = Math.round(Math.min(w, h) * 0.64);
  const left = Math.max(0, Math.round((w - cropSide) / 2));
  const top = Math.max(0, Math.round(h * 0.03));
  const actualSide = Math.min(cropSide, w - left, h - top);

  const { data } = await sharp(avatarPath)
    .extract({ left, top, width: actualSide, height: actualSide })
    .resize(size, size, { fit: "cover", kernel: "lanczos3" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const total = size * size;
  const rgb = new Array(total);
  const lum = new Float64Array(total);

  for (let i = 0; i < total; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    rgb[i] = [r, g, b];
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  // Estimate background color from top corners
  const cornerIdx = [0, 1, size - 1, size - 2, size, size * 2 - 1];
  const bg = [0, 0, 0];
  for (const idx of cornerIdx) {
    bg[0] += rgb[idx][0];
    bg[1] += rgb[idx][1];
    bg[2] += rgb[idx][2];
  }
  bg[0] /= cornerIdx.length;
  bg[1] /= cornerIdx.length;
  bg[2] /= cornerIdx.length;

  const isBgLike = (idx) => {
    const [r, g, b] = rgb[idx];
    const dist = Math.hypot(r - bg[0], g - bg[1], b - bg[2]);
    return dist < 42 && lum[idx] > 170;
  };

  // Flood-fill from all outer borders to isolate only exterior background
  const isBg = new Uint8Array(total);
  const queue = [];
  for (let x = 0; x < size; x++) {
    for (const y of [0, size - 1]) {
      const idx = y * size + x;
      if (isBgLike(idx) && !isBg[idx]) {
        isBg[idx] = 1;
        queue.push(idx);
      }
    }
  }
  for (let y = 0; y < size; y++) {
    for (const x of [0, size - 1]) {
      const idx = y * size + x;
      if (isBgLike(idx) && !isBg[idx]) {
        isBg[idx] = 1;
        queue.push(idx);
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % size;
    const y = (idx - x) / size;
    const neighbors = [];
    if (x > 0) neighbors.push(idx - 1);
    if (x < size - 1) neighbors.push(idx + 1);
    if (y > 0) neighbors.push(idx - size);
    if (y < size - 1) neighbors.push(idx + size);
    for (const n of neighbors) {
      if (!isBg[n] && isBgLike(n)) {
        isBg[n] = 1;
        queue.push(n);
      }
    }
  }

  // Compute percentile bounds of foreground luminance for crisp contrast
  const fgLums = [];
  for (let i = 0; i < total; i++) {
    if (!isBg[i]) fgLums.push(lum[i]);
  }
  fgLums.sort((a, b) => a - b);
  const minLum = fgLums[Math.floor(fgLums.length * 0.03)] ?? 15;
  const maxLum = fgLums[Math.floor(fgLums.length * 0.97)] ?? 235;
  const span = Math.max(20, maxLum - minLum);

  const grid = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      if (isBg[idx]) {
        row.push(0);
      } else {
        const norm = Math.min(1, Math.max(0, (lum[idx] - minLum) / span));
        const level = Math.min(6, Math.max(1, Math.round(norm * 5) + 1));
        row.push(level);
      }
    }
    grid.push(row);
  }
  return grid;
}
