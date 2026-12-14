/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { ShadowNinjaGame } from './game/ShadowNinjaGame';
import { Language } from './game/localization';
import { loadShadowNinjaSave } from './game/saveSystem';
import { CharacterLabView } from './characterLab/CharacterLabView';
import { GameHeroLabView } from './gameHeroLab/GameHeroLabView';

export default function App() {
  const [workspace, setWorkspace] = useState<'game' | 'character_lab' | 'hero_lab'>('game');
  const [labLang, setLabLang] = useState<Language>(() => loadShadowNinjaSave().settings.lang);

  return (
    <main className="w-screen h-screen overflow-hidden bg-slate-950">
      {workspace === 'character_lab' ? (
        <CharacterLabView
          currentLang={labLang}
          onExitToMenu={() => setWorkspace('game')}
        />
      ) : workspace === 'hero_lab' ? (
        <GameHeroLabView
          currentLang={labLang}
          onExitToMenu={() => setWorkspace('game')}
        />
      ) : (
        <ShadowNinjaGame
          onOpenCharacterLab={(lang) => {
            setLabLang(lang);
            setWorkspace('character_lab');
          }}
          onOpenHeroLab={(lang) => {
            setLabLang(lang);
            setWorkspace('hero_lab');
          }}
        />
      )}
    </main>
  );
}
