# SAVE_IMPLEMENTATION_AUDIT — Технический аудит системы сохранений *Shadow Ninja*

> **Режим проверки:** Только аудит (`READ-ONLY`). Игровой код, ключи `SafeSave`, типы TypeScript, локализация, IP-документация, Google Auth и cloud save на данном этапе не изменялись и не подключались.  
> **Область аудита:** `src/types/pgf.d.ts`, `src/game/saveSystem.ts`, `src/game/dailyRewards.ts`, `src/game/ShadowNinjaGame.tsx`, `src/components/ShopModal.tsx`, `src/components/WeaponWheelHud.tsx`, `src/components/DailyRewardsModal.tsx`, `src/components/TitleStartOverlay.tsx`, `src/game/GameMenu.tsx`, `public/games/pgf-sdk.js`.

---

## 1. Общая архитектура хранения и жизненный цикл сохранений

В проекте используется двухслойная клиентская схема **SafeSave v2** поверх браузерного `localStorage` и `window.postMessage` (для возможного родительского портала PlayGameFree):

1. **Транспортный слой (`public/games/pgf-sdk.js`):**
   - Основной ключ: `playgamefree-shadow-ninja-save-v2` (`SAVE_KEY`).
   - Буфер атомарной записи: `playgamefree-shadow-ninja-save-v2-tmp` (`TMP_KEY`) — двухфазная запись (`-tmp` → проверка `JSON.parse` + `validateEnvelope` → запись в `SAVE_KEY` → удаление `-tmp`).
   - Карантин битых данных: `playgamefree-shadow-ninja-save-v2-corrupt-backup` (`BACKUP_KEY`).
   - Лимит размера конверта: `MAX_BYTES = 150 * 1024` (150 КБ).
   - Конверт (`buildEnvelope`, `L218–233`): `{ gameId, slug, schemaVersion: 2, gameVersion, updatedAt, meta: { hasProgress, updatedIso }, payload, state }` — причём `payload` и `state` дублируют весь объект `ShadowNinjaSaveState` целиком (удваивая объём JSON в `localStorage`).
   - Автосброс при закрытии: `registerAutoSave(() => saveSnapshotRef.current)` срабатывает на `visibilitychange` (`hidden`), `pagehide`, `beforeunload` и `PGF.exit()`.
2. **Игровой слой (`src/game/saveSystem.ts` + `src/game/ShadowNinjaGame.tsx`):**
   - При старте вызывается `loadGameState()` (`ShadowNinjaGame.tsx:118`), который читает `window.PGF.load()` и прогоняет результат через `normalizeSaveState()`, либо создаёт `createDefaultSaveState()` с чтением legacy-ключей `ninja_*`.
   - Во время игры запись происходит двумя путями:
     - **немедленно** при ключевых действиях (покупка/экипировка костюма, прокачка навыка, покупка снаряжения, операции с сумкой, ежедневная награда, реклама/checkout, выход, сброс прогресса);
     - **с задержкой 650 мс** через debounced `useEffect` (`ShadowNinjaGame.tsx:428–459`).
   - **Побочные прямые записи в `localStorage`** (`ShadowNinjaGame.tsx:676, 692, 700, 707, 713, 733, 739, 748`): часть настроек, язык, выбранный костюм и облик дополнительно пишутся в старые плоские ключи `ninja_*` (для fallback при создании дефолтного сейва).

---

## 2. Полный покомпонентный аудит полей (`SaveState` и смежные состояния)

### 2.1. Экономика, уровень, XP и статистика (`ShadowNinjaSaveState`)

#### 1. `coins`
- **Файл и контекст:** `src/types/pgf.d.ts:48`, `src/game/saveSystem.ts:154, 228, 315`, `src/game/ShadowNinjaGame.tsx:135, 364`.
- **Тип данных:** `number` (неотрицательное целое, дефолт `100`).
- **Где записывается:** `ShadowNinjaGame.tsx` (`saveSnapshotRef` + прямые `saveGameState` в `handleBuyOrEquipSuit`, `handleUpgradeSkill`, `handleBuyShurikens`, `handleBuySmoke`, `handleSellBagItem`, `openRewardedAd`, `handleConfirmCheckout`, `handleClaimDailyReward`, а также автосейв через 650 мс при подборе кобанов/лута/убийстве врагов).
- **Где загружается:** `loadGameState()` → `normalizeSaveState()` → `useState(() => initialSave.coins)` (`L135`); также обновляется через `window.PGF.onSync` (`L487`).
- **Восстанавливается после перезагрузки:** **Да** (реально сохраняется и восстанавливается).
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** **Высокий риск подделки** (редактируется в DevTools `localStorage` или через `PLAYGAMEFREE_LOAD_SAVE` / эмулятор checkout без серверной валидации); **низкий риск потери** (при закрытии вкладки до 650 мс страхует `beforeunload`/`pagehide` через `registerAutoSave`).

