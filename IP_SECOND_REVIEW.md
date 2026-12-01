# IP_SECOND_REVIEW — Второй аналитический этап IP-аудита *Shadow Ninja*

> **Режим проверки:** Только аналитический аудит (`READ-ONLY`). На этом этапе ни один файл кода, метаданных, канонической или архивной документации не изменялся, не переименовывался и не удалялся.  
> **Область анализа:** Ровно 4 запрошенных элемента — **`GENTEK BIO-SYSTEMS`**, **`SHINOBI`**, **`Night City`** и **`Valmont`** (в архивной документации и франшизных файлах) — с разграничением на **production-код**, **метаданные/SEO**, **игровую механику/UI/сохранения**, **новый канон (`franchise_canon_shadow_ninja/`)** и **архивную документацию (`STORY_AND_CAMPAIGN.md`, `docs/**`)**.  
> **Правовая оговорка:** Документ представляет собой технический и продуктовый IP-аудит и не заменяет формальное заключение патентного поверенного в целевых юрисдикциях.

---

## Сводная матрица второго аудита

| Элемент | Production-код | Отображается игроку | Контур / роль | Риск | Можно ли оставить |
| :--- | :---: | :---: | :--- | :---: | :--- |
| **1. `GENTEK BIO-SYSTEMS`** | Да (`CityGenerator.ts:962`) | Да (3D-вывески на крышах) | Визуал мира + архив/аудит | **HIGH** | **Нет** (в 3D-мире); да в audit-реестрах |
| **2. `SHINOBI`** | Да (UI, SEO/meta, SVG, CSS, TS, `SafeSave v2`, комменты) | Частично (UI/SEO — да; CSS/TS/`saveSystem` — нет) | SEO, UI-брендинг, сохранение (`shinobiAgility`), CSS, архив | **LOW–HIGH** *(зависит от контура)* | В CSS/коде/словаре как описательное слово — да (с оговорками); в бренде/заголовках/названиях фич — **нежелательно перед релизом** |
| **3. `Night City`** | Да (`index.html`, `metadata.json`, `localization.ts`, комменты) | Да (титул, меню, загрузка, режим) | Бренд/title, metadata/SEO, UI, канон, архив | **MEDIUM** | Как описательное «ночной город» — да; как имя собственное в титуле — **не рекомендуется** из-за *Cyberpunk 2077* и конфликта со своим каноном (*Shadow City*) |
| **4. `Valmont`** | **Нет** (в `src/` отсутствует) | **Нет** | Новый канон (`STORY_CAMPAIGN_VOL1_1_60.md:36`) + архив + аудит | **HIGH** *(для лора/паблишинга)* / **NONE** *(для текущего билда)* | В публичном каноне — **нет**; в закрытом архиве разработки — да (при изоляции архива) |

---

## Детальный разбор элементов

### 1. `GENTEK BIO-SYSTEMS`

#### Где встречается (точные файлы и контекст)
- **Production-код (`src/`):**
  - `src/game/CityGenerator.ts:961–963` — создание Canvas2D-текстуры материала `corporateTowerMat`:  
    `map: createSignTex('GENTEK BIO-SYSTEMS', '#0369a1', '#ffffff')`
  - `src/game/CityGenerator.ts:1525–1530` — размещение 3D-билборда размером `15 × 4.4 м` на крышах небоскрёбов выше `82 м` (при `activeRoofW >= 20` и `Math.random() > 0.65`, примерно на половине таких крыш через `isCorporateTower ? corporateTowerMat : cityNewsMat`).
- **Актуальная франшизная документация (`franchise_canon_shadow_ninja/`):**
  - Упоминается исключительно как legacy-источник/объект аудита и маппинга на новое имя **Vespera Bio-Works / Kurogane Med-Tech** (`README.md:38`, `CANON_INDEX.md:30`, `CHARACTERS_CLANS_AND_FACTIONS.md:17`, `FRANCHISE_EXPANSION_PLAN.md:27`, `ASSET_AND_IP_REGISTER.md:15`, `TRADEMARK_AND_BRAND_RISK_REGISTER.md:15`, `ROADMAP_12_MONTHS.md:12, 43`).
