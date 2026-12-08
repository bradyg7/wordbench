// When the arrangement is kept (S8 build calls, "When it is saved"): at once after every change the workspace tells of and
// after the setting changes; a scroll spot, which tells nobody, about a second after scrolling stops; and all of it when the
// page hides, so closing the window keeps the last spots. The listeners are attached here, when the window mounts.
import { saveKept } from './keep.ts';
import type { Store } from './keep.ts';
import type { ShellSettings } from './closeplan';
import type { Workspace } from './workspace';

/** How long after the last scroll a spot is kept. */
export const SPOT_DELAY_MS = 1000;

export interface Keeping {
  /** The workspace to give the window: the same, and a scroll spot it is told of is kept after the delay. */
  workspace: Workspace;
  /** Tell it after the setting changed. */
  settingsChanged(): void;
}

export function mountKeeping(workspace: Workspace, settings: ShellSettings, store: Store): Keeping {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const keep = () => {
    clearTimeout(timer);
    timer = undefined;
    saveKept(store, workspace.snapshot(), settings);
  };
  workspace.subscribe(keep);
  window.addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keep(); });
  return {
    workspace: {
      ...workspace,
      setSpot(tab, spot) {
        workspace.setSpot(tab, spot);
        clearTimeout(timer);
        timer = setTimeout(keep, SPOT_DELAY_MS);
      },
    },
    settingsChanged: keep,
  };
}