#### 2. `totalCoinsEarned`
- **Файл и контекст:** `src/types/pgf.d.ts:49`, `src/game/saveSystem.ts:155, 229, 316`, `src/game/ShadowNinjaGame.tsx:136, 365`.
- **Тип данных:** `number` (неотрицательное целое, дефолт `100`).
- **Где записывается:** `buildSaveSnapshot` (`L365`) и прямые вызовы `saveGameState` при продаже (`L1137`), рекламе (`L1158`), checkout (`L1205`), ежедневной награде (`L1346`).
- **Где загружается:** `initialSave.totalCoinsEarned` (`ShadowNinjaGame.tsx:136`). **Внимание:** отсутствует в `window.PGF.onSync` (`L486–518`) и отсутствует в массиве зависимостей debounced autosave (`L433–459`).
- **Восстанавливается после перезагрузки:** **Да** при локальной игре; **нет/отстаёт** при live-синхронизации через `onSync`.
- **Статус:** `IMPLEMENTED` *(с багом синхронизации в `onSync`)*.
- **Риск потери или подделки:** Высокий риск подделки в `localStorage`; средний риск рассинхронизации при `PGF_SYNC`.

#### 3. `score`
- **Файл и контекст:** `src/types/pgf.d.ts:50`, `src/game/saveSystem.ts:156, 230, 317`, `src/game/ShadowNinjaGame.tsx:231, 366` (`ninjaScore`).
- **Тип данных:** `number` (неотрицательное целое, дефолт `0`).
- **Где записывается:** `buildSaveSnapshot` (`L366`), автосейв 650 мс (входит в deps `L435`), сброс `resetGameProgress`.
- **Где загружается:** `useState(() => initialSave.score)` (`L231`). Не обновляется в `onSync`.
- **Восстанавливается после перезагрузки:** **Да**.
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** Высокий риск подделки в `localStorage`.

#### 4. `highScore`
- **Файл и контекст:** `src/types/pgf.d.ts:51`, `src/game/saveSystem.ts:157, 231, 318`, `src/game/ShadowNinjaGame.tsx:137, 367`.
- **Тип данных:** `number` (`Math.max(highScore, ninjaScore)` при сохранении).
- **Где записывается:** `buildSaveSnapshot` (`L367`) + автосейв (`L436`).
- **Где загружается:** `initialSave.highScore` (`L137`) + `onSync` (`L488`).
- **Восстанавливается после перезагрузки:** **Да**.
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** Высокий риск подделки в `localStorage`.

#### 5. `level` и `xp`
- **Файл и контекст:** `src/types/pgf.d.ts:52–53`, `src/game/saveSystem.ts:87–99, 158–159, 232–233, 319–320`, `src/game/ShadowNinjaGame.tsx:138–139, 321–322, 368–369, 765–776`.
- **Тип данных:** `number` (`level >= 1`, `xp >= 0`).
- **Где записывается:** через `grantXp()` → автосейв 650 мс (`L437–438`) и `registerAutoSave`.
- **Где загружается:** `initialSave.level`, `initialSave.xp` (`L138–139`, `L321–322`), плюс `onSync` (`L489–496`).
- **Восстанавливается после перезагрузки:** **Да**.
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** Высокий риск подделки в `localStorage`; если несовпадающие `level`/`xp` подсунуты вручную, `normalizeSaveState` не пересчитывает `xp >= getXpForNextLevel(level)` до следующего `grantXp`.

#### 6. `missionsCompleted` и `enemiesDefeated`
- **Файл и контекст:** `src/types/pgf.d.ts:54–55`, `src/game/saveSystem.ts:160–161, 234–235, 321–322`, `src/game/ShadowNinjaGame.tsx:140–141, 370–371, 1563, 1591, 2230`.
- **Тип данных:** `number` (неотрицательные целые счётчики, дефолт `0`).
- **Где записывается:** инкрементируются при убийстве врагов (`L1563`), завершении рейда (`L1591`) и победе над Кагэмару в Главе 0 (`L2230`), затем сохраняются автосейвом (`L439–440`).
- **Где загружается:** `initialSave.missionsCompleted`, `initialSave.enemiesDefeated` (`L140–141`). **Отсутствуют в `onSync` (`L486–518`)!**
- **Восстанавливается после перезагрузки:** **Да** локально; **нет** при live-синхронизации `onSync`.
- **Статус:** `IMPLEMENTED` *(статистические счётчики; детальная история миссий отсутствует)*.
- **Риск потери или подделки:** Высокий риск подделки в `localStorage`; риск отставания при `onSync`.