- **Архивная документация (`docs/**`):**
  - `docs/PROLOGUE_SCRIPT.md:395, 400, 402` (`gentek_cryo_case`, радиоперехват и секрет о лаборатории *Gentek*);
  - `docs/concepts/02_modern_night_nyc_concept_sheet.md` (ID-объект `gentek_cryo_case`);
  - `docs/franchise_ideas/01_World_Bible_Shadow_Ninja.md:12, 24, 40, 93`, `02_Lore_Master_Plan_Shadow_Ninja.md:16, 38, 40, 57`, `SHADOW_NINJA_FRANCHISE_MASTER_BIBLE.md:64, 124`, `docs/CITIES_COMPETITOR_ANALYSIS.md:13`, а также `STORY_AND_CAMPAIGN.md` (6 упоминаний) — использовалась как вымышленная биотех-корпорация в старых черновиках сюжета.

#### Параметры оценки
- **Используется в production-коде:** **Да** (`CityGenerator.ts:962, 1527` в режиме `free_modern`).
- **Отображается игроку:** **Да** — игрок видит крупные светящиеся сине-белые вывески `GENTEK BIO-SYSTEMS` прямо на крышах 3D-небоскрёбов.
- **Роль в системе:** Визуальное окружение 3D-мира (текстура билбордов). **Не** является игровой механикой, логикой UI, metadata, SEO или ключом сохранения.
- **Уровень риска:** **HIGH** — *Gentek* является центральной вымышленной биокорпорацией и одним из ключевых узнаваемых брендов вселенной *Prototype* (Radical Entertainment / Activision). При этом название уникально вымышленное (не словарное слово), поэтому его появление на билбордах в 3D-городе о суперпрыжковом паркуре по небоскрёбам создаёт прямую и ничем не оправданную коллизию с чужой франшизой.
- **Можно ли оставить:** **Нет** для `src/game/CityGenerator.ts:962`. В архиве (`docs/`) и таблицах аудита упоминание допустимо оставить только как закрытую историческую справку, не выходящую в публикацию.
- **Рекомендуемое оригинальное название:** **`VESPERA BIO-WORKS`** (полностью согласовано с новым каноном в `franchise_canon_shadow_ninja/CHARACTERS_CLANS_AND_FACTIONS.md:17` и `STORY_CAMPAIGN_VOL1_1_60.md:37`) либо **`KUROGANE MED-TECH`**.
- **Что произойдёт, если заменить:** Заменяется ровно один строковый литерал в `createSignTex('GENTEK BIO-SYSTEMS', ...)` (`CityGenerator.ts:962`). На геометрию, физику, коллизии, сохранения, интерфейс и производительность замена никак не повлияет; изменятся только надписи на половине небоскрёбных билбордов.

---

### 2. `SHINOBI`

> **Аналитический принцип:** Японское слово *shinobi* (яп. 忍 / *синоби*) само по себе является историческим существительным со значением «ниндзя / лазутчик» и широко используется как жанровое или описательное слово. Само присутствие слова в коде или описании **не является автоматическим нарушением**. Однако в игровой индустрии (классы МКТУ 9 и 41) **SEGA Corporation** владеет известным товарным знаком **SHINOBI** (и серией игр *Shinobi*), поэтому риск принципиально зависит от того, выступает ли слово как **броский заголовок / название продукта / UI-бренд фичи / логотип** или как **внутренний технический токен / описательное слово в фразе**.

#### Где встречается (разделение по контурам)

1. **Метаданные и SEO (`index.html`, `metadata.json`) — видимое позиционирование:**
   - `index.html:6–9`: `<title>Shadow Ninja: Night City - 3D Cyber Shinobi</title>`, `og:title`, `meta[name="description"]` и `og:description` (`"3D Cyber Shinobi parkour and grappling hook action game..."`).
   - `metadata.json:3`: `"3D Cyber Shinobi parkour, katana combat, and kaginawa grappling hook action game..."`.
   - *Production / видимость:* Да, используется в production; открыто индексируется поисковиками, игровыми порталами и соцсетями (OpenGraph).
   - *Риск:* **HIGH** (особенно в `<title>` и `og:title`, где `"3D Cyber Shinobi"` работает как суб-бренд рядом с названием игры).

