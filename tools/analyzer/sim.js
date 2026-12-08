/* Battle odds — Monte Carlo over the app's REAL combat resolver (static/js/combat.js),
   so every rule the game enforces is applied: artillery support, battleship two hits,
   AA guns (3 shots, hit on 1, air only), submarine surprise strike / destroyer cancel,
   air can't hit subs without a destroyer, sub hits only on ships, defenseless
   transports, transports chosen last, shore bombardment, amphibious landings.

   Each trial is an independent battle with its own seeded dice; results carry a 95%
   confidence interval. Casualties follow a fixed order of loss (OOL) — cheapest / least
   useful first — with the battleship's free first hit always taken first and, for a land
   attack, the last land unit kept back so the territory can actually be captured. */
"use strict";
const { Engine, Game, UNITS } = require("./position.js");
const { Battle } = require("../../static/js/combat.js");

// Order of loss. Attacker: keep punch. Defender: keep defense (bombers defend at 1, so they go early).
const OOL_ATTACK = ["aaa", "infantry", "artillery", "tank", "submarine", "destroyer", "carrier", "cruiser", "fighter", "bomber", "battleship", "transport"];
const OOL_DEFEND = ["aaa", "infantry", "artillery", "bomber", "tank", "submarine", "destroyer", "carrier", "cruiser", "fighter", "battleship", "transport"];

const cost = (t) => UNITS[t].cost;
const tuv = (units) => units.reduce((s, u) => s + (UNITS[u.type].facility ? 0 : cost(u.type)), 0);

function clone(u) {
  const c = Object.assign({}, u);
  c.cargo = [];
  return c;
}

/* A battle description:
   { target: spaceId,
     attackers: [unit objects already in the game, any space]  — they are moved onto the target
     amphib:    [{ zone, cargo:[unit objects] }]               — land units landing from a sea zone
     bombard:   [unit objects (cruisers/battleships)]          — only with an amphib landing
     defenders: optional override list of unit objects (default: every enemy unit at target),
     extraDefenders: [{type, power}]                           — hypothetical reinforcements }
   Attacker power is taken from the attacking units. */
function buildTemplate(game, desc) {
  const target = desc.target;
  const s = game.space(target);
  const allAtt = (desc.attackers || []).concat(...(desc.amphib || []).map(a => a.cargo));
  if (!allAtt.length) throw new Error("no attacking units");
  const attacker = allAtt[0].power;
  for (const u of allAtt) if (u.power !== attacker) throw new Error("one power attacks at a time (A&A: allies don't attack together)");

  const units = [];
  let nextId = 1;
  const idMap = new Map();
  const mk = (u, fields) => {
    const c = clone(u); c.id = nextId++; if (u.id != null) idMap.set(u.id, c.id);
    Object.assign(c, fields); delete c.onCarrier; delete c.onTransport; delete c.dead; delete c.movePath;
    c.hits = u.hits || 0; units.push(c); return c;
  };

  const defenders = desc.defenders || game.unitsAt(target, u => !game.isFriendly(attacker, u.power) && !UNITS[u.type].facility);
  // transports first so cargo at sea can be re-linked (it sinks with its transport)
  const ordered = defenders.filter(u => UNITS[u.type].transport).concat(defenders.filter(u => !UNITS[u.type].transport));
  for (const d of ordered) {
    const c = mk(d, { space: target, moved: 0 });
    if (d.onTransport && idMap.has(d.onTransport)) c.onTransport = idMap.get(d.onTransport);
  }
  for (const x of desc.extraDefenders || []) mk({ type: x.type, power: x.power }, { space: target, moved: 0 });
  // factories stay (capture flips them); they never fight
  for (const f of game.unitsAt(target, u => UNITS[u.type].facility)) mk(f, { space: target });

  for (const a of desc.attackers || []) {
    if (UNITS[a.type].land && s.sea) throw new Error("land units can't attack a sea zone");
    if (UNITS[a.type].sea && !s.sea) throw new Error(`${a.type} can't attack land (use bombard for shore bombardment)`);
    mk(a, { space: target, moved: 1, movePath: [a.space === target ? target + "_" : a.space, target] });
  }
  const assaults = {};
  for (const [i, am] of (desc.amphib || []).entries()) {
    const zone = am.zone;
    if (!game.space(zone).sea || !game.space(zone).conn.includes(target)) throw new Error(`amphib zone ${zone} does not border ${target}`);
    assaults[target] = assaults[target] || { from: {}, units: [] };
    assaults[target].from[zone] = true;
    // one transport per two cargo
    let t = null;
    am.cargo.forEach((c, k) => {
      if (k % 2 === 0) t = mk({ type: "transport", power: attacker }, { space: zone, moved: 2, usedThisTurn: true });
      const cu = mk(c, { space: zone, moved: 1, amphibTarget: target });
      cu.onTransport = t.id;
    });
    void i;
  }
  for (const b of desc.bombard || []) {
    const zones = Object.keys((assaults[target] || {}).from || {});
    if (!zones.length) throw new Error("shore bombardment needs an amphibious landing");
    if (!UNITS[b.type].bombard) throw new Error(`${b.type} can't bombard (cruisers and battleships only)`);
    mk(b, { space: zones[0], moved: 1 });
  }
  return { target, attacker, units, assaults, sea: !!s.sea };
}

