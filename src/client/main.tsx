import { render } from 'preact';
import '../styles/main.css';
import { App } from './App';
import { createAppApi } from './api';
import { applyTheme, savedTheme } from './components/settings';
import { TimerQaScreen } from './screens/TimerQaScreen';
import { startSound } from './sound/player';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
applyTheme(savedTheme());
if (import.meta.env.VITE_COMPARE) {
  // Comparison builds only: ?skin=claude|gpt swaps in that kit's art. Production builds drop this block.
  const skin = new URLSearchParams(location.search).get('skin');
  if (skin && /^[a-z]+$/.test(skin)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${import.meta.env.BASE_URL}../skins/${skin}.css`;
    document.head.append(link);
    document.documentElement.dataset.skin = skin;
  }
}
// When a phone's keyboard opens it shrinks the visible area: keep the field being typed in, and the button after it, in sight.
window.visualViewport?.addEventListener('resize', () => {
  const field = document.activeElement;
  if (field instanceof HTMLInputElement && field.type !== 'range') field.scrollIntoView({ block: 'center' });
});
// #timer-qa shows every countdown state side by side. It is only reachable by typing the hash.
if (location.hash === '#timer-qa') {
  document.title = 'BullzEye — countdown QA';
  render(<TimerQaScreen />, root);
} else if (location.hash === '#bird-lab') {
  // The bird's motion lab: every sequence on demand, with the anchors drawn. Hash only, like the
  // countdown's page above, so a player never meets it -- and fetched only then, so the calibration
  // table and the lab's own code stay out of the bundle everybody else downloads.
  document.title = 'BullzEye — bird motion lab';
  void Promise.all([import('../styles/bird-lab.css'), import('./screens/BirdLabScreen')]).then(([, mod]) =>
    render(<mod.BirdLabScreen />, root),
  );
} else if (location.hash === '#bully-lab') {
  // Bully's impatience lab: every gesture on demand, slowed down or stepped a frame at a time, with
  // the ground line and his joints drawn over him. Hash only, and fetched only then, so none of it
  // reaches the bundle a player downloads.
  document.title = 'BullzEye \u2014 Bully impatience lab';
  void Promise.all([import('../styles/bully-lab.css'), import('./screens/BullyLabScreen')]).then(([, mod]) =>
    render(<mod.BullyLabScreen />, root),
  );
} else if (import.meta.env.DEV && location.hash === '#sound-lab') {
  // The sound lab: the game's sounds beside the ones that might replace them. Dev server only, so
  // neither the page nor a single unapproved recording is in the build a player gets.
  document.title = 'BullzEye \u2014 sound lab';
  void Promise.all([import('../styles/sound-lab.css'), import('./screens/SoundLabScreen')]).then(([, mod]) =>
    render(<mod.SoundLabScreen />, root),
  );
} else if (location.hash === '#live-export') {
  // The live rig alone on a transparent page, one panel per composite, so an artist can be given the
  // real thing rather than a screenshot. scripts/art/export-live-rig.ts photographs it. Hash only,
  // and fetched only then, so none of it reaches the bundle a player downloads.
  document.title = 'BullzEye — live rig export';
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
  void import('./shot/export/LiveExportScreen').then((mod) =>
    render(
      <mod.LiveExportScreen theme={new URLSearchParams(location.search).get('theme') === 'night' ? 'night' : 'day'} />,
      root,
    ),
  );
} else {
  startSound();
  // Dev server only: ?mix plays the real game with whatever was picked in the sound lab.
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('mix')) {
    void import('./sound/lab/mix').then((mod) => mod.applyPicks(mod.loadPicks()));
  }
  render(<App api={createAppApi()} />, root);
}
