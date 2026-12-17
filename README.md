# WoW Forever Rogue BiS — Tier 1, Pre-Raid & Budget

A static, interactive BiS ledger for **Gnome Rogue (Alliance)** in **WoW: Forever** (patch 1.60.1, Tier 1 live 9 Dec 2026), fact-checked and refreshed **17 Dec 2026**.

Open `index.html` in a browser — no build step, no dependencies, works offline from `file://`.

## What is in the explorer

- **Quick reference (new):** one card per spec with the highest-DPS talent tree (Combat 21/30/0, Assassination 31/20/0, Subtlety 12/8/31), hit & expertise caps with how each list meets them, EP stat priority and the best raid consumable in every slot.
- **Spec tabs:** Combat, Assassination, Subtlety.
- **Goals:** Tier 1 Raid, Pre-Raid, and a low-effort Budget Pre-Raid list (Combat and Subtlety). Combat Tier 1 is built from MythicSim’s DPS tier-list raid build (13 slots, 1,166 DPS) because its 16 Dec BiS pages no longer publish a Combat Tier 1 list; Assassination and Subtlety Tier 1 are MythicSim’s 12-slot raid sets (1,166 and 1,235 DPS). Subtlety’s budget list applies Teddys’ budget strategy to a dagger build (Barman Shanker + Distracting Dagger, Shadowcraft 5pc + Devilsaur 2pc) and was simmed on MythicSim’s open-source engine (forever-engine `f12f3f66c`, Skyborne Hemorrhage profile, 10,000 iterations): 1,079 DPS base, with simmed weapon combos and one-item upgrade swaps.
- **Weapon combinations:** pick a pair (e.g. Mace + Dagger BiS, Maces, Swords, Dal’Rend’s pair, Shanker + Distracting Dagger, Heartseeker + Distracting, Shanker + Skilled Fighting Blade, Felstriker upgrade) and the DPS tile updates.
- **Cross-check with Simonize’s sheet:** the Rogue Discord community spreadsheet (wowsims.com/forever, 124 buffs) is shown in DPS & stats — armor combos, weapons, trinkets, rings/amulets/cloaks/ranged — and its findings are folded in: new trinket alternatives (Highborne Research Tablet, Bolt’s Charged Eyeball, Seal of the Dawn, Flamebreak Talisman, Molten Heart of the Mountain), non-dagger/Heartseeker Subtlety budget weapon combos, and the Shadowcraft Belt + Dawn Armor budget swap.
- **Every slot** shows the item, its stats, where to get it and a **drop-rate / acquisition chip** (`15.27% drop`, `Quest reward`, `Crafted / AH`, `75 Reals`, `Exalted`, `Not recorded` …).
- **Alternatives** per slot merge every guide we track: MythicSim per-item % DPS deltas, ConquestCapped hit-capped / no-gold picks, and Teddys’ budget picks (tagged `CC hit-cap`, `CC all-out`, `CC no-gold`, `Budget`, `Sim BiS`).
- **Checklists** per spec/goal saved in `localStorage`; Horde-only options are hidden by default for an Alliance rogue.
- **Live tooltips** from the Wowhead Forever database; icons from Zamimg with a monogram fallback when offline.

## Other sections

- **Grimstitch Armor (Tier 1 set):** 2/3/4/5-piece bonuses, an interactive set planner with the Artisan’s Tier crafted limit, Rousing Seed Pod toggle, token turn-ins and Leatherworking recipes.
- **Current raids:** Barrow Deeps (10), Hyjal Summit (20) and Onyxia’s Lair (40) — entrances, attunement, bosses, rogue loot with drop rates, Tier 1 house rules.
- **DPS & stats:** MythicSim charts (tier list, pre-raid → Tier 1, budget vs all-out), caveats, Combat EP priority, hit caps and hit math, weapon-type bonuses, Gnome racials, weapon ranking, trinket swaps.
- **Enchants & consumables**, **sources**, **changelog** and **FAQ**.

## Sources (as of 17 Dec 2026)

- **Simonize — WoW Forever rogue spreadsheet (Rogue discord):** [Google Sheets](https://docs.google.com/spreadsheets/d/1jhVXKJ-9VJ_RNWD6qJNWlyJdAnZtTa_HqmPAW-dh5uY) — independent 124-buff wowsims comparisons used as a cross-check
- **MythicSim forever-engine** (open source, MIT) — [sage3648/mythicsim-forever-engine](https://github.com/sage3648/mythicsim-forever-engine) commit `9ba158bdd`; used for our Subtlety budget pre-raid sims (10,000 iterations, Skyborne Hemorrhage profile)
- **MythicSim** — WoW Forever Rogue BiS (sims re-run 16 Dec 2026, engine 9ba158bdd, provisional, 10,000 iterations)
- **ConquestCapped** — Combat Rogue BiS, raids overview, Tier set, tokens, raid guides (13–15 Dec 2026)
- **Teddys** — [“Rogue Budget Pre-Raid BiS in WoW Forever”](https://youtu.be/91bgS6FpYCU) (YouTube, 10:41)
- **Icy Veins** — WoW Forever Rogue guides (25 Nov 2026)
- **Wowhead Forever** — item pages, tooltips, drop chances and 1.60.1 engine data

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell and section containers |
| `styles.css` | Dark theme, gold accent, responsive layout |
| `app.js` | Rendering, filters, tooltips, checklists, Grimstitch planner |
| `data.js` | Generated data: items, compiled lists, raids, DPS, stats, sources |

## Disclaimer

Unofficial fan-made guide, not affiliated with Blizzard Entertainment. DPS numbers belong to their respective simulators and profiles; drop rates can change with hotfixes. No WoW or Battle.net files were read or modified.
