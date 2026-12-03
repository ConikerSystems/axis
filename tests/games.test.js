/* Game manager tests — run: node tests/games.test.js
   Several live games at once, each with Joe's side and win rule in its own game.json, and
   the analyzer taking the side from that file. Works in a temp folder, never in games/. */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aa-games-"));
process.env.AA_GAMES_DIR = tmp;
const G = require("../tools/game.js");

let passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log("  ok  " + name); }
  catch (e) { failed++; console.log("FAIL  " + name + " — " + e.message); }
}
function ok(v, msg) { if (!v) throw new Error(msg || "expected truthy"); }
function throws(fn, re) { try { fn(); } catch (e) { if (re && !re.test(e.message)) throw new Error("wrong error: " + e.message); return; } throw new Error("expected an error"); }
const analyze = (file) => execFileSync(process.execPath, [path.join(__dirname, "..", "tools", "analyze.js"), file, "--trials", "50", "--top", "1"],
  { env: Object.assign({}, process.env, { AA_GAMES_DIR: tmp }), encoding: "utf8", maxBuffer: 1 << 24 });

t("new game as Axis: game.json holds side, powers, total conquest by default", () => {
  const { dir, game } = G.newGame("robert-axis", { side: "axis", opponent: "Robert" });
  ok(game.joe === "axis" && game.joe_powers.join() === "germany,japan", JSON.stringify(game));
  ok(game.win === "total-conquest", game.win);
  ok(fs.existsSync(path.join(dir, "r1-soviet.json")), "round-1 position written");
});
t("new game as Allies alongside it; both listed", () => {
  G.newGame("robert-allies", { side: "allies" });
  const all = G.listGames();
  ok(all.length === 2, "two games");
  ok(all.find(e => e.id === "robert-allies").game.joe_powers.join() === "soviet,uk,us");
});
t("refuses a bad side, a bad win rule, a duplicate id and an unsafe id", () => {
  throws(() => G.newGame("x1", { side: "both" }), /side/);
  throws(() => G.newGame("x2", { side: "axis", win: "nine" }), /win/);
  throws(() => G.newGame("robert-axis", { side: "axis" }), /exists/);
  throws(() => G.newGame("../evil", { side: "axis" }), /game id/);
});
t("set changes status and side (powers follow)", () => {
  const g = G.setField("robert-allies", "side", "axis");
  ok(g.joe === "axis" && g.joe_powers.includes("japan"));
  G.setField("robert-allies", "side", "allies");
  throws(() => G.setField("robert-allies", "status", "won"), /status/);
});
t("analyzer takes Joe's side from game.json and states the win rule", () => {
  const out = analyze(path.join(tmp, "robert-axis", "r1-soviet.json"));
  ok(/you are the \*\*AXIS\*\*/.test(out), "side from game.json");
  ok(/Win rule: total conquest/.test(out), "win rule shown");
  ok(/NOT the win condition/.test(out), "victory cities not the goal");
});
t("analyzer warns when a position's side disagrees with its game", () => {
  const f = path.join(tmp, "robert-axis", "r1-wrong.json");
  fs.writeFileSync(f, JSON.stringify({ side: "allies", toMove: "soviet", round: 1 }));
  ok(/game\.json says Joe plays axis/.test(analyze(f)), "mismatch warning");
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