---

### 2.2. Навыки, костюмы, оружие, инвентарь и ежедневные награды

#### 7. `skills` (`vitality`, `katanaMastery`, `shinobiAgility`, `gearCapacity`)
- **Файл и контекст:** `src/types/pgf.d.ts:5–7, 59`, `src/game/saveSystem.ts:44–49, 101–120, 165–170, 208–213, 325`, `src/game/ShadowNinjaGame.tsx:142, 375, 811–833, 1278–1282`, `src/components/ShopModal.tsx:143`, `src/game/ShadowPhysics.ts:116`.
- **Тип данных:** `Record<'vitality' | 'katanaMastery' | 'shinobiAgility' | 'gearCapacity', number>` (целые `0..5`).
- **Где записывается:** `handleUpgradeSkill` (`L828–832`), `handleClaimDailyReward` при milestone 14 дня (`L1349`), автосейв (`L444`).
- **Где загружается:** `initialSave.skills` (`L142`) + `normalizeSaveState` (`L208–213` ограничивает `0..5`) + `onSync` (`L507`).
- **Восстанавливается после перезагрузки:** **Да** (все 4 навыка, включая `shinobiAgility`, восстанавливаются и применяются к `maxHealth`, урону, скорости и лимитам пояса).
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** Высокий риск подделки в `localStorage`. В `onSync` (`L507`) `incoming.skills` присваивается напрямую без повторного прогона через clamp `0..5` и без обновления `health` / `shadowTraversalGearRef`.

#### 8. `unlockedSuits`, `activeSuit` и `activeOutfit`
- **Файл и контекст:** `src/types/pgf.d.ts:56–58`, `src/game/saveSystem.ts:30–36, 138–151, 162–164, 195–206, 236–238, 323–324`, `src/game/ShadowNinjaGame.tsx:122–124, 372–374, 736–754, 787–809`.
- **Тип данных:** `SuitType[]` (`'shadow' | 'ronin' | 'ghost' | 'oni' | 'neon'`), `SuitType`, `OutfitMode` (`'latex' | 'street_hoodie'`).
- **Где записывается:** `handleBuyOrEquipSuit` (`L792, L803–808`), `handleSelectSuit` (пишет `localStorage.ninja_suit` + автосейв), `handleSelectOutfit` (`localStorage.ninja_outfit` + `saveGameState`), `handleClaimDailyReward` (`L1347–1348`), автосейв (`L441–443`).
- **Где загружается:** `initialSave.*` (`L122–124`), `normalizeSaveState` (проверяет допустимость enum и принудительно добавляет `'shadow'`), `onSync` (`L497–506`). **Замечание:** `resetGameProgress()` (`saveSystem.ts:312–332`) не сбрасывает `fresh.activeOutfit` и не очищает `ninja_outfit`/`ninja_suit` в `localStorage`.
- **Восстанавливается после перезагрузки:** **Да**.
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** Высокий риск подделки (можно вписать любой скин в `unlockedSuits` в `localStorage`); мелкий дефект сброса `activeOutfit` из-за старого ключа `ninja_outfit`.

#### 9. `shurikens` и `smokeBombs`
- **Файл и контекст:** `src/types/pgf.d.ts:60–61`, `src/game/saveSystem.ts:113–120, 171–172, 240–241, 326–327`, `src/game/ShadowNinjaGame.tsx:232–233, 376–377, 835–863, 1068–1105`.
- **Тип данных:** `number` (ограничены `gearCaps.maxShurikens` / `gearCaps.maxSmokeBombs`).
- **Где записывается:** магазин арсенала (`L843, L858`), перенос из сумочки (`L1084, L1104`), ежедневная награда (`L1350–1351`), автосейв при броске/подборе (`L445–446`).
- **Где загружается:** `initialSave.shurikens`, `initialSave.smokeBombs` (`L232–233`). **Отсутствуют в `onSync`!**
- **Восстанавливается после перезагрузки:** **Да** локально; **нет** при live `onSync`.
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** Риск подделки в `localStorage`; рассинхронизация при `onSync`.

