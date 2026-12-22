# WoW Forever Rogue BiS — Tier 1, Pre-Raid, Budget & Rotations

A static, interactive BiS ledger and rotation reference for **Gnome Rogue (Alliance)** in **WoW: Forever** (patch 1.60.1, Tier 1 live 9 Dec 2026), fact-checked and refreshed **17 Dec 2026**, with the **22 Dec 2026 rotation and budget update** on top.

Open `index.html` in a browser — no build step, no dependencies, works offline from `file://`.

## What is in the explorer

- **Spec tabs:** Combat, Assassination, Subtlety.
- **Goals:** Tier 1 Raid, Pre-Raid, and a low-effort **Budget Pre-Raid list for every spec**:
  - **Combat budget** — Teddys’ Shadowcraft 5pc + Devilsaur 2pc plan (~851 DPS on his profile, swords or daggers). Our 50,000-iteration engine check on the same list (Combat fixture, Gnome) disagrees on daggers: Dal’Rend’s swords 980.5 DPS vs 924.9 for Shanker + Distracting (−5.7%) — use swords for Combat.
  - **Assassination budget (new 22 Dec)** — Teddys’ plan with daggers, simmed by us on the MythicSim engine with the Gnome 31/20/0 Mutilate profile (50,000 iterations, 95% CI ≈ ±0.4–0.5 DPS): 1,009 DPS base; Alcor’s Sunrazor +1.67%, Heartseeker +1.47%, Bonescraper +1.26%, Felstriker +6.85%. Every slot is a real one-item sim, with alternatives; deltas under ~1 DPS are marked as noise.
  - **Subtlety budget** — same plan with Subtlety’s 12/8/31 Hemorrhage build (1,078 DPS base, 50,000 iterations). Updated 22 Dec for Teddys’ 16 Dec Death Mark guide and our sims: Barman Shanker is a placeholder; Heartseeker / Persuader / Teebu’s + Distracting sim 1,096 (+1.61–1.66%), Ironfoe 1,100 (+1.96%), Felstriker 1,145 (+6.14%); Sword of Zeal (+0.32%) and Dal’Rend’s pair (−0.13%) are the zero-gold slow-weapon options. Deltas under ~1 DPS are noise.
- **Tier 1 / Pre-Raid:** MythicSim’s 16 Dec sims (Subtlety 1,235, Assassination 1,166, Combat tier-list 1,166; pre-raid 1,187 / 1,124 / 1,094). MythicSim refreshed its pages again on 22 Dec — noted in the changelog; these tables remain the 16–17 Dec snapshot.
- **Weapon combinations** per goal with simmed or sourced DPS; pick a pair and the DPS tile updates.
- **Every slot** shows the item, its stats, where to get it and a **drop-rate / acquisition chip** (`15.27% drop`, `Quest reward`, `Crafted / AH`, `75 Reals`, `Exalted`, `Not recorded` …).
- **Alternatives** per slot merge every guide we track: MythicSim per-item % DPS deltas, ConquestCapped hit-capped / no-gold picks, and Teddys’ budget picks (tagged `CC hit-cap`, `CC all-out`, `CC no-gold`, `Budget`, `Sim BiS`, `Upgrade · Sim`).
- **Checklists** per spec/goal saved in `localStorage`; Horde-only options are hidden by default for an Alliance rogue.
- **Live tooltips** from the Wowhead Forever database; icons from Zamimg with a monogram fallback when offline.

## Rotation — “Best moves” (new 22 Dec)

One card per spec, with a spec switcher: priority list top to bottom, opener and sustain loops, cooldown rules, guide notes, and the **budget option** for that spec with every simmed weapon combo.

