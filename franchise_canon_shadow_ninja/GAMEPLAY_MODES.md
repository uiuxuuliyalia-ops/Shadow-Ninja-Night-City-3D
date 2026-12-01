# GAMEPLAY MODES — LIVE BUILD AUDIT & FUTURE EXPANSION

> **Status Summary:** 3 Core Modes (`mission_ch0`, `free_modern`, `free_ancient`) `IMPLEMENTED` · Stealth Trial, Time-Attack Runner, Clan Defense & Creator Challenge Modes: `NOT FOUND` / `PLANNED`

---

## 1. Currently Playable Modes (`src/game/WorldTypes.ts`, `TitleStartOverlay.tsx`, `GameMenu.tsx`)

### Mode 1: `mission_ch0` — Chapter 0: *Edge of the Future* (`IMPLEMENTED`)
- **Setting:** 170m skyscraper helipad (`Chapter0SpireScene.ts`).
- **Gameplay:** Skippable dramatic intro cutscene -> fall & `RMB/E` gargoyle Kaginawa grapple -> Bullet Time dart parrying (`LMB/V`) -> Boss Duel against Cyber-Shogun Raiden *(canon target rename: Iron-Shogun Kagemaru)* featuring destructible jammer pylons, explosive cryo tanks, HVAC air launcher, weapon crates, and health cabinet -> Chrono-Rift finale transition (`+300` Koban).

### Mode 2: `free_modern` — Modern Shadow City Free Roam (`IMPLEMENTED`)
- **Setting:** `260x260`m procedural metropolis (`CityGenerator.ts`) with `sunset`, `day`, and `night` atmosphere presets.
- **Gameplay:** Unlimited rooftop parkour, wall-running, Kaginawa swinging, coin collecting, plus auto-spawning rooftop syndicate combat squads (`EnemiesManager.ts`) tracked on the circular radar with `+500` score / `+150` XP / `+200` Koban mission completion loops.

### Mode 3: `free_ancient` — Ancient East *(755 CE Kurosaki Valley)* (`IMPLEMENTED`)
- **Setting:** Atmospheric mountain valley (`AncientEastWorld.ts`, `AncientEastLivingDetails.ts`).
- **Gameplay:** Peaceful nocturnal exploration across the four-tier pagoda, curved arched stone canal bridge, lantern-lit river boats, rotating watermill, townsfolk, guards, tavern vignette, cherry petals, fireflies, and gentle rain ripples. *(Combat missions & stealth quests in 755 CE are `PLANNED`.)*

---

## 2. Planned Expansion Modes (Phase 2–3)

| Planned Mode | Core Rules & Win Condition | Primary Tie-In | Status |
|---|---|---|---|
| **Campaign Saga (`Vol. 1` & `Vol. 2`)** | Linear + branching 120-chapter dual-era campaign progression | `STORY_CAMPAIGN_VOL1` / `VOL2` | `NOT FOUND` / `PLANNED` |
| **Shadow Runner Time Trial** | Point-to-point rooftop grapple checkpoints against ghost records | Shadow Runner Role & Leaderboards | `NOT FOUND` / `PLANNED` |
| **Ghost Infiltration Gauntlet** | Zero-alarm, zero-kill or pure-stealth warehouse/vault clears graded S+–C | Infiltrator Role & Stealth Scorecard | `NOT FOUND` / `PLANNED` |
| **Hideout Sanctuary Hub** | Walkable 3D safehouse with weapon wall, skill altar & era gate | Hideouts & Customization | `NOT FOUND` / `PLANNED` |
| **Weekly Clan Siege Defense** | Timed multi-wave defense of a contested district landmark feeding Faction Wars | Clan Leader & Territory Holder | `NOT FOUND` / `PLANNED` |
| **Creator Challenge Seeds** | Deterministic rule-modified runs shareable via deep-link URL | Social Hype & Shareability | `NOT FOUND` / `PLANNED` |