#### 10. `bag` (`ShinobiBagInventory`)
- **Файл и контекст:** `src/types/pgf.d.ts:36–45, 62`, `src/game/saveSystem.ts:58–80, 173, 242–260, 328`, `src/game/ShadowNinjaGame.tsx:234, 378, 925, 971, 1047, 1064, 1084, 1104, 1138`.
- **Тип данных:** `ShinobiBagInventory` (`bats`, `ninjatos`, `rifles`, `knuckles`, `healingElixirs`, `armorPlates`, `spareShurikens`, `spareSmokeBombs` — все `number`, clamp `0..999`).
- **Где записывается:** подбор лута (через автосейв `L447`), использование/продажа/экипировка из сумочки (прямые `saveGameState`).
- **Где загружается:** `initialSave.bag` (`L234`), `normalizeSaveState` (включает миграцию старого поля `bladeSeals -> ninjatos` на `L249–250`). **Отсутствует в `onSync`!**
- **Восстанавливается после перезагрузки:** **Да** — но **ТОЛЬКО для неэкипированных предметов с полным запасом прочности, лежащих внутри `bag`**.
- **Статус:** `PARTIALLY IMPLEMENTED` (как полная система инвентаря — из-за потери экипированного и начатого оружия, см. п. 11).
- **Риск потери или подделки:** Высокий риск подделки в `localStorage`; гарантированная **потеря оружия при перезагрузке**, если оно было взято в руки или частично потрачено (см. ниже).

#### 11. Выбранное оружие (`activeWeapon`) и частично использованное оружие (`partialWeapons`)
- **Файл и контекст:** `src/game/ShadowNinjaGame.tsx:186–187, 313–314, 865–1014, 1416–1418`, `src/components/WeaponWheelHud.tsx:17`, `src/components/ShopModal.tsx:59`.
- **Тип данных:** `{ type: EnemyWeaponType; charges: number; maxCharges: number } | null` и `Partial<Record<EnemyWeaponType, { charges: number; maxCharges: number }>>`.
- **Где записывается:** **НИГДЕ** не входит в `ShadowNinjaSaveState` и `buildSaveSnapshot`! Более того, при экипировке нового трофейного оружия (`selectWeaponSlot`, `L958–971`) единица списывается из `bag` и сразу сохраняется уменьшенный `bag`, а само экипированное оружие в `activeWeapon` в сейв не записывается.
- **Где загружается:** всегда инициализируется как `null` и `{}` (`L186–187`).
- **Восстанавливается после перезагрузки:** **НЕТ (полностью теряется при каждом обновлении страницы)**.
- **Статус:** `NOT FOUND` (в `SaveState`; реализовано только в оперативной памяти React/refs).
- **Риск потери или подделки:** **Критический риск потери данных игрока** — игрок честно подобрал/взял в руки винтовку или ниндзято (оно списалось из `bag` в `localStorage`), перезагрузил страницу и остался с пустыми руками и без предмета в сумочке.

#### 12. `dailyRewards` (`streakDay`, `lastClaimDate`, `claimedDays`, `cycleCount`, `lastClaimTimestamp`)
- **Файл и контекст:** `src/types/pgf.d.ts:16–22, 63`, `src/game/dailyRewards.ts:53–163`, `src/game/saveSystem.ts:174, 261, 329`, `src/game/ShadowNinjaGame.tsx:143, 379, 1246–1354`.
- **Тип данных:** `DailyRewardsSave`.
- **Где записывается:** `handleClaimDailyReward` (`L1312–1353`) + автосейв (`L448`).
- **Где загружается:** `initialSave.dailyRewards` (`L143`), `normalizeDailyRewards` (`dailyRewards.ts:63–90`), `onSync` (`L508`).
- **Восстанавливается после перезагрузки:** **Да**.
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** **Средний/высокий риск манипуляции временем** — проверка опирается на локальную дату устройства `getLocalDateKey()` и `Date.now()`; при переводе системных часов вперёд/назад в браузере без серверного времени защиту можно обойти.

---

### 2.3. Настройки и метаданные сохранения (`ShadowNinjaSaveState`)

#### 13. `lang`
- **Файл и контекст:** `src/types/pgf.d.ts:64`, `src/game/saveSystem.ts:130–135, 175, 216–217, 262`, `src/game/ShadowNinjaGame.tsx:121, 380, 729–734`, `public/games/pgf-sdk.js:108–190`.
- **Тип данных:** `'ru' | 'en' | 'zh'`.
- **Где записывается:** `PGF.setLang`, `localStorage.ninja_lang`, `localStorage.playgamefree-locale`, `localStorage.gamehaven-locale` + `SaveState`.
- **Где загружается:** `PGF.lang` (`?lang=` / portal keys / `ninja_lang`) → `normalizeSaveState` (`L216–217`).
- **Восстанавливается после перезагрузки:** **Да**.
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** Минимальный.

