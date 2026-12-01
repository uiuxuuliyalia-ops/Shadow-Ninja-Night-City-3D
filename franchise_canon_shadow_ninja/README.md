# SHADOW NINJA: NIGHT CITY 3D — OFFICIAL FRANCHISE CANON

> **Studio:** PlayGameFree Studio  
> **Working Title:** *Shadow Ninja: Night City 3D* *(Sub-setting: Shadow City / Kurokage Metropolis ↔ Kurosaki Valley, 755 CE)*  
> **Root Passport:** [`../FRANCHISE_PASSPORT_SHADOW_NINJA.md`](../FRANCHISE_PASSPORT_SHADOW_NINJA.md)  
> **Why Two Documentation Layers Exist:**
> - [`../docs/franchise_ideas/`](../docs/franchise_ideas/) & [`../STORY_AND_CAMPAIGN.md`](../STORY_AND_CAMPAIGN.md) — **Legacy prototype brainstorm archive** (contains third-party comparative references and early uncleaned draft names preserved for historical traceability only).  
> - **`franchise_canon_shadow_ninja/` *(this folder)*** — **Clean, 100% original PlayGameFree Studio canon**, scrubbed of external franchise references, bound directly to verified codebase facts (`IMPLEMENTED`, `PARTIALLY IMPLEMENTED`, `PLANNED`, `NOT FOUND`), and matching the structural standard of *Neon Drift* and *Wizard War*.

---

## Navigation Across All 26 Canon Documents