2. **Логотип, названия UI-экранов, разделов и игровых фич (`src/components/ShinobiCrest.tsx`, `src/game/localization.ts`, `src/game/ShadowNinjaGame.tsx`):**
   - `src/components/ShinobiCrest.tsx` — SVG-эмблема клана и компонент `ShinobiCrest` (используется на экране загрузки `GameLoadingScreen.tsx:4, 34`, стартовом оверлее `TitleStartOverlay.tsx:18, 182`, меню `GameMenu.tsx:47, 174` и HUD `ShadowNinjaGame.tsx:5008, 5167, 5214`). Имя компонента скрыто от игрока, но сам логотип центральный.
   - `src/game/localization.ts`:
     - заголовки и подзаголовки: `gameSubtitle` (`'Chronicles of the Urban Shinobi'` / `'Хроники ночного шиноби'`, `L308, L589`), `selectSuit` (`'SHINOBI ARMOR'` / `'ДОСПЕХИ ШИНОБИ'`, `L312, L593`), `shopTitle` (`'SHINOBI SHOP'` / `'МАГАЗИН СИНОБИ'`, `L426, L707`), `dailyTitle` (`'30-Day Shinobi Login Rewards'` / `'30 дней наград Синоби'`, `L526, L807`), `suitShadow` (`'Shadow Shinobi'` / `'Тень Шиноби'`, `L333, L614`), `bagEmptyTitle` (`'Shinobi Bag is empty'`, `L714`), `skillGear` (`'Shinobi Belt'` / `'Пояс синоби'`, `L491, L772`), `adPlayingTitle` (`'Рекламная пауза синоби'`, `L507`);
     - описательные фразы: `suitShadowDesc` (`'Classic stealth matte black shinobi attire...'`, `L615`), `loadingStageHero` (`'Equipping shinobi & combat AI...'` / `'Подготовка синоби и боевой системы...'`, `L519, L800`), `ctrlMovementDesc` (`'Перемещение шиноби в направлении обзора камеры'`, `L350`). *(В ZH-локализации используется стандартный иероглиф `忍者` — «ниндзя»).*
   - `src/game/ShadowNinjaGame.tsx` — заглавные баннеры и метка HUD:
     - `L1545`: `'🥋 SHINOBI STRIKE!'`
     - `L1912`: `'⚡ SHINOBI VAULT!'` (только в EN; в RU — `'⚡ ПАРКУР-ПЕРЕМАХ!'`)
     - `L2660`: `'🗡️ SHINOBI EXECUTE & SHEATH! +250'` (EN)
     - `L3079`: `'🌪️ SHINOBI FINISHER!'`
     - `L4943`: `SHINOBI TELEMETRY` (текст в заголовке верхнего HUD-виджета).
   - *Риск:* **MEDIUM–HIGH** для заглавных наименований в капсе/титулах (`SHINOBI SHOP`, `SHINOBI ARMOR`, `Shadow Shinobi`, `30-Day Shinobi Login Rewards`, `SHINOBI TELEMETRY`, `SHINOBI STRIKE!`), так как там слово используется в функции товарного обозначения/названия фичи; **LOW** для описательного контекста в предложении (`suitShadowDesc`, `loadingStageHero`, `ctrlMovementDesc`).

3. **Типы, ключи сохранений и механика прогрессии (`src/types/pgf.d.ts`, `src/game/saveSystem.ts`, `src/components/ShopModal.tsx`, `src/game/ShadowPhysics.ts`, `src/game/ShadowNinjaGame.tsx`):**
   - `SkillKey`: `'shinobiAgility'` (`pgf.d.ts:5`, `saveSystem.ts:47, 110, 168, 211`, `ShopModal.tsx:143`, `ShadowPhysics.ts:116`, `ShadowNinjaGame.tsx:1278`).
   - Интерфейс `ShinobiBagInventory` (`pgf.d.ts:36, 62`, `saveSystem.ts:10, 69`, `WeaponWheelHud.tsx`, `ShopModal.tsx`, `ShadowNinjaGame.tsx`).
   - *Production / видимость:* Используется в production-коде и **прямо участвует в механике прогрессии и сериализации сохранений `SafeSave v2` (`window.PGF.save`)**, но **не отображается игроку** (в UI выводятся переводы `Поступь тени` / `Shadow Step` и `Сумочка` / `Utility Bag`).
   - *Риск:* **LOW** — внутренний TS-тип и ключ JSON-схемы сохранения не видны игрокам и не создают рекламного или магазинного смешения с торговой маркой.

