# FRANCHISE PASSPORT: SHADOW NINJA: NIGHT CITY 3D

> **Studio:** PlayGameFree Studio  
> **Working Title:** *Shadow Ninja: Night City 3D* *(RU working label: «Теневой ниндзя: Ночной город 3D»; see Trademark Register regarding long-term commercial subtitle hardening)*  
> **Standard:** Unified PlayGameFree Studio Franchise Canon Architecture (aligned with *Neon Drift* and *Wizard War*)  
> **Canon Hub:** [`franchise_canon_shadow_ninja/README.md`](./franchise_canon_shadow_ninja/README.md) · [`CANON_INDEX.md`](./franchise_canon_shadow_ninja/CANON_INDEX.md)  
> **Honesty Rule:** Every capability in this passport is classified strictly as `IMPLEMENTED`, `PARTIALLY IMPLEMENTED`, `PLANNED`, or `NOT FOUND` based on verified repository audit (`src/`, `public/`, `package.json`, `metadata.json`, `index.html`, `docs/`). Zero fabricated metrics — where analytics or commercial data do not exist, this document states `DATA NOT AVAILABLE`.

---

## 1. Working Title & Franchise Positioning

- **Working Franchise Title:** **Shadow Ninja: Night City 3D**
- **Studio Attribution:** **PlayGameFree Studio** (`src/components/PlayGameFreeLogo.tsx`, `public/games/pgf-sdk.js` — `IMPLEMENTED`)
- **Primary Languages Supported in Client:** Russian (`ru`), English (`en`), Chinese (`zh`) (`src/game/localization.ts` — `IMPLEMENTED`)
- **Core Tagline:** *"Eras fracture. Shadows endure. Become the legend that Night City remembers."*

---

## 2. Independent World Concept (100% Original IP)

**Shadow Ninja: Night City 3D** takes place across a single fractured night spanning two physically linked eras:

1. **Shadow City (Kurokage Metropolis — 21st Century):** An original rain-swept vertical metropolis built atop ancient subterranean ley-faults. Glass-and-obsidian megatowers, elevated transit lines, neon silk markets, industrial shipping piers, and sky-gardens sit under perpetual neon mist. Power is contested behind closed penthouse doors by industrial dynasties, harbor smuggling syndicates, underground information brokers, and besieged civic watch precincts.
2. **The Kurosaki Valley & Ao-Nagare Highlands (755 CE — Era of the First Seal):** A moonlit feudal mountain prefecture with four-tier wooden pagodas, arched stone canal bridges, lantern-lit barges, watermills, guard watchtowers, and bamboo training scaffolding. Here, the *Ao-Nagare* silent-stream order guards twelve carved **Resonance Seals of the Azure & Obsidian Currents** and seven **Scrolls of the Silent Tide**.
3. **The Chrono-Seam (The Physical Fracture):** Beneath the tallest skyscraper in Shadow City (`Obsidian Spire` — called `Shogun Spire` in the current prototype), a spatial-temporal fracture binds 755 CE Kurosaki directly to modern Shadow City. Actions in the eighth century leave physical traces in modern foundations, sealed vaults, faction bloodlines, and district control.

*No third-party universe names, characters, cities, or artifact names are part of the Shadow Ninja canon.*

---

## 3. Genre & Honest Reality Split

- **Target Franchise Genre:** Open-World Action RPG / Stealth-Traversal Adventure (`3D Third-Person Vertical Parkour + Melee & Grapple Combat + Faction Influence`).
- **Implementation Truth Audit:**
  - **Vertical 3D Rooftop Combat, Grapple-Swing, Wall-Run, Stealth Takedowns, 3 Playable Scenes (`mission_ch0`, `free_modern`, `free_ancient`):** `IMPLEMENTED` (`src/game/SpiderGame.tsx`, `src/game/SpiderPhysics.ts`, `src/game/CityGenerator.ts`, `src/game/AncientEastWorld.ts`, `src/game/Chapter0SpireScene.ts`).
  - **Seamless Multi-District Open-World RPG (streaming megacity, interiors, dynamic faction diplomacy, territory capture, persistent world mutations):** `PLANNED` (`CityGenerator` currently builds a `260x260`m procedural city block grid with rooftop raid mission spawning; full open-world RPG layers are **not yet implemented** in code).

---

## 4. Main Idea & Player Formula

- **Main Idea:** The player builds a personal legend across the nocturnal city through silent infiltration, rooftop traversal, contract missions, civic/syndicate influence, martial mastery, loyal allies, hideout networks, and district control.
- **Core Player Formula:**  
  > **“This is who I became in Shadow City.”** *(«Вот кем я стал в Городе Теней»)*

Every career decision — sparing or dismantling a syndicate cell, feeding intel to Precinct 09 or selling it to the Hollow Lantern brokers, holding harbor districts or purifying high-spire relays — alters the player's **Shadow Profile**, earned **Title**, **Hideout Banner**, and **City Balance**.

---

## 5. Eight Core Canon Questions