#### 14. `isMuted`, `musicVolume`, `musicMuted`
- **Файл и контекст:** `src/types/pgf.d.ts:65–67`, `src/game/saveSystem.ts:176–178, 263–267`, `src/game/ShadowNinjaGame.tsx:197–199, 381–383, 463–465, 1226–1244`.
- **Тип данных:** `boolean`, `number` (`0..1`), `boolean`.
- **Где записывается:** debounced autosave (`L450–452`).
- **Где загружается:** `initialSave.*` (`L197–199`); `musicVolume`/`musicMuted` есть в `onSync` (`L509–517`), `isMuted` отсутствует в `onSync`.
- **Восстанавливается после перезагрузки:** **Да**.
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** Минимальный.

#### 15. `timeOfDay` и `graphicsQuality`
- **Файл и контекст:** `src/types/pgf.d.ts:68–69`, `src/game/saveSystem.ts:143–145, 179–180, 218–225, 268–269`, `src/game/ShadowNinjaGame.tsx:125–126, 384–385, 675–678`.
- **Тип данных:** `'sunset' | 'day' | 'night'` и `'low' | 'medium' | 'high'`.
- **Где записывается:** `localStorage.ninja_quality` (`L676`) + debounced autosave (`L453–454`).
- **Где загружается:** `initialSave.timeOfDay`, `initialSave.graphicsQuality` (`L125–126`). Отсутствуют в `onSync`.
- **Восстанавливается после перезагрузки:** **Да**.
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** Низкий.

#### 16. `cameraSettings` (`invertX`, `invertY`, `sensitivity`, `smoothing`)
- **Файл и контекст:** `src/types/pgf.d.ts:9–14, 70`, `src/game/saveSystem.ts:181–186, 270–275`, `src/game/ShadowNinjaGame.tsx:174–177, 386–391, 689–716`.
- **Тип данных:** `CameraSettingsState` (`sensitivity` clamp `0.4..2.5`).
- **Где записывается:** `localStorage.ninja_invert_x`, `ninja_invert_y`, `ninja_cam_sens`, `ninja_cam_smooth` + debounced autosave (`L455–458`).
- **Где загружается:** `initialSave.cameraSettings` (`L174–177`). Отсутствует в `onSync`.
- **Восстанавливается после перезагрузки:** **Да**.
- **Статус:** `IMPLEMENTED`
- **Риск потери или подделки:** Низкий.

#### 17. `savedAt` (и конвертный `updatedAt` / `meta.updatedIso`)
- **Файл и контекст:** `src/types/pgf.d.ts:71`, `src/game/saveSystem.ts:187, 276, 292, 300`, `src/game/ShadowNinjaGame.tsx:392`, `public/games/pgf-sdk.js:225–228`.
- **Тип данных:** `number` (Unix ms timestamp) + ISO-строка в `meta.updatedIso` внутри `pgf-sdk.js`.
- **Где записывается:** `saveGameState()` выставляет `savedAt: Date.now()` (`saveSystem.ts:292`), `pgf-sdk.js:buildEnvelope()` выставляет `updatedAt: now` (`L225`).
- **Где загружается:** `normalizeSaveState` (`L276`), однако **нигде в UI или логике разрешения конфликтов (timestamp comparison при `onSync`) не используется**.
- **Восстанавливается после перезагрузки:** **Да** (хранится в файле/ключе, но не отображается игроку и не используется при sync).
- **Статус:** `PARTIALLY IMPLEMENTED` (пишется корректно, но не используется для отображения и merge-конфликтов).
- **Риск потери или подделки:** Зависит от локальных часов браузера; при `onSync` нет проверки «новее ли входящий сейв, чем локальный».

---

### 2.4. Профиль, режимы/миссии, достижения, статистика и история (за рамками текущего `SaveState`)