4. **CSS-классы и внутренние комментарии (`src/index.css`, TSX-модалы, `src/game/*.ts`):**
   - CSS-классы `.font-shinobi`, `.shinobi-panel`, `.shinobi-bevel`, `.shinobi-bevel-sm`, `.shinobi-no-scrollbar`, `.shinobi-scroll` (`src/index.css:12–112`, используются в `GameMenu.tsx` — 56 вхождений, `ShopModal.tsx` — 36, `ShadowNinjaGame.tsx` — 22, `TitleStartOverlay.tsx` — 15, `DailyRewardsModal.tsx` — 8, `GameLoadingScreen.tsx` — 4, `WeaponWheelHud.tsx` — 1).
   - Комментарии разработчика в `AncientEastMaterials.ts:1676`, `CityGenerator.ts:531`, `NinjaModel.ts` (5 мест), `EnemiesManager.ts` (3 места), `SoundEngine.ts` (3 места), `AncientEastWorld.ts` (2 места), `AncientEastLivingDetails.ts:837`, `GameMenu.tsx` (2 места), `ShadowNinjaGame.tsx` (8 мест), `ShadowPhysics.ts:914`.
   - *Production / видимость:* CSS участвует в рендере UI, комментарии удаляются минификатором Vite при сборке; ни классы, ни комментарии игроку не видны.
   - *Риск:* **LOW**.

5. **Новый канон (`franchise_canon_shadow_ninja/`) и архив (`STORY_AND_CAMPAIGN.md`, `docs/**`):**
   - В `franchise_canon_shadow_ninja/` (1–4 упоминания в 10 файлах) слово *shinobi* присутствует главным образом при цитировании текущих имён кода (`ShinobiCrest.tsx`, `shinobiAgility`, `Shinobi Bag`, `.font-shinobi`, `SHINOBI` в реестре рисков) или как историко-описательный термин (*shinobi iron forge*).
   - В архиве (`STORY_AND_CAMPAIGN.md` — 10 вхождений, `docs/PROLOGUE_SCRIPT.md` — 6, `docs/cities/*`, `docs/concepts/*`, `docs/franchise_ideas/*`) встречается и как ролевое слово («синоби»), и в названиях объектов (`shinobi_forge_shed`, `Доки Синоби-Харбор`, `shinobi_utility_belt`).
   - *Риск:* **LOW** (описательное/техническое в каноне), **MEDIUM** (устаревшие названия локаций/ID вроде `Синоби-Харбор` в архиве при публикации).

#### Итог по `SHINOBI`
- **Можно ли оставить:**
  - Внутри кода (`shinobiAgility`, `ShinobiBagInventory`, `.shinobi-*` CSS-классы, комментарии) и в редких описательных фразах (`"mat black ninja/shinobi attire"`) — **да, можно оставить** (особенно `shinobiAgility` ради обратной совместимости сохранений).
  - В публичных заголовках, метаданных/SEO и заглавных UI-брендах (`"3D Cyber Shinobi"` в `index.html`/`metadata.json`, `SHINOBI SHOP`, `SHINOBI ARMOR`, `Shadow Shinobi`, `30-Day Shinobi Login Rewards`, `SHINOBI TELEMETRY`, `SHINOBI STRIKE!`) — **оставлять не рекомендуется** перед публикацией на внешних площадках и в сторах.
- **Рекомендуемое оригинальное название:**
  - Для метаданных/SEO: **`3D Cyber Shadow Operative`** или **`3D Shadow Clan Action`** (без слова *Shinobi*).
  - Для UI/брендинга фич: **`SHADOW SHOP`** / **`KAGE SHOP`** (`МАГАЗИН ТЕНИ`), **`CLAN ARMOR`** / **`SHADOW ARMOR`** (`ДОСПЕХИ ТЕНИ`), **`Shadow Operative`** / **`Eclipse Shadow`** (вместо `Shadow Shinobi`), **`30-Day Shadow Clan Rewards`**, **`Kage Satchel`** (`Сумка клана`), **`Kage Utility Belt`**, **`SHADOW TELEMETRY`**, **`KAGE STRIKE!` / `KAGE VAULT!` / `KAGE FINISHER!`**.
  - Для `ShinobiCrest.tsx` (при рефакторинге): `ShadowCrest.tsx`.
