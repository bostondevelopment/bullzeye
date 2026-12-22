import { render } from 'preact';
import '../styles/main.css';
import { App } from './App';
import { createAppApi } from './api';
import { applyTheme, savedTheme } from './components/settings';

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
render(<App api={createAppApi()} />, root);