| Domain | Document | Scope | Truth Status |
|---|---|---|---|
| **Index** | [`CANON_INDEX.md`](./CANON_INDEX.md) | Master cross-reference & canon rules | Active Reference |
| **World & Places** | [`WORLD_CANON.md`](./WORLD_CANON.md) | Dual-era cosmology, Chrono-Seam, Law of Causality | `PARTIALLY IMPLEMENTED` |
| **Locations** | [`NIGHT_CITY_AND_LOCATIONS.md`](./NIGHT_CITY_AND_LOCATIONS.md) | Shadow City boroughs, Kurosaki Valley, 20 landmark nodes | `PARTIALLY IMPLEMENTED` |
| **Characters & Clans** | [`CHARACTERS_CLANS_AND_FACTIONS.md`](./CHARACTERS_CLANS_AND_FACTIONS.md) | 6 original factions, protagonists, antagonists, code mapping | `PARTIALLY IMPLEMENTED` |
| **Archetypes** | [`NINJA_ARCHETYPES_AND_ABILITIES.md`](./NINJA_ARCHETYPES_AND_ABILITIES.md) | 12 Echo Seals, 7 Scrolls, traversal & combat styles | `PARTIALLY IMPLEMENTED` |
| **Gear & Arsenal** | [`EQUIPMENT_WEAPONS_AND_GEAR.md`](./EQUIPMENT_WEAPONS_AND_GEAR.md) | Suits, outfits, kaginawa, katanas, looted weapons | `IMPLEMENTED` / `PLANNED` |
| **Story Bible** | [`STORY_AND_WORLD_BIBLE.md`](./STORY_AND_WORLD_BIBLE.md) | Themes, central conflict, three-act dual-era arc | `PARTIALLY IMPLEMENTED` |
| **Campaign Vol. 1** | [`STORY_CAMPAIGN_VOL1_1_60.md`](./STORY_CAMPAIGN_VOL1_1_60.md) | Chapters 0–60 (10 arcs across Shadow City & 755 CE) | `PARTIALLY IMPLEMENTED` (Ch.0 only) |
| **Campaign Vol. 2** | [`STORY_CAMPAIGN_VOL2_61_120.md`](./STORY_CAMPAIGN_VOL2_61_120.md) | Chapters 61–120 (Global Fractures & Chrono-Spire finale) | `PLANNED` / `NOT FOUND` |
| **Player Identity** | [`PLAYER_IDENTITY_AND_POWER.md`](./PLAYER_IDENTITY_AND_POWER.md) | *"This is who I became in Shadow City"*, power curve, titles | `PARTIALLY IMPLEMENTED` |
| **Free World** | [`FREE_WORLD_SYSTEM.md`](./FREE_WORLD_SYSTEM.md) | Modern free roam, 755 CE valley, pedestrians, traffic, weather | `IMPLEMENTED` / `PLANNED` |
| **Missions & Roles** | [`MISSIONS_AND_ROLES.md`](./MISSIONS_AND_ROLES.md) | 7 Player Career Roles & 8 Mission Categories | `PARTIALLY IMPLEMENTED` |
| **Progression** | [`PROGRESSION_AND_SKILL_SYSTEM.md`](./PROGRESSION_AND_SKILL_SYSTEM.md) | XP/levels, 4 active skills, Seal/Scroll expansion | `PARTIALLY IMPLEMENTED` |
| **Economy** | [`ECONOMY_AND_ACCUMULATIONS.md`](./ECONOMY_AND_ACCUMULATIONS.md) | Koban coins, Shinobi Bag, 30-day calendar, multi-currency plan | `PARTIALLY IMPLEMENTED` |
| **Hideouts & Turf** | [`HIDEOUTS_BUSINESSES_AND_TERRITORIES.md`](./HIDEOUTS_BUSINESSES_AND_TERRITORIES.md) | Safehouse hubs, borough capture, legitimate/shadow enterprises | `NOT FOUND` / `PLANNED` |
| **Modes** | [`GAMEPLAY_MODES.md`](./GAMEPLAY_MODES.md) | Ch.0 Cold Open, Free Modern, Free Ancient, future modes | `IMPLEMENTED` / `PLANNED` |
| **Social & Hype** | [`SOCIAL_HYPE_AND_SHAREABILITY.md`](./SOCIAL_HYPE_AND_SHAREABILITY.md) | Shadow Profile, 9 shareable cards, creator contests | `NOT FOUND` / `PLANNED` |
| **Monetization** | [`IAP_AND_MONETIZATION_DESIGN.md`](./IAP_AND_MONETIZATION_DESIGN.md) | Ethical non-P2W catalog, ad policy, server verification gaps | `PARTIALLY IMPLEMENTED` |
| **Expansion** | [`FRANCHISE_EXPANSION_PLAN.md`](./FRANCHISE_EXPANSION_PLAN.md) | Multi-year PlayGameFree Studio ecosystem growth | `PLANNED` |
| **Media & Content** | [`MEDIA_AND_CONTENT_PLAN.md`](./MEDIA_AND_CONTENT_PLAN.md) | Novels, tabletop faction duel game, WebAudio OST, merch | `PLANNED` |
| **Save Model** | [`SAVE_AND_PLAYER_PROGRESS_MODEL.md`](./SAVE_AND_PLAYER_PROGRESS_MODEL.md) | SafeSave v2 audit vs. 22-field `SaveState` v3 spec | `PARTIALLY IMPLEMENTED` |
| **Asset & IP Audit** | [`ASSET_AND_IP_REGISTER.md`](./ASSET_AND_IP_REGISTER.md) | File-by-file asset provenance, audio, fonts, AI content | Active Audit |
| **Trademark Risks** | [`TRADEMARK_AND_BRAND_RISK_REGISTER.md`](./TRADEMARK_AND_BRAND_RISK_REGISTER.md) | Collision analysis (`SHINOBI`, `Raiden`, `Gentek`, etc.) | Active Audit |
| **Tech Gaps** | [`TECHNICAL_LIMITS_AND_GAPS.md`](./TECHNICAL_LIMITS_AND_GAPS.md) | 12-area engineering inventory & monolith bottlenecks | Active Audit |
| **12-Month Plan** | [`ROADMAP_12_MONTHS.md`](./ROADMAP_12_MONTHS.md) | Quarterly milestones, readiness gates & phase boundaries | `PLANNED` |

---

## Reality & Verification Policy

1. **Zero Hallucinated Features:** Nothing in this directory claims a system is live unless verified directly in `src/`, `public/`, `package.json`, `metadata.json`, or `index.html`.
2. **Strict Status Vocabulary:** `IMPLEMENTED` · `PARTIALLY IMPLEMENTED` · `PLANNED` · `NOT FOUND`.
3. **Zero Fabricated Metrics:** All revenue, MAU, D1/D7 retention, conversion, and ARPU figures default strictly to `DATA NOT AVAILABLE`.
4. **Canonical Cleanliness:** All borrowed universe references found in older repository docs remain confined strictly to audit logs and legacy folders.
