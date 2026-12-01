# WORLD CANON — TWO ERAS ON ONE NIGHT'S EDGE

> **Status Summary:** Dual-Era Playable Worlds (`free_modern` & `free_ancient`) + `Chapter 0` Chrono-Rift Finale: `PARTIALLY IMPLEMENTED` · Causal Cross-Era World Mutation Engine: `NOT FOUND` / `PLANNED`

---

## 1. Foundational World Cosmology

The universe of **Shadow Ninja: Night City 3D** rests on a single original premise: **Time did not merely move forward—it fractured along twelve ancient resonance faultlines.**

Beneath **Shadow City** (*Kurokage Metropolis*), deep geothermal stone preserves the ruins of the **Kurosaki Valley (755 CE)**. During the ancient **Rift of the Silent Stream**, twelve **Echo Seals** forged by twin mythic currents—the **Azure Current** (wind, motion, perception, swiftness) and the **Obsidian Current** (stone, shield, shadow, flame)—shattered across centuries.

Wherever a Resonance Seam opens, two eras physically collide:
- Rainwater from modern glass towers falls onto 8th-century cedar eaves;
- Digital security arrays suffer electromagnetic interference near buried jade altars;
- A choice made in the ancient valley alters which vault, bridge, or clan holds power in Shadow City twelve centuries later.

---

## 2. The Two Polar Realities

### Era A: Shadow City *(21st-Century Nocturnal Metropolis)* — `PARTIALLY IMPLEMENTED`
- **Visual Signature:** Wet obsidian asphalt (`#070910`), electric cyan telemetry glow (`#00E5FF`), crimson syndicate strobes (`#FF2A6D`), indigo horizon reflections (`NightSkyEnvironment.ts`).
- **Atmosphere & Physics (`IMPLEMENTED`):** Procedural multi-tier skyscrapers, rooftop water towers and HVAC fans, street traffic with turning intersections and traffic lights, pedestrians reacting to combat, nocturnal starfield dome and PMREM reflection environment (`CityGenerator.ts`, `CityLivingDetails.ts`, `PedestriansManager.ts`).
- **Power Reality:** Shadow City is governed outwardly by civic bureaucracy and **Vigilance Precinct 09**, but controlled vertically from penthouse helipads by the **Kurogane-Kage Directorate**, **Crimson Docks Consortium**, and underground **Hollow Lantern Archive**.

### Era B: The Kurosaki Valley *(755 CE — Era of the First Seal)* — `PARTIALLY IMPLEMENTED`
- **Visual Signature:** Moonlit mountain ridges, amber silk lanterns (`#FFB703`), weathered timber, mossy masonry, drifting cherry-blossom petals, gentle night drizzle with canal splash ripples (`AncientEastWorld.ts`, `AncientEastMaterials.ts`, `AncientEastLivingDetails.ts`).
- **Atmosphere & Physics (`IMPLEMENTED`):** Four-tier wooden pagoda, navigable arched stone bridge over a lantern canal, bobbing wooden barges, animated watermill wheel, townsfolk and spear guards, tavern interior props, archery targets, rice-paper shoji aesthetics.
- **Power Reality:** The highland **Order of Ao-Nagare** preserves discipline, stealth craft, and the **Seven Scrolls of the Silent Tide** against rising warlord ironmasters of the early Kurogane forge lineage.

---

## 3. The Three Laws of the Shadow City Canon

1. **Law of Physical Cause Across Centuries (`PLANNED`):** Past eras are not simulations. Protecting an 8th-century artisan lineage or hiding a key beneath a pagoda stone unlocks a concrete safehouse tunnel or weakens a syndicate vault in modern Shadow City.
2. **Law of Vertical Asymmetry (`IMPLEMENTED`):** Street level belongs to traffic, civic crowds, and armored patrols; the skyline belongs to agility, grapple anchors, stealth observation, and momentum.
3. **Law of Earned Legend (`PARTIALLY IMPLEMENTED`):** Power comes through mastery of blade timing, movement physics, tactical gear, allies, and faction leverage—never ungrounded fantasy omnipotence or pay-to-win shortcuts.

---

## 4. What Exists vs. What Remains Planned

| World System | Current Codebase State | Status |
|---|---|---|
| Modern 3D Metropolis (`260x260`m grid, traffic, pedestrians, weather, 3 times of day) | `CityGenerator.ts` + `SpiderGame.tsx` | `IMPLEMENTED` |
| Ancient 755 CE Kurosaki Valley (pagoda, arched bridge, canal, townsfolk, mill, rain) | `AncientEastWorld.ts` + `AncientEastLivingDetails.ts` | `IMPLEMENTED` |
| Chapter 0 Spire Cold Open & Chrono-Rift Vortex transition | `Chapter0SpireScene.ts` | `IMPLEMENTED` |
| Multi-district streaming beyond `260x260`m | Fixed static block bounds | `NOT FOUND` / `PLANNED` |
| Causal Chrono-Seam state linking 755 CE flags to modern map | Isolated mode switches only | `NOT FOUND` / `PLANNED` |
| Enterable interiors (Hideouts, Tea-Houses, Syndicate Vaults) | Exterior props & open tavern vignette only | `PARTIALLY IMPLEMENTED` |