- **Subtlety** — Teddys’ 16 Dec Death Mark guide: Death Mark on cooldown (never delayed for Slice & Dice), Garrote 100% via Ghostly Strike or Vanish, Shank on cooldown, Hemorrhage builder, Rupture on expiry, Slice & Dice only when free (Thistle Tea in Death Mark #2, 2+ Darkmantle procs, dying targets). Opener, pool phase, second Death Mark burn and sustain loop are laid out step by step. 3/3 Improved SnD over Lethality; slow main hand over daggers. Cross-checked with MythicSim’s `forever_hemorrhage` APL and MrBruenj’s 18 Dec raid guide.
- **Combat** — MythicSim `combat_sinister_strike` APL + NeverFF (22 Dec): keep Slice & Dice rolling, Shank on cooldown, Sinister Strike → Eviscerate at 4–5 CP, Blade Flurry on 2+ targets; budget option = Teddys’ 851 DPS set (swords or daggers).
- **Assassination** — MythicSim `forever_mutilate` APL + NeverFF + Teddys’ Mutilate guide: Mutilate → Slice & Dice, Shank on cooldown, Eviscerate at 4–5 CP, Cold Blood with a 5-CP Eviscerate; no stealth or Rupture in the reference rotation. Budget option = the simmed 1,009 DPS dagger list.
- The Quick reference cards also show each spec’s four best moves at a glance and link to the full rotation.

## Other sections

- **Quick reference:** one card per spec — best moves, highest-DPS talent tree, hit caps with how each list meets them, stat priority and best raid consumable per slot.
- **Grimstitch Armor (Tier 1 set):** 2/3/4/5-piece bonuses, an interactive set planner with the Artisan’s Tier crafted limit, Rousing Seed Pod toggle, token turn-ins and Leatherworking recipes.
- **Current raids:** Barrow Deeps (10), Hyjal Summit (20) and Onyxia’s Lair (40) — entrances, attunement, bosses, rogue loot with drop rates, Tier 1 house rules.
- **DPS & stats:** MythicSim charts (tier list, pre-raid → Tier 1, budget vs all-out), caveats, EP priority, hit caps and hit math, weapon-type bonuses, Gnome racials, weapon ranking, trinket swaps, Simonize’s 124-buff rogue sheet cross-check.
- **Enchants & consumables**, **sources**, **changelog** and **FAQ** (including “I just got Barman Shanker — why does Subtlety say to drop daggers?”).

## Sources (as of 22 Dec 2026)

- **Teddys** — [“WoW Forever Subtlety Rogue Death Mark Endgame PvE Guide”](https://youtu.be/YZP8oxQ0ups) (YouTube, 16 Dec 2026) — Subtlety rotation, Imp SnD vs Lethality, slow MH vs daggers, Vanish/Garrote rules
- **Teddys** — [“Comprehensive Assassination Rogue PvE Guide – WoW Forever”](https://youtu.be/HNwnul9sLJ0) — Mutilate rotation and priorities
- **MrBruenj** — [“WoW Forever Rogue Raid Guide: Builds, Rotation, Consumeables & BiS Gear”](https://youtu.be/C3CtkgQ1m8s) (18 Dec 2026) — raid spec picks and poisons
- **NeverFF** — [WoW Forever rogue spec guides](https://www.neverff.com/wow-forever/specs/rogue) (updated 22 Dec 2026) — rotation cross-checks
- **MythicSim forever-engine** (open source, MIT) — [sage3648/mythicsim-forever-engine](https://github.com/sage3648/mythicsim-forever-engine) commit `9ba158bdd`, including its rotation APLs; used for our Subtlety, Assassination and Combat budget checks (50,000 iterations, 95% CI ≈ ±0.4–0.5 DPS, re-checked on a second independent 50,000-iteration seed — every key weapon combo matched within 0.08 DPS)
- **MythicSim** — WoW Forever Rogue BiS pages (simmed 16 Dec 2026; refreshed 22 Dec 2026), tier list, stat priority, consumables
- **ConquestCapped** — Combat Rogue BiS, raids overview, Tier set, tokens, raid guides (13–15 Dec 2026)
- **Teddys** — [“Rogue Budget Pre-Raid BiS in WoW Forever”](https://youtu.be/91bgS6FpYCU) (budget plan)
- **Simonize** — [WoW Forever rogue spreadsheet](https://docs.google.com/spreadsheets/d/1jhVXKJ-9VJ_RNWD6qJNWlyJdAnZtTa_HqmPAW-dh5uY) (Rogue Discord cross-check, 124 buffs)
- **Icy Veins**, **Wowhead Forever** — general guides, item tooltips, drop chances and 1.60.1 client data

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell and section containers |
| `styles.css` | Dark theme, gold accent, responsive layout |
| `app.js` | Rendering, filters, rotations, tooltips, checklists, Grimstitch planner |
| `data.js` | Generated data: items, compiled lists, rotation data, raids, DPS, stats, sources |

## Disclaimer

Unofficial fan-made guide, not affiliated with Blizzard Entertainment. DPS numbers belong to their respective simulators and profiles; drop rates and item values can change with hotfixes. No WoW or Battle.net files were read or modified.