| # | Core Question | Canonical Answer | Code Status |
|---|---|---|---|
| 1 | **Who is the player?** | **Kaito Ren** (codename *Shadow Lynx*), the surviving apprentice of the *Ao-Nagare* highland discipline, displaced from 755 CE into modern Shadow City and forging a new nocturnal identity across both eras. | `PARTIALLY IMPLEMENTED` (playable ninja rig & Ch.0 subtitles name Kaito/Lynx; customizable identity/titles `NOT FOUND`) |
| 2 | **Why did they arrive in the city?** | During the Night of Black Powder (755 CE) and a future confrontation atop the 170m Spire (`Chapter 0`), a shattered Chrono-Seal hurled Kaito across the Time Fracture to prevent the Kurogane Directorate from monopolizing all 12 Resonance Seals. | `PARTIALLY IMPLEMENTED` (`Chapter0SpireScene.ts` cold-open & 755 CE transition overlay exist; Chapters 1–3 narrative missions `PLANNED`) |
| 3 | **What do they hold or capture?** | Rooftop relay beacons, smuggling piers, market stalls, hidden dojo safehouses, encrypted data terminals, Echo Seals, and full city sectors across Shadow City's boroughs. | `PARTIALLY IMPLEMENTED` (rooftop combat zones & collectible Koban coins exist; persistent territory/hideout ownership `NOT FOUND`) |
| 4 | **What clans and factions exist?** | Six original powers: *Order of Ao-Nagare*, *Kurogane-Kage Directorate*, *Crimson Docks Consortium*, *Hollow Lantern Archive*, *Vigilance Precinct 09*, and *The Glass Veils*. | `PLANNED` (enemy patrols/syndicate thugs exist generically in `EnemiesManager.ts`; named clan diplomacy & reputation tables `NOT FOUND`) |
| 5 | **How does the player influence city life?** | By neutralizing extortion rings, cutting power to surveillance pylons, choosing whether to protect merchants or extract tribute, and resolving Chrono-Seam anomalies that unlock safer routes or black-market vaults. | `PARTIALLY IMPLEMENTED` (pedestrians flee combat threats in `PedestriansManager.ts`; Ch.0 jammers clear HUD interference; systemic civic state `NOT FOUND`) |
| 6 | **Which decisions change reputation?** | Lethal vs. non-lethal stealth takedowns, turning intel over to Civic Watch vs. Hollow Lantern brokers, sparing syndicate lieutenants, protecting merchant caravans in 755 CE, and defending contested districts. | `NOT FOUND` (`ninjaScore` & `highScore` increment monotonically; branching reputation/karma axes do not exist yet) |
| 7 | **How does the player forge their own legend?** | By combining a specialized **Career Role** (e.g., *Infiltrator*, *Information Broker*, *Territory Holder*), signature armor/mask silhouettes, skill specialization, Clan affiliation, and recorded high-skill stealth/combat feats. | `PARTIALLY IMPLEMENTED` (5 suits, 2 outfit modes, 4 skills, score & mission counters exist; role specialization & legend history `NOT FOUND`) |
| 8 | **What can be shown on social media?** | Stylized **Shadow Profile Cards**, Territory Control Maps, Clan Victory Posters, Rare Gear Showcases, Stealth Scorecard Breakdowns, and 15–30s vertical rooftop/parry highlight clips. | `NOT FOUND` (no social export, screenshot composer, share URLs, or video recorder in codebase) |

---

## 6. Seven Player Roles (Full Functional Matrix)

> **Status across all 7 career roles:** `PLANNED` in canon / `NOT FOUND` as selectable career specializations in `src/`.

### 6.1. Shadow Runner *(Night Courier & Vertical Interceptor)*
- **Gameplay Actions:** High-speed Kaginawa pendulum chaining across skyscrapers, wire-zip interception, wall-running bypasses, timed package runs before patrol sweeps tighten.
- **Missions:** Blackout courier relays, rooftop-to-rooftop emergency extraction, intercepting armored drone shipments without touching street asphalt.
- **Rewards:** Koban currency (`coins`), Agility XP, Grappling Winch blueprints, kinetic trail tints.
- **Assumptions & Balance Risks:** Movement speed (`getSpeedMultiplier`) must remain physics-driven without breaking city collision bounds; timer fatigue must be avoided via alternate stealth shortcuts.
- **System Processing:** Tracked via traversal speed peaks (`telemetry.speedKmh`), zero-fall rooftop streaks, and route completion deltas.
- **Visual Identity:** Streamlined hood/scarf (`street_hoodie` or `shadow` latex), cyan kinetic wind speedlines (`ninja-speedlines-radial`), dual grapple wrist gauntlets.
- **Potential Viral Content:** *"Floor is Lava: 1,200m Across Shadow City at 110 km/h Without Touching Asphalt"* vertical clip.

### 6.2. Scout *(Reconnaissance & Chrono-Seam Pathfinder)*
- **Gameplay Actions:** High-altitude perch scanning from gargoyles and pagoda spires, tagging patrol cones, mapping subterranean tunnels and 755 CE secret paths.
- **Missions:** Rooftop sniper triangulation, marking jammer pylons, locating hidden Resonance Seal shrines in Kurosaki Valley.
- **Rewards:** Cartography XP, Visor Optics modules, Beacon Fast-Travel unlocks, Astral Echo charge boosts.
- **Assumptions & Balance Risks:** Over-reliance on HUD markers dulls exploration; visual environmental cues (lantern color, rooftop smoke, steam vents) should lead discovery.
- **System Processing:** Unlocks fog-of-war radar sectors on the circular minimap and persists discovered landmarks in `SaveState.territories` / `missions`.
- **Visual Identity:** Arctic titanium `ghost` stealth weave with glowing cyan rangefinder visor lenses and perched gargoyle silhouette.
- **Potential Viral Content:** *"Found All 7 Hidden 755 CE Shrines Using Only Lantern Reflections"* exploration guide.

### 6.3. Clan Leader *(Commander of Shadow Cells)*
- **Gameplay Actions:** Recruiting freed artisans and rogue operatives, assigning cells to guard safehouses, coordinating multi-front raid responses, managing Clan Crest identity.
- **Missions:** Clan recruitment trials, coordinated defense of the Midtown Dojo Hideout, rival syndicate summit raids.
- **Rewards:** Clan Treasury dividends, Squad Ally summons, ceremonial Clan Banners, Leadership Titles.
- **Assumptions & Balance Risks:** Passive clan income must never turn the game into an idle clicker; active player intervention is required during district sieges.
- **System Processing:** Requires Clan registry schema (`clan`, `allies`, `careerHistory`) and asynchronous/server clan state verification (currently `NOT FOUND`).
- **Visual Identity:** Ceremonial `oni` or `ronin` armored shoulders, shoulder sash, holographic Clan Crest projection above hideout gate.
- **Potential Viral Content:** *"Our 12-Member Clan Held Harbor Pier Against 3 Syndicate Waves"* weekly faction standing graphic.

### 6.4. Protector *(Civic Guardian & Vigilante)*
- **Gameplay Actions:** Intercepting rooftop ambushes, shielding civilians (`PedestriansManager` threat intervention), neutralizing sniper squads, non-lethal takedowns, disarming rigged beacons.
- **Missions:** Precinct 09 distress flares, defending Kurosaki canal bridges and tea-houses, hostage extraction from armored docks.
- **Rewards:** Civic Trust Reputation, Vitality & Armor upgrades, Precinct Ally favors, *"Guardian of the Skyline"* title.
- **Assumptions & Balance Risks:** Needs clear reactive NPC gratitude (vendors offering discounts, lowered civic alert) so mercy feels tangibly rewarding compared to pure aggression.
- **System Processing:** Counts non-lethal knockouts (`KNOCKED_OUT` vs lethal), civilian rescue completions, and positive reputation tier (`reputation >= +Tier`).
- **Visual Identity:** Obsidian-and-amber sentinel trim, intact visor, glowing defensive parry arcs and smoke-cover rescue drops.
- **Potential Viral Content:** *"Zero-Kill Pacifist Rooftop Rescue With 5 Consecutive Katana Bullet Parries"* challenge run.

