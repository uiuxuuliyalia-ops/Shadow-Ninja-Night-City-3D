# IAP & MONETIZATION DESIGN — ETHICAL NON-PAY-TO-WIN STANDARD

> **Status Summary:** Simulated Rewarded Ad (`RewardedAdModal`), Simulated USD Coin Pack Checkout (`CheckoutModal` Stripe/Xsolla UI), `pgf-sdk.js` Hooks: `PARTIALLY IMPLEMENTED` (Client Mock Only) · Server Payment Verification & Cosmetic Catalog Expansion: `NOT FOUND` / `PLANNED`  
> **Commercial Metrics:** Conversion Rate, ARPDAU, Ad eCPM, Revenue -> `DATA NOT AVAILABLE`

---

## 1. Non-Negotiable Ethical Charter

1. **ZERO Lootboxes / Gacha / Randomized Paid Crates:** Every USD purchase grants exact, transparent items or currency displayed upfront.
2. **ZERO Hidden Charges or Dark Patterns:** Clear pricing, single-confirmation checkout, instant non-predatory close buttons.
3. **ZERO Pay-to-Win Stat Walls:** Combat damage, health, agility, Echo Seals, and campaign progression are 100% earnable through gameplay. Spending money never sells exclusive statistical advantage over non-paying players.

---

## 2. Current Codebase Monetization Audit (`src/components/ShopModal.tsx`, `src/game/saveSystem.ts`, `public/games/pgf-sdk.js`)

| Component | Exact Code Reality Today | Risk / Limitation | Status |
|---|---|---|---|
| **USD Coin Packs (`USD_COIN_PACKS`)** | 4 packs (`500` @ `$0.99`, `3000` @ `$4.99`, `7500` @ `$9.99`, `20000` @ `$19.99`) | Clicking Confirm grants coins locally via client callback after `window.PGF.payments.createSession` **without any backend Stripe/Xsolla webhook verification**! | `PARTIALLY IMPLEMENTED` *(Unsafe for live production until backend added)* |
| **Rewarded Video Ads (`openRewardedAd`)** | 5-second local countdown simulator (`RewardedAdModal`) or portal bridge `PGF.ad.requestRewarded` for `+150` Koban or `2x` mission/daily reward | Portal integration works only if host portal injects real ad listener; standalone mode simulates 5s ad with zero ad revenue | `PARTIALLY IMPLEMENTED` |
| **Suit & Skill Purchases** | Coins earned in-game OR via simulated packs buy all 5 suits & 4 stat skills | Because Kobans buy `katanaMastery` & `vitality`, allowing USD->Koban packs introduces soft P2W overlap unless separated! | `IMPLEMENTED` *(Needs currency split before live IAP)* |

> **Critical Design Correction Before Launch:** Decouple **Soft Gameplay Currency (`Koban`)** (used for skill stats & ammo) from **Cosmetic Currency / Direct Cosmetic Packs** so real-money packs ONLY unlock cosmetics/expansions and **never** boost combat damage or HP stats!

---

## 3. Target Ethical Non-P2W IAP Catalog (`PLANNED`)

| # | Cosmetic / Expansion Category | Examples | Power Impact | Code Status |
|---|---|---|---|---|
| 1 | **Visual UI Themes** | *Obsidian Cyan*, *755 CE Ink-Wash*, *Crimson Eclipse*, *Jade Dawn* HUD skins | `0%` (pure visual) | `NOT FOUND` |
| 2 | **Masks** | *Oni Half-Menpo*, *Split Bamboo Cowl*, *Hollow Lantern Holo-Visor* | `0%` (cosmetic slot) | `NOT FOUND` |
| 3 | **Outfits & Suit Skins** | Streetwear variants, armored lacquer trims, cape/scarf weaves | `0%` (cosmetic only) | `PARTIALLY IMPLEMENTED` |
| 4 | **Hideout Themes** | *Rainy Neon Loft*, *Kurosaki Tea-Pavilion*, *Glass Observatory* | `0%` (hub decor) | `NOT FOUND` |
| 5 | **Profile Frames** | Animated katana-bevel borders for public Shadow Profile Cards | `0%` (social flair) | `NOT FOUND` |
| 6 | **Emotes** | Katana clean-flick, meditative seal kneel, gargoyle perch pose, lantern salute | `0%` (expression) | `NOT FOUND` |
| 7 | **Story Expansions** | Post-launch side sagas & extra City Sector DLC packs (*Vol. 2+* city modules) | Content expansion only | `NOT FOUND` |
| 8 | **Seasonal Content** | Transparent Cosmetic Event Passes (fixed reward track earned by playing) | `0%` combat stats | `NOT FOUND` |
| 9 | **Cosmetic Clan Banners** | Custom heraldic patterns, rooftop holo-flags, animated clan borders | `0%` combat stats | `NOT FOUND` |