| Область / поле | Точный файл и контекст | Тип данных | Где записывается / загружается | Восстанавливается? | Статус | Риск потери / подделки |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **Профиль: `playerId`, `displayName`, `avatarUrl`, `googleUid`** | Отсутствуют в `pgf.d.ts`, `saveSystem.ts`, `pgf-sdk.js` | `—` | Нигде | Нет | **`NOT FOUND`** | Невозможно идентифицировать игрока и переносить сейв |
| **Версия схемы внутри `SaveState` (`saveSchemaVersion`)** | Только в обёртке `pgf-sdk.js:223` (`schemaVersion: 2`) и fallback `saveSystem.ts:299`; в `ShadowNinjaSaveState` отсутствует | `number` (в конверте) | В `buildEnvelope` / `saveGameState`; не попадает в `ShadowNinjaSaveState` | Только на уровне конверта | **`PARTIALLY IMPLEMENTED`** | При импорте «голого» `state` без обёртки неизвестна версия схемы |
| **Выбранный режим / пролог (`gameMode`, `ch0Completed`, `ch0FinaleOpen`)** | `ShadowNinjaGame.tsx:210` (`useState<GameMode>('mission_ch0')`) | `'mission_ch0' \| 'free_modern' \| 'free_ancient'` | Не записывается; всегда стартует с `'mission_ch0'` | **Нет** | **`NOT FOUND`** *(в SaveState)* | Игрок после прохождения Главы 0 при перезагрузке снова начинает в Главе 0 |
| **Прогресс кампании (Главы 1–120), локации, фракции** | Описано в `franchise_canon_shadow_ninja/SAVE_AND_PLAYER_PROGRESS_MODEL.md`, в `src/` не реализовано | `—` | Нигде | Нет | **`PLANNED`** / **`NOT FOUND`** | Отсутствует в коде |
| **Текущая миссия / броня игрока (`currentMission`, `playerArmor`, `health`)** | `ShadowNinjaGame.tsx:184–185, 229` | Временное состояние сессии | Не сохраняется (броня `Tetsu-Do`, применённая из `bag`, сгорает при перезагрузке!) | **Нет** | **`NOT FOUND`** *(в SaveState)* | **Потеря потраченной пластины брони** из `bag` при F5 |
| **Достижения (`achievements` / `unlockedAchievements`)** | Отсутствуют в `src/` и `pgf-sdk.js` | `—` | Нигде | Нет | **`NOT FOUND`** | — |
| **Расширенная статистика (`bestCombo`, `playTimeSec`, `bossesDefeated`, `stealthTakedowns`)** | В `src/` есть только `totalCoinsEarned`, `highScore`, `missionsCompleted`, `enemiesDefeated`; остальное отсутствует | `—` | Частично (`SaveState` L49–55) | Только 4 базовых счётчика | **`PARTIALLY IMPLEMENTED`** | — |
| **История игрока (лог рейдов, покупок, боссов, смены эпох)** | Отсутствует в `src/` (есть только `dailyRewards.claimedDays` за текущий цикл 1–30) | `—` | Нигде | **Нет** | **`NOT FOUND`** | — |
| **Cloud Save / привязка к Google-аккаунту / серверная проверка** | `pgf-sdk.js:281–297, 490–511` (только `postMessage`-мост к родительскому окну портала; ни Firebase, ни REST API, ни подписей нет) | `—` | Локально `localStorage` + `win.parent.postMessage` | **Нет** вне портала | **`NOT FOUND`** *(сервер/Google)* / **`PARTIALLY IMPLEMENTED`** *(portal bridge)* | Прогресс привязан к одному браузеру и легко правится вручную |

---

## 3. Проверка совместимости существующих ключей `SafeSave` и `localStorage`

Все существующие ключи сохранены в неизменном виде и полностью совместимы:

| Ключ / идентификатор | Где определён и используется | Роль | Статус совместимости |
| :--- | :--- | :--- | :--- |
| **`shinobiAgility`** | `src/types/pgf.d.ts:5`, `src/game/saveSystem.ts:47, 110, 168, 211, 325`, `ShadowNinjaGame.tsx:1278`, `ShopModal.tsx:143`, `ShadowPhysics.ts:116` | Ключ ранга скорости (`SkillLevels.shinobiAgility`) | **100% сохранён и совместим** |
| **`ShinobiBagInventory`** | `src/types/pgf.d.ts:36, 62`, `src/game/saveSystem.ts:10, 69`, `ShadowNinjaGame.tsx:58, 234, 311`, `ShopModal.tsx:35, 55`, `WeaponWheelHud.tsx:2, 16` | Тип данных сумочки (`bag: ShinobiBagInventory`) | **100% сохранён и совместим** |
| **`playgamefree-shadow-ninja-save-v2`** | `public/games/pgf-sdk.js:22`, `src/game/saveSystem.ts:297` | Основной ключ конверта `SafeSave v2` | **Активен и не изменён** |
| **`playgamefree-shadow-ninja-save-v2-tmp`** | `public/games/pgf-sdk.js:23, 268–278, 309–314` | Временный staging-ключ атомарной записи | **Активен** |
| **`playgamefree-shadow-ninja-save-v2-corrupt-backup`** | `public/games/pgf-sdk.js:24, 319` | Карантин повреждённого JSON при сбое парсинга | **Активен** |
| **`playgamefree-locale`**, **`gamehaven-locale`** | `public/games/pgf-sdk.js:26–27, 114–117, 160–161` | Ключи синхронизации языка портала | **Активны** |
| **`ninja_lang`**, **`ninja_suit`**, **`ninja_outfit`**, **`ninja_quality`**, **`ninja_cam_sens`**, **`ninja_invert_x`**, **`ninja_invert_y`**, **`ninja_cam_smooth`** | `src/game/saveSystem.ts:132–186`, `ShadowNinjaGame.tsx:676–748`, `pgf-sdk.js:118, 162` | Плоские настройки/legacy-fallback в `localStorage` | **Активны и не изменены** |

