/* Position loader — turns a transcribed board (from screenshots of a real game) into an
   engine Game running the STANDARD Axis & Allies 1942 Second Edition rules.

   Every house rule the app offers is forced OFF here (Super Bomber / Super Fighter,
   Hard-AI income bonus, optional Turkish straits closure, SBR interceptors, total
   victory), whatever a saved game or the caller says. The analyzer never reads them.

   Position file (JSON):
   {
     "side": "allies",                 // whose advice: "axis" | "allies"
     "toMove": "uk",                   // power whose turn it is now
     "phase": "purchase",              // optional, default purchase
     "round": 4,                       // optional
     "ipc": { "uk": 12 },              // unspent IPCs in each bank (optional)
     "control": { "egypt": "germany" },// ONLY territories whose controller differs from the
                                       // printed starting owner. "neutral" is not allowed.
     "units": {                        // EVERY unit on the board, by space then power
       "egypt":  { "germany": { "inf": 3, "tank": 2 } },
       "sz17":   { "germany": { "bb": 1, "transport": [["inf", "tank"], []] } },
       "sz35":   { "japan":   { "carrier": 2, "fighter": 4 } }
     },
     "factories": ["germany", "india"],// optional: the FULL list of factory sites. Omit to use
                                       // the starting factories (owned by whoever holds them)
                                       // plus any "factory" listed in units.
     "icDamage": { "germany": 4 },     // optional damage markers on factories
     "notes": "free text"              // ignored
   }
   Spaces, powers and units accept ids, printed names and common shorthand
   ("Sea Zone 17", "sz 17", "Karelia", "USSR", "inf", "arm", "bb", "ac"...). */
"use strict";

global.window = global.window || {};
require("../../static/js/map-data.js");
const MAP = global.window.MAP_DATA;
const Engine = require("../../static/js/engine.js");
require("../../static/js/combat.js"); // installs the combat/landing helpers on Game
const { Game, UNITS, POWERS, SIDES } = Engine;
const P = require("../../static/js/position.js")(Engine, MAP);

module.exports = Object.assign({ MAP, Engine, Game, UNITS, POWERS, SIDES }, P);
