// When the arrangement is kept (S8 build calls, "When it is saved"): at once after every change the workspace tells of and
// after a setting changes; a scroll spot, which tells nobody, about a second after scrolling stops; and all of it when the
// page hides, so closing the window keeps the last spots. The listeners are attached here, when the window mounts.
import { saveKept } from './keep';
import type { Store } from './keep';
import type { ShellSettings } from './closeplan';
import type { Workspace } from './workspace';

/** How long after the last scroll a spot is kept. */
export const SPOT_DELAY_MS = 1000;

/**
 * The workspace to give the window (the same, and a scroll spot it is told of is kept after the delay) and `keep`, which
 * keeps everything now: for a setting that changes without the arrangement, as the theme does.
 */
export function mountKeeping(workspace: Workspace, settings: ShellSettings, store: Store): { workspace: Workspace; keep(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const keep = () => {
    clearTimeout(timer);
    timer = undefined;
    saveKept(store, workspace.snapshot(), settings);
  };
  workspace.subscribe(keep);
  window.addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keep(); });
  const kept: Workspace = {
    ...workspace,
    setSpot(tab, spot) {
      workspace.setSpot(tab, spot);
      clearTimeout(timer);
      timer = setTimeout(keep, SPOT_DELAY_MS);
    },
  };
  return { workspace: kept, keep };
}
