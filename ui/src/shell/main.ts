// The window's page (ui/shell.html): the new window, with the real apps (apps/index.ts). `?test` fills it with the test
// app and its made-up words instead, which is what the frame's specs run on (reader spec, "Lead's calls").
import './shell.css';
import { toOldWindow } from '../apps/switching';
import { defaultSettings } from './closeplan';
import type { App } from './content';
import { make } from './dom';
import { readKept } from './keep';
import { mountKeeping } from './keeping';
import { localStore } from './store';
import { mountWindow } from './window';
import { createWorkspace, READER } from './workspace';
import type { Workspace } from './workspace';

/** The apps, what to do once the kept arrangement is back, and once the window is drawn. */
interface Filling { apps: App[]; arrive(): void; ready(): void }

async function start(): Promise<void> {
  let live: Workspace | undefined;
  const testing = new URLSearchParams(location.search).has('test');
  const filling: Filling = testing
    ? { apps: (await import('./testapp')).testApps, arrive: () => {}, ready: () => {} }
    : await (await import('../apps/index')).bibleApps(() => live!);
  const { apps } = filling;
  const reader = apps.find((a) => a.id === READER);
  const root = document.getElementById('shell');
  if (!reader || !root) throw new Error('The window is missing its reader or its root element.');
  // what was kept on this computer opens as it was left (S8); nothing kept, or nothing readable, opens one reader at its home
  const store = localStore();
  const home = { app: reader.id, place: reader.home };
  const kept = readKept(store.load(), apps.map((a) => a.id), home);
  const settings = kept?.settings ?? defaultSettings();
  const { workspace, keep } = mountKeeping(createWorkspace(home, kept?.arrangement), settings, store);
  live = workspace;
  filling.arrive();
  mountWindow(root, apps, workspace, settings, keep);
  filling.ready();
}

/** The window could not start: say so, and give the way back, which Settings would otherwise have been. */
function failed(why: unknown) {
  const box = make('div', 'failed', { role: 'alert' });
  const back = make('button', '', { type: 'button' }, 'Go back to the old window');
  const said = make('p', 'meta', {}, String(why));
  back.addEventListener('click', () => { toOldWindow(null).catch((e: unknown) => { said.textContent = String(e); }); });
  box.append(
    make('h1', '', {}, 'The new window could not start.'),
    make('p', '', {}, 'Go back to the old window with this button. If that does not work, run "wb settings window old" and open the app again.'),
    back,
    said,
  );
  document.body.replaceChildren(box);
}

start().catch(failed);