### 6.5. Infiltrator *(Social-Stealth & Ghost Specialist)*
- **Gameplay Actions:** Silent crouch movement across creaking planks, smoke-bomb blinding (`R`), extinguishing street lanterns with shurikens (`Q`), behind-the-back stealth takedowns (`stealthTakedownPrompt`), social disguises.
- **Missions:** Sabotaging Kurogane server vaults undetected, eavesdropping behind shoji screens in 755 CE, stealing syndicate seal ledgers.
- **Rewards:** Ghost Bonus multiplier (`2x` coins/XP on zero-alarm clears), Silence Tabi mods, Phantom Mask variants.
- **Assumptions & Balance Risks:** Stealth detection cones must be crisp and fair (`awarenessBarMesh` already exists on enemies in `EnemiesManager.ts` as a foundation); false detections frustrate stealth players.
- **System Processing:** Evaluates `detectedCount === 0`, stealth takedown ratio, and alarm-free timer inside mission evaluator.
- **Visual Identity:** Matte black cowl, damp obsidian cloak catching neon puddle reflections, muffled blade sheathe.
- **Potential Viral Content:** *"Undetected Nightmare Vault Heist — 8 Guards, Zero Alarms, 90 Seconds"* Stealth Scorecard share.

### 6.6. Information Broker *(Cipher Hunter & Double-Agent)*
- **Gameplay Actions:** Hacking rooftop relay terminals, intercepting syndicate radio traffic, trading encrypted ledgers between rival factions (`Hollow Lantern Archive`), uncovering boss betrayals.
- **Missions:** Triangulating encrypted transmissions across three skyscrapers, bugging penthouse tables, exposing corrupt ward commissioners.
- **Rewards:** Black-Market Intel tokens, rare weapon blueprints, faction leverage discounts, *"Whisper Architect"* title.
- **Assumptions & Balance Risks:** Narrative choices must record persistent flags (`storyChoices`) so leaking intel to one clan visibly locks or alters later dialogue with rivals.
- **System Processing:** Stores discovered dossier IDs, cipher decryption flags, and faction trust balances in `SaveState.storyChoices` & `reputation`.
- **Visual Identity:** Ultraviolet-emerald `neon` tactical weave with illuminated optical data-visor and wrist holo-slate.
- **Potential Viral Content:** *"How Selling One Cipher Triggered a Syndicate Civil War in Act II"* lore & branching guide.

### 6.7. Territory Holder *(Quarter Strategist & District Sovereign)*
- **Gameplay Actions:** Clearing enemy garrisons (`banditsRemaining === 0`), reclaiming rooftop shrines/factories, upgrading district security and neutral trade hubs (`businesses`), collecting lawful or shadow tribute.
- **Missions:** Multi-stage Borough Liberation sieges, defending supply barges on the Kurosaki canal, fortifying spire outposts.
- **Rewards:** Passive district Koban stipends (capped/active), Territory Control Map badges, upgraded Hideout Workshops, Sovereign armor trims.
- **Assumptions & Balance Risks:** District recapture loops must remain optional and fair so returning players do not log in to wiped progress.
- **System Processing:** Maps borough IDs (`cyber_core`, `harbor_pier`, `old_market`, `zen_park`, `shogun_plaza`, `kurosaki_valley`) to control percentages, business tiers, and visual district banners.
- **Visual Identity:** District crest projected on skyscraper billboards (`CityGenerator` billboard system), gold-and-cyan banner trim on hideout rooftops.
- **Potential Viral Content:** *"100% Shadow City & 755 CE Kurosaki Full Territory Map Showcase"* shareable map card.

---

## 7. Thirteen Persistent Player Assets

| # | Persistent Asset | Canon Role | Current Code Status |
|---|---|---|---|
| 1 | **Reputation** | Dual-axis standing across Shadow City districts (Civic Trust vs. Syndicate Fear). | `NOT FOUND` (only monotonic `score`/`highScore` exist) |
| 2 | **Influence** | Political & tactical leverage used to sway Clan councils and open restricted routes. | `NOT FOUND` |
| 3 | **Skills** | Combat, agility, vitality, gear belt ranks + higher-tier Echo/Scroll techniques. | `PARTIALLY IMPLEMENTED` (4 skills ranks 0–5 in `saveSystem.ts`; Echo/Scroll trees `NOT FOUND`) |
| 4 | **Weapons** | Primary Clan Katana + looted/forged sidearms (Ninjato, Tactical Rifle, Wushu Knuckles, Bat, Kusarigama). | `PARTIALLY IMPLEMENTED` (Katana + 4 looted enemy weapons with durability in `bag`; permanent weapon upgrades `NOT FOUND`) |
| 5 | **Gear** | Suits (`shadow`, `ronin`, `ghost`, `oni`, `neon`), Outfit Silhouettes (`latex`, `street_hoodie`), Kaginawa, Shurikens, Smoke Bombs, Elixirs, Armor Plates. | `IMPLEMENTED` (`saveSystem.ts`, `NinjaModel.ts`, `ShopModal.tsx`) |
| 6 | **Allies** | Story companions (*Lin Mei*, *Captain Strand*) and recruited clan specialists. | `NOT FOUND` (present only as text subtitles in `localization.ts`; no ally roster/AI companion system) |
| 7 | **Clan** | Player's chosen or founded Syndicate/Order identity, banner, rank, and roster. | `NOT FOUND` |
| 8 | **Hideout** | Upgradable rooftop dojo / subterranean vault serving as craft bench, gear wall, and travel hub. | `NOT FOUND` |
| 9 | **Territories** | Control percentage and liberation state across Shadow City & Kurosaki districts. | `NOT FOUND` |
| 10 | **Businesses** | Reclaimed workshops, tea-houses, cipher cafés, and harbor piers generating upkeep/discounts. | `NOT FOUND` |
| 11 | **Titles** | Earned public callsigns displayed on Shadow Profile (e.g., *Silent Blade*, *Spire Sovereign*). | `NOT FOUND` |
| 12 | **Achievements** | Milestone badges for stealth clears, aerial finishers, boss parries, and district mastery. | `NOT FOUND` |
| 13 | **Story Choices** | Persistent moral and political flags bridging 755 CE decisions to 21st-century outcomes. | `NOT FOUND` |

---