- **Что произойдёт, если заменить:**
  - Замена строк в `index.html`, `metadata.json`, `localization.ts` и баннеров в `ShadowNinjaGame.tsx` **полностью безопасна** для механик, физики и сохранений.
  - Переименование компонента `ShinobiCrest` или CSS-классов `.shinobi-*` безопасно, если обновить все импорты/классы в 8 файлах без изменения `clip-path`/стилей.
  - **Внимание к `shinobiAgility` (`src/types/pgf.d.ts`, `saveSystem.ts`):** если переименовать сам ключ в JSON-объекте `skills` без миграции в `normalizeSaveState()`, у существующих игроков **обнулится уровень прокачанного навыка скорости**. Поэтому ключ `skills.shinobiAgility` лучше **оставить как есть** (он не виден игроку) либо мигрировать с fallback-чтением старого ключа (`raw.skills?.shadowAgility ?? raw.skills?.shinobiAgility`).

---

### 3. `Night City`

> **Аналитический принцип:** Словосочетание *night city* грамматически состоит из обычных английских слов («ночной город») и не является монопольно «запретным» само по себе. Однако как **имя собственное вымышленного мегаполиса** (`Night City`) в киберпанковом/неоновом сеттинге оно является главным местом действия всемирно известной франшизы *Cyberpunk 2077 / Cyberpunk RED* (CD Projekt / R. Talsorian Games). Кроме того, собственный обновлённый канон проекта в `franchise_canon_shadow_ninja/` уже перешёл на оригинальное имя города — **Shadow City (*Kurokage Metropolis*)**, поэтому старый ярлык создаёт и внешний маркетинговый/IP-риск, и внутренний рассинхрон канона.

#### Где встречается (точные файлы и контекст)
- **Метаданные и название приложения (`metadata.json`, `index.html`):**
  - `metadata.json:2`: `"name": "Shadow Ninja: Night City"` *(важно: по проектным правилам платформы имя в `metadata.json` закреплено на первом шаге и меняется только при осознанном решении владельца проекта)*.
  - `index.html:6, 8`: `<title>Shadow Ninja: Night City - 3D Cyber Shinobi</title>` и `og:title`.
- **Production UI и локализация (`src/game/localization.ts`):**
  - `L307` (RU) и `L588` (EN): `gameTitle: 'SHADOW NINJA: NIGHT CITY'` — отображается на экране загрузки (`GameLoadingScreen.tsx:26, 38`), стартовом экране (`TitleStartOverlay.tsx:185`), в шапке меню паузы (`GameMenu.tsx:177`) и в модальном окне выхода (`ShadowNinjaGame.tsx:5261`). *(При этом в ZH используется `'暗影忍者：夜之城'`, а в RU-текстах `L328, L516, L522` уже используется описательное «Ночной мегаполис»).*
  - `L801` (EN): `loadingStageReady: 'Night City ready!'` (описательный/именной статус на загрузочном экране; в RU — `'Город готов к патрулю!'`).
  - `L837` (EN): `modeFreeModern: 'Modern Night City'` (кнопка выбора режима в меню/оверлее; в RU — `'Ночной Мегаполис'`, в ZH — `'现代夜之城（自由漫游）'`).
- **Внутренние заголовки комментариев в коде (`src/game/*.ts`):**
  - `saveSystem.ts:2`, `NinjaModel.ts:3`, `localization.ts:3`, `SoundEngine.ts:2` — шапка `Shadow Ninja: Night City` в комментариях. На рантайм и сборку не влияет.
- **Новый канон (`franchise_canon_shadow_ninja/`):**
  - Сам канон последовательно называет город **Shadow City (*Kurokage Metropolis*)**, но сохраняет рабочее имя проекта *Shadow Ninja: Night City 3D* в заголовках/ссылках (`README.md`, `CANON_INDEX.md`, `WORLD_CANON.md`, `PLAYER_IDENTITY_AND_POWER.md`, `FRANCHISE_EXPANSION_PLAN.md`, `TRADEMARK_AND_BRAND_RISK_REGISTER.md`) и имя файла `franchise_canon_shadow_ninja/NIGHT_CITY_AND_LOCATIONS.md` (где в строке 1 заголовок `# NIGHT CITY & LOCATIONS — SHADOW CITY & KUROSAKI ATLAS`).
