#!/usr/bin/env node
/* shot — cut a game screenshot into zoomed tiles so every stack is read at full size.

     node tools/shot.js <screenshot> [--grid 4x3] [--out <dir>] [--zoom 2]
     node tools/shot.js <screenshot> --at 1200,600,500,400 [--zoom 3]     # one region, in image pixels

   Why: a 2732x2048 iPad screenshot is shown to the model scaled down, and small counts, plane
   silhouettes and icons hidden under other icons are lost (game 2: Finland's US artillery, the
   Baltic count, bombers read as fighters). Tiles overlap by 12% so a stack on a seam is whole in
   one of them. Read EVERY tile, write the counts per territory, then run tools/readcheck.js.
   Prints the tile files (row by row, left to right) with the pixel box each one covers. */
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");

function size(file) {
  const out = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", file]).toString().trim();
  const [w, h] = out.split(",").map(Number);
  return { w, h };
}
function crop(file, box, zoom, out) {
  const [x, y, w, h] = box.map(Math.round);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", file, "-vf", `crop=${w}:${h}:${x}:${y},scale=iw*${zoom}:ih*${zoom}:flags=lanczos`, "-frames:v", "1", out]);
  return out;
}
/** Tile boxes: cols x rows with `overlap` (fraction of a tile) shared between neighbours. */
function tiles(w, h, cols, rows, overlap = 0.12) {
  const tw = w / (cols - (cols - 1) * overlap), th = h / (rows - (rows - 1) * overlap);
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
    out.push({ row: r + 1, col: c + 1, box: [Math.min(w - tw, c * tw * (1 - overlap)), Math.min(h - th, r * th * (1 - overlap)), tw, th].map(Math.round) });
  return out;
}

function main(argv) {
  const f = {}, pos = [];
  for (let i = 0; i < argv.length; i++) argv[i].startsWith("--") ? (f[argv[i].slice(2)] = argv[++i]) : pos.push(argv[i]);
  const file = pos[0];
  if (!file || !fs.existsSync(file)) { console.error("usage: node tools/shot.js <screenshot> [--grid 4x3] [--at x,y,w,h] [--zoom 2] [--out dir]"); process.exit(2); }
  const { w, h } = size(file);
  const base = path.basename(file).replace(/\.[^.]+$/, "");
  const dir = f.out || path.join(process.env.SHOT_DIR || os.tmpdir(), "shot-" + base);
  fs.mkdirSync(dir, { recursive: true });
  if (f.at) {
    const box = f.at.split(",").map(Number);
    if (box.length !== 4 || box.some(isNaN)) throw new Error("--at x,y,w,h");
    console.log(crop(file, box, Number(f.zoom) || 3, path.join(dir, `at-${box.join("-")}.png`)));
    return;
  }
  const [cols, rows] = (f.grid || (w >= h ? "4x3" : "3x4")).split("x").map(Number);
  const zoom = Number(f.zoom) || 2;
  console.log(`${path.basename(file)}: ${w}x${h} → ${cols}x${rows} tiles, zoom x${zoom}`);
  for (const t of tiles(w, h, cols, rows)) {
    const out = crop(file, t.box, zoom, path.join(dir, `r${t.row}c${t.col}.png`));
    console.log(`${out}  box ${t.box.join(",")}`);
  }
}
module.exports = { tiles };
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error("error: " + e.message); process.exit(1); } }