## 8. Recommended TypeScript `SaveState` Architecture

Below is the target `SaveState` schema for the PlayGameFree Studio Shadow Ninja franchise (reconciling all 22 requested canonical domains with current `ShadowNinjaSaveState` fields in `src/types/pgf.d.ts`):

```ts
export interface SaveState {
  version: number;
  playerId: string;
  displayName: string;
  title: string;
  level: number;
  reputation: {
    civicTrust: number;
    syndicateFear: number;
    honorBalance: number;
    factions: Record<string, number>;
  };
  influence: {
    total: number;
    spendable: number;
    eraLinksUnlocked: number;
  };
  skills: {
    vitality: number;
    katanaMastery: number;
    shinobiAgility: number;
    gearCapacity: number;
    unlockedTechniques: string[];
    xp: number;
  };
  gear: {
    activeSuit: 'shadow' | 'ronin' | 'ghost' | 'oni' | 'neon';
    unlockedSuits: string[];
    activeOutfit: 'latex' | 'street_hoodie';
    unlockedMasks: string[];
    shurikens: number;
    smokeBombs: number;
  };
  weapons: {
    primaryId: string;
    activeLootWeapon: 'bat' | 'ninjato' | 'rifle' | 'knuckle' | null;
    unlockedBlueprints: string[];
  };
  inventory: {
    coins: number;
    totalCoinsEarned: number;
    bag: {
      bats: number;
      ninjatos: number;
      rifles: number;
      knuckles: number;
      healingElixirs: number;
      armorPlates: number;
      spareShurikens: number;
      spareSmokeBombs: number;
    };
    sealsCollected: string[];
    scrollFragments: string[];
  };
  allies: {
    id: string;
    trust: number;
    unlocked: boolean;
    assignedTerritoryId: string | null;
  }[];
  clan: {
    clanId: string | null;
    clanName: string | null;
    role: 'solo' | 'initiate' | 'captain' | 'leader';
    bannerId: string | null;
    weeklyContribution: number;
  };
  hideout: {
    activeHideoutId: string;
    unlockedHideoutIds: string[];
    themeId: string;
    upgrades: Record<string, number>;
  };
  territories: Record<
    string,
    {
      controlPercent: number;
      ownerFaction: string;
      liberated: boolean;
      beaconsCleared: number;
    }
  >;
  businesses: Record<
    string,
    {
      owned: boolean;
      tier: number;
      lastCollectedAt: number;
    }
  >;
  missions: {
    completedCount: number;
    activeChapter: number;
    completedIds: string[];
    dailyRewards: {
      streakDay: number;
      lastClaimDate: string | null;
      claimedDays: number[];
      cycleCount: number;
      lastClaimTimestamp: number;
    };
  };
  achievements: {
    unlockedIds: string[];
    unlockedAt: Record<string, number>;
  };
  storyChoices: Record<string, string | boolean | number>;
  careerHistory: {
    primaryRole: string;
    records: {
      timestamp: number;
      eventType: string;
      summary: string;
      districtId?: string;
    }[];
  };
  stats: {
    score: number;
    highScore: number;
    enemiesDefeated: number;
    stealthTakedowns: number;
    parriesLanded: number;
    maxCombo: number;
    playTimeSec: number;
  };
  settings: {
    lang: 'ru' | 'en' | 'zh';
    isMuted: boolean;
    musicVolume: number;
    musicMuted: boolean;
    timeOfDay: 'sunset' | 'day' | 'night';
    graphicsQuality: 'low' | 'medium' | 'high';
    cameraSettings: {
      invertX: boolean;
      invertY: boolean;
      sensitivity: number;
      smoothing: boolean;
    };
    profileFrameId: string;
  };
  updatedAt: number;
}
```

### Field-by-Field Implementation Audit Table

| Field | Purpose | Type | Current Implementation Status | What Needs to Be Added |
|---|---|---|---|---|
| `version` | Save schema migration & anti-corruption versioning | `number` | `PARTIALLY IMPLEMENTED` (stored in `pgf-sdk.js` wrapper `schemaVersion: 2`, absent inside `ShadowNinjaSaveState`) | Move explicit `version` into core `SaveState` payload + migration pipeline `v2 -> v3`. |
| `playerId` | Unique cross-session account identifier for cloud sync & profiles | `string` | `NOT FOUND` | Auth / guest UUID issuance on backend & PGF portal identity binding. |
| `displayName` | Public Shadow Profile handle & leaderboard name | `string` | `NOT FOUND` | Profile creation modal, profanity/length validation, persistence. |
| `title` | Unlockable active player callsign shown on cards | `string` | `NOT FOUND` | Title catalog, unlock triggers, equipping UI in Shadow Profile. |
| `level` | Player career rank unlocking skills/districts | `number` | `IMPLEMENTED` (`ShadowNinjaSaveState.level` via `applyXpProgress`) | Tie level thresholds to district/story/role unlocks. |
| `reputation` | Dual civic/syndicate & 6-faction trust alignment | `object` | `NOT FOUND` | Faction score tracker, decision modifiers, NPC reaction thresholds. |
| `influence` | Strategic power score driving clan weight & era bridges | `object` | `NOT FOUND` | Influence calculation engine linked to missions/territories. |
| `skills` | Combat/agility/gear upgrades, techniques & XP | `object` | `PARTIALLY IMPLEMENTED` (4 ranks 0–5 + `xp` in `saveSystem.ts`) | Add `unlockedTechniques` array & 12 Seal / 7 Scroll skill nodes. |
| `gear` | Suits, outfit silhouettes, masks & tactical belt | `object` | `PARTIALLY IMPLEMENTED` (`unlockedSuits`, `activeSuit`, `activeOutfit`, `shurikens`, `smokeBombs`) | Add `unlockedMasks`, cosmetic themes, and profile frame bindings. |
| `weapons` | Primary blade, looted weapons & permanent arsenal blueprints | `object` | `PARTIALLY IMPLEMENTED` (runtime `activeWeapon` charges only; not saved between reloads) | Persist weapon blueprints, mastery XP, and active primary loadout. |
| `inventory` | Coins, loot bag supplies, collectible Seals & Scrolls | `object` | `PARTIALLY IMPLEMENTED` (`coins`, `totalCoinsEarned`, 8-slot `bag` implemented) | Add `sealsCollected` and `scrollFragments` arrays + item rarity metadata. |
| `allies` | Companions & clan operatives with trust & assignments | `array` | `NOT FOUND` | Companion data model, trust progression, hideout/mission deployment. |
| `clan` | Clan membership, leadership role, crest & contribution | `object` | `NOT FOUND` | Server-backed Clan service, crest editor, weekly standings sync. |
| `hideout` | Safehouse unlocks, visual theme & workbench upgrades | `object` | `NOT FOUND` | Playable Dojo/Safehouse 3D hub, upgrade stations, theme switcher. |
| `territories` | District ownership, control % & beacons cleared | `record` | `NOT FOUND` | District state machine synced with `CityGenerator` & `AncientEastWorld` props. |
| `businesses` | Reclaimed urban/ancient enterprises & upkeep timers | `record` | `NOT FOUND` | Business purchase/liberation triggers, server-validated payout cooldowns. |
| `missions` | Completed mission IDs, active campaign chapter & daily streak | `object` | `PARTIALLY IMPLEMENTED` (`missionsCompleted` int + 30-day `dailyRewards`) | Add `activeChapter` (0–120), `completedIds[]`, role contract logs. |
| `achievements` | Earned milestone IDs and unlock timestamps | `object` | `NOT FOUND` | Achievement registry, event bus listener, reward badge toast. |
| `storyChoices` | Persistent moral/political flags across eras | `record` | `NOT FOUND` | Dialogue choice recorder + Chrono-Seam causal state evaluator. |
| `careerHistory` | Chronological log feeding *"Who I Became"* card | `object` | `NOT FOUND` | Event logger for role milestones, boss wins, and district flips. |
| `stats` | Lifetime combat, stealth, score & traversal records | `object` | `PARTIALLY IMPLEMENTED` (`score`, `highScore`, `enemiesDefeated`) | Track `stealthTakedowns`, `parriesLanded`, `maxCombo`, `playTimeSec`. |
| `settings` | Language, audio, camera, graphics & profile frame | `object` | `IMPLEMENTED` (except `profileFrameId`) | Add `profileFrameId` cosmetic persistence. |
| `updatedAt` | Last save epoch timestamp for cloud conflict resolution | `number` | `IMPLEMENTED` (`ShadowNinjaSaveState.savedAt`) | Rename/alias cleanly to `updatedAt` during `v3` migration. |

