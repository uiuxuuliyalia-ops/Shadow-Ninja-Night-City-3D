# TRADEMARK & BRAND RISK REGISTER

> **Purpose:** Identify every trademark, character name, location name, and stylistic overlap inside `src/`, `public/`, `index.html`, `metadata.json`, and legacy `docs/` so PlayGameFree Studio can ship commercially without third-party IP disputes.  
> **Disclaimer:** This is a technical & design risk audit—not formal legal advice. Confirmed registration status requires clearance in target jurisdictions (US/EU/JP/CN/RU).

---

## 1. Critical & High-Risk Collisions

| # | Term / Element | Where Found in Repo | Overlapping Third-Party IP / Mark | Severity | Corrective Action |
|---|---|---|---|---|---|
| 1 | **`SHINOBI`** *(in UI, SVG, CSS, strings)* | `ShinobiCrest.tsx`, `index.html` (*"3D Cyber Shinobi"*), `index.css` (`.font-shinobi`), `localization.ts` (`Shinobi Bag`, `Shadow Shinobi`), `NinjaModel.ts`, `ShopModal.tsx` | **SEGA Corporation** owns long-standing registered trademarks for **SHINOBI** in Class 9 / 41 (video games). | **CRITICAL** | Scrub `"Shinobi"` from game titles, metadata, logo badges, item names, and marketing copy before store/portal release (replace with **Shadow**, **Kage**, **Vigil**, or **Shadow-Clan**). |
| 2 | **`Cyber-Shogun Raiden` / `Raiden`** | `Chapter0SpireScene.ts` (`raidenPos`, `raidenHp`, etc.), `SpiderGame.tsx`, `localization.ts` (`ch0BossName`, subtitles) | Famous character mark across *Metal Gear* (Konami), *Mortal Kombat* (Warner Bros.), *Genshin Impact* (HoYoverse), and *Raiden* arcade series (Seibu Kaihatsu). | **HIGH** | Rename boss display name & refactored code identifiers to original canon name **Iron-Shogun Kagemaru** or **Raiketsu**. |
| 3 | **`Night City`** | `metadata.json`, `index.html`, `localization.ts`, working title *Shadow Ninja: Night City* | Strongly associated globally in gaming with *Cyberpunk 2077* / *Cyberpunk RED* (CD Projekt / R. Talsorian Games). | **MEDIUM-HIGH** | Evaluate trademark clearance in key markets; establish **Shadow City** (*Kurokage*) as in-world city name and prepare clean commercial subtitle option (*Shadow Ninja: Shadow City 3D* or *Shadow Ninja: Eclipse Skyline*). |
| 4 | **`GENTEK BIO-SYSTEMS`**, **`oscorpMat`**, **`bugleMat`** | `src/game/CityGenerator.ts` (lines 958–963, 1526–1527); legacy docs | `Gentek` is a central fictional corporation in *Prototype*; `Oscorp` & `Daily Bugle` are *Marvel/Sony* trademarks. | **HIGH** | Change billboard sign `"GENTEK BIO-SYSTEMS"` to `"VESPERA BIO-WORKS"` or `"KUROGANE MED-TECH"`, and rename internal variables `oscorpMat`/`bugleMat`. |
| 5 | **`SpidermanModel.ts`, `SpiderGame.tsx`, `SpiderPhysics.ts`, `webFluid`, `spiderSense`, `spidey_lang`** | `src/game/SpidermanModel.ts` (`classic`, `symbiote`, `miles`); `src/game/SpiderGame.tsx`; `src/game/saveSystem.ts:132` | *Marvel's Spider-Man* / Sony character, suit, and power terminology. | **HIGH** | **Delete `SpidermanModel.ts`**; refactor `Spider*`/`webFluid`/`spiderSense` identifiers during modularization (`NinjaGame`, `TraversalPhysics`, `GrappleCharge`, `LynxInstinct`); preserve only internal save migration key silently if needed. |
| 6 | **Unused AI Reference Folder (`public/assets/aistudio/`)** | `public/assets/aistudio/promt_ca6d2ab6.txt` + 4 PNGs | Explicit prompt text quoting `"Marvel's Spider-Man"`, `"Manhattan"`, `"Mixamo"`. | **HIGH** | Delete or exclude `public/assets/aistudio/` completely from static serving. |
| 7 | **`Lungmen`** | `localization.ts` (`Ancient Lungmen 755 AD`), `docs/` | Real-world UNESCO heritage site name (Luoyang Longmen) + major fictional city name in *Arknights*. | **MEDIUM** | Transition canonical ancient valley name to **Kurosaki Valley (755 CE)** in future localization passes. |
| 8 | **Legacy Docs IP References (`Cyberpunk`, `GTA`, `Naruto`, `Marvel`, `DC`, `Batman`, `Gotham`, `Assassin's Creed`, `Jackie Chan 12 Talismans / Dark Hand`)** | `STORY_AND_CAMPAIGN.md`, `docs/CITIES_COMPETITOR_ANALYSIS.md`, `docs/franchise_ideas/*`, `docs/cities/*` | Direct references to external protected franchises & artifacts. | **HIGH** *(if published)* | Confine old docs strictly to private dev archive; publish & build exclusively from `franchise_canon_shadow_ninja/`. |

---

## 2. Clean Original Studio Marks to Protect

- **PlayGameFree Studio** (`PlayGameFreeLogo.tsx`, `pgf-sdk.js`) — verify primary studio wordmark & shield emblem filing strategy.
- **Kaito Ren / Shadow Lynx** — verify originality prior to merch production.
- **Kurogane-Kage Directorate / Order of Ao-Nagare / Kurosaki Valley / Hollow Lantern Archive** — clean original faction & location names introduced by this canon overhaul.
