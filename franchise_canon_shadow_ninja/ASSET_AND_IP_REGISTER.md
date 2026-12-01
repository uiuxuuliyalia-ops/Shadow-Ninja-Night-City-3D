# ASSET & IP REGISTER — CODEBASE PROVENANCE AUDIT

> **Audit Scope:** All source files in `src/`, static files in `public/`, `package.json`, `metadata.json`, `index.html`, and `/docs/`.  
> **Ownership Rule:** Zero external rights are claimed unless explicitly verified in-repo (e.g., open-source npm packages or procedural project code).

---

## 1. Master Asset Provenance Table

| Asset Category | Specific File / Location | Origin / License Status | Risk | Recommended Action |
|---|---|---|---|---|
| **Game Engine & UI Code** | `src/App.tsx`, `src/game/*.ts(x)`, `src/components/*.tsx` | Authored TypeScript/React code (`App.tsx` carries `SPDX-License-Identifier: Apache-2.0` header) | **Medium** *(internal legacy IP names in comments & files)* | Keep original code; scrub third-party names & remove unused `SpidermanModel.ts`. |
| **Unused Legacy Character Rig** | `src/game/SpidermanModel.ts` (`classic`, `symbiote`, `miles`) | Procedural Three.js code written for earlier prototype; unused by `SpiderGame.tsx` | **HIGH** | **Delete file** (no active runtime dependency). |
| **3D City & Valley Geometry** | `CityGenerator.ts`, `CityArchitecture.ts`, `AncientEastWorld.ts`, `Chapter0SpireScene.ts` | 100% procedural Three.js `BufferGeometry` & `InstancedMesh` (zero external `.glb`/`.fbx` imports) | **Low** | Clean; verify silhouette/billboard text only. |
| **Procedural Textures** | `CityArchitecture.ts`, `AncientEastMaterials.ts`, `AncientEastWorld.ts`, `NightSkyEnvironment.ts` | 100% procedural Canvas2D & `ImageData` generation | **Medium** *(1 billboard string)* | Replace `"GENTEK BIO-SYSTEMS"` sign in `CityGenerator.ts:962` and internal `oscorpMat`/`bugleMat` vars. |
| **Music & Sound Effects** | `src/game/SoundEngine.ts` | 100% procedural Web Audio API synthesis (zero external `.mp3`/`.wav`/`.ogg` files) | **Low** | Clean; full studio provenance verifiable in source. |
| **UI Icons & Brand SVG** | `lucide-react` (`^0.546.0`), `PlayGameFreeLogo.tsx`, `ShinobiCrest.tsx` | `lucide-react` (ISC License); custom inline SVGs | **Low / Medium** | `PlayGameFreeLogo.tsx` clean; rename `ShinobiCrest.tsx` branding if `SHINOBI` mark is retired. |
| **Web Fonts** | `index.html:14` (`JetBrains Mono`, `Plus Jakarta Sans`, `Tektur`) | SIL Open Font License 1.1 (OFL), fetched via Google Fonts CDN | **Low-Medium** | Download `.woff2` + `OFL.txt` into `public/fonts/` for self-hosted offline/CSP compliance. |
| **AI-Generated / Reference Files** | `public/assets/aistudio/` (`4` PNGs + `promt_ca6d2ab6.txt`) | Unreferenced raw reference assets & design prompt mentioning *Marvel's Spider-Man*, *Manhattan*, *Mixamo* | **HIGH** | **Remove `public/assets/aistudio/` immediately**; do not ship unverified AI references or raw third-party prompts in `public/`. |
| **SDK & Packaging** | `public/games/pgf-sdk.js`, `package.json` (`three`, `react`, `motion`, `express`, `vite`, `@google/genai`) | PlayGameFree micro-SDK + MIT/Apache-2.0 npm deps (`@google/genai` is unused by runtime game) | **Low** | Remove unused `@google/genai` if no server/client AI runtime calls exist, or isolate cleanly. |
| **Legacy Documentation** | `STORY_AND_CAMPAIGN.md`, `docs/PROLOGUE_SCRIPT.md`, `docs/cities/*.md`, `docs/franchise_ideas/*.md` | Draft design docs with heavy external franchise & AI image prompts | **HIGH (Commercial)** | Retain strictly as private internal archive; exclude from public franchise press/marketing kits; use `franchise_canon_shadow_ninja/` as public canon. |

---

## 2. Explicit Confirmation Gap Notice

- **AI Images (`public/assets/aistudio/*.png`):** Origin, model terms, and exclusivity are **NOT CONFIRMED**; exclude from shipping builds.
- **External Payment Marks (`Stripe`, `Xsolla` in `ShopModal`):** Mentioned as UI payment provider labels in client mock checkout only; **NO confirmed merchant agreements or live SDK integrations exist in repo.**