function trialGame(base, tpl, seed) {
  const g = Object.create(Game.prototype);
  g.map = base.map; g.options = base.options; g.players = base.players;
  g.seed = seed; g.rng = Engine.mulberry32(seed); g._rngCalls = 0; g.log = [];
  g.owner = Object.assign({}, base.owner); g.icDamage = Object.assign({}, base.icDamage);
  g.ipc = Object.assign({}, base.ipc);
  g.units = tpl.units.map(u => Object.assign({}, u, { cargo: [] }));
  g.nextUnitId = tpl.units.length + 1;
  g.round = base.round; g.turnIndex = Engine.POWERS.indexOf(tpl.attacker); g.phase = "combat";
  g.purchases = []; g.moves = []; g.assaults = JSON.parse(JSON.stringify(tpl.assaults));
  g.battles = []; g.capturedThisTurn = new Set(); g.declaredSeaAttacks = new Set();
  g.canalOwnerAtStart = base.canalOwnerAtStart; g.seaHostileAtStart = new Set(base.seaHostileAtStart || []);
  g.winner = null;
  return g;
}

function orderPool(g, ids, side, landTarget, opts) {
  const ool = side === "attacker" ? (opts.oolAttack || OOL_ATTACK) : (opts.oolDefend || OOL_DEFEND);
  const rank = (t) => { const i = ool.indexOf(t); return i < 0 ? 99 : i; };
  const units = ids.map(id => g.unit(id)).filter(Boolean);
  const list = [];
  // a battleship's first hit is free — always take it first
  for (const u of units) if (UNITS[u.type].twoHit && u.hits === 0) list.push(u);
  const sorted = units.slice().sort((a, b) => rank(a.type) - rank(b.type) || cost(a.type) - cost(b.type));
  if (side === "attacker" && landTarget && opts.keepLand !== false) {
    // keep the last land unit alive (behind the aircraft) so the attack can capture
    const land = sorted.filter(u => UNITS[u.type].land && u.type !== "aaa");
    const aliveLand = g.units.filter(u => !u.dead && u.power === g.current && UNITS[u.type].land && u.space === opts.target && !u.onTransport);
    if (land.length && aliveLand.length <= land.length) {
      const keep = land[land.length - 1];
      sorted.splice(sorted.indexOf(keep), 1); sorted.push(keep);
    }
  }
  return list.concat(sorted).map(u => u.id);
}

function runOne(g, tpl, opts) {
  const b = new Battle(g, tpl.target, {});
  let d, guard = 0;
  while ((d = b.pending()) && guard++ < 2000) {
    if (d.type === "casualties") b.decide({ units: orderPool(g, d.pool, d.side, !tpl.sea, Object.assign({ target: tpl.target }, opts)) });
    else if (d.type === "submerge") b.decide({ units: d.side === "defender" && opts.defSubmerge ? d.pool : [] });
    else if (d.type === "retreat") {
      const r = opts.retreat && opts.retreat(b, d);
      b.decide(r ? { retreat: true, to: d.options[0] } : {});
    } else b.decide({});
  }
  if (guard >= 2000) throw new Error("battle did not terminate");
  return b;
}

const ci95 = (p, n) => 1.96 * Math.sqrt(Math.max(p * (1 - p), 1e-9) / n);

