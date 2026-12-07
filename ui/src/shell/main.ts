// The shell's page (ui/shell.html): hidden, reached only by the dev server, and filled by the test app until the
// Bible app moves in (map issue #63, Q54).
import './shell.css';
import { defaultSettings } from './closeplan';
import { mountWindow } from './window';
import { createWorkspace, READER } from './workspace';
import { testApps } from './testapp';

const reader = testApps.find((a) => a.id === READER);
const root = document.getElementById('shell');
if (!reader || !root) throw new Error('The shell page is missing its test app or its root element.');
// the settings live in memory in S6: a reload turns "Don't ask again" back off
mountWindow(root, testApps, createWorkspace({ app: reader.id, place: reader.home }), defaultSettings());
