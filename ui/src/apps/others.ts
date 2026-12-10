// Legend and Settings as the new window has them so far: Legend is its heading until it moves in, and Settings holds the
// one switch back to the old window.
import type { App } from '../shell/content';
import { make } from '../shell/dom';

const LEGEND_ICON = '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>';
const SETTINGS_ICON = '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>';

export function legendApp(): App {
  return {
    id: 'legend', name: 'Legend', icon: LEGEND_ICON, inStrip: true, home: 'legend',
    label: () => 'Legend',
    draw(_place, into) {
      into.append(make('h2', '', {}, 'Legend'));
    },
  };
}

/** `leave` goes back to the old window, and fails when the choice cannot be saved. */
export function settingsApp(leave: () => Promise<void>): App {
  return {
    id: 'settings', name: 'Settings', icon: SETTINGS_ICON, inStrip: true, home: 'settings',
    label: () => 'Settings',
    draw(_place, into) {
      into.classList.add('bible-settings');
      const row = make('label', 'bible-row');
      const text = make('span', 'bible-row-text');
      text.append(make('span', 'bible-row-name', {}, 'Try the new window'), make('span', 'meta', {}, 'Off brings the old window back, at the same verse.'));
      const box = make('input', 'bible-switch', { type: 'checkbox', role: 'switch', 'aria-label': 'Try the new window' });
      box.checked = true;
      const said = make('p', 'meta', { role: 'status' });
      box.addEventListener('change', () => {
        if (box.checked) return;
        leave().catch((e: unknown) => { box.checked = true; said.textContent = String(e); });
      });
      row.append(text, box);
      into.append(make('h2', '', {}, 'Settings'), row, said);
    },
  };
}
