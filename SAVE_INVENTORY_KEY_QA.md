# SAVE_INVENTORY_KEY_QA — Read-only проверка имени поля инвентаря в SaveState v2 и SaveState v3

> **Режим проверки:** Только read-only аудит (`grep` по всему репозиторию). Код игры, `SaveState`, ключи `localStorage`, тесты и миграции не изменялись и не запускались.

---

## Итоговый вердикт (ответы на 6 вопросов)

| № | Вопрос | Результат проверки |
|---|---|---|
| 1 | **Какое имя реально используется в коде** | Везде используется только **`ShinobiBagInventory`**. Вариант `SinobiBagInventory` не встречается ни в одном файле (0 совпадений, даже при регистронезависимом поиске `sinobi`). В типах `src/types/pgf.d.ts` интерфейс называется `ShinobiBagInventory`, в `ShadowNinjaSaveState` (v2) свойство называется `bag: ShinobiBagInventory`, в `ShadowNinjaSaveStateV3` (v3) свойство называется `inventory.ShinobiBagInventory`. |
| 2 | **Какое имя хранится в `localStorage`** | В ключе **v2** (`playgamefree-shadow-ninja-save-v2`) объект инвентаря сумки хранится в свойстве `payload.bag` / `state.bag`. В ключе **v3** (`playgamefree-shadow-ninja-save-v3`) объект хранится в свойстве `inventory.ShinobiBagInventory`. |
| 3 | **Какое имя переносится при миграции `v2 → v3`** | В `migrateShadowNinjaSaveV2ToV3` (`src/game/saveSystem.ts:689–693, 750`) читается `unwrapped.bag` (из v2) либо `unwrapped.inventory.ShinobiBagInventory` (если передан v3-фрагмент), прогоняется через `sanitizeBagInventory()` (с поддержкой legacy `bladeSeals → ninjatos`) и записывается в `inventory.ShinobiBagInventory`. Обратный адаптер `toSaveStateV2Compat` (`src/game/saveSystem.ts:1197`) переносит `inventory.ShinobiBagInventory → bag`. |
| 4 | **Какое имя проверяется в `scripts/verify-save-v3.ts`** | В тесте проверяется строго **`ShinobiBagInventory`** (строки `77, 105, 162, 270, 271, 311, 312, 331, 349, 495`) и совместимое свойство `bag` для v2-конверта / `toSaveStateV2Compat` (строки `209, 311, 391`). |
| 5 | **Есть ли одновременно два разных ключа** | Разночтения **`ShinobiBagInventory` vs `SinobiBagInventory` нет** (`SinobiBagInventory` полностью отсутствует). Есть только штатное различие имён поля между схемами v2 (`bag`) и v3 (`inventory.ShinobiBagInventory`), которое согласованно связано миграцией, `mergeShadowNinjaSyncPatch`, `pgf-sdk.js` и `toSaveStateV2Compat`. |
| 6 | **Есть ли риск потери инвентаря из-за опечатки** | **Риска нет (0%)**: написание `ShinobiBagInventory` консистентно во всех модулях TypeScript, в `public/games/pgf-sdk.js`, в автотестах и в документации. |

---

## Детальный реестр совпадений по репозиторию

### 1. Исходный код (`src/` и `public/`)

