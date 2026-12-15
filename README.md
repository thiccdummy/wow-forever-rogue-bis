# WoW Forever Rogue BiS — Tier 1, Pre-Raid & Budget

A static, interactive BiS ledger for **Gnome Rogue (Alliance)** in **WoW: Forever** (patch 1.60.1, Tier 1 live 9 Dec 2026), last updated **15 Dec 2026**.

Open `index.html` in a browser — no build step, no dependencies, works offline from `file://`.

## What is in the explorer

- **Spec tabs:** Combat, Assassination, Subtlety.
- **Goals:** Tier 1 Raid, Pre-Raid, and a low-effort Budget Pre-Raid list (Combat).
- **Weapon combinations:** pick a pair (e.g. Mace + Dagger BiS, Maces, Swords, Dal’Rend’s pair, Barman Shanker + Distracting Dagger, no-Felstriker pair) and the DPS tile updates.
- **Every slot** shows the item, its stats, where to get it and a **drop-rate / acquisition chip** (`15.27% drop`, `Quest reward`, `Crafted / AH`, `75 Reals`, `Exalted`, `Not recorded` …).
- **Alternatives** per slot merge every guide we track: MythicSim per-item % DPS deltas, ConquestCapped hit-capped / no-gold picks, and Teddys’ budget picks (tagged `CC hit-cap`, `CC all-out`, `CC no-gold`, `Budget`, `Sim BiS`).
- **Checklists** per spec/goal saved in `localStorage`; Horde-only options are hidden by default for an Alliance rogue.
- **Live tooltips** from the Wowhead Forever database; icons from Zamimg with a monogram fallback when offline.

## Other sections

- **Grimstitch Armor (Tier 1 set):** 2/3/4/5-piece bonuses, an interactive set planner with the Artisan’s Tier crafted limit, Rousing Seed Pod toggle, token turn-ins and Leatherworking recipes.
- **Current raids:** Barrow Deeps (10), Hyjal Summit (20) and Onyxia’s Lair (40) — entrances, attunement, bosses, rogue loot with drop rates, Tier 1 house rules.
- **DPS & stats:** MythicSim charts (tier list, pre-raid → Tier 1, budget vs all-out), caveats, Combat EP priority, hit caps and hit math, weapon-type bonuses, Gnome racials, weapon ranking, trinket swaps.
- **Enchants & consumables**, **sources**, **changelog** and **FAQ**.

## Sources (as of 15 Dec 2026)

- **MythicSim** — WoW Forever Rogue BiS (sims posted 14–15 Dec 2026, provisional, 10,000 iterations)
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
