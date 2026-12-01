# SAVE_V3_IMPLEMENTATION_REPORT — Отчёт о реализации SaveState v3 (Этап 1) для *Shadow Ninja*

> **Статус этапа:** Завершён. Реализовано локальное версионированное сохранение **SaveState v3**, миграция `v2 -> v3`, атомарная запись, защита от частичной синхронизации `PGF.onSync` и восстановление прогресса, экипировки и режима после перезагрузки страницы.  
> **Ограничения этапа соблюдены:** Google Auth, cloud save, backend-сервер, Stripe/Xsolla, новая монетизация, публичный профиль, IP-документация, локализация, визуальный дизайн, 3D-сцены, управление и баланс не изменялись.

---

## 1. Список изменённых и добавленных файлов

| Файл | Назначение изменений |
|---|---|
| `src/types/pgf.d.ts` | Добавлены типы `ShadowNinjaSaveStateV3`, `GameModeId`, `EquippedWeaponSave`, `PartialWeaponsSave`, `SaveSettingsV3`, `SaveStatisticsV3`, `SaveValidationResult`, `SaveDiagnosticsV3`, `AnySaveSyncPayload`; расширен интерфейс `PgfSdkApi` при полном сохранении `ShadowNinjaSaveState` (v2), `SkillKey` (`shinobiAgility`) и `ShinobiBagInventory`. |
| `src/game/saveSystem.ts` | Реализован единый слой `SaveState v3`: `loadShadowNinjaSave()`, `saveShadowNinjaSave(state)`, `migrateShadowNinjaSave()`, `migrateShadowNinjaSaveV2ToV3(oldSave)`, `validateShadowNinjaSave(state)`, `sanitizeSaveStateV3(raw)`, `mergeShadowNinjaSyncPatch(current, incoming)`, `resetShadowNinjaSave(confirmed?)`, `toSaveStateV2Compat(v3)` и dev-диагностика `getShadowNinjaSaveDiagnostics()`. |
| `public/games/pgf-sdk.js` | Обновлён обработчик `PGF_SYNC` / `PGF_LOAD_STATE` / `PLAYGAMEFREE_LOAD_DATA` / `PLAYGAMEFREE_LOAD_SAVE`: частичный payload теперь безопасно сливается с существующим локальным сохранением перед `save(merged, { silentPortal: true })`, а не затирает его. |
| `src/game/ShadowNinjaGame.tsx` | Переведён на `loadShadowNinjaSave()` / `saveShadowNinjaSave()` / `resetShadowNinjaSave(true)`; добавлено сохранение и восстановление `activeWeapon` (включая 3D-оружие в руке при инициализации `NinjaCharacter`), `partsWeapons`, `playerArmor` (с флагом `preserveArmor` при первом монтировании мира), `gameMode` и `ch0Completed`; добавлены немедленные хуки сохранения и сброс на `visibilitychange` (`hidden`), `pagehide`, `beforeunload` и `PGF.exitToPortal()`; обновлена обработка `PGF.onSync` через `mergeShadowNinjaSyncPatch`. |
| `scripts/verify-save-v3.ts` | Автоматический набор из 11 проверок (новый игрок, полное сохранение/перезагрузка, двойная перезагрузка, миграция `v2 -> v3` + backup, защита от повторной миграции, совместимость `shinobiAgility` и `ShinobiBagInventory`, частичный `PGF.onSync` в `saveSystem.ts` и `pgf-sdk.js`, восстановление из `-tmp`/карантин битого JSON, санитизация `NaN`/`Infinity`/отрицательных чисел, подтверждённый и неподтверждённый сброс, диагностика). |

---

## 2. Ключ хранения SaveState v3

- **Основной ключ `localStorage`:** `playgamefree-shadow-ninja-save-v3`
- **Временный буфер двухфазной атомарной записи:** `playgamefree-shadow-ninja-save-v3-tmp`
- **Карантин повреждённых v3-данных:** `playgamefree-shadow-ninja-save-v3-corrupt-backup`
- **Резервная копия v2 перед миграцией:** `playgamefree-shadow-ninja-save-v2-pre-v3-backup`

---

## 3. Полный список сохраняемых полей `ShadowNinjaSaveStateV3`

