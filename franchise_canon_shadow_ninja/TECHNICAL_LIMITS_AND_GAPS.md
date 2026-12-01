# TECHNICAL LIMITS & GAPS — ENGINEERING AUDIT

> **Scope:** Ground-truth evaluation of all 12 core engineering domains in `src/`, `public/`, `package.json`, `metadata.json`, and `index.html`.  
> **Metrics Note:** FPS target is 60 FPS in client code (`SpiderGame.tsx` telemetry HUD), while live user crash rates, device telemetry, MAU, and revenue remain `DATA NOT AVAILABLE`.

---

## 1. Twelve-Area Technical Gap Breakdown

### 1. Engine & Architecture (`PARTIALLY IMPLEMENTED`)
- **Reality:** Three.js `0.186.1` + React 19 + TypeScript + Vite 8. Dynamic 60 FPS loop, PMREM environment map, pooled shock rings/dust particles, frustum-efficient `InstancedMesh` architecture.
- **Gaps:** `SpiderGame.tsx` exceeds 5,450 lines in a single React component combining Three.js lifecycle, input handling, Ch.0 state machine, combat resolution, minimap canvas drawing, and React HUD overlays. Static `260x260`m maps (`CityGenerator`, `AncientEastWorld`) lack chunk streaming or worker physics offload. Unused `SpidermanModel.ts` lingers in `src/game/`.

### 2. Authentication & Accounts (`NOT FOUND`)
- **Reality:** Zero login, OAuth, session tokens, or persistent `playerId` / `displayName`. Everything runs anonymously on the browser tab.
- **Gaps:** Cross-device play, fraud prevention, public Shadow Profiles, and clan memberships are impossible without an Auth layer.

### 3. Progression & Loadouts (`PARTIALLY IMPLEMENTED`)
- **Reality:** Player `level`, `xp`, 4 scalar skills (`vitality`, `katanaMastery`, `shinobiAgility`, `gearCapacity`), and 5 suits persist in `SafeSave v2`.
- **Gaps:** `level` grants no unlocks; no branching Role skill trees, no 12 Echo Seals / 7 Tide Scrolls system, no persistent primary/secondary weapon durability or blueprints (`activeWeapon` state resets on reload).

### 4. Missions & Narrative Engine (`PARTIALLY IMPLEMENTED`)
- **Reality:** Hardcoded 5-phase `Chapter 0` (`Chapter0SpireScene.ts`) + infinite generic rooftop bandit wave generator (`free_modern`).
- **Gaps:** Zero generic Quest/Dialogue state machine; Chapters 1–120 (`Vol. 1` & `Vol. 2`), Investigation, Escort, Zero-Alarm Stealth grading, and causal `storyChoices` flags do not exist in code.

### 5. Economy & Inventory (`PARTIALLY IMPLEMENTED`)
- **Reality:** Single soft currency (`coins`), 8-slot `bag` (`ShopModal.tsx`), 30-day calendar (`dailyRewards.ts`), sell/use/refill actions.
- **Gaps:** Single client-writable `localStorage` integer is trivially editable in DevTools; zero multi-currency support (`Influence`, `Intel`), zero endgame coin sinks after ~17,460 Kobans.

### 6. NPCs & Living World AI (`PARTIALLY IMPLEMENTED`)
- **Reality:** Bandit combat AI (`PATROL`, `CHASE`, `ATTACK_PREP`, `ATTACK`, `BLINDED`, `WEB_WRAPPED`, `KNOCKED_OUT`, `AIRBORNE_JUGGLE`) + fleeing pedestrians + traffic cars + 755 CE patrolling guards/townsfolk.
- **Gaps:** Zero interactive dialogue NPCs, quest givers, shopkeepers on street/canal, recruitable allies, faction hostility tables, or social disguise recognition.

### 7. World, Hideouts & Territories (`PARTIALLY IMPLEMENTED`)
- **Reality:** Three isolated scenes (`mission_ch0`, `free_modern`, `free_ancient`) with no enterable building interiors or persistent map ownership.
- **Gaps:** Cannot walk into Hideouts or Businesses; clearing rooftop raids does not alter borough ownership; 755 CE decisions do not mutate Shadow City.

### 8. IAP, Ads & Backend Payments (`PARTIALLY IMPLEMENTED — CLIENT STUB ONLY`)
- **Reality:** `express` (`^4.21.2`) and `dotenv` sit in `package.json`, yet **no `server.ts` exists** (`package.json` only has Vite scripts). `CheckoutModal` simulates `'stripe' | 'xsolla'` via `window.PGF.payments.createSession` and grants `pack.coins` immediately on client resolve! `RewardedAdModal` runs a 5-second local fake countdown when not hosted on a portal SDK.
- **Gaps:** Zero server payment session creation, webhook signature verification, idempotency ledger, or currency separation (USD packs buy stat-linked Kobans).

### 9. Analytics & Telemetry (`NOT FOUND`)
- **Reality:** Only a developer `F1` local FPS/speed overlay exists in `SpiderGame.tsx`.
- **Gaps:** Zero funnel tracking (title -> Ch.0 completion -> first shop upgrade -> D1 return -> ad completion). All product KPIs are `DATA NOT AVAILABLE`.

### 10. Shareable Profile & Social Cards (`NOT FOUND`)
- **Reality:** Zero profile screen, zero canvas/PNG card generator, zero challenge URLs, zero replay capture.

### 11. Leaderboards & Faction Wars (`NOT FOUND`)
- **Reality:** Only local `highScore` integer stored on browser; zero global/weekly scoreboards or Clan War aggregation.

### 12. Mobile Adaptation (`PARTIALLY IMPLEMENTED`)
- **Reality:** `useMenuScale.ts` scales modal UI cleanly for compact screens (`isCompactMobile`), and `TitleStartOverlay`/`GameMenu`/`ShopModal` are touch-friendly.
- **Gaps:** **In-game controls require desktop keyboard (`WASD`, `Space`, `E`, `Q`, `R`, `F`, `C`, `Tab`) and Pointer Lock mouse (`onMouseDown`/`onMouseMove`)!** Zero virtual analog stick, camera swipe zone, or on-screen combat/grapple touch buttons exist, making active 3D gameplay unplayable on phones/tablets.
