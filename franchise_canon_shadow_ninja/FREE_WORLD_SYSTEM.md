# FREE WORLD SYSTEM — LIVING NOCTURNAL METROPOLIS & 755 CE VALLEY

> **Status Summary:** `free_modern` & `free_ancient` Playable Worlds, Traffic, Pedestrians, Watermill/Canal Life, Weather & Time-of-Day Cycle: `IMPLEMENTED` · Dynamic District Ownership, Interior Entry, Multi-Chunk Streaming & NPC Dialogue: `NOT FOUND` / `PLANNED`

---

## 1. What Currently Exists in the Live 3D Engine

Players can freely switch between two sandbox environments from the Title Screen (`TitleStartOverlay.tsx`) or Pause Menu (`GameMenu.tsx`):

### A. Modern Shadow City (`free_modern` — `src/game/CityGenerator.ts`) — `IMPLEMENTED`
- **World Footprint:** `260x260`m procedural street-block layout containing 30+ architectural building archetypes (`CityArchitecture.ts`).
- **Dynamic Rooftop Encounters:** `EnemiesManager.ts` spawns active rooftop bandit squads with beacon coordinates rendered on the circular minimap radar (`radarCanvasRef`).
- **Living City Layer (`CityLivingDetails.ts`, `PedestriansManager.ts`):** Multi-lane road vehicles with signal-light stops and turns, street pedestrians who react and flee (`notifyPedestrianThreat`) when gunfire or combat occurs nearby, instanced rooftop HVAC units, water towers, fire escapes, satellite dishes, market stalls, and collectible Koban coins.
- **Atmosphere (`NightSkyEnvironment.ts`, `SpiderGame.tsx`):** Selectable `sunset`, `day`, and `night` lighting presets, nocturnal star dome + gradient sky + procedural PMREM PBR reflections on wet surfaces, storm rain streaks in nocturnal conditions.

### B. 755 CE Kurosaki Valley (`free_ancient` — `src/game/AncientEastWorld.ts`) — `IMPLEMENTED`
- **Landscape & Landmarks:** Mountain valley centered on a four-tier pagoda, lantern-lined canal crossed by an arched stone bridge with continuous curve-and-step collision (`sampleSurfaceHeight`), perimeter wall gates, bamboo scaffolding, and pine/cherry groves.
- **Living Historical Details (`AncientEastLivingDetails.ts`):** Patrol guards, peaceful townsfolk, tavern interior vignette, rotating riverside watermill, cargo carts, archery targets, sake barrels, bobbing canal boats with lanterns, swimming koi fish, circling birds, drifting mist, falling cherry petals, fireflies, gentle night rain & canal splash ripples.

---

## 2. Verified Architectural Constraints

1. **Fixed Single-Zone Bounds:** Both `CityGenerator` and `AncientEastWorld` generate a `260x260`m fixed world in memory at mode switch rather than streaming endless contiguous chunks (`TECHNICAL_LIMITS_AND_GAPS.md`).
2. **No Seamless Portal Gate Yet:** Switching between Modern City and 755 CE occurs via UI menu selector or Chapter 0 finale modal—physical walkthrough Chrono-Seam arches connecting both scenes live are `PLANNED`.
3. **Passive Ambient NPCs:** Citizens and 755 CE villagers animate and react to proximity/combat, but have zero dialogue prompts, shop interactions, or radiant side-quests yet (`NOT FOUND`).

---

## 3. Phase 2–3 Free-World Evolution Plan (`PLANNED`)

- **Chunked Sector Streaming:** Expand Shadow City from `260x260`m prototype block into streamable `200x200`m borough chunks (`Obsidian Plaza`, `Harbor Piers`, `Old Silk Quarter`, `Foundry Ward`).
- **Ambient Crime & Opportunity Events:** Live armored convoy escorts, rooftop sniper lock-ons, distressed courier calls, and Chrono-Seam micro-rifts appearing dynamically during free roam.
- **Diegetic Weather & Stealth Coupling:** Heavy storm rain dampens footstep noise while lightning flashes briefly spike enemy detection range.
- **Walk-In Safehouses & Vendors:** Seamless street-level doors into the Midtown Dojo Hideout, Hollow Lantern Tea-House, and Harbor Smuggler Stalls.
