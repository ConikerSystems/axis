/* Position loader — shared by the app (Load a position) and the node analyzer
   (tools/analyze.js). Turns a transcribed board from a real game into an engine Game on
   the STANDARD 1942 Second Edition rules: every house rule is forced off.
   Format: see tools/analyzer/README.md. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.Position = factory(root.Engine, root.MAP_DATA);
})(typeof self !== "undefined" ? self : this, function (Engine, MAP) {
  "use strict";
  const { Game, UNITS, POWERS, SIDES } = Engine;
  // The only options the analyzer ever runs with: the printed rules.
  const STANDARD_OPTIONS = Object.freeze({
    straits: false, interceptors: false, totalVictory: false, superBomber: false, aiLevel: "normal",
  });

  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

  const POWER_ALIASES = {
    soviet: "soviet", soviets: "soviet", sovietunion: "soviet", ussr: "soviet", russia: "soviet", russian: "soviet", ru: "soviet",
    germany: "germany", german: "germany", ger: "germany", ge: "germany",
    uk: "uk", unitedkingdom: "uk", britain: "uk", british: "uk", greatbritain: "uk", gb: "uk",
    japan: "japan", japanese: "japan", jpn: "japan", ja: "japan", jp: "japan",
    us: "us", usa: "us", unitedstates: "us", america: "us", american: "us",
  };
  const UNIT_ALIASES = {
    infantry: "infantry", inf: "infantry", i: "infantry",
    artillery: "artillery", art: "artillery", arty: "artillery",
    tank: "tank", tanks: "tank", armor: "tank", armour: "tank", arm: "tank", tnk: "tank",
    aaa: "aaa", aa: "aaa", aagun: "aaa", antiaircraft: "aaa", antiaircraftgun: "aaa",
    factory: "factory", ic: "factory", industrialcomplex: "factory",
    fighter: "fighter", fighters: "fighter", ftr: "fighter", fig: "fighter",
    bomber: "bomber", bombers: "bomber", bmr: "bomber", bom: "bomber",
    submarine: "submarine", sub: "submarine", subs: "submarine", ss: "submarine",
    transport: "transport", transports: "transport", trn: "transport", tran: "transport", tt: "transport",
    destroyer: "destroyer", destroyers: "destroyer", dd: "destroyer", des: "destroyer",
    cruiser: "cruiser", cruisers: "cruiser", ca: "cruiser", cru: "cruiser",
    carrier: "carrier", carriers: "carrier", ac: "carrier", cv: "carrier", aircraftcarrier: "carrier",
    battleship: "battleship", battleships: "battleship", bb: "battleship",
  };
  // Common short names a screenshot or a player would use for a space.
  const SPACE_ALIASES = {
    karelia: "karelia_s_s_r", ukraine: "ukraine_s_s_r", kazakh: "kazakh_s_s_r", buryatia: "buryatia_s_s_r",
    yakut: "yakut_s_s_r", evenki: "evenki_national_okrug", bulgaria: "bulgaria_romania", romania: "bulgaria_romania",
    balkans: "bulgaria_romania", nwe: "northwestern_europe", nweurope: "northwestern_europe", holland: "northwestern_europe",
    indochina: "french_indo_china_thailand", fic: "french_indo_china_thailand", frenchindochina: "french_indo_china_thailand",
    philippines: "philippine_islands", hawaii: "hawaiian_islands", eus: "eastern_united_states", easternus: "eastern_united_states",
    eusa: "eastern_united_states", wus: "western_united_states", westernus: "western_united_states", wusa: "western_united_states",
    cus: "central_united_states", centralus: "central_united_states", ecan: "eastern_canada", wcan: "western_canada",
    safrica: "union_of_south_africa", southafrica: "union_of_south_africa", sa: "union_of_south_africa",
    ieafrica: "italian_east_africa", ethiopia: "italian_east_africa", sudan: "anglo_egyptian_sudan",
    fwa: "french_west_africa", fea: "french_equatorial_africa", congo: "belgian_congo", madagascar: "french_madagascar",
    transjordan: "trans_jordan", jordan: "trans_jordan", sfe: "soviet_far_east", far_east: "soviet_far_east",
    eaus: "eastern_australia", waus: "western_australia", eastaustralia: "eastern_australia", westaustralia: "western_australia",
    solomons: "solomon_islands", carolines: "caroline_islands", wake: "wake_island", iwo: "iwo_jima",
    uk: "united_kingdom", britain: "united_kingdom", england: "united_kingdom", berlin: "germany", moscow: "russia",
    tokyo: "japan", london: "united_kingdom", washington: "eastern_united_states", rome: "italy", paris: "france",
    ne: "northwestern_europe", westrussia: "west_russia", wrussia: "west_russia",
  };

  function resolvePower(p) {
    const k = POWER_ALIASES[norm(p)];
    if (!k) throw new Error(`Unknown power "${p}" (use soviet, germany, uk, japan, us)`);
    return k;
  }
  function resolveUnit(u) {
    const k = UNIT_ALIASES[norm(u)];
    if (!k) throw new Error(`Unknown unit "${u}"`);
    if (k === "superbomber") throw new Error("Super Bomber is a house rule — not used in analysis");
    return k;
  }
  let _spaceIndex = null;
  function spaceIndex() {
    if (_spaceIndex) return _spaceIndex;
    _spaceIndex = new Map();
    for (const [id, s] of Object.entries(MAP.spaces)) {
      _spaceIndex.set(norm(id), id);
      _spaceIndex.set(norm(s.name), id);
      if (s.sea) {
        const n = id.replace(/^sz/, "");
        _spaceIndex.set("sz" + n, id); _spaceIndex.set("seazone" + n, id); _spaceIndex.set("z" + n, id);
      }
    }
    for (const [a, id] of Object.entries(SPACE_ALIASES)) if (!_spaceIndex.has(norm(a))) _spaceIndex.set(norm(a), id);
    return _spaceIndex;
  }
  function resolveSpace(name) {
    const key = norm(name);
    const idx = spaceIndex();
    if (/^\d+$/.test(key) && MAP.spaces["sz" + key]) return "sz" + key;
    if (idx.has(key)) return idx.get(key);
    // unique prefix of a printed name or id
    const hits = new Set();
    for (const [k, id] of idx) if (k.startsWith(key) && key.length >= 3) hits.add(id);
    if (hits.size === 1) return [...hits][0];
    if (hits.size > 1) throw new Error(`Space "${name}" is ambiguous: ${[...hits].join(", ")}`);
    throw new Error(`Unknown space "${name}"`);
  }

  const PLAYERS = {};
  for (const p of POWERS) PLAYERS[p] = { type: "human", name: p };

  /** Standard opening position (round 1, Soviet purchase) on the standard rules. */
  function startingGame(seed = 1) {
    return new Game({ mapData: MAP, seed, players: PLAYERS, options: Object.assign({}, STANDARD_OPTIONS) });
  }

  /** Build a Game from a position spec. Returns { game, side, me, warnings }. */
  function loadPosition(spec, opts = {}) {
    const warnings = [];
    if (!spec || typeof spec !== "object") throw new Error("position must be an object");
    const side = String(spec.side || "").toLowerCase();
    if (side !== "axis" && side !== "allies") throw new Error('position.side must be "axis" or "allies"');
    const toMove = resolvePower(spec.toMove || "soviet");

    const g = startingGame(opts.seed || 1);
    g.options = Object.assign({}, STANDARD_OPTIONS); // belt and braces: never a house rule

    // ---- territory control ----
    for (const [name, who] of Object.entries(spec.control || {})) {
      const id = resolveSpace(name);
      const s = MAP.spaces[id];
      if (s.sea) throw new Error(`control: ${s.name} is a sea zone`);
      if (s.impassable || g.owner[id] == null) throw new Error(`control: ${s.name} is neutral/impassable — cannot be controlled in 1942.2`);
      g.owner[id] = resolvePower(who);
    }

    // ---- units ----
    if (spec.units) {
      g.units = []; g.nextUnitId = 1;
      // factories
      if (Array.isArray(spec.factories)) {
        for (const name of spec.factories) {
          const id = resolveSpace(name);
          if (MAP.spaces[id].sea) throw new Error(`factory in sea zone ${id}`);
          g._spawn("factory", g.owner[id], id);
        }
      } else {
        for (const line of MAP.setup) if (line.unit === "factory") g._spawn("factory", g.owner[line.space], line.space);
      }
      for (const [spaceName, byPower] of Object.entries(spec.units)) {
        const sid = resolveSpace(spaceName);
        const s = MAP.spaces[sid];
        if (!s.sea && s.impassable) throw new Error(`units in impassable/neutral ${s.name}`);
        for (const [powerName, list] of Object.entries(byPower || {})) {
          const power = resolvePower(powerName);
          for (const [unitName, qtyOrCargo] of Object.entries(list || {})) {
            const type = resolveUnit(unitName);
            const info = UNITS[type];
            if (type === "factory") {
              if (s.sea) throw new Error(`factory in sea zone ${s.name}`);
              if (!g.unitsAt(sid, u => u.type === "factory").length) g._spawn("factory", g.owner[sid], sid);
              continue;
            }
            if (s.sea && !info.sea && !info.air) throw new Error(`${type} at sea in ${s.name} — list it as transport cargo, e.g. "transport": [["inf","tank"]]`);
            if (!s.sea && info.sea) throw new Error(`${type} on land in ${s.name}`);
            if (Array.isArray(qtyOrCargo)) {
              if (type !== "transport") throw new Error(`only transports take a cargo list (${type} in ${s.name})`);
              for (const cargo of qtyOrCargo) {
                const t = g._spawn("transport", power, sid);
                const items = (cargo || []).map(resolveUnit);
                if (items.length > 2 || items.filter(x => x !== "infantry").length > 1 || items.some(x => !UNITS[x].land))
                  throw new Error(`transport in ${s.name} carries ${items.join("+")} — max one land unit plus one infantry`);
                for (const c of items) {
                  const cu = g._spawn(c, power, sid);
                  cu.onTransport = t.id;
                }
              }
            } else {
              const n = Number(qtyOrCargo);
              if (!Number.isInteger(n) || n < 0) throw new Error(`bad quantity for ${type} in ${s.name}: ${qtyOrCargo}`);
              for (let i = 0; i < n; i++) g._spawn(type, power, sid);
            }
            if (!s.sea && g.owner[sid] && !g.isFriendly(power, g.owner[sid]))
              warnings.push(`${power} ${type} sits in ${s.name}, which is controlled by ${g.owner[sid]} — check the control list`);
          }
        }
      }
      // seat fighters on carriers: own carriers first, then allied decks
      for (const z of new Set(g.units.filter(u => u.type === "carrier").map(u => u.space))) {
        const carriers = g.unitsAt(z, u => u.type === "carrier");
        const figs = g.unitsAt(z, u => u.type === "fighter" && !u.onCarrier);
        for (const c of carriers) {
          const mine = figs.filter(f => !f.onCarrier && f.power === c.power);
          const allied = figs.filter(f => !f.onCarrier && f.power !== c.power && g.isFriendly(f.power, c.power));
          for (const f of mine.concat(allied)) { if (g.carrierFighters(c).length >= 2) break; f.onCarrier = c.id; }
        }
      }
      for (const u of g.units) {
        if (UNITS[u.type].air && MAP.spaces[u.space].sea && !u.onCarrier)
          warnings.push(`${u.power} ${u.type} at sea in ${u.space} with no carrier deck — only legal mid-turn`);
        if (UNITS[u.type].air && u.type === "bomber" && MAP.spaces[u.space].sea)
          warnings.push(`bomber at sea in ${u.space} — bombers can never end a turn at sea`);
      }
      // factory ownership follows territory control
      for (const f of g.units) if (f.type === "factory") f.power = g.owner[f.space];
    }

    for (const [name, dmg] of Object.entries(spec.icDamage || {})) {
      const id = resolveSpace(name);
      const cap = 2 * (MAP.spaces[id].ipc || 0);
      g.icDamage[id] = Math.min(Number(dmg) || 0, cap);
    }
    for (const [p, v] of Object.entries(spec.ipc || {})) g.ipc[resolvePower(p)] = Number(v) || 0;
    if (spec.round) g.round = Number(spec.round);
    g.turnIndex = POWERS.indexOf(toMove);
    g.phase = spec.phase || "purchase";
    g.purchases = []; g.moves = []; g.assaults = {}; g.battles = [];
    g.capturedThisTurn = new Set(); g.declaredSeaAttacks = new Set();
    g._snapshotTurnStart();

    for (const p of POWERS) if (!g.capitalHeld(p)) warnings.push(`${p} capital is held by ${g.owner[g.capitalOf(p)]} — ${p} collects no income and cannot buy`);
    return { game: g, side, toMove, warnings };
  }

  return { STANDARD_OPTIONS, loadPosition, startingGame, resolveSpace, resolvePower, resolveUnit };
});
