/* Axis & Allies 1942.2 — computer opponent (heuristics + Monte Carlo battle odds, always rules-legal).
   The AI only acts through engine APIs (reachable/moveUnit/buy/place/Battle answers),
   so it can never make an illegal move. It also answers battle decisions when a
   human attacks an AI-defended space.

   v1 scope: strong purchase/defense/attack/reinforce play on land and at sea.
   v2 adds amphibious invasions: troops load onto transports at friendly coasts during
   noncombat, loaded transports sail toward the nearest enemy shore, and in the next
   combat move an adjacent transport declares the assault (with air support flown in).
   Not yet: strategic bombing raids. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./engine.js"));
  else root.AI = factory(root.Engine);
})(typeof self !== "undefined" ? self : this, function (Engine) {
  "use strict";
  const { UNITS } = Engine;

  // ---------- difficulty ----------
  // Three tiers tune how aggressively and efficiently the AI plays. "normal" is the
  // original behaviour, so existing games are unchanged. "hard" also gets a small income
  // bonus (applied in the engine) so it can field a genuinely tougher force.
  const LEVELS = {
    easy:   { winThresh: 0.80, advance: false, mix: "turtle" },
    normal: { winThresh: 0.60, advance: true,  mix: "balanced" },
    hard:   { winThresh: 0.55, advance: true,  mix: "aggressive" },
  };
  const MIXES = {
    turtle:     [["infantry", 1]],                                 // easy: a passive infantry wall
    balanced:   [["infantry", 3], ["artillery", 1], ["tank", 1]],  // normal
    aggressive: [["infantry", 2], ["tank", 2], ["artillery", 1]],  // hard: more armour to press attacks
  };
  const level = (g) => LEVELS[(g.options && g.options.aiLevel)] || LEVELS.normal;

  // ---------- battle estimator: a small Monte Carlo of the real rules ----------
  // v2 (2026-12): the old estimator averaged expected hits and capped wins at 95%, so it
  // could not tell a 75% sea battle from a 0.3% one once fighters sat on the defender's
  // carriers. This one plays the battle out a few hundred times with the standard rules:
  // artillery support, battleship 2 hits, AA guns (first round, up to 3 planes each, hit
  // on 1), submarine surprise strike unless the enemy has a destroyer, planes can't hit
  // subs without a friendly destroyer, subs never hit planes, transports never fight and
  // are taken last. It uses its own seeded generator, so it never touches the game's dice.
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function simUnit(u, attacking) {
    const T = UNITS[u.type];
    let v = attacking ? T.attack : T.defense;
    if (u.type === "fighter" && u.super) v = 6; // US super fighter (house rule)
    return { type: u.type, v: v || 0, hp: T.twoHit && !u.hits ? 2 : 1, cost: T.cost,
      air: !!T.air, sub: !!T.sub, dd: !!T.antiSub, tr: !!T.transport, land: !!T.land && u.type !== "aaa",
      aaa: u.type === "aaa", fac: !!T.facility };
  }
  // order in which a side gives up units (index 0 first): free battleship hit, then the
  // weakest fighting value, then the cheaper unit; transports last; keep the last land
  // unit when attacking a territory, and the last destroyer while enemy subs live.
  function lossOrder(units, attacking, land, enemySubs) {
    const list = units.slice().sort((a, b) => (a.tr - b.tr) || (a.v - b.v) || (a.cost - b.cost));
    if (attacking && land) {
      const ls = list.filter(x => x.land);
      if (ls.length) { const keep = ls[ls.length - 1]; list.splice(list.indexOf(keep), 1); list.push(keep); }
    }
    if (enemySubs && list.some(x => x.air)) {
      const dds = list.filter(x => x.dd);
      if (dds.length) { const keep = dds[dds.length - 1]; list.splice(list.indexOf(keep), 1); list.push(keep); }
    }
    return list;
  }
  function assign(side, hits, ok, enemySubs, attacking, land) {
    for (let h = 0; h < hits; h++) {
      const alive = side.filter(x => x.hp > 0);
      if (!alive.length) return;
      const bb = alive.find(x => x.hp === 2 && ok(x));
      if (bb) { bb.hp = 1; continue; }
      const pool = alive.filter(ok);
      const nonTr = pool.filter(x => !x.tr);
      const order = lossOrder(nonTr.length ? nonTr : pool, attacking, land, enemySubs);
      if (!order.length) return;
      order[0].hp = 0;
    }
  }
  function simulateOnce(A0, D0, land, rnd) {
    const A = A0.map(x => Object.assign({}, x)), D = D0.map(x => Object.assign({}, x));
    const roll = (v) => (v > 0 && 1 + Math.floor(rnd() * 6) <= v) ? 1 : 0;
    const alive = (s) => s.filter(x => x.hp > 0);
    const fighting = (s) => alive(s).filter(x => !x.tr && !x.aaa && !x.fac);
    // AA guns fire once, before the first round, at attacking planes
    if (land) {
      const guns = D.filter(x => x.aaa).length;
      const planes = A.filter(x => x.air);
      let shots = Math.min(guns * 3, planes.length), hits = 0;
      for (let i = 0; i < shots; i++) hits += roll(1);
      for (let i = 0; i < hits && i < planes.length; i++) planes[i].hp = 0;
    }
    for (let round = 0; round < 15; round++) {
      const fa = fighting(A), fd = fighting(D);
      if (!fa.length || !fd.length) break;
      const aDD = fa.some(x => x.dd), dDD = fd.some(x => x.dd);
      const canHit = (shooter, target, friendlyDD) => !(target.sub && shooter.air && !friendlyDD) && !(target.air && shooter.sub);
      if (!fa.some(x => x.v > 0 && fd.some(y => canHit(x, y, aDD))) &&
          !fd.some(x => x.v > 0 && fa.some(y => canHit(x, y, dDD)))) break; // nobody can hit anybody
      // surprise strikes (subs whose enemy has no destroyer) — casualties removed before firing back
      const aStrike = fa.filter(x => x.sub && !dDD), dStrike = fd.filter(x => x.sub && !aDD);
      let ah = 0, dh = 0;
      for (const x of aStrike) ah += roll(x.v);
      for (const x of dStrike) dh += roll(x.v);
      const dSubsAlive = () => D.some(x => x.hp > 0 && x.sub), aSubsAlive = () => A.some(x => x.hp > 0 && x.sub);
      assign(D, ah, y => !y.air, aSubsAlive(), false, land);
      assign(A, dh, y => !y.air, dSubsAlive(), true, land);
      // normal fire: both sides at once (defender casualties fire back)
      const fa2 = fighting(A).filter(x => !(x.sub && !dDD)), fd2 = fighting(D).filter(x => !(x.sub && !aDD));
      let aAir = 0, aSub = 0, aN = 0, dAir = 0, dSub = 0, dN = 0;
      for (const x of fa2) { const r = roll(x.v); if (x.air) aAir += r; else if (x.sub) aSub += r; else aN += r; }
      for (const x of fd2) { const r = roll(x.v); if (x.air) dAir += r; else if (x.sub) dSub += r; else dN += r; }
      const aHasDD = A.some(x => x.hp > 0 && x.dd), dHasDD = D.some(x => x.hp > 0 && x.dd);
      assign(D, aSub, y => !y.air, aSubsAlive(), false, land);
      assign(D, aAir, y => !y.sub || aHasDD, aSubsAlive(), false, land);
      assign(D, aN, () => true, aSubsAlive(), false, land);
      assign(A, dSub, y => !y.air, dSubsAlive(), true, land);
      assign(A, dAir, y => !y.sub || dHasDD, dSubsAlive(), true, land);
      assign(A, dN, () => true, dSubsAlive(), true, land);
    }
    // transports left with no escort are lost to any attacker still able to fight
    if (fighting(A).length && !fighting(D).length) for (const x of D) if (x.tr) x.hp = 0;
    const aLeft = alive(A).filter(x => !x.aaa), dLeft = alive(D).filter(x => !x.fac && !x.aaa);
    const lost = (s0, s) => s0.reduce((t, x, i) => t + (s[i].hp > 0 ? 0 : x.cost), 0);
    const cleared = !dLeft.length && aLeft.length > 0;
    return { win: land ? cleared && aLeft.some(x => x.land) : cleared, survivors: aLeft.length,
      aLoss: lost(A0, A), dLoss: lost(D0, D) };
  }
  // returns { win: 0..1, survivors: expected attackers left, aLoss/dLoss: expected IPC lost }
  function estimate(att, def, land, trials) {
    const A = att.map(u => simUnit(u, true)).filter(x => !x.fac);
    const D = def.map(u => simUnit(u, false)).filter(x => !x.fac && !(!land && x.land));
    if (!D.filter(x => !x.aaa).length) return { win: A.some(x => x.land) || !land ? 1 : 0, survivors: A.length, aLoss: 0, dLoss: 0 };
    if (!A.length) return { win: 0, survivors: 0, aLoss: 0, dLoss: 0 };
    const n = trials || 200;
    const rnd = mulberry(A.length * 7919 + D.length * 104729 + A.reduce((s, x) => s + x.v, 0) * 31);
    let w = 0, sv = 0, al = 0, dl = 0;
    for (let i = 0; i < n; i++) {
      const r = simulateOnce(A, D, land, rnd);
      w += r.win ? 1 : 0; sv += r.survivors; al += r.aLoss; dl += r.dLoss;
    }
    return { win: w / n, survivors: sv / n, aLoss: al / n, dLoss: dl / n };
  }

  function aircraftCanLand(g, u) {
    try { return typeof g.airCanLandAfter !== "function" || g.airCanLandAfter(u, u.space, 0); }
    catch (e) { return true; }
  }

  const val = (g, id) => {
    const s = g.space(id);
    return (s.ipc || 0) + (s.vc ? 5 : 0) + (s.capital ? 8 : 0) +
      (g.unitsAt(id, u => u.type === "factory").length ? 4 : 0);
  };

  // ---------- battle decisions ----------
  function answer(g, battle, d) {
    if (d.type === "casualties") {
      // same policy the estimator plays: free battleship hit, weakest fighting value first,
      // cheaper unit on ties, keep the last land unit when attacking a territory and the last
      // destroyer while enemy subs are alive, planes that can't land anyway go first
      const units = d.pool.map(id => g.unit(id)).filter(Boolean);
      const attacking = d.side === "attacker";
      const land = !battle.sea;
      const enemy = attacking ? battle.defAlive : battle.attAlive;
      const enemySubs = enemy.some(u => !u.dead && UNITS[u.type].sub);
      const sims = units.map(u => Object.assign(simUnit(u, attacking), { id: u.id, unit: u }));
      const doomed = attacking ? sims.filter(x => x.air && !aircraftCanLand(g, x.unit)) : [];
      const rest = sims.filter(x => !doomed.includes(x));
      const bbs = rest.filter(x => x.hp === 2);
      const order = doomed.concat(bbs, lossOrder(rest.filter(x => !bbs.includes(x)), attacking, land, enemySubs));
      return { units: order.map(x => x.id) };
    }
    if (d.type === "submerge") {
      // submerge if we're clearly outgunned
      const mine = d.pool.map(id => g.unit(id)).filter(Boolean);
      const attacking = d.side === "attacker";
      const opp = attacking ? battle.defAlive : battle.attAlive;
      const est = estimate(attacking ? battle.attAlive : battle.defAlive, opp, false);
      return { units: (attacking ? est.win < 0.4 : est.win > 0.75) ? mine.map(u => u.id) : [] };
    }
    if (d.type === "retreat") {
      const est = estimate(battle.attAlive, battle.defAlive, !battle.sea);
      if (est.win < 0.35 && d.options.length) return { retreat: true, to: d.options[0] };
      return {};
    }
    if (d.type === "intercept") return { units: d.pool }; // defend the factory
    return {};
  }

  // ---------- purchase ----------
  function purchase(g) {
    const p = g.current;
    let budget = g.ipc[p];
    // repair a damaged home IC first
    for (const [id, dmg] of Object.entries(g.icDamage)) {
      if (dmg > 0 && g.owner[id] === p && budget > 6) {
        const fix = Math.min(dmg, Math.floor(budget / 3));
        g.repairIC(id, fix); budget -= fix;
      }
    }
    const capThreat = capitalThreatened(g, p);
    const myTransports = g.units.filter(u => !u.dead && u.power === p && u.type === "transport").length;
    const wantTransport = (p === "uk" || p === "us" || p === "japan") && myTransports < 2 && budget >= 7 && !capThreat;
    if (wantTransport) { g.buy("transport", 1); budget -= 7; }
    // core land mix — infantry-heavy when threatened, otherwise per difficulty
    const mix = capThreat ? [["infantry", 1]] : (MIXES[level(g).mix] || MIXES.balanced);
    let i = 0, guard = 0;
    while (budget >= 3 && guard++ < 100) {
      const [unit] = mix[i % mix.length];
      const c = UNITS[unit].cost;
      if (budget >= c) { g.buy(unit, 1); budget -= c; }
      i++;
    }
    g.endPurchase();
  }
  function capitalThreatened(g, p) {
    const cap = g.capitalOf(p);
    if (!cap || g.owner[cap] !== p) return true;
    let enemy = 0, mine = 0;
    for (const nb of g.space(cap).conn) {
      enemy += g.unitsAt(nb, u => !g.isFriendly(p, u.power) && UNITS[u.type].attack > 0).length;
    }
    mine = g.unitsAt(cap, u => g.isFriendly(p, u.power) && UNITS[u.type].defense > 0).length;
    return enemy > mine * 0.8;
  }

  // ---------- amphibious invasions ----------
  // Sea zones ranked by how close they are to an enemy shore: 0 = already adjacent to an
  // enemy-held coastal territory. Loaded transports sail down this gradient in noncombat.
  function invasionSeaMap(g, p) {
    const dist = new Map(), q = [];
    for (const [id, s] of Object.entries(g.map.spaces)) {
      if (!s.sea) continue;
      const onEnemyShore = s.conn.some(nb => {
        const ns = g.space(nb);
        return ns && !ns.sea && !ns.impassable && g.isHostileSpace(p, nb);
      });
      if (onEnemyShore) { dist.set(id, 0); q.push(id); }
    }
    while (q.length) {
      const cur = q.shift();
      for (const nb of g.space(cur).conn) {
        if (!g.space(nb).sea) continue;
        if (!dist.has(nb)) { dist.set(nb, dist.get(cur) + 1); q.push(nb); }
      }
    }
    return dist;
  }
  // Fill transports from adjacent friendly coasts, heaviest unit first (a tank plus an
  // infantry is the strongest legal pair). Never strips a territory's last defender.
  function loadTransports(g) {
    const p = g.current;
    for (const tr of g.units.filter(u => !u.dead && u.power === p && u.type === "transport")) {
      if (tr.usedThisTurn || g.cargoOf(tr).length >= 2) continue;
      for (const nb of g.space(tr.space).conn) {
        const s = g.space(nb);
        if (!s || s.sea || s.impassable) continue;
        const garrison = g.unitsAt(nb, x => x.power === p && UNITS[x.type].land && !x.onTransport);
        const troops = garrison.filter(x => x.moved === 0 && !UNITS[x.type].aa)
          .sort((a, b) => UNITS[b.type].cost - UNITS[a.type].cost);
        let left = garrison.length;
        for (const t of troops) {
          if (g.cargoOf(tr).length >= 2 || left <= 1) break; // leave someone holding the ground
          if (!g.canLoad(t, tr)) continue;
          try { g.loadUnit(t.id, tr.id); left--; } catch (e) { /* capacity/adjacency changed */ }
        }
        if (g.cargoOf(tr).length >= 2) break;
      }
    }
  }
  // Loaded transports steer toward the enemy shore, avoiding zones held by enemy warships
  // (a transport is defenceless, and a contested zone repels the landing anyway).
  function sailTransports(g, seaDist) {
    const p = g.current;
    for (const tr of g.units.filter(u => !u.dead && u.power === p && u.type === "transport")) {
      if (!g.cargoOf(tr).length || tr.moved >= UNITS.transport.move) continue;
      let best = null, bestD = seaDist.get(tr.space) ?? 99;
      for (const [id] of g.reachable(tr, "noncombatMove")) {
        if (!g.space(id).sea || g.isHostileSpace(p, id)) continue;
        const d = seaDist.get(id) ?? 99;
        if (d < bestD) { bestD = d; best = id; }
      }
      if (best) { try { g.moveUnit(tr.id, best, "noncombatMove"); } catch (e) {} }
    }
  }
  // Declare amphibious assaults for every loaded transport that can reach an unblocked
  // staging zone next to a worthwhile enemy coast, then fly in the air support the
  // estimate counted on. Runs before the general attack pass so that air is still free.
  function amphibiousAssaults(g) {
    const p = g.current, L = level(g);
    const loaded = g.units.filter(u => !u.dead && u.power === p && u.type === "transport" &&
      g.cargoOf(u).length && !u.usedThisTurn);
    if (!loaded.length) return;
    // which of my aircraft could join an attack on each land space (and still land after)
    const airReach = new Map();
    for (const u of g.units) {
      if (u.dead || u.power !== p || !UNITS[u.type].air || u.moved > 0 || u.onTransport) continue;
      for (const [id, info] of g.reachable(u, "combatMove")) {
        if (g.space(id).sea || !g.airCanLandAfter(u, id, info.cost)) continue;
        if (!airReach.has(id)) airReach.set(id, []);
        airReach.get(id).push(u);
      }
    }
    const claimed = new Set(); // one transport per target, so estimates stay honest
    for (const tr of loaded) {
      const cargo = g.cargoOf(tr);
      const zones = new Set([tr.space]);
      for (const [id] of g.reachable(tr, "combatMove")) if (g.space(id).sea) zones.add(id);
      let best = null;
      for (const zone of zones) {
        // an enemy surface warship here would repel the landing — stage somewhere clear
        if (g.isHostileSpace(p, zone)) continue;
        for (const nb of g.space(zone).conn) {
          const s = g.space(nb);
          if (!s || s.sea || s.impassable || claimed.has(nb)) continue;
          if (!g.isHostileSpace(p, nb) && !g.hasEnemyUnits(p, nb)) continue;
          const def = g.unitsAt(nb, x => !g.isFriendly(p, x.power) && !UNITS[x.type].facility);
          const support = airReach.get(nb) || [];
          const est = estimate(cargo.concat(support), def, true);
          if (def.length && est.win < L.winThresh) continue;
          const score = (def.length ? est.win : 1) * (val(g, nb) + 2);
          if (!best || score > best.score) best = { zone, target: nb, score };
        }
      }
      if (!best) continue;
      try {
        if (best.zone !== tr.space) g.moveUnit(tr.id, best.zone, "combatMove");
        g.offloadTransport(tr.id, best.target);
        claimed.add(best.target);
      } catch (e) { continue; /* legality changed under us — leave the troops aboard */ }
      for (const u of airReach.get(best.target) || []) {
        try {
          const r = g.reachable(u, "combatMove");
          if (r.has(best.target) && g.airCanLandAfter(u, best.target, r.get(best.target).cost))
            g.moveUnit(u.id, best.target, "combatMove");
        } catch (e) { /* already committed elsewhere */ }
      }
    }
  }

  // ---------- combat move ----------
  function combatMove(g) {
    const p = g.current;
    const L = level(g);
    // seaborne landings first — they commit transports and their air escort before the
    // general pass spends that air elsewhere
    amphibiousAssaults(g);
    // candidate targets: enemy land territories & hostile sea zones adjacent to my forces
    const targets = new Map(); // id -> attackers[]
    for (const u of g.units) {
      if (u.dead || u.power !== p || u.onTransport || UNITS[u.type].attack <= 0) continue;
      if (u.type === "aaa" || UNITS[u.type].facility) continue;
      const r = g.reachable(u, "combatMove");
      for (const [id, info] of r) {
        if (!info.hostile && !(g.space(id).sea && g.isHostileSpace(p, id))) continue;
        if (!g.hasEnemyUnits(p, id) && g.space(id).sea) continue;
        if (UNITS[u.type].air && !g.airCanLandAfter(u, id, info.cost)) continue;
        if (!targets.has(id)) targets.set(id, []);
        targets.get(id).push({ u, cost: info.cost });
      }
    }
    // score targets, best first
    const scored = [...targets.entries()].map(([id, atk]) => {
      const def = g.unitsAt(id, x => !g.isFriendly(p, x.power) && !UNITS[x.type].facility);
      const est = estimate(atk.map(a => a.u), def, !g.space(id).sea);
      return { id, atk, def, est, score: est.win * (val(g, id) + 2) - (1 - est.win) * 3 };
    }).filter(t => {
      if (!t.def.length && !g.space(t.id).sea) return true;   // free capture
      return t.est.win >= L.winThresh && t.score > 0;
    }).sort((a, b) => b.score - a.score);

    const used = new Set();
    for (const t of scored) {
      const def = g.unitsAt(t.id, x => !g.isFriendly(p, x.power) && !UNITS[x.type].facility);
      const avail = t.atk.filter(a => !used.has(a.u.id));
      if (!avail.length) continue;
      if (def.length) {
        const est = estimate(avail.map(a => a.u), def, !g.space(t.id).sea);
        if (est.win < L.winThresh) continue;
      }
      // send the smallest force that reaches the goal odds: cheapest land units first (one
      // is needed to capture), then aircraft and ships, re-checking the real odds each time
      const landT = !g.space(t.id).sea;
      avail.sort((a, b) => (landT ? (UNITS[b.u.type].land ? 1 : 0) - (UNITS[a.u.type].land ? 1 : 0) : 0) ||
        UNITS[a.u.type].cost - UNITS[b.u.type].cost);
      const goal = Math.min(0.97, L.winThresh + 0.3);
      let pick = avail;
      if (def.length) {
        pick = [];
        for (const a of avail) {
          pick.push(a);
          if (landT && !pick.some(x => UNITS[x.u.type].land)) continue;
          if (estimate(pick.map(x => x.u), def, landT, 120).win >= goal) break;
        }
      } else pick = avail.filter(a => UNITS[a.u.type].land).slice(0, 1); // walk-in: one land unit
      for (const a of pick) {
        try {
          const r = g.reachable(a.u, "combatMove");
          if (!r.has(t.id)) continue;
          if (UNITS[a.u.type].air && !g.airCanLandAfter(a.u, t.id, r.get(t.id).cost)) continue;
          g.moveUnit(a.u.id, t.id, "combatMove");
          used.add(a.u.id);
        } catch (e) { /* another move changed legality — skip */ }
      }
      // if we couldn't actually send anyone meaningful to a defended space, that's fine —
      // _collectBattles only creates battles where our units actually are.
    }
    g.endCombatMove();
  }

  // ---------- run battles (AI attacking) ----------
  function runBattles(g, Combat, humanDefends, uiHooks) {
    g.resolveUnopposed();
    for (const b of g.pendingBattles()) {
      const battle = new Combat.Battle(g, b.space, { sbr: b.sbr });
      let d, guard = 0;
      while ((d = battle.pending()) && guard++ < 400) {
        battle.decide(answer(g, battle, d));
      }
      b.resolved = true;
      if (uiHooks && uiHooks.onBattle) uiHooks.onBattle(b.space, battle);
    }
    g.endCombat();
  }

  // ---------- noncombat ----------
  function noncombat(g) {
    const p = g.current;
    const advance = level(g).advance; // easy AI turtles (holds position); others march to the front
    // distance map to nearest enemy-owned land (through friendly/neutral-free paths, land graph approx)
    const dist = enemyDistanceMap(g, p);
    // fill transports while the troops still have their full move available
    loadTransports(g);
    for (const u of g.units.slice()) {
      if (u.dead || u.power !== p || u.onTransport) continue;
      const info = UNITS[u.type];
      if (info.facility || u.moved >= info.move) continue;
      if (info.air) { landAir(g, u); continue; }
      if (info.sea) continue; // v1: fleet holds position unless landing fighters (carriers stay)
      if (!advance) continue; // easy: land units stay put
      // land units walk toward the front
      const r = g.reachable(u, "noncombatMove");
      let best = null, bestD = dist.get(u.space) ?? 99;
      for (const [id] of r) {
        const d2 = dist.get(id) ?? 99;
        if (d2 < bestD) { bestD = d2; best = id; }
      }
      if (best) { try { g.moveUnit(u.id, best, "noncombatMove"); } catch (e) {} }
    }
    // steer loaded transports toward the shore they'll assault next turn
    sailTransports(g, invasionSeaMap(g, p));
    // land any remaining aircraft
    for (const u of g.strandedAir()) landAir(g, u);
    g.endNoncombatMove();
  }
  function landAir(g, u) {
    if (u.dead || u.moved >= UNITS[u.type].move) return;
    const s = g.space(u.space);
    if (!s.sea && g.friendlyAtStart(u.space)) return; // already safe
    if (u.type === "fighter" && s.sea && g.unitsAt(u.space, x => g.isFriendly(x.power, u.power) &&
      x.type === "carrier" && g.carrierFighters(x).length < 2).length) return; // will auto-land
    const spots = g.airLandingSpots(u);
    if (!spots.length) return;
    spots.sort((a, b) => a.cost - b.cost);
    try { g.moveUnit(u.id, spots[0].space, "noncombatMove"); } catch (e) {}
  }
  function enemyDistanceMap(g, p) {
    const dist = new Map();
    const q = [];
    for (const [id, own] of Object.entries(g.owner)) {
      if (own != null && !g.isFriendly(p, own)) { dist.set(id, 0); q.push(id); }
    }
    while (q.length) {
      const cur = q.shift();
      for (const nb of g.space(cur).conn) {
        const s = g.space(nb);
        if (s.sea || s.impassable) continue;
        if (!dist.has(nb)) { dist.set(nb, dist.get(cur) + 1); q.push(nb); }
      }
    }
    return dist;
  }

  // ---------- mobilize ----------
  function mobilize(g) {
    const p = g.current;
    const dist = enemyDistanceMap(g, p);
    const ics = g.eligibleICs(p).sort((a, b) => (dist.get(a) ?? 99) - (dist.get(b) ?? 99));
    for (const buyLine of g.purchases.slice()) {
      let guard = 0;
      while (buyLine.qty > 0 && guard++ < 50) {
        let placed = false;
        for (const ic of ics) {
          try {
            if (UNITS[buyLine.unit].sea) {
              const zone = g.space(ic).conn.find(z => g.space(z).sea);
              if (!zone) continue;
              g.place(buyLine.unit, zone);
            } else if (UNITS[buyLine.unit].facility) {
              continue; // v1 AI doesn't buy ICs
            } else {
              g.place(buyLine.unit, ic);
            }
            placed = true; break;
          } catch (e) { /* try next IC */ }
        }
        if (!placed) break;
      }
    }
    g.endMobilize();
  }

  // ---------- full turn ----------
  function takeTurn(g, Combat, uiHooks) {
    purchase(g);
    combatMove(g);
    runBattles(g, Combat, false, uiHooks);
    noncombat(g);
    mobilize(g);
    g.collectIncome();
  }

  return { takeTurn, purchase, combatMove, runBattles, noncombat, mobilize, answer, estimate,
    amphibiousAssaults, loadTransports, sailTransports, invasionSeaMap };
});