1. `version`: `3` (версия схемы).
2. `playerId?: string`, `displayName?: string` (зарезервированы под будущий профиль, опциональны).
3. `coins`: `number` (кобаны, неотрицательное целое).
4. `score`: `number` (текущий счёт).
5. `highScore`: `number` (рекорд, автоматически `>= score`).
6. `level`: `number` (уровень игрока, `>= 1`).
7. `xp`: `number` (текущий опыт).
8. `skills`: `{ vitality, katanaMastery, shinobiAgility, gearCapacity, [key: string]: number }` (ранги `0..5`).
9. `costumes`: `SuitType[]` (открытые костюмы, `'shadow'` гарантирован).
10. `selectedCostume`: `SuitType` (активный костюм).
11. `activeOutfit`: `'latex' | 'street_hoodie'` (активный облик).
12. `inventory`:
    - `shuriken`: `number` (ограничено `gearCaps.maxShurikens`);
    - `smokeBombs`: `number` (ограничено `gearCaps.maxSmokeBombs`);
    - `ShinobiBagInventory`: `{ bats, ninjatos, rifles, knuckles, healingElixirs, armorPlates, spareShurikens, spareSmokeBombs }` (`0..999`).
13. `activeWeapon`: `{ type: 'bat' | 'ninjato' | 'rifle' | 'knuckle', charges: number, maxCharges: number } | null`.
14. `partsWeapons`: `Partial<Record<EnemyWeaponType, { charges: number; maxCharges: number }>>`.
15. `playerArmor`: `number` (`0..100`).
16. `gameMode`: `'mission_ch0' | 'free_modern' | 'free_ancient'`.
17. `ch0Completed`: `boolean` (прохождение Пролога «Глава 0»).
18. `dailyRewards`: `{ streakDay, lastClaimDate, claimedDays, cycleCount, lastClaimTimestamp }`.
19. `achievements`: `unknown[]` (массив, зарезервированный на будущие этапы).
20. `careerHistory`: `unknown[]` (массив, зарезервированный на будущие этапы).
21. `statistics`: `{ totalCoinsEarned, missionsCompleted, enemiesDefeated, ... }`.
22. `settings`: `{ lang, isMuted, musicVolume, musicMuted, timeOfDay, graphicsQuality, cameraSettings: { invertX, invertY, sensitivity, smoothing }, ... }`.
23. `lastUpdated`: `string` (ISO-дата последнего сохранения).
24. `migratedFromV2At?: string` (ISO-дата выполненного переноса с v2).

---

## 4. Поля, перенесённые из SaveState v2 в SaveState v3

При запуске `migrateShadowNinjaSave()` / `migrateShadowNinjaSaveV2ToV3(oldSave)` из формата v2 (включая обёртку SafeSave v2 `{ schemaVersion: 2, payload, state }` и legacy `bag.bladeSeals -> ninjatos`) переносятся все поля:

- `coins` -> `coins`
- `totalCoinsEarned` -> `statistics.totalCoinsEarned`
- `score` -> `score`
- `highScore` -> `highScore`
- `level` -> `level`
- `xp` -> `xp`
- `missionsCompleted` -> `statistics.missionsCompleted`
- `enemiesDefeated` -> `statistics.enemiesDefeated`
- `unlockedSuits` -> `costumes`
- `activeSuit` -> `selectedCostume`
- `activeOutfit` -> `activeOutfit`
- `skills` (`vitality`, `katanaMastery`, `shinobiAgility`, `gearCapacity`) -> `skills`
- `shurikens` -> `inventory.shuriken`
- `smokeBombs` -> `inventory.smokeBombs`
- `bag` (`ShinobiBagInventory`, включая миграцию `bladeSeals`) -> `inventory.ShinobiBagInventory`
- `dailyRewards` -> `dailyRewards`
- `lang`, `isMuted`, `musicVolume`, `musicMuted`, `timeOfDay`, `graphicsQuality`, `cameraSettings` -> `settings`
- `savedAt` -> `lastUpdated` (в формате ISO) + проставляется `migratedFromV2At`.
- Если в переносимом объекте присутствуют `activeWeapon`, `partsWeapons` / `partialWeapons`, `playerArmor`, `gameMode`, `ch0Completed`, они также сохраняются без потери.

---

## 5. Защита обратной совместимости и сохранность ключей