---

## 9. Eight-Category Story & Mission Structure

| Category | Core Gameplay Loop | Status |
|---|---|---|
| 1. **Main Campaign** | 120-chapter dual-era saga (`Chapter 0` Spire Cold Open → `Vol. 1` Chapters 1–60 → `Vol. 2` Chapters 61–120) bridging 755 CE Kurosaki and Shadow City. | `PARTIALLY IMPLEMENTED` (`Chapter 0` playable; Chapters 1–120 `PLANNED`) |
| 2. **Faction Missions** | Reputation contracts for *Ao-Nagare*, *Precinct 09*, *Hollow Lantern*, or rogue syndicate wings with competing objectives. | `NOT FOUND` / `PLANNED` |
| 3. **Clan Missions** | Co-op or clan-roster operations: supply raids, banner defenses, weekly clan ranking points. | `NOT FOUND` / `PLANNED` |
| 4. **Investigation Missions** | Environmental forensics using Resonant Sight (`amulet` focus), eavesdropping behind *shoji* walls, terminal decryption. | `NOT FOUND` / `PLANNED` |
| 5. **Stealth Missions** | Zero-alarm rooftop infiltrations, lantern-extinguishing routes, behind-the-back takedowns, disguise traversal. | `PARTIALLY IMPLEMENTED` (stealth takedowns & smoke bombs exist in combat; dedicated zero-alarm mission rules `NOT FOUND`) |
| 6. **Protection Missions** | Escorting civic couriers, shielding Kurosaki market bridges, defusing cryogenic/powder charges before detonation. | `NOT FOUND` / `PLANNED` |
| 7. **Territory Missions** | Multi-wave rooftop liberation (`EnemiesManager` currently spawns generic rooftop squads; persistent district flip `NOT FOUND`). | `PARTIALLY IMPLEMENTED` |
| 8. **Seasonal Events** | Time-limited Chrono-Storm anomalies, Eclipse Boss rushes, festival lantern nights with exclusive cosmetics. | `NOT FOUND` / `PLANNED` |

---

## 10. Public Player Identity System (*Shadow Profile*)

> **Implementation Status:** All 10 components below are `PLANNED` / `NOT FOUND` in the current client build.

1. **Shadow Profile:** Public dossier card summarizing level, primary role (*"Who I Became"*), active suit render, and dual-era emblem.
2. **Clan Badge:** Vector crest combining clan geometry, emblem tier, and war-season border.
3. **Title:** Equipable prestige callsign unlocked via achievements, roles, or story outcomes.
4. **Reputation Rating:** Visual dual-bar & numeric rank showing Civic Trust vs. Syndicate Fear balance.
5. **Territory Map:** Compact interactive/exportable heat-map highlighting held boroughs in Shadow City & Kurosaki.
6. **Gear Showcase:** 3-slot display pedestal highlighting favorite unlocked suit, mask, and signature blade.
7. **Mission History:** Curated timeline of pivotal completed chapters, boss defeats, and zero-alarm clears.
8. **Achievement Wall:** Pinned rarity badges (Bronze / Jade / Obsidian / Eclipse).
9. **Shareable Result Card:** High-contrast PNG/Web-card export rendered cleanly on-client with player QR/handle watermark.
10. **Challenge Link:** Deep-link URL (`?challenge=<seed>&mode=<mode>`) letting friends beat a timed rooftop run or stealth score.

---

## 11. Social Hype & Viral Shareability System

> **Implementation Status:** `NOT FOUND` / `PLANNED`.

1. **Shadow Profile Card:** Portrait 9:16 & 16:9 card summarizing *"This is who I became in Shadow City"* (Role + Title + Clan + Suit).
2. **Clan Victory Card:** Post-event celebration poster with top 3 Clan contributors and defeated syndicate crest.
3. **Territory Control Card:** Before/after nocturnal city map highlighting newly captured districts.
4. **Stealth Scorecard:** End-of-mission breakdown (`Alerts: 0`, `Silent Takedowns`, `Time`, `Grade S+`).
5. **Rare Gear Showcase:** Turntable snapshot card of unlocked `Oni` / `Neon` armor or forged Echo weapon skins.
6. **Title Unlock Banner:** Shareable milestone graphic triggered on unlocking top-tier Legend Titles.
7. **Weekly Faction Standings:** Live studio/portal board comparing global Clan influence across the 6 factions.
8. **Creator Challenge Mode:** Curated weekly seed challenges (e.g., *"Kaginawa-Only Spire Ascent"*) with verified replay hash.
9. **Short Vertical Video Clip Template:** 15–30s 9:16 replay capture overlay with Shadow City logo watermark, speed telemetry, and beat-synced cuts.