---

## 4. Ответы на отдельные контрольные вопросы

1. **Есть ли `playerId`?** — **Нет (`NOT FOUND`)**. В `ShadowNinjaSaveState` и `pgf-sdk.js` нет идентификатора игрока (нет даже локального `guestId` / UUID).
2. **Есть ли `displayName`?** — **Нет (`NOT FOUND`)**.
3. **Есть ли привязка к Google-аккаунту (Google Account binding)?** — **Нет (`NOT FOUND`)**. В проекте нет OAuth / Firebase Auth / Google Sign-In.
4. **Есть ли Cloud Save?** — **Нет собственного облачного сохранения (`NOT FOUND` бэкенда / Firestore / Cloud SQL)**. В `public/games/pgf-sdk.js` реализован только **опциональный `postMessage`-мост** (`PGF_SAVE` / `PLAYGAMEFREE_SAVE_DATA` ↔ `PGF_SYNC` / `PLAYGAMEFREE_LOAD_SAVE`) для случая, когда игра открыта внутри `<iframe>` внешнего портала PlayGameFree. В обычном браузере или на отдельном домене облачного сохранения нет.
5. **Есть ли серверная проверка?** — **Нет (`NOT FOUND`)**. Нет ни серверного API проверки монет/уровней/покупок, ни даже клиентской контрольной суммы целостности. Любое значение в `localStorage` доверяется безоговорочно (ограничивается лишь диапазонами вроде `0..5` для навыков или `0..999` для предметов сумочки).
6. **Есть ли версия `SaveState`?** — **Частично (`PARTIALLY IMPLEMENTED`)**: поле `schemaVersion: 2` есть **на уровне внешнего конверта** в `pgf-sdk.js` (`L223`) и fallback `saveSystem.ts:299`, но внутри самого `ShadowNinjaSaveState` номера версии нет.
7. **Есть ли миграция между версиями?** — **Частично / минимально (`PARTIALLY IMPLEMENTED`)**:
   - Есть миграция **плоских legacy-ключей `ninja_*`** при отсутствии `playgamefree-shadow-ninja-save-v2` (`createDefaultSaveState`, `saveSystem.ts:132–186`).
   - Есть миграция **`raw.bag.bladeSeals → ninjatos`** внутри `normalizeSaveState` (`saveSystem.ts:249–250`).
   - **Нет мигратора схем конверта (`v1 -> v2`, `v2 -> v3`)**: `validateEnvelope` (`pgf-sdk.js:237`) жёстко требует `raw.schemaVersion === 2` — любой конверт другой версии возвращается как `null` и отправляется в `-corrupt-backup` (`L318–321`)!
8. **Можно ли восстановить прогресс на другом устройстве?** — **Нет** при самостоятельном запуске игры (данные лежат только в `localStorage` текущего браузера). Восстановление возможно **только** при условии, что внешний родительский портал сам перехватывает `PGF_SAVE` и отдаёт сохранённый JSON назад через `PGF_SYNC` / `PLAYGAMEFREE_LOAD_SAVE`.

---

## 5. Краткое резюме аудита

### 1. Какие данные реально сохраняются
- Валюта и счёт: `coins`, `totalCoinsEarned`, `score`, `highScore`.
- Прогресс персонажа: `level`, `xp`, `skills` (`vitality`, `katanaMastery`, `shinobiAgility`, `gearCapacity`), `unlockedSuits`, `activeSuit`, `activeOutfit`.
- Счётчики прогресса: `missionsCompleted`, `enemiesDefeated`.
- Расходники и неэкипированные трофеи: `shurikens`, `smokeBombs`, `bag` (`ShinobiBagInventory`).
- Ежедневные награды: `dailyRewards` (стрик, дата, цикл, забранные дни 1–30).
- Настройки и метаданные: `lang`, `isMuted`, `musicVolume`, `musicMuted`, `timeOfDay`, `graphicsQuality`, `cameraSettings`, `savedAt`.

