// The scroll thumb (design/features/frame, F21): our own, drawn over a pane's right padding, since the browser's bar is
// hidden. One per pane, following the pane's front tab. It shows while the tab scrolls and while the pointer is at the
// right edge, and never for a tab that fits; mouse, pen and finger can drag it. The sums are in thumbplan.ts.
import { make } from './dom';
import { atEdge, draggedTo, thumbFor } from './thumbplan';

/** How long after the last scroll the thumb stays. */
const LINGER_MS = 700;

export interface Thumbs {
  /** Reads the front tab again; called when the window drew, since a pane or its text may have changed size. */
  refresh(): void;
  /** The pane is going: nothing is left to hide later. */
  dispose(): void;
}

export function attachThumb(stage: HTMLElement): Thumbs {
  const thumb = make('div', 'thumb', { 'aria-hidden': 'true' });
  stage.append(thumb);
  let shown = '';
  let lingering: ReturnType<typeof setTimeout> | undefined;

  const front = () => stage.querySelector<HTMLElement>(':scope > .tab-content.front');
  const sizes = (content: HTMLElement) => ({ view: content.clientHeight, content: content.scrollHeight, top: content.scrollTop });

  const refresh = () => {
    const content = front();
    const plan = content ? thumbFor(sizes(content)) : null;
    const key = plan ? `${plan.top}:${plan.height}` : '';
    // written only on a change, like the rest of the window
    if (key === shown) return;
    shown = key;
    thumb.hidden = !plan;
    if (plan) { thumb.style.top = `${plan.top}px`; thumb.style.height = `${plan.height}px`; }
  };

  stage.addEventListener('scroll', () => {
    refresh();
    stage.classList.add('scrolling');
    clearTimeout(lingering);
    lingering = setTimeout(() => stage.classList.remove('scrolling'), LINGER_MS);
  }, { capture: true, passive: true });

  // a tab can grow without the window drawing (its text loading), so the thumb is measured again when it is about to be wanted
  const near = (on: boolean) => {
    if (stage.classList.contains('near') === on) return;
    if (on) refresh();
    stage.classList.toggle('near', on);
  };
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    near(atEdge({ x: e.clientX, y: e.clientY }, stage.getBoundingClientRect()));
  });
  stage.addEventListener('pointerleave', () => near(false));
  stage.addEventListener('pointerdown', refresh, { capture: true, passive: true });

  let drag: { id: number; from: number; top: number } | null = null;
  thumb.addEventListener('pointerdown', (e) => {
    const content = front();
    // a second finger is not the drag: the first keeps it
    if (!content || e.button !== 0 || !e.isPrimary) return;
    // no text selection or scroll gesture while the thumb is held
    e.preventDefault();
    try { thumb.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone: the drag ends with it */ }
    drag = { id: e.pointerId, from: e.clientY, top: content.scrollTop };
    stage.classList.add('dragging-thumb');
  });
  thumb.addEventListener('pointermove', (e) => {
    const content = front();
    if (!drag || !content || e.pointerId !== drag.id) return;
    // a mouse that moves with no button down let go where the page did not see it
    if (e.pointerType === 'mouse' && e.buttons === 0) { stop(); return; }
    content.scrollTop = draggedTo({ ...sizes(content), top: drag.top }, e.clientY - drag.from);
  });
  const stop = () => { drag = null; stage.classList.remove('dragging-thumb'); };
  const end = (e: PointerEvent) => { if (drag && e.pointerId === drag.id) stop(); };
  thumb.addEventListener('pointerup', end);
  thumb.addEventListener('pointercancel', end);
  // the browser took the pointer away (the thumb was removed or hidden): the drag ends with it, or it would stay held
  thumb.addEventListener('lostpointercapture', end);
  return { refresh, dispose: () => clearTimeout(lingering) };
}