---

## 12. Ethical Non-Pay-to-Win Monetization (IAP Design)

**Strict Principle:** **ZERO gambling lootboxes, ZERO hidden charges, ZERO statistical pay-to-win power walls.** Paid options accelerate cosmetic expression and optional story expansions only; all core combat/stealth progression remains 100% earnable in-game.

| Category | Ethical Offerings | Current Code Status |
|---|---|---|
| 1. **Visual UI Themes** | HUD colorways (*Cyber Cyan*, *Jade Ink*, *Crimson Eclipse*, *755 CE Parchment*) | `NOT FOUND` (only fixed Cyber-Shinobi obsidian/cyan theme exists) |
| 2. **Masks** | Detachable tactical & ceremonial masks (Half-Menpo, Kitsune Holo-Visor, Split Bamboo) | `NOT FOUND` (masks are coupled inside 5 whole suits) |
| 3. **Outfits** | Suit palettes & streetwear silhouettes beyond base `shadow`/`latex` | `PARTIALLY IMPLEMENTED` (5 suits buyable via Koban coins + 2 free outfits; `USD_COIN_PACKS` exist in `ShopModal.tsx` with simulated checkout) |
| 4. **Hideout Themes** | Rooftop Dojo interiors (*Rainy Neon Loft*, *Lantern Tea-Pavilion*, *Obsidian Vault*) | `NOT FOUND` |
| 5. **Profile Frames** | Beveled animated borders for Shadow Profile Cards | `NOT FOUND` |
| 6. **Emotes** | Katana flourish, meditative seal stance, gargoyle crouch-perch, lantern salute | `NOT FOUND` |
| 7. **Story Expansions** | Optional post-launch side arcs & historical Era Modules (*Vol. 2+* city packs) | `NOT FOUND` |
| 8. **Seasonal Content** | Transparent Cosmetic Event Passes (zero randomized crates) | `NOT FOUND` |
| 9. **Cosmetic Clan Banners** | Custom heraldic patterns, rooftop holo-flags, animated emblems | `NOT FOUND` |

*Note on Existing Code:* `src/game/saveSystem.ts` and `src/components/ShopModal.tsx` currently define 4 `USD_COIN_PACKS` (`$0.99` to `$19.99`) and a simulated 5s Rewarded Ad modal. Before live commerce, real server-verified Stripe/Xsolla checkout + removal of any direct stat-power purchase edge must be enforced.

---

## 13. Comprehensive IP & Asset Audit

| Audit Category | Found Where | Risk Level & Description | Corrective Action |
|---|---|---|---|
| **External Assets & Legacy Prompts** | `public/assets/aistudio/` (`image_285eec99.png`, `image_5c4ce40b.png`, `image_7f86704b.png`, `image_c812ff79.png`, `promt_ca6d2ab6.txt`) | **HIGH:** Unused AI reference PNGs and a raw prompt file explicitly referencing `"Marvel's Spider-Man"`, `"Manhattan"`, and `"Mixamo"` remain in public web-served folder. | **MUST REMOVE from `public/`** before publishing (move out of `public/` or delete; never ship raw IP prompts in client static assets). |
| **Elements / Legacy Identifiers & Dead Code** | `src/game/SpidermanModel.ts` (`classic`, `symbiote`, `miles`); `src/game/SpiderGame.tsx`, `SpiderPhysics.ts`, `App.tsx` (`SpidermanCharacter`, `webFluid`, `spiderSenseAlert`, `spidey_lang`); `CityGenerator.ts` (`oscorpMat`, `bugleMat`, `GENTEK BIO-SYSTEMS`) | **HIGH:** Unused `SpidermanModel.ts` ships dead third-party suit references in repo; internal `oscorpMat`/`bugleMat` variables & visible `"GENTEK BIO-SYSTEMS"` sign texture collide with *Marvel* / *Prototype* IPs. Comments reference *Prototype* & *Marvel*. | Delete or archive `SpidermanModel.ts`; rename `GENTEK` to original studio faction (*Vespera Bio-Works* or *Kurogane Med-Tech*); refactor `Spider*`/`oscorpMat`/`bugleMat`/`webFluid` identifiers cleanly. |
| **City Names & Real/Borrowed Geography** | `docs/cities/*.md`, `STORY_AND_CAMPAIGN.md`, `localization.ts` (`Shin-Manhattan`, `New Brooklyn`, `Chicago-Gotham`, `Miami-Vice`, `Lungmen`) | **HIGH (in legacy docs) / MEDIUM (in code):** Legacy docs borrow `"Gotham"`, `"Miami-Vice"`, and comic-styled NYC/LA districts; `localization.ts` uses `"Lungmen"` (also prominent in *Arknights* & real Luoyang). | Adopt **Shadow City** (boroughs: *Obsidian Ward*, *Lantern Harbor*, *Old Silk Quarter*) & **Kurosaki Valley** as canonical names; replace legacy doc cities. |
| **Visual & Name Overlaps with Known Franchises** | `Chapter0SpireScene.ts` & `localization.ts` (**Cyber-Shogun Raiden**); `localization.ts`, `NinjaModel.ts`, `ShinobiCrest.tsx`, `index.html`, `index.css` (**Shinobi**); `metadata.json` (**Night City**) | **CRITICAL / HIGH:** **SHINOBI** is a registered SEGA video-game trademark. **Raiden** collides with *Metal Gear* / *Mortal Kombat* / *Genshin Impact*. **Night City** strongly overlaps with *Cyberpunk 2077* / R. Talsorian. Legacy docs also use *12 Zodiac Talismans / Dark Hand* (*Jackie Chan Adventures*), *Cyberpunk*, *Assassin's Creed*, *GTA*, *Naruto*, *Batman*. | Clear trademarks with IP counsel; rename **Raiden** to **Iron-Shogun Raiketsu / Kagemaru**; replace **Shinobi** in titles/UI badges/SVG branding with **Kage / Shadow / Vigil**; evaluate subtitle change from **Night City** -> **Shadow City**. |
| **Music & Audio** | `src/game/SoundEngine.ts` (1,748 lines of procedural Web Audio API synthesis) | **LOW (Clean):** Zero `.mp3`/`.wav`/`.ogg` external files; 100% original procedural synthesis owned by project codebase. | Keep procedural audio; optionally add formal studio copyright header & stem export pipeline for OST releases. |
| **3D Models** | `NinjaModel.ts`, `EnemyBiomechanics.ts`, `PedestriansManager.ts`, `CityGenerator.ts`, `AncientEastWorld.ts`, `Chapter0SpireScene.ts` | **LOW (Clean):** 100% procedural Three.js `BufferGeometry` rigs & buildings; zero `.glb`/`.fbx`/Mixamo/Sketchfab imports. | Purge unused `SpidermanModel.ts` and audit silhouette/mask optics so zero comic web-eye lookalikes remain. |
| **Textures** | `CityArchitecture.ts`, `AncientEastMaterials.ts`, `AncientEastWorld.ts`, `Chapter0SpireScene.ts`, `CityGenerator.ts` | **MEDIUM:** 100% procedural Canvas2D/`DataTexture` generation — no external stock textures, **EXCEPT** `"GENTEK BIO-SYSTEMS"` billboard texture in `CityGenerator.ts:962`. | Replace `GENTEK` billboard string with an original Shadow City conglomerate name. |
| **Fonts** | `index.html` lines 12–14 (`JetBrains Mono`, `Plus Jakarta Sans`, `Tektur` via Google Fonts CDN); `src/index.css` | **LOW-MEDIUM:** All 3 families are SIL Open Font License 1.1 (commercial-safe), **but** fetched from external Google CDN (`fonts.googleapis.com`), creating offline/privacy/CSP dependency. | Bundle self-hosted `.woff2` font files + `OFL.txt` notices in `public/fonts/` and add attribution in legal/credits screen. |
| **AI-Generated Content** | `public/assets/aistudio/*.png`, `promt_ca6d2ab6.txt`, Master Concept Art Prompts in `STORY_AND_CAMPAIGN.md` & `docs/cities/*.md` | **MEDIUM-HIGH:** Unverified AI images sit in `public/assets/aistudio/`; AI prompt logs include third-party character/game references. No confirmed commercial ownership claim can be asserted for raw unedited AI generations in some jurisdictions. | Remove `public/assets/aistudio/` from deployment builds; replace AI concept references with verified human-directed original style guides & procedural/in-house art. |