/** Simulate a battle `trials` times. Returns statistics. */
function simulate(game, desc, opts = {}) {
  const trials = opts.trials || 10000;
  const seed0 = opts.seed || 12345;
  const tpl = buildTemplate(game, desc);
  const attStart = tpl.units.filter(u => u.power === tpl.attacker && !UNITS[u.type].facility && !(UNITS[u.type].transport && u.usedThisTurn));
  const defStart = tpl.units.filter(u => u.power !== tpl.attacker && !UNITS[u.type].facility);
  const attTUV0 = tuv(attStart.filter(u => !UNITS[u.type].bombard || u.space === tpl.target));
  const defTUV0 = tuv(defStart);
  const defFodder0 = tuv(defStart.filter(u => u.type === "infantry" || u.type === "aaa"));
  let attWin = 0, captured = 0, defHold = 0, mutual = 0, rounds = 0;
  let attLossSum = 0, defLossSum = 0, swingSum = 0, swingSq = 0;
  const survivorDist = new Map(), defSurvivorDist = new Map();
  const defLosses = [];
  for (let i = 0; i < trials; i++) {
    const g = trialGame(game, tpl, seed0 + i * 7919);
    const b = runOne(g, tpl, opts);
    if (opts.onTrial) opts.onTrial(b);
    const attAlive = b.att.filter(u => !u.dead);
    const defAlive = b.def.filter(u => !u.dead);
    const aLoss = tuv(b.att.filter(u => u.dead)), dLoss = tuv(b.def.filter(u => u.dead));
    attLossSum += aLoss; defLossSum += dLoss; defLosses.push(dLoss);
    const swing = dLoss - aLoss; swingSum += swing; swingSq += swing * swing;
    rounds += b.round;
    if (!defAlive.length && attAlive.length) attWin++;
    else if (!defAlive.length && !attAlive.length) mutual++;
    else defHold++;
    if (b.result && b.result.captured) captured++;
    const key = describe(attAlive) || "nothing";
    survivorDist.set(key, (survivorDist.get(key) || 0) + 1);
    const dkey = describe(defAlive) || "nothing";
    defSurvivorDist.set(dkey, (defSurvivorDist.get(dkey) || 0) + 1);
  }
  const n = trials;
  const meanSwing = swingSum / n;
  const top = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => ({ units: k, pct: v / n }));
  return {
    target: tpl.target, attacker: tpl.attacker, sea: tpl.sea, trials: n,
    attackerWins: attWin / n, attackerWinsCI: ci95(attWin / n, n),
    captured: captured / n, capturedCI: ci95(captured / n, n),
    defenderHolds: defHold / n, mutualDestruction: mutual / n,
    attackerTUV: attTUV0, defenderTUV: defTUV0, defenderFodderTUV: defFodder0,
    expAttackerLoss: attLossSum / n, expDefenderLoss: defLossSum / n,
    // the defender's bad case: what it loses in the worst 1 battle in 4 (75th percentile)
    defLossBad: defLosses.sort((a, b) => a - b)[Math.min(n - 1, Math.floor(n * 0.75))] || 0,
    expSwing: meanSwing, swingSD: Math.sqrt(Math.max(0, swingSq / n - meanSwing * meanSwing)),
    avgRounds: rounds / n,
    attackerSurvivors: top(survivorDist), defenderSurvivors: top(defSurvivorDist),
    math: battleMath(tpl),
  };
}

/* The defender's verdict. Holding is not enough: on 2026-12-08 (game 2, UK R15) the Baltic
   States read "WE HOLD 92.8%" and held, but Germany lost 12 infantry, 6 tanks and 1 artillery
   (76 of 88 IPC). The expected loss (44 of 88, half the stack) was in the output and buried
   under the hold %. Every defensive line now leads with what the stack keeps. */
function defenseVerdict(r) {
  const hold = r.sea ? 1 - r.attackerWins - r.mutualDestruction : 1 - r.captured;
  const tuv = r.defenderTUV || 1;
  const share = r.expDefenderLoss / tuv, bad = (r.defLossBad || 0) / tuv;
  // the cheap screen (infantry, AA) is there to die; losing past it costs tanks and planes
  const fodder = r.defenderFodderTUV || 0;
  const pastScreen = (r.defLossBad || 0) > fodder && !r.sea;
  const badTrade = share >= 0.4 && r.expDefenderLoss >= r.expAttackerLoss;
  let verdict;
  if (hold < 0.5) verdict = "LOST";
  else if (hold < 0.8) verdict = "AT RISK";
  else if (pastScreen || badTrade || (r.sea && bad >= 0.5)) verdict = "COSTLY HOLD";
  else if (r.expDefenderLoss > r.expAttackerLoss) verdict = "HOLD, losing more IPC than they do";
  else verdict = "SAFE";
  const why = verdict !== "COSTLY HOLD" ? "" : pastScreen ? ` (1 time in 4 the losses go past the ${fodder} IPC of infantry into tanks/planes)`
    : badTrade ? " (we lose as much as they do)" : " (half the fleet gone 1 time in 4)";
  return { hold, verdict, lossShare: share, badShare: bad,
    text: `${verdict}: WE HOLD ${(100 * hold).toFixed(1)}% · we lose ${r.expDefenderLoss.toFixed(0)} of ${r.defenderTUV} IPC (${(100 * share).toFixed(0)}%), 1 time in 4 ${Math.round(r.defLossBad || 0)}+ · they lose ${r.expAttackerLoss.toFixed(0)} of ${r.attackerTUV}${why}` };
}

function describe(units) {
  const c = {};
  for (const u of units) { if (UNITS[u.type].facility) continue; const k = u.type + (u.hits ? "(damaged)" : ""); c[k] = (c[k] || 0) + 1; }
  return Object.entries(c).map(([k, v]) => `${v} ${k}`).join(", ");
}

