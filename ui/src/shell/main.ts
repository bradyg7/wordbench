// The shell's page (ui/shell.html): hidden, reached only by the dev server, and filled by the test app until the
// Bible app moves in (map issue #63, Q54).
import './shell.css';
import { defaultSettings } from './closeplan';
import { readKept } from './keep.ts';
import { mountKeeping } from './keeping.ts';
import { localStore } from './store.ts';
import { mountWindow } from './window';
import { createWorkspace, READER } from './workspace';
import { testApps } from './testapp';

const reader = testApps.find((a) => a.id === READER);
const root = document.getElementById('shell');
if (!reader || !root) throw new Error('The shell page is missing its test app or its root element.');
// what was kept on this computer opens as it was left (S8); nothing kept, or nothing readable, opens one reader at its home
const store = localStore();
const home = { app: reader.id, place: reader.home };
const kept = readKept(store.load(), testApps.map((a) => a.id), home);
const settings = kept?.settings ?? defaultSettings();
const keeping = mountKeeping(createWorkspace(home, kept?.arrangement), settings, store);
mountWindow(root, testApps, keeping.workspace, settings, keeping.settingsChanged);