### 2. Какие данные теряются при перезагрузке
- **Экипированное трофейное оружие (`activeWeapon`) и начатое оружие (`partialWeapons`)** — при обновлении страницы оружие пропадает и не возвращается в `bag`.
- **Активированная броня (`playerArmor`)** — пластина Тэцу-до списывается из `bag`, а сама броня сбрасывается в `0`.
- **Статус прохождения Главы 0 (`ch0Completed`) и последний выбранный режим (`gameMode`)** — игра всегда стартует с пролога `mission_ch0`.
- **Расширенная статистика, достижения, история рейдов и профиль игрока (`playerId`, `displayName`)** — отсутствуют как в коде, так и в сейве.
- **Свежие поля при live-синхронизации `onSync`** — `bag`, `shurikens`, `smokeBombs`, `missionsCompleted`, `enemiesDefeated`, `totalCoinsEarned`, `score`, `timeOfDay`, `graphicsQuality`, `cameraSettings`, `isMuted` не применяются к React-состоянию в обработчике `onSync`.

### 3. Какие поля нужно добавить первыми
1. **`schemaVersion` внутри самого `SaveState`** (или поддержка `schemaVersion: 3` в `pgf-sdk.js` с мягким чтением v2 → v3).
2. **Состояние экипированного/начатого оружия и брони (`activeWeapon`, `partialWeapons`, `playerArmor`)** — чтобы устранить реальную потерю уже заработанных и списанных из `bag` предметов.
3. **Идентификация профиля (`playerId`, `displayName`, `authProvider`)** и базовый статус пролога/режима (**`ch0Completed`, `lastGameMode`**).
4. **Базовые достижения и агрегированная статистика (`achievements`, `stats`)** для отображения в профиле игрока.

### 4. Какие риски есть у текущего `localStorage`
- **Очистка данных браузером / смена устройства / режим инкогнито:** весь прогресс и донатные/наградные монеты теряются безвозвратно.
- **Полная уязвимость к подделке в DevTools:** пользователь может изменить `coins`, `level`, `unlockedSuits`, `skills` или системную дату для `dailyRewards`.
- **Риск потери старого сейва при смене `schemaVersion`:** текущая проверка `pgf-sdk.js:237` (`raw.schemaVersion === 2`) отправит любой конверт с другой версией в `-corrupt-backup`, если не обновить SDK под мультиверсионную миграцию.
- **Двойной расход квоты `MAX_BYTES` (150 КБ):** конверт в `pgf-sdk.js` сохраняет один и тот же `ShadowNinjaSaveState` дважды (`payload` и `state`), что при росте истории/достижений вдвое ускорит достижение лимита.
- **Расхождение `onSync`:** при получении облачного состояния из портала часть полей не обновляется в React-хуках и через 650 мс может перезаписаться старыми локальными значениями.

### 5. Какой минимальный `SaveState v3` нужно реализовать следующим этапом
Минимальная обратно-совместимая схема **`ShadowNinjaSaveStateV3`** (с обязательной миграцией `v2 → v3` без удаления или переименования `shinobiAgility` и `ShinobiBagInventory`):

- **Сохраняются без изменений все поля `v2`:** `coins`, `totalCoinsEarned`, `score`, `highScore`, `level`, `xp`, `missionsCompleted`, `enemiesDefeated`, `unlockedSuits`, `activeSuit`, `activeOutfit`, `skills` *(включая `shinobiAgility`)*, `shurikens`, `smokeBombs`, `bag` *(`ShinobiBagInventory`)*, `dailyRewards`, `lang`, `isMuted`, `musicVolume`, `musicMuted`, `timeOfDay`, `graphicsQuality`, `cameraSettings`, `savedAt`.
- **Добавляются минимальные новые поля `v3`:**
  - `schemaVersion: 3` — явная версия структуры;
  - `profile: { playerId: string; displayName: string; provider: 'guest' | 'google' | 'portal'; updatedAt: number }` — локальный стабильный `guestId` + задел под будущую привязку аккаунта;
  - `loadout: { activeWeapon: { type: EnemyWeaponType; charges: number; maxCharges: number } | null; partialWeapons: Partial<Record<EnemyWeaponType, { charges: number; maxCharges: number }>>; armor: number }` — устранение потери оружия и брони при перезагрузке;
  - `campaign: { ch0Completed: boolean; lastGameMode: 'mission_ch0' | 'free_modern' | 'free_ancient' }` — запоминание завершения пролога и режима;
  - `achievements: string[]` *(массив ID открытых достижений)* и `stats: { bossesDefeated: number; stealthTakedowns: number; bestCombo: number; playTimeSec: number }`.
- **Ключевое условие перехода на `v3`:** обновить `validateEnvelope` и мигратор в `saveSystem.ts` / `pgf-sdk.js`, чтобы сейвы `v2` (`playgamefree-shadow-ninja-save-v2`) автоматически мигрировали в `v3` без сброса прогресса и без отправки в `-corrupt-backup`, а обработчик `onSync` синхронизировал все поля с проверкой свежести `savedAt`.