- **Вариант `SinobiBagInventory` / `sinobi`:** **0 совпадений**.
- **Вариант `ShinobiBagInventory`:** **43 совпадения**:
  - `src/types/pgf.d.ts`:
    - `:36` — `export interface ShinobiBagInventory`
    - `:92` — `bag: ShinobiBagInventory;` (в `ShadowNinjaSaveState` v2)
    - `:123` — `ShinobiBagInventory: ShinobiBagInventory;` (в `ShadowNinjaSaveStateV3` v3)
    - `:164` — `ShinobiBagInventory: boolean;` (в `SaveDiagnosticsV3`)
  - `src/game/saveSystem.ts`:
    - `:22` — импорт типа `ShinobiBagInventory`
    - `:107` — `createDefaultBag(): ShinobiBagInventory`
    - `:283` — `sanitizeBagInventory(raw: unknown): ShinobiBagInventory`
    - `:361` — `createDefaultSaveStateV3()` (`inventory.ShinobiBagInventory`)
    - `:423, :495` — `sanitizeSaveStateV3()` (`rawInv.ShinobiBagInventory` → `inventory.ShinobiBagInventory`)
    - `:574–578` — `validateShadowNinjaSave()` (валидация `state.inventory.ShinobiBagInventory`)
    - `:691–692, :750` — `migrateShadowNinjaSaveV2ToV3()` (перенос `bag` / `inventory.ShinobiBagInventory` → `inventory.ShinobiBagInventory`)
    - `:967–968, :1035–1037` — `mergeShadowNinjaSyncPatch()` (слияние `patchBag` в `inventory.ShinobiBagInventory`)
    - `:1197` — `toSaveStateV2Compat()` (`bag: s.inventory.ShinobiBagInventory`)
    - `:1262` — `getShadowNinjaSaveDiagnostics()` (`ShinobiBagInventory: isPlainRecord(inv.ShinobiBagInventory)`)
  - `src/game/ShadowNinjaGame.tsx`:
    - `:61, :241–242, :320` — импорт и инициализация `useState<ShinobiBagInventory>(() => initialSave.inventory.ShinobiBagInventory ?? createDefaultBag())`
    - `:391` — `buildSaveSnapshot()` (`inventory.ShinobiBagInventory: bag`)
    - `:566–567` — `PGF.onSync` (`merged.inventory.ShinobiBagInventory`)
    - `:1022, :1071, :1154, :1178, :1205, :1232, :1269` — немедленные сохранения операций с сумкой/магазином
    - `:1561–1562` — сброс в `handleResetProgress()` (`fresh.inventory.ShinobiBagInventory`)
  - `src/components/ShopModal.tsx`:
    - `:35, :55` — тип пропса `bag: ShinobiBagInventory`
  - `src/components/WeaponWheelHud.tsx`:
    - `:2, :16` — тип пропса `bag: ShinobiBagInventory`
  - `public/games/pgf-sdk.js`:
    - `:516–520` — глубокое слияние `inventory.ShinobiBagInventory` в обработчике `PGF_SYNC` / `PGF_LOAD_STATE` / `PLAYGAMEFREE_LOAD_*`

### 2. Автотесты (`scripts/verify-save-v3.ts`)

- **Вариант `SinobiBagInventory`:** **0 совпадений**.
- **Вариант `ShinobiBagInventory`:** **10 совпадений**:
  - `:77` — проверка инициализации нового пользователя (`state.inventory.ShinobiBagInventory`)
  - `:105, :162` — проверка сохранения и восстановления после перезагрузки
  - `:270–271` — проверка миграции `v2 (bag) → v3 (inventory.ShinobiBagInventory)`
  - `:311–312` — проверка обратной совместимости `toSaveStateV2Compat`
  - `:331, :349` — проверка частичного `PGF.onSync`
  - `:495` — проверка диагностики `diag.keyFieldsPresent.ShinobiBagInventory`

### 3. Документация (`*.md`)

- **Вариант `SinobiBagInventory`:** **0 совпадений**.
- **Вариант `ShinobiBagInventory`:** используется единообразно во всех отчётах и аудитах (`IP_CLEANUP_PLAN.md`, `IP_CLEANUP_EXECUTION_REPORT.md`, `IP_SECOND_REVIEW.md`, `IP_HIGH_RISK_EXECUTION_REPORT.md`, `IP_MEDIUM_RISK_EXECUTION_REPORT.md`, `SAVE_IMPLEMENTATION_AUDIT.md`, `SAVE_V3_IMPLEMENTATION_REPORT.md`).
