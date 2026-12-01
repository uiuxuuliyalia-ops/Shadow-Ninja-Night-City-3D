# STORY & WORLD BIBLE — THE SAGA OF SHADOW CITY

> **Status Summary:** Prologue Cold-Open (`Chapter 0`) Story Beats & Subtitles: `IMPLEMENTED` (`SpiderGame.tsx`, `Chapter0SpireScene.ts`, `localization.ts`) · Chapters 1–120 Campaign Script & Causal Choice System: `PLANNED` / `NOT FOUND`

---

## 1. Dramatic Core & Themes

- **Central Tragedy:** Two sworn disciples raised under **Master Tengu** in the 755 CE Kurosaki Valley diverge during the **Night of Black Powder**. One chooses total control through iron and cybernetic preservation (**Kagemaru** / prototype: *Raiden*); the other preserves silent freedom across centuries (**Kaito Ren**, *Shadow Lynx*).
- **Thematic Tension:** *Freedom vs. Engineered Order* · *Historical Memory vs. Corporate Erasure* · *Self-Forged Legend vs. Clan Dogma*.
- **Player Moral Engine *(Planned)*:** Kaito does not merely defeat bosses—he decides what fills the vacuum afterward (Civic Watch restoration, Hollow Lantern intel treaties, Clan protection, or autonomous shadow deterrence).

---

## 2. Structural Architecture of the Saga

| Act / Volume | Chapters | Era Balance | Core Narrative Conflict | Code Status |
|---|---|---|---|---|
| **Prologue Cold Open** | **Chapter 0** | 21st-Century Spire Apex -> 755 CE Flashback Rift | Storm-lashed Spire confrontation; fall-grapple; Bullet Time parry; jammer destruction; Chrono-Seam fall back to 755 CE | `IMPLEMENTED` (`Chapter0SpireScene.ts`) |
| **Prologue Foundation** | **Chapters 1–3** | 755 CE Kurosaki -> First Crossing into Shadow City | Betrayal investigation in the monastery, Jade Cavern Seal recovery, Master Tengu's sacrifice, arrival in modern Shadow City | `PLANNED` (`docs/PROLOGUE_SCRIPT.md` script draft exists; code `NOT FOUND`) |
| **Volume I** | **Chapters 4–60** | Lower Shadow City Boroughs <-> Early Historical Valleys (8th–16th c.) | Dismantling Harbor smuggling, breaking into Old Silk brokers, unmasking corporate bio-labs, gathering Azure Echo Seals 1–6 | `PLANNED` / `NOT FOUND` |
| **Volume II** | **Chapters 61–120** | Upper Spires & Global Seam Anchors <-> Late Historical Strongholds | Direct war inside the Kurogane-Kage Directorate, Obsidian Seals 7–12, reconciling/defeating Kagemaru, stabilizing the Heart of the Seam | `PLANNED` / `NOT FOUND` |

---

## 3. Canonical Rules for Narrative & Worldbuilding

1. **Zero Imported Franchises:** No external universes, licensed cities, comic-book corporations, or copyrighted artifacts enter Shadow City's canon.
2. **Every Choice Leaves a Trace:** Planned `storyChoices` flags track whether Kaito spared lieutenants, shielded civilians, leaked dossiers, or purified Rift beacons.
3. **Dual-Era Continuity:** Objects discovered in 755 CE (*Kurosaki stone seals, forge marks, family ledgers*) reappear as architectural mysteries or vault keys in modern Shadow City.
4. **Pipeline Discipline:** Every future chapter added to `src/` must first pass the scripted scene matrix (`WORKFLOW_RULES.md`) scrubbed of legacy IP collisions.
