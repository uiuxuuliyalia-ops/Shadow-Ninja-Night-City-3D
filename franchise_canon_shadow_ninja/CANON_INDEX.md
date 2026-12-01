# CANON INDEX — SHADOW NINJA: NIGHT CITY 3D

> **Purpose:** Single authoritative index binding narrative design, codebase reality, legal hygiene, and studio expansion rules for **PlayGameFree Studio**.

---

## 1. Status Classification Standard

Every feature, character, asset, or mechanic across all 27 canonical files carries one of four standardized tags:

| Tag | Meaning | Codebase Evidence Threshold |
|---|---|---|
| `IMPLEMENTED` | Live, runnable in current Vite/Three.js client | Verified handler, 3D mesh/physics, UI wiring, or local save persistence in `src/` or `public/` |
| `PARTIALLY IMPLEMENTED` | Core slice or stub exists, but lacks full RPG/backend/content depth | E.g., `Chapter 0` exists without `Chapters 1–120`; `SafeSave v2` exists without server sync or reputation |
| `PLANNED` | Designed as target canonical franchise system | Documented in canon & roadmap; scheduled for Phase 2 or Phase 3 |
| `NOT FOUND` | Absent from `src/` and `public/` | Zero code footprint (e.g., auth, leaderboards, clans, hideouts, touch controls, analytics) |

---

## 2. Canonical Naming & Originality Ledger

To guarantee complete legal separation from external entertainment properties, this index locks the **Official Canon Terminology** and documents any temporary prototype strings still present in `src/`:

| Domain | Legacy Prototype / Doc Term *(Do Not Extend)* | Official Original Canon Term | Code Status |
|---|---|---|---|
| **Modern Metropolis** | *Shin-Manhattan / Gotham / NYC / LA* | **Shadow City (Kurokage Metropolis)** | `PARTIALLY IMPLEMENTED` (`free_modern` procedural city) |
| **Ancient Era** | *Lungmen / Xiangyang / Historical Cities* | **Kurosaki Valley (755 CE — Era of the First Seal)** | `PARTIALLY IMPLEMENTED` (`free_ancient` mountain valley) |
| **Central Spire** | *Shogun Spire* | **Obsidian Spire** *(prototype subtitle uses Shogun Spire)* | `IMPLEMENTED` (`Chapter0SpireScene.ts`) |
| **Prologue Antagonist** | *Cyber-Shogun Raiden* | **Iron-Shogun Raiketsu / Kagemaru** | `IMPLEMENTED` as *Raiden* (`Chapter0SpireScene.ts`); rename queued |
| **Bio-Tech Faction** | *Gentek / Oscorp* (`CityGenerator.ts` var/texture) | **Vespera Bio-Works / Kurogane Med-Tech** | `IMPLEMENTED` as `GENTEK BIO-SYSTEMS` texture; scrub queued |
| **Mystic Artifacts** | *12 Zodiac Talismans / Dark Hand* | **12 Echo Seals of the Azure & Obsidian Currents** | `NOT FOUND` in code (`1` rotating seal prop in Ch.0) |
| **Brand Term** | *Shinobi* (SEGA trademark risk) | **Kage / Shadow / Nocturne** (or Studio-cleared mark) | `IMPLEMENTED` heavily in CSS/UI; legal clearance queued |
| **Hook & Traversal** | *Web Fluid / Web Swing / SpiderSense* (internal code) | **Kaginawa Winch / Shadow-Line / Lynx Instinct** | `IMPLEMENTED` (player-facing strings mostly Kaginawa; internal identifiers legacy) |

---

## 3. Master Document Dependency Map

```text
FRANCHISE_PASSPORT_SHADOW_NINJA.md (Executive & Legal Overview)
   ├── World & Lore Pillars
   │     ├── WORLD_CANON.md
   │     ├── NIGHT_CITY_AND_LOCATIONS.md
   │     ├── CHARACTERS_CLANS_AND_FACTIONS.md
   │     ├── NINJA_ARCHETYPES_AND_ABILITIES.md
   │     └── EQUIPMENT_WEAPONS_AND_GEAR.md
   ├── Narrative Saga (120 Chapters)
   │     ├── STORY_AND_WORLD_BIBLE.md
   │     ├── STORY_CAMPAIGN_VOL1_1_60.md
   │     └── STORY_CAMPAIGN_VOL2_61_120.md
   ├── Player Systems & Economy
   │     ├── PLAYER_IDENTITY_AND_POWER.md
   │     ├── FREE_WORLD_SYSTEM.md
   │     ├── MISSIONS_AND_ROLES.md
   │     ├── PROGRESSION_AND_SKILL_SYSTEM.md
   │     ├── ECONOMY_AND_ACCUMULATIONS.md
   │     ├── HIDEOUTS_BUSINESSES_AND_TERRITORIES.md
   │     └── GAMEPLAY_MODES.md
   ├── Growth, Social & Commerce
   │     ├── SOCIAL_HYPE_AND_SHAREABILITY.md
   │     ├── IAP_AND_MONETIZATION_DESIGN.md
   │     ├── FRANCHISE_EXPANSION_PLAN.md
   │     └── MEDIA_AND_CONTENT_PLAN.md
   └── Engineering, Data & Legal Governance
         ├── SAVE_AND_PLAYER_PROGRESS_MODEL.md
         ├── ASSET_AND_IP_REGISTER.md
         ├── TRADEMARK_AND_BRAND_RISK_REGISTER.md
         ├── TECHNICAL_LIMITS_AND_GAPS.md
         └── ROADMAP_12_MONTHS.md
```

---

## 4. Production Pipeline Rule Preservation

In accordance with existing repository engineering rules (`WORKFLOW_RULES.md`, `AGENTS.md`), no new chapter, district, or boss is programmed into `src/` without prior `.md` scene scripting, object matrix registration, and PlayGameFree Studio IP verification.