- Ключ **`playgamefree-shadow-ninja-save-v2`** не переименовывается и не удаляется при обычной загрузке и миграции; перед первым переносом оригинальная строка v2 копируется в `playgamefree-shadow-ninja-save-v2-pre-v3-backup`.
- Повторная миграция заблокирована: если в `playgamefree-shadow-ninja-save-v3` уже лежит валидное v3-сохранение, `loadShadowNinjaSave()` и `migrateShadowNinjaSave()` возвращают его напрямую и никогда не перезаписывают данными из v2.
- Ключ навыка **`shinobiAgility`** и тип/поле инвентаря **`ShinobiBagInventory`** полностью сохранены в типах (`src/types/pgf.d.ts`), логике (`getSpeedMultiplier`, `saveSystem.ts`), UI и миграции.
- Сброс `resetShadowNinjaSave(confirmed = false)` требует явного `confirmed === true` и удаляет только ключи Shadow Ninja (`playgamefree-shadow-ninja-save-v3*`, `playgamefree-shadow-ninja-save-v2*`, `ninja_*`), оставляя посторонние ключи `localStorage` нетронутыми.
- При повреждении JSON в основном v3-ключе данные отправляются в карантин `playgamefree-shadow-ninja-save-v3-corrupt-backup`, выполняется попытка восстановления из `-tmp` или v2-резерва без падения игры.
- В dev-режиме (`import.meta.env.DEV`) доступна диагностика `window.__SHADOW_NINJA_SAVE_DIAGNOSTICS__()` / `getShadowNinjaSaveDiagnostics()` без вывода персональных данных и без отображения в обычном игровом интерфейсе.

---

## 6. Обработка частичных `PGF.onSync` сообщений

- **В `public/games/pgf-sdk.js`:** при получении `PGF_SYNC`, `PGF_LOAD_STATE`, `PLAYGAMEFREE_LOAD_DATA`, `PLAYGAMEFREE_LOAD_SAVE` входящий `unwrapped`-объект больше не перезаписывает локальное сохранение целиком — он аккуратно объединяется с текущим `load()` (включая вложенные `skills`, `bag`, `inventory`, `ShinobiBagInventory`, `statistics`, `settings`, `cameraSettings`).
- **В `src/game/saveSystem.ts` и `src/game/ShadowNinjaGame.tsx`:** `PGF.onSync` вызывает `mergeShadowNinjaSyncPatch(saveSnapshotRef.current, incoming)`, затем санитизирует результат, сохраняет полный снимок v3 и синхронизирует все React-состояния и 3D-ссылки (`skills`, `costumes`, `selectedCostume`, `activeOutfit`, `inventory`, `activeWeapon`, `partsWeapons`, `playerArmor`, `ch0Completed`, `dailyRewards`, `statistics`, `settings`). Непереданные поля локального прогресса (например, `shinobiAgility` при патче только `vitality` или `coins`) полностью сохраняются.

---

## 7. Проверка `tsc --noEmit`

- Выполнено через `npm run lint` (`tsc --noEmit`): **успешно, 0 ошибок (exit code 0)**.

---

## 8. Проверка `vite build`

- Выполнено через `npm run build` (`vite build`): **успешно (`built in 1.56s`, exit code 0)**, собрано 1692 модуля, выходной бандл `dist/index.html` и `dist/assets/*` сформирован без ошибок.
- Автоматический тест `npx tsx scripts/verify-save-v3.ts`: **пройдены все 11 сценариев проверки (exit code 0)**.

---

## 9. Поля `PLANNED` (зарезервированы на следующие этапы)

На Этапе 1 не подключались серверная часть, облако и авторизация; для будущих этапов (Google Auth + Cloud Save + достижения/профиль) в схеме `ShadowNinjaSaveStateV3` зарезервированы следующие поля:

- `playerId` — идентификатор авторизованного профиля игрока (`PLANNED`);
- `displayName` — отображаемое имя профиля (`PLANNED`);
- `achievements` — список разблокированных достижений и метаданных (`PLANNED`);
- `careerHistory` — подробный журнал завершённых миссий, боссов и событий (`PLANNED`);
- облачная синхронизация и конфликт-резолвинг между устройствами по `lastUpdated` (`PLANNED`).
