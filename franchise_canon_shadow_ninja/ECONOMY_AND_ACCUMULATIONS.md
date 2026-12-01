# ECONOMY & ACCUMULATIONS — CURRENCIES, SINKS & LOOP INTEGRITY

> **Status Summary:** Koban Coins (`coins`, `totalCoinsEarned`), Shinobi Bag Loot & Sell Loops, 30-Day Daily Calendar (`dailyRewards.ts`), Shop Refills & Suits (`ShopModal.tsx`): `IMPLEMENTED` · Multi-Currency Ecosystem (Influence/Intel/Clan Tokens), Server Ledger Validation & Business Upkeep: `NOT FOUND` / `PLANNED`  
> **Live Metrics:** Retention, Sink/Faucet Velocity, Player Balances -> `DATA NOT AVAILABLE`

---

## 1. Implemented Currency & Sources (`src/game/saveSystem.ts`, `dailyRewards.ts`)

| Source | Exact Implemented Reward | Code Location | Status |
|---|---|---|---|
| **New Player Pouch** | `100` Koban coins | `createDefaultSaveState()` | `IMPLEMENTED` |
| **World Coin Pickups** | `15` Koban per floating coin (`WORLD_COIN_VALUE`) | `CityGenerator`, `AncientEastWorld`, `Chapter0SpireScene` | `IMPLEMENTED` |
| **Enemy Defeat** | `35` Koban (`ENEMY_KILL_COINS`) + random loot drops | `SpiderGame.tsx`, `EnemiesManager.ts` | `IMPLEMENTED` |
| **Rooftop Raid Clear** | `200` Koban (`MISSION_BASE_COINS`), optional 2x ad boost | `SpiderGame.tsx` (`missionComplete`) | `IMPLEMENTED` |
| **Chapter 0 Completion** | `+300` Koban bonus | `SpiderGame.tsx` (`ch0FinaleOpen`) | `IMPLEMENTED` |
| **Bag Item Liquidation** | `5`–`42` Koban per sold weapon/supply (`BAG_ITEM_CONFIG`) | `SpiderGame.tsx` (`handleSellBagItem`) | `IMPLEMENTED` |
| **30-Day Daily Rewards** | `50` (Day 1) escalating to `3,000` (Day 30) + 2x ad option | `dailyRewards.ts`, `DailyRewardsModal.tsx` | `IMPLEMENTED` |
| **Shop Rewarded Ad** | `+150` Koban (`REWARDED_AD_SHOP_COINS`) per 5s ad | `ShopModal.tsx`, `SpiderGame.tsx` | `IMPLEMENTED` |
| **USD Coin Packs *(Sim)*** | `500`–`20,000` Koban (`$0.99`–`$19.99`) | `USD_COIN_PACKS`, `ShopModal.tsx` | `PARTIALLY IMPLEMENTED` (client-only mock) |

---

## 2. Implemented Currency Sinks

- **5 Suits:** `350` + `650` + `1,200` + `1,800` = **`4,000` Koban** total (reduced if `ghost`/`oni` are unlocked via Days 21 & 30 streaks).
- **4 Core Skills (Ranks 1–5):** **`13,460` Koban** total across all 4 categories.
- **Consumables:** Shuriken Pack (`+10` for `60` Koban) & Smoke Pack (`+3` for `90` Koban).

---

## 3. Economic Vulnerabilities & Planned Expansion

### Honest Security & Balance Gaps
1. **Client-Side Tampering:** All `coins` and `dailyRewards` timestamps reside in editable browser `localStorage` (`playgamefree-shadow-ninja-save-v2`) with zero server checksum or ledger verification.
2. **Post-Cap Inflation Risk:** Once a player owns all 4 suits (`4,000`) and maxes 4 skills (`13,460`), Koban coins have no endgame sink besides consumable refills.

### Target Multi-Asset Accumulation Design (`PLANNED`)
- **Primary Soft Currency (`Koban`):** Everyday refills, common gear, district fees.
- **Strategic Influence (`Influence`):** Earned via missions/territories; spent on faction treaties, ally slots, and hideout upgrades.
- **Cipher Intel (`Intel Tokens`):** Earned via Investigation & Information Broker loops; spent on unlocking vault routes & rare blueprints.
- **Permanent Cosmetic / Expansion Sinks:** Hideout themes, detachable Masks, Emotes, Banner trims, and Clan Sanctuary upgrades.