- **Архивная документация (`AGENTS.md`, `WORKFLOW_RULES.md`, `STORY_AND_CAMPAIGN.md`, `docs/**`):**
  - Встречается как рабочее название проекта в заголовках (`AGENTS.md`, `WORKFLOW_RULES.md`, `STORY_AND_CAMPAIGN.md`, `docs/PROLOGUE_SCRIPT.md`, `docs/concepts/*`, `docs/CITIES_COMPETITOR_ANALYSIS.md`, `docs/franchise_ideas/*`).

#### Параметры оценки
- **Используется в production-коде:** **Да** (`index.html`, `metadata.json`, `localization.ts`, а через них — `GameLoadingScreen`, `TitleStartOverlay`, `GameMenu`, `ShadowNinjaGame`).
- **Отображается игроку:** **Да** — в заголовке игры на стартовом и загрузочном экранах, в меню паузы, в кнопке выбора современного режима (EN) и на финальном шаге загрузки (EN).
- **Роль в системе:** Название бренда / Title, metadata, SEO и UI-навигация. **Не** используется в физике, 3D-генераторе города, логике миссий или формате сохранений.
- **Уровень риска:** **MEDIUM** (а не безусловный HIGH) — в сочетании со словом *Shadow Ninja* и общим описанием «неон-мегаполис» выражение `Night City` само по себе имеет описательный смысл, однако при публикации на глобальных игровых платформах (особенно в EN-сегменте) оно прямо совпадает с главным брендированным топонимом *Cyberpunk 2077* и порождает нежелательную SEO-конкуренцию и смешение ожиданий аудитории.
- **Можно ли оставить:**
  - Описательные формы (*«Ночной мегаполис»*, `'Modern Neon Metropolis'`, `'Night metropolis ready!'`) — **да, полностью безопасно**.
  - Имя собственное `Night City` как название города в EN UI (`gameTitle`, `modeFreeModern`, `loadingStageReady`) — **можно временно оставить в прототипе, но к коммерческой публикации рекомендуется привести к единому канону франшизы**.
- **Рекомендуемое оригинальное название:**
  - Название города в мире игры и UI: **`Shadow City`** (или каноническое **`Kurokage`** / **`Shadow Metropolis`**).
  - Для подзаголовка игры / SEO-позиционирования: **`Shadow Ninja: Shadow City`** или **`Shadow Ninja: Eclipse Skyline`** (в EN-режиме `modeFreeModern`: `'Modern Shadow City'` / `'Neon Metropolis (21st Century)'`; `loadingStageReady`: `'Shadow City ready!'`).
- **Что произойдёт, если заменить:**
  - Замена строк в `localization.ts` (`gameTitle`, `loadingStageReady`, `modeFreeModern`) и `index.html` **никак не влияет на механику, сохранения (`SafeSave v2`) или `pgf-sdk.js`** (`data-game="shadow-ninja"` уже не использует `night-city`).
  - Имя `"name"` в `metadata.json` (`"Shadow Ninja: Night City"`) привязано к метаданным среды AI Studio; при сохранении репозитория вне среды или выпуске релиза его легко синхронизировать отдельно по явному решению владельца, но в текущем апплете менять `metadata.json:name` без прямой команды не следует.
  - Переименование `NIGHT_CITY_AND_LOCATIONS.md` → `SHADOW_CITY_AND_LOCATIONS.md` потребует обновления ссылок в `README.md` / `CANON_INDEX.md` / др. документах канона.

---

### 4. `Valmont` в архивной документации и франшизных файлах

#### Где встречается (точные файлы и контекст)
1. **Production-код (`src/`, `public/`, `index.html`, `metadata.json`):**
   - **0 совпадений** — в рабочем коде игры персонаж `Valmont` полностью отсутствует.
2. **Актуальные франшизные файлы нового канона (`franchise_canon_shadow_ninja/`):**
   - **Единственное прямое упоминание:** `franchise_canon_shadow_ninja/STORY_CAMPAIGN_VOL1_1_60.md:36` (таблица 10 арок Тома I):  
     `| **Arc VIII** | **43–48** | **Mirage Oasis Row** <-> Sandstone Caves (690 CE) | **Valmont** *(Glass Veils Auctioneer)* | Underground Seal auctions; **Seal of Far Sight** *(Astral Recon)* |`
     *(При переносе черновика Арки VIII в новый канон фракция «Чёрная Длань» и «12 Талисманов» были заменены на оригинальных `Glass Veils` и `Echo Seals`, но имя антагониста `Valmont` просочилось из старых документов).*