---

## 14. Twelve-Area Technical Gaps Inventory

| # | Area | Current Reality | Key Technical Gaps |
|---|---|---|---|
| 1 | **Engine** | Three.js `0.186.1` + custom physics & procedural builders | `SpiderGame.tsx` is a 5,450+ line monolith; single `260x260`m static city chunk; no multi-zone streaming, no navmesh, no WebGPU/worker offload, uncleaned `Spider*` legacy module names. |
| 2 | **Auth** | `NOT FOUND` | Zero user accounts, OAuth, JWT/session handling, or guest-to-registered account linking; `playerId` & `displayName` absent. |
| 3 | **Progression** | `PARTIALLY IMPLEMENTED` (XP/level, 4 skill ranks, 5 suits) | Missing career role skill trees, 12 Echo Seals, 7 Scrolls, Story Choice flags, weapon mastery, and server-side anti-cheat progression validation. |
| 4 | **Missions** | `PARTIALLY IMPLEMENTED` (`Chapter 0` scripted + infinite random rooftop raids) | No modular Quest/Contract Engine, no state machine for Chapters 1–120, no Investigation/Escort/Stealth-rank evaluators, no faction contracts. |
| 5 | **Economy** | `PARTIALLY IMPLEMENTED` (`coins`, bag looting/selling, 30-day calendar) | Single currency only (no Influence/Intel/Clan tokens), client-only `localStorage` balances vulnerable to tampering, zero economy telemetry (`DATA NOT AVAILABLE`). |
| 6 | **NPCs** | `PARTIALLY IMPLEMENTED` (bandit AI + civilian crowd flee behavior) | Zero interactive dialogue trees, merchants, quest-givers, allied companions, faction recognition, or social disguise reaction states. |
| 7 | **World / City** | `PARTIALLY IMPLEMENTED` (`free_modern` + `free_ancient` isolated modes) | Eras do not affect each other causally; no enterable building interiors (hideouts/businesses), no persistent district ownership visuals, `CityGenerator` limited to single grid. |
| 8 | **IAP & Ads** | `PARTIALLY IMPLEMENTED` (UI modal + `pgf-sdk.js` simulation) | `CheckoutModal` & `RewardedAdModal` are client-side stubs; `express` is in `package.json` without any `server.ts` backend to verify Stripe/Xsolla webhooks or ad SSV callbacks. |
| 9 | **Analytics** | `NOT FOUND` | Zero funnel events, retention tracking, combat balance telemetry, or monetization metrics (`MAU`, `D1/D7`, `ARPU`: **DATA NOT AVAILABLE**). |
| 10 | **Shareable Profile** | `NOT FOUND` | No Shadow Profile UI, server-resolved public URLs, canvas card renderer, challenge deep-links, or clip capture pipeline. |
| 11 | **Leaderboards** | `NOT FOUND` | No global/weekly faction rankings, speedrun boards, or stealth score validation. |
| 12 | **Mobile Adaptation** | `PARTIALLY IMPLEMENTED` (`useMenuScale` responsive modals only) | **No mobile touch controls** (virtual thumbstick, camera drag-look pad, action buttons) for gameplay; requires keyboard + Pointer Lock mouse (`onMouseDown`/`onKeyDown`). |

---

## 15. Closing Strategic Roadmap

