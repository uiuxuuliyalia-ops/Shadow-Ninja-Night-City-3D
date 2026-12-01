# HIDEOUTS, BUSINESSES & TERRITORIES — PERSISTENT CITY CONTROL

> **Status Summary:** **100% `NOT FOUND` / `PLANNED`** in current `src/` codebase. (`CityGenerator` labels 5 aesthetic district names and spawns rooftop raids, while `AncientEastWorld` depicts a non-ownable riverside tavern vignette.)

---

## 1. Why This Pillar Matters for the Franchise

To fulfill **“This is who I became in Shadow City”**, the city cannot reset invisibly after every fight. Players need physical spaces that evolve alongside their career:
1. **Hideouts** (*personal sanctuary, forge, armor wall, Chrono-Seam study*).
2. **Territories** (*liberated and contested urban boroughs & 755 CE valley zones*).
3. **Businesses** (*legitimate & shadow enterprises embedding the player into daily urban life*).

---

## 2. Hideout Progression Design (`PLANNED`)

| Hideout Tier | Location | Visual Theme | Functional Stations |
|---|---|---|---|
| **Tier 1: Rooftop Bell-Loft** *(Starter)* | Abandoned attic above Old Silk Quarter | Cedar shoji screens, leaking neon skylights, workbench | Suit stand, basic sharpening stone, city radio |
| **Tier 2: Midtown Dojo Vault** | Subterranean chamber below Obsidian Plaza | Matte obsidian walls, holographic tactical map, lantern racks | Ally bunks, Cipher Terminal, Kaginawa winch forge |
| **Tier 3: Dual-Era Sanctuary** | Anchored across a stabilized Chrono-Seam | Half 755 CE bamboo pavilion, half glass telemetry deck | Full 12-Seal Resonance Pedestal, Clan Banner Hall, Custom Photo Pedestal |

---

## 3. District Territory Control Loop (`PLANNED`)

Each of Shadow City's 5 core boroughs (`Obsidian Spire Plaza`, `Neon Relay Core`, `Lantern Harbor`, `Old Silk Quarter`, `Verdant Crown Park`) plus **Kurosaki Valley (755 CE)** tracks:
- `controlPercent` (`0`–`100%`)
- `ownerFaction` (default hostile syndicate vs. Player / Allied Faction)
- `beaconsCleared` (disabling hostile jammer pylons & clearing garrisons)

**Visual Impact When Captured:**
- Rooftop billboards (`CityGenerator` billboard system) flip from hostile corporate signage to neutral civic alerts or the player's **Clan Crest**;
- Jammer interference clears on radar;
- Friendly patrols / Precinct 09 watch units appear in safe corridors;
- Unlocks **Territory Control Map** export card for the player's Shadow Profile.

---

## 4. Enterprises & Quarter Businesses (`PLANNED`)

Players (especially *Territory Holders* & *Information Brokers*) can invest Influence/Kobans into restoring district nodes:
- **Lantern Tea-House *(Old Silk Quarter / Kurosaki)*:** Supplies discounted healing elixirs and broker rumors.
- **Relay Repair Workshop *(Neon Relay Core)*:** Crafts smoke bombs, shurikens, and faster grapple cooldown tuning.
- **Harbor Watch Pier *(Lantern Harbor)*:** Generates capped collection payouts tied to active play sessions (never infinite idle exploitation) and discounts armor plates.
- **Sky-Garden Apothecary *(Verdant Crown Park)*:** Unlocks Seal resonance refills and clean-route fast travel.