3. **Аудит-отчёты в корне репозитория (`IP_CLEANUP_PLAN.md`, `IP_CLEANUP_EXECUTION_REPORT.md`):**
   - По 4 упоминания исключительно как объект зафиксированного риска и рекомендации к замене.
4. **Архивная документация (`STORY_AND_CAMPAIGN.md`, `docs/**`):**
   - `STORY_AND_CAMPAIGN.md` — **17 упоминаний** (`Валмонт де Мон`, лидер западного крыла *«Чёрной Длани»*, охотящийся за *12 Талисманами Зодиака*, арка VIII, главы 43–48);
   - `docs/cities/08_bayside_vegas_dunhuang.md` — **12 упоминаний** (`Секретный Музей Талисманов Валмонта`, `Казино Валмонта`, `Valmont's black armored limousine`, финальная схватка с `Valmont and three Dark Hand sorcerers`);
   - `docs/franchise_ideas/01_World_Bible_Shadow_Ninja.md:27, 95` — 2 упоминания (`Валмонт де Мон («Чёрная Длань»)`);
   - `docs/franchise_ideas/02_Lore_Master_Plan_Shadow_Ninja.md:36, 97` — 2 упоминания;
   - `docs/franchise_ideas/03_Factions_Characters_Quests.md:15, 95` — 2 упоминания;
   - `docs/franchise_ideas/SHADOW_NINJA_FRANCHISE_MASTER_BIBLE.md:66` — 1 упоминание (`Валмонт де Мон`).

#### Параметры оценки
- **Используется в production-коде:** **Нет**.
- **Отображается игроку:** **Нет**.
- **Роль в системе:** Исключительно лор/сюжетная документация: 1 строка в новом сюжетном плане (`franchise_canon_shadow_ninja/STORY_CAMPAIGN_VOL1_1_60.md:36`, Арка VIII со статусом `PLANNED / NOT FOUND`) и массив старых архивных дизайн-документов (`STORY_AND_CAMPAIGN.md`, `docs/*`).
- **Уровень риска:**
  - В `franchise_canon_shadow_ninja/STORY_CAMPAIGN_VOL1_1_60.md:36` — **HIGH** (при публикации лора, питчинге франшизы или последующей реализации Арки VIII): *Valmont* — прямое имя главного антагониста-брокера и главы синдиката *Dark Hand* из мультсериала *Jackie Chan Adventures*, в паре с аукционами магических печатей/талисманов сходство становится очевидным.
  - В архивных файлах (`STORY_AND_CAMPAIGN.md`, `docs/**`) — **HIGH при открытой публикации**, **LOW как внутренний закрытый R&D-архив** (при условии, что архив не используется как канон и не публикуется).
- **Можно ли оставить:**
  - В новом каноне (`franchise_canon_shadow_ninja/STORY_CAMPAIGN_VOL1_1_60.md:36`) — **нет, обязательно заменить**.
  - В архивной документации (`STORY_AND_CAMPAIGN.md`, `docs/*`) — **можно оставить только в закрытом внутреннем архиве**, явно отделив от канона `franchise_canon_shadow_ninja/` (или убрать/перенести архив перед открытием репозитория).
- **Рекомендуемое оригинальное название:** **`Vaelor Vance`** (или **`Lord Kessler Voss`**) — *Auctioneer of the Glass Veils* (см. также совпадение фамилии `Vance` с `Julian Vance` в Арке VI на строке 34 того же файла — чтобы не дублировать фамилию, лучше всего выбрать **`Kessler Voss`** или **`Vaelor Thorne`**).
- **Что произойдёт, если заменить:** Замена в `STORY_CAMPAIGN_VOL1_1_60.md:36` затронет ровно одну ячейку Markdown-таблицы без какого-либо влияния на код, сборки, сохранения и реализованную часть игры (Глава 0, `free_modern`, `free_ancient`). Если оставить старый архив нетронутым и перенести его в закрытый архив перед релизом, история ранних наработок сохранится без риска для финального продукта.

---

## Итоговые рекомендации (три очереди действий)