### Top 20 Critical Gaps
1. Unresolved **SEGA `SHINOBI`** trademark exposure across UI, CSS, files, and metadata.
2. Unresolved **Raiden / Gentek / Oscorp / Bugle / Night City** IP & naming collisions in code and docs.
3. Uncleaned `public/assets/aistudio/` folder shipping third-party IP prompts in static assets.
4. Unused `src/game/SpidermanModel.ts` legacy file still present in codebase.
5. `SpiderGame.tsx` 5,450-line monolithic coupling blocking modular campaign/mission scaling.
6. Zero authentication (`playerId` / `displayName`) and zero cloud save synchronization.
7. Client-only `localStorage` economy & simulated Stripe/Xsolla checkout without server verification.
8. Zero gameplay telemetry or funnel analytics (`DATA NOT AVAILABLE` across all KPIs).
9. Absence of mobile virtual controls (blocks mobile web & PlayGameFree portal traffic).
10. Absence of interactive NPC dialogue, quests, and merchant/ally interfaces.
11. Only `Chapter 0` scripted; Chapters 1–120 campaign engine does not exist in code yet.
12. No persistent **Territory / Hideout / Business** state layer.
13. No **Reputation / Influence / Story Choices** branching model in `SaveState`.
14. No **7 Player Career Roles** tracking or *"Who I Became"* summary engine.
15. No **12 Resonance Seals** or **7 Scrolls** gameplay ability modules.
16. Modern Shadow City and 755 CE Kurosaki are isolated modes without causal Chrono-Seam links.
17. Zero **Shadow Profile**, **Shareable Result Cards**, or **Challenge Deep-Links**.
18. Zero **Leaderboards** or weekly **Clan / Faction War** boards.
19. External Google Fonts CDN link without bundled offline `.woff2` assets & OFL notices.
20. Lack of formal automated E2E/regression checks for physics, save migrations, and combat states.

### Next 20 Concrete Tasks
1. Purge `public/assets/aistudio/` and delete unused `src/game/SpidermanModel.ts`.
2. Conduct full IP scrub in `src/` & `index.html` (rename `Raiden`, `Gentek`, `oscorpMat`/`bugleMat`, `Shinobi` branding, `Spider*` files).
3. Bundle `JetBrains Mono`, `Plus Jakarta Sans`, `Tektur` locally in `public/fonts/` with `OFL.txt`.
4. Upgrade `SaveState` schema from `v2` to `v3` (`version`, `playerId`, `displayName`, `title`, `reputation`, `influence`, `territories`, `storyChoices`).
5. Implement Express backend (`server.ts`) with authenticated guest/account sessions and server-verified SaveState sync.
6. Integrate real server-side Stripe/Xsolla webhook verification & PGF Ad SSV validation (remove mock grant on client alone).
7. Refactor `SpiderGame.tsx` into modular controllers (`GameController`, `MissionManager`, `CameraController`, `CombatController`).
8. Build responsive **Mobile Touch Controls** (virtual stick, swipe camera zone, grapple/attack/parry/smoke radial buttons).
9. Implement headless **Quest & Dialogue Engine** supporting multi-step objectives, stealth grades, and `storyChoices`.
10. Implement **Chapters 1–3** (`Kurosaki Courtyard Investigation`, `Nightingale Hall`, `Jade Cavern` & `Tide Fracture Return`).
11. Build **Hideout Hub Scene** (interactive dojo workbench, suit pedestal, Resonance Seal altar, fast-travel map).
12. Implement **District Territory State** across Shadow City's 5 boroughs + Kurosaki Valley (beacon capture & visual ownership shift).
13. Implement **Reputation & 6-Faction Registry** with NPC dialogue & merchant discount hooks.
14. Implement first **3 Resonance Seals** (*Featherweight Glide*, *Tempest Dash*, *Mist-Veil Stealth*) & upgrade trees.
15. Add **Career Role Tracking** (`careerHistory` + dynamic *"Who I Became in Shadow City"* title unlocks).
16. Build **Shadow Profile Modal** + Canvas2D **Shareable PNG Profile / Stealth Scorecard** exporter.
17. Build **Challenge Deep-Link** generator & **Weekly Faction / Speedrun Leaderboard** API.
18. Instrument privacy-safe **Analytics Events** (`session_start`, `ch0_complete`, `retention`, `shop_funnel`).
19. Expand cosmetic non-P2W shop categories (Masks, UI HUD Themes, Profile Frames, Hideout Themes).
20. Add Playwright automated smoke & regression tests for WebGL boot, Pointer Lock, SaveState `v2->v3` migration, and Ch.0 completion.

### Recommended Execution Order
1. **Legal & Hygiene Gate (Tasks 1–3)** → Remove immediate IP/trademark/static-prompt exposure first.
2. **Architecture & Persistence Core (Tasks 4–7)** → Modularize engine, harden `SaveState v3`, stand up backend auth & payments.
3. **Accessibility & Telemetry (Tasks 8, 18, 20)** → Unlock mobile players and start collecting real KPIs instead of flying blind.
4. **Core Franchise Loop (Tasks 9–15)** → Narrative Chapters 1–3, Hideout Hub, Territory Control, Reputation, Career Roles, and Resonance Seals.
5. **Social Hype & Expansion (Tasks 16–17, 19)** → Shareable Shadow Profiles, Challenges, Leaderboards, and ethical cosmetics.

### Readiness Criteria
- **Zero Critical IP / Trademark Red Flags** in `src/`, `public/`, `index.html`, `metadata.json`, and canonical marketing copy.
- **60 FPS Desktop / 30+ FPS Mobile** verified across Modern City, 755 CE Kurosaki, and Chapter 0 Spire.
- **Data Integrity:** Authenticated `SaveState v3` persistence + server-verified transactions with automated migration tests.
- **Complete Onboarding Loop:** New player completes Chapter 0 → enters Chapter 1 / Hideout → unlocks first Role Title & Shareable Card smoothly.

### Scope Split: Pre-Publish vs. Phase 2 vs. Phase 3
- **Must-Do Before Public Commercial Publish (Pre-Launch Gate):**
  - Scrub `public/assets/aistudio/`, `SpidermanModel.ts`, `GENTEK`, `oscorpMat`/`bugleMat`, `Raiden`, and evaluate/rebrand `SHINOBI` & `Night City` marks.
  - Self-host fonts + `OFL.txt`; replace simulated `CheckoutModal` with real verified server checkout (or disable USD checkout cleanly until backend exists).
  - Add Mobile Touch Controls + core Analytics instrumentation (`session`, `mission_complete`, `crash/webgl_lost`).
- **Phase 2 Scope (Months 2–6 — Core Franchise RPG Depth):**
  - Modular Quest Engine (`Chapters 1–60` / Vol. 1), Hideout Dojo hub, 6 Factions & Reputation, Territory Control across Shadow City's boroughs, 7 Player Roles, first 6 Resonance Seals, Shadow Profile Cards & Leaderboards.
- **Phase 3 Scope (Months 7–12 — Full Saga & Cross-Media Scale):**
  - `Vol. 2` (`Chapters 61–120`), Causal Dual-Era World Shifts, full Clan Wars, Creator Challenge Mode & 9:16 Clip Templates, Cosmetic Season Passes, Story Expansions, and Cross-Media (Novels, Tabletop Card Game, PGF OST, Collectibles).