/* The by-hand arithmetic for the first round of fire, so Joe can check it:
   each unit's value, artillery pairing, expected hits (Σ value/6), hit points. */
function battleMath(tpl) {
  const land = !tpl.sea;
  const att = tpl.units.filter(u => u.power === tpl.attacker && !UNITS[u.type].facility && u.space === tpl.target);
  const amph = tpl.units.filter(u => u.amphibTarget === tpl.target);
  const attackers = att.concat(amph);
  const bombards = tpl.units.filter(u => u.power === tpl.attacker && UNITS[u.type].bombard && u.space !== tpl.target && !u.amphibTarget);
  // land units aboard a transport at sea are cargo: they never fire or take hits
  const defenders = tpl.units.filter(u => u.power !== tpl.attacker && !UNITS[u.type].facility &&
    !(tpl.sea && UNITS[u.type].land));
  const side = (units, attacking) => {
    let support = attacking && land ? units.filter(u => u.type === "artillery").length : 0;
    const rows = {};
    let exp = 0, hp = 0;
    for (const u of units) {
      if (UNITS[u.type].transport) { // never fire; taken only when nothing else is left
        rows.transport = rows.transport || { unit: "transport", n: 0, value: 0, total: 0, hp: 0, transport: true };
        rows.transport.n++;
        continue;
      }
      let v = attacking ? UNITS[u.type].attack : UNITS[u.type].defense;
      let tag = u.type + (u.hits ? " (damaged)" : "");
      if (attacking && land && u.type === "infantry" && support > 0) { v = 2; support--; tag = "infantry+artillery"; }
      const h = UNITS[u.type].twoHit && !u.hits ? 2 : 1;
      rows[tag] = rows[tag] || { unit: tag, n: 0, value: v, total: 0, hp: 0 };
      rows[tag].n++;
      rows[tag].total += v;
      rows[tag].hp += h;
      exp += v / 6;
      hp += h;
    }
    const list = Object.values(rows).sort((x, y) => (x.transport - y.transport) || y.value - x.value);
    return { rows: list, units: list.filter(r => !r.transport).reduce((s, r) => s + r.n, 0),
      totalValue: list.reduce((s, r) => s + r.total, 0), expectedHitsPerRound: exp, hitPoints: hp };
  };
  const a = side(attackers, true), d = side(defenders, false);
  const aa = land ? defenders.filter(u => u.type === "aaa").length : 0;
  const air = attackers.filter(u => UNITS[u.type].air).length;
  const aaShots = Math.min(aa * 3, air);
  return {
    attacker: a, defender: d,
    aaShots, aaExpectedHits: aaShots / 6,
    bombardment: bombards.map(u => ({ unit: u.type, value: UNITS[u.type].bombard })),
    bombardExpectedHits: bombards.reduce((s, u) => s + UNITS[u.type].bombard / 6, 0),
    subs: tpl.sea ? {
      attackerSubs: attackers.filter(u => UNITS[u.type].sub).length, defenderSubs: defenders.filter(u => UNITS[u.type].sub).length,
      attackerDestroyer: attackers.some(u => UNITS[u.type].antiSub), defenderDestroyer: defenders.some(u => UNITS[u.type].antiSub),
    } : null,
  };
}

/** Strategic bombing raid: expected damage and bomber losses. Rulebook p.14: the factory's
    own air defense rolls one die per bomber (hit on 1); AA guns don't fire at raids. */
function simulateSBR(game, target, bombers, opts = {}) {
  const trials = opts.trials || 10000;
  const s = game.space(target);
  const cap = 2 * (s.ipc || 0), cur = game.icDamage[target] || 0;
  const aa = 0; // AA guns never fire at a bombing raid
  const rng = Engine.mulberry32(opts.seed || 777);
  let dmgSum = 0, lostSum = 0;
  for (let i = 0; i < trials; i++) {
    let alive = bombers.length;
    const shots = alive; // the factory fires one die at every bomber
    for (let k = 0; k < shots; k++) if (1 + Math.floor(rng() * 6) === 1) alive--;
    let d = 0; for (let k = 0; k < alive; k++) d += 1 + Math.floor(rng() * 6);
    dmgSum += Math.min(d, Math.max(0, cap - cur)); lostSum += bombers.length - alive;
  }
  return { target, bombers: bombers.length, aaGuns: aa, damageCap: cap, existingDamage: cur,
    expDamage: dmgSum / trials, expBombersLost: lostSum / trials, expIPCLost: (lostSum / trials) * 12 };
}

module.exports = { simulate, simulateSBR, battleMath, OOL_ATTACK, OOL_DEFEND, tuv, describe, defenseVerdict };
