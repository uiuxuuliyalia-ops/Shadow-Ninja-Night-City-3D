# NIGHT CITY & LOCATIONS — SHADOW CITY & KUROSAKI ATLAS

> **Status Summary:** 1 Modern Grid (`CityGenerator.ts`, 5 internal district labels) + 1 Ancient Valley (`AncientEastWorld.ts`) + 1 Spire Boss Deck (`Chapter0SpireScene.ts`): `IMPLEMENTED` · Multi-City / 20-Node Streaming Atlas & Interiors: `PLANNED` / `NOT FOUND`

---

## 1. Canonical Geography Overview

Rather than copying real-world cities or external comic-book skylines, all urban spaces belong to the original city-state of **Shadow City** (*Kurokage Metropolis*) and its historical mirror in the **Kurosaki Valley (755 CE)**.

---

## 2. Shadow City's Five Core Boroughs *(Verified Against `CityGenerator.ts`)*

Notice that `src/game/CityGenerator.ts` already defines five internal `district` tags (`cyber_core`, `shogun_plaza`, `harbor_pier`, `old_market`, `zen_park`) and localized mission district strings in `src/game/SpiderGame.tsx`. Below is the canonical harmonization:

| Code District Tag | Canonical Borough Name | Architectural Identity | Gameplay Role | Status |
|---|---|---|---|---|
| `shogun_plaza` | **Obsidian Spire Plaza** | Towering glass/obsidian megastructures, holographic rings, helipads | Executive stronghold of Kurogane Directorate; Ch.0 apex landmark | `IMPLEMENTED` (exterior blocks) |
| `cyber_core` | **Neon Relay Core** | High-density glass skyscrapers, rooftop billboards, HVAC arrays, relay dishes | Fast grapple-swing canyons, data terminal hacking hubs | `IMPLEMENTED` (rooftops & traffic) |
| `harbor_pier` | **Lantern Harbor & Iron Piers** | Granite seawalls, cargo shipping containers, industrial hangars | Contraband docks of Crimson Consortium; protection & raid missions | `IMPLEMENTED` (pier geometry & seawalls) |
| `old_market` | **Old Silk Quarter** | Mid-rise brick/timber-hybrid facades, neon lanterns, awnings, tight alleys | Social stealth, Hollow Lantern brokers, courier drop points | `IMPLEMENTED` (mixed blocks & lanterns) |
| `zen_park` | **Verdant Crown Park** | Open green plaza, sakura canopies, stone paths, low sightlines | Neutral ground, Chrono-Seam resonance garden, civilian sanctuary | `IMPLEMENTED` (park plaza) |

---

## 3. Ancient Era Zone: The Kurosaki Valley *(755 CE)*

| Landmark / Zone | Code File | Interactive / Visual Elements | Status |
|---|---|---|---|
| **Four-Tier Pagoda Compound** | `AncientEastWorld.ts` | Timber eaves, kumimono brackets, amber lanterns, rooftop parkour | `IMPLEMENTED` |
| **Arched Stone Canal Bridge** | `AncientEastWorld.ts` | Curved collision ramp (`sampleSurfaceHeight`), stepped stairs, railings | `IMPLEMENTED` |
| **Lantern Canal & Barge Piers** | `AncientEastWorld.ts` | Bobbing boats, floating lanterns, koi fish, expanding water ripples | `IMPLEMENTED` |
| **Riverside Watermill & Tavern Quarter** | `AncientEastLivingDetails.ts` | Rotating watermill wheel, sake barrels, carts, archery targets, townsfolk | `IMPLEMENTED` |
| **Jade Cavern of the First Seal** | `PROLOGUE_SCRIPT` heritage -> Canon Ch.2 | Subterranean flooded vault housing the Featherweight Seal | `PLANNED` / `NOT FOUND` |
| **Nightingale Hall (*Uguisubari* Pavilion)** | Canon Ch.1 | Creaking acoustic floorboard stealth test & shoji eavesdropping | `PLANNED` / `NOT FOUND` |

---

## 4. Expanded 20-Node Franchise World Atlas *(Phase 2–3 Growth)*

To replace legacy prototype references to real-world / third-party city names (`Shin-Manhattan`, `Gotham`, `Miami-Vice`, `Lungmen`, etc.), the 120-chapter campaign spans **20 original Shadow City Sectors & Historical Mirror Valleys**:

1. **Obsidian Spire Crest ↔ Highland Belltower (755 CE)** *(Ch. 0 & 115–120)*
2. **Lantern Harbor Pier 04 ↔ Misty Salt Weir (756 CE)** *(Ch. 7–12)*
3. **Old Silk Quarter ↔ Hidden Bamboo Vale (1579 CE)** *(Ch. 13–18)*
4. **Foundry Ward ↔ Ironmasters' Gorge (1581 CE)** *(Ch. 19–24)*
5. **Tidebreak Terminal ↔ Coral Fleet Cove (1555 CE)** *(Ch. 25–30)*
6. **Velvet Crown Heights ↔ Starlight Court (1086 CE)** *(Ch. 31–36)*
7. **Clockwork Railward ↔ Basalt Keep (1576 CE)** *(Ch. 37–42)*
8. **Mirage Oasis Casino Row ↔ Painted Sandstone Caves (690 CE)** *(Ch. 43–48)*
9. **Foghorn Span & Bayfront ↔ Black-Ship Anchorage (1609 CE)** *(Ch. 49–54)*
10. **Coral Expressway ↔ Island Citadel (1429 CE)** *(Ch. 55–60)*
11. **Kurogane Foundry Ring ↔ Capital Moat (1638 CE)** *(Ch. 61–66)*
12. **Floodgate Canals ↔ Outer Siege Earthworks (1615 CE)** *(Ch. 67–72)*
13. **Scaffold Labyrinth ↔ Merchant Lodge (1662 CE)** *(Ch. 73–78)*
14. **Sub-Rail Exchange ↔ Celestial Archive Tunnels (1421 CE)** *(Ch. 79–84)*
15. **Signal Crown Towers ↔ Border Beacon Ridge (1592 CE)** *(Ch. 85–90)*
16. **Vertical Sky-Botanicals ↔ Strait Fortress (1511 CE)** *(Ch. 91–96)*
17. **Soot-Brick Foundry Docks ↔ River Watchhouse (1676 CE)** *(Ch. 97–102)*
18. **Amber Clock-Spire ↔ Alchemist Stone Bridge (1600 CE)** *(Ch. 103–108)*
19. **Strait Crossing Overpass ↔ Sea-Chain Harbor (1453 CE)** *(Ch. 109–114)*
20. **Heart of the Chrono-Seam ↔ Summit of Twin Currents (Timeless)** *(Grand Finale)*