### 1. Что заменить немедленно
1. **`GENTEK BIO-SYSTEMS` в `src/game/CityGenerator.ts:962`** → заменить на **`VESPERA BIO-WORKS`** (или `KUROGANE MED-TECH`). Это единственный оставшийся в 3D-игре прямой логотип чужой игровой корпорации (*Prototype*), он виден игроку прямо на крышах, а правка занимает одну строку без риска для механик.
2. **`Valmont` в актуальном каноне `franchise_canon_shadow_ninja/STORY_CAMPAIGN_VOL1_1_60.md:36`** → заменить на **`Kessler Voss`** (или **`Vaelor Thorne`**, чтобы не пересекаться с `Julian Vance` из строки 34). Это единственное заимствованное имя из *Jackie Chan Adventures*, случайно попавшее в новый чистый канон.

### 2. Что заменить перед публикацией (релиз / стор / публичный питч)
1. **Публичные брендовые и SEO-упоминания `SHINOBI`:**
   - В `index.html:6–9` и `metadata.json:3` убрать `"3D Cyber Shinobi"` → заменить на `"3D Cyber Shadow Operative"` / `"3D Shadow Clan Action"`.
   - В `src/game/localization.ts` и `src/game/ShadowNinjaGame.tsx` заменить заглавные брендированные строки (`SHINOBI SHOP`, `SHINOBI ARMOR`, `Shadow Shinobi`, `30-Day Shinobi Login Rewards`, `Shinobi Bag`, `Shinobi Belt`, `SHINOBI TELEMETRY`, `SHINOBI STRIKE!`, `SHINOBI VAULT!`, `SHINOBI EXECUTE & SHEATH!`, `SHINOBI FINISHER!`, RU-аналоги `МАГАЗИН СИНОБИ`, `ДОСПЕХИ ШИНОБИ`, `Тень Шиноби`, `30 дней наград Синоби`, `Хроники ночного шиноби`) на **`SHADOW` / `KAGE` / `CLAN`**.
   - Переименовать компонент `ShinobiCrest.tsx` → `ShadowCrest.tsx`.
2. **Единое коммерческое название вместо `Night City`:**
   - Привести `index.html` (`<title>`, `og:title`), `src/game/localization.ts` (`gameTitle`, `modeFreeModern`, `loadingStageReady`) и при утверждении владельцем `metadata.json:name` к единому каноничному названию **`Shadow Ninja: Shadow City`** (или **`Shadow Ninja: Eclipse Skyline`**), а также переименовать файл `franchise_canon_shadow_ninja/NIGHT_CITY_AND_LOCATIONS.md` → `SHADOW_CITY_AND_LOCATIONS.md`.
3. **Изоляция архивной документации:**
   - Перенести в закрытый внутренний архив (или исключить из публичного репозитория/релизного комплекта) `STORY_AND_CAMPAIGN.md`, `docs/PROLOGUE_SCRIPT.md`, `docs/cities/*`, `docs/concepts/*` и `docs/franchise_ideas/*`, где массово содержатся `Valmont`, `Gentek`, `Dark Hand`, `12 Talismans` и ссылки на чужие франшизы.

### 3. Что можно оставить после финальной проверки
1. **Ключ навыка `shinobiAgility` и тип `ShinobiBagInventory` в `src/types/pgf.d.ts` и `src/game/saveSystem.ts`:** не отображаются игроку, не создают публичного смешения с торговой маркой, а сохранение `shinobiAgility` гарантирует **100% обратную совместимость сохранений `SafeSave v2`** без риска сбросить прогресс игроков. *(При желании его можно переименовать позже только вместе с мигратором `SafeSave v3`).*
2. **Внутренние CSS-классы (`.font-shinobi`, `.shinobi-panel`, `.shinobi-bevel`, `.shinobi-scroll`) в `src/index.css` и TSX-модалах:** технический префикс в стилях, не видимый пользователю (переименование в `.kage-*` опционально, не является блокером).
3. **Описательные / жанровые упоминания слова `shinobi` в локализации и комментариях кода** (например, в значении традиционной одежды/ремесла без функции названия игры или магазина), а также **описательные фразы о ночном городе** (`Ночной мегаполис`, `Neon Metropolis`, `Night metropolis ready!`) и закрытые архивные черновики в приватном R&D-контуре.
