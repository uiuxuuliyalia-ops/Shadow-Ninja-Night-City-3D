# MISSIONS & ROLES — THE 8 MISSION TYPES & 7 PLAYER ROLES

> **Status Summary:** Chapter 0 Scripted Boss Sequence + Repeatable Rooftop Combat Squad Raids: `IMPLEMENTED` · Modular Quest Engine, 7 Career Role Loops & Remaining 6 Mission Categories: `PLANNED` / `NOT FOUND`

---

## 1. Current Mission Implementation Reality

Inspecting `src/game/SpiderGame.tsx` confirms only **two interactive mission patterns** currently run in code:
1. **`mission_ch0` (`Chapter0SpireScene.ts`):** Linear 5-phase scripted opener (`intro_cutscene` -> `fall_grapple` -> `bullet_parry` -> `boss_duel` -> `finale_rift`).
2. **Rooftop Raid Spawner (`free_modern`):** Spawns a squad of bandits (`thug`, `brute`, `ranged`, `ninja`) on a distant rooftop building, displays district label + distance + counter on HUD, rewards `+500` score, `+150` XP, and `+200` Koban coins upon clearing (`missionComplete`), with optional 2x rewarded ad claim (`startNextRaid()`).

---

## 2. Canonical Eight-Category Mission Matrix

| # | Mission Category | Core Objectives & Mechanics | Primary Role Synergy | Current Code Status |
|---|---|---|---|---|
| 1 | **Main Campaign** | Story-driven multi-phase chapters across Shadow City & 755 CE (`Vol. 1` & `Vol. 2`) | All Roles | `PARTIALLY IMPLEMENTED` (Ch.0 only) |
| 2 | **Faction Missions** | Reputation contracts for *Ao-Nagare*, *Precinct 09*, *Hollow Lantern*, or *Glass Veils* | Clan Leader, Info Broker | `NOT FOUND` / `PLANNED` |
| 3 | **Clan Missions** | Coordinated weekly clan tasks, safehouse defenses, syndicate vault raids | Clan Leader | `NOT FOUND` / `PLANNED` |
| 4 | **Investigation Missions** | Forensics via Resonant Sight, clue inspection, audio eavesdropping, terminal tracing | Scout, Info Broker | `NOT FOUND` / `PLANNED` |
| 5 | **Stealth Missions** | Zero-alarm infiltration, light/lantern neutralization, behind-back takedowns, disguise passes | Infiltrator | `PARTIALLY IMPLEMENTED` (stealth takedown mechanic exists; zero-alarm quest scoring `NOT FOUND`) |
| 6 | **Protection Missions** | Escorting couriers, shielding 755 CE bridges/caravans, defusing saboteur charges | Protector | `NOT FOUND` / `PLANNED` |
| 7 | **Territory Missions** | Multi-wave garrison clears, jammer takedowns, permanent borough flag-raising | Territory Holder, Shadow Runner | `PARTIALLY IMPLEMENTED` (rooftop combat wave exists without territory flip) |
| 8 | **Seasonal Events** | Limited-time Chrono-Storm anomalies, Eclipse Boss gauntlets, nocturnal lantern festivals | All Roles | `NOT FOUND` / `PLANNED` |

---

## 3. Seven Player Career Roles — Operational Loop Summary

1. **Shadow Runner:** Timed high-velocity rooftop relays & aerial intercept routes (*Rewards: Kobans, Agility XP, Grapple Trails*).
2. **Scout:** High-altitude perch recon, beacon triangulation & 755 CE shrine mapping (*Rewards: Radar Coverage, Optics Modules*).
3. **Clan Leader:** Operative recruitment, hideout defense orchestration & weekly banner standings (*Rewards: Clan Prestige, Squad Summons*).
4. **Protector:** Non-lethal rescues, civilian intervention & missile deflection (*Rewards: Civic Trust, Armor Upgrades, Guardian Titles*).
5. **Infiltrator:** Ghost clears, smoke ambushes & zero-detection vault thefts (*Rewards: 2x Ghost Multipliers, Phantom Masks*).
6. **Information Broker:** Cipher theft, double-agent intelligence brokering & boss blackmail (*Rewards: Intel Currency, Faction Discounts*).
7. **Territory Holder:** Sector liberation, workshop/business fortification & patrol management (*Rewards: Borough Control Map, Hideout Perks*).

*(Full 7-subsection breakdown per role lives in [`../FRANCHISE_PASSPORT_SHADOW_NINJA.md`](../FRANCHISE_PASSPORT_SHADOW_NINJA.md) Section 6.)*
