// Dragging in the shell (design/features/frame, F7, F8, F10, F13; S3 build calls): pointer events with the pointer
// captured, never the browser's drag and drop, so a mouse, a pen and a finger all drag the same way and the operating
// system's file drop never sees them. This is only the pointer's side: it finds the drop (drop.ts), asks the workspace what
// the arrangement would be (preview) and makes the move (drop); what is drawn is the window's, through DragView.
import { make } from './dom';
import { aimChanged, findDrop, layoutsShowing, pointerWindowSides } from './drop';
import type { Aim } from './drop';
import { layoutBoxAt, layoutsPicture } from './layoutpicture';
import type { Picture } from './layoutpicture';
import type { PaneBox } from './drop';
import { LAYOUT_NAMES, LAYOUTS } from './workspace';
import type { Drop, LayoutDrop, LayoutName, Moving, PaneId, Preview, Side, Size, Workspace } from './workspace';

/** A press on a grip or a chip becomes a drag only after the pointer moves this far (px), so a click still clicks. */
export const START_DISTANCE = 4;

/** The layouts as the window draws them: the picture, which layouts are offered (the others are dimmed), and the box lit. */
export interface LayoutsView { picture: Picture; offered: readonly LayoutName[]; lit: LayoutDrop | null }

/** What the drag needs of the window. */
export interface DragView {
  size(): Size;
  /** Where each pane, its row and its chips are now, in the grid's own coordinates. */
  boxes(): PaneBox[];
  /** The name that follows the pointer: a pane's front tab, or the tab. */
  nameOf(moving: Moving): string;
  /** Draws the others making room for a drop (null: as they are), with the dragged thing's own text hidden (null: shown). */
  show(preview: Preview | null, moving: Moving | null): void;
  /** Draws the layouts (null: they are not showing). */
  layouts(view: LayoutsView | null): void;
  /** Each tab's text keeps the size it has now (true), or is freed to take the size its pane gives it (false). */
  freeze(on: boolean): void;
  /** Reads where each tab about to move is scrolled to, before the window redraws it. */
  settle(moving: Moving): void;
  redraw(): void;
}

interface Press { pointer: number; x: number; y: number; moving: Moving; pane: PaneId; row: HTMLElement | null }
interface Drag {
  pointer: number; moving: Moving; pane: PaneId; boxes: PaneBox[]; sides: Side[]; size: Size; name: HTMLElement;
  /** What was last drawn for the pointer (null before the first move). */
  aim: Aim | null;
  /** The layouts' picture, and which layouts are offered for this move. */
  picture: Picture; offered: LayoutName[];
}
interface Resize { pointer: number; line: string; axis: 'x' | 'y'; origin: number; at: number; strip: HTMLElement }

export function mountDrag(grid: HTMLElement, workspace: Workspace, view: DragView): void {
  let press: Press | null = null;
  let drag: Drag | null = null;
  let resize: Resize | null = null;
  let justDragged = false;

  const capture = (pointer: number) => { try { grid.setPointerCapture(pointer); } catch { /* the pointer is already gone: the drag ends with it */ } };
  const release = (pointer: number) => { try { grid.releasePointerCapture(pointer); } catch { /* not captured */ } };

  const outside = (e: PointerEvent, box: HTMLElement) => {
    const r = box.getBoundingClientRect();
    return e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom;
  };

  const begin = (from: Press, e: PointerEvent) => {
    press = null;
    const size = view.size();
    drag = {
      pointer: from.pointer, moving: from.moving, pane: from.pane, boxes: view.boxes(), size,
      // the grid's top edge shows the layouts instead of making a new row (S4)
      sides: pointerWindowSides(workspace.windowSides(from.moving, size)),
      name: make('div', 'drag-name', {}, view.nameOf(from.moving)), aim: null,
      picture: layoutsPicture(size, LAYOUT_NAMES, LAYOUTS), offered: workspace.layouts(from.moving, size),
    };
    document.body.append(drag.name);
    capture(from.pointer);
    grid.classList.add('dragging');
    view.freeze(true);
    view.show(null, from.moving);
    update(e);
  };

  const update = (e: PointerEvent) => {
    if (!drag) return;
    drag.name.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`;
    const origin = grid.getBoundingClientRect();
    const point = { x: e.clientX - origin.left, y: e.clientY - origin.top };
    // the layouts open in the top band and stay while the pointer is in it or over their picture; while they show, the drops underneath are not offered
    const open = layoutsShowing(drag.aim?.open ?? false, point, drag.size, drag.picture);
    const drop: Drop | null = open
      ? layoutBoxAt(drag.picture, point, drag.offered)
      : findDrop({ point, grid: drag.size, panes: drag.boxes, moving: drag.moving, ownPane: drag.pane, windowSides: drag.sides });
    // only a change of drop is drawn again; this saves asking the workspace for a preview on every pixel and is not otherwise visible
    if (!aimChanged(drag.aim, { open, drop })) return;
    drag.aim = { open, drop };
    view.layouts(open ? { picture: drag.picture, offered: drag.offered, lit: drop?.kind === 'layout' ? drop : null } : null);
    view.show(drop ? workspace.preview(drag.moving, drop, drag.size) : null, drag.moving);
  };

  /** Letting go makes the drop (when there is one), or Esc puts everything back; the text then reflows once. */
  const finish = (commit: boolean, armClick: boolean) => {
    if (!drag) return;
    const done = drag;
    drag = null;
    release(done.pointer);
    done.name.remove();
    view.layouts(null);
    grid.classList.remove('dragging');
    const drop = commit ? done.aim?.drop ?? null : null;
    if (drop) view.settle(done.moving);
    view.show(null, null);
    view.freeze(false);
    if (drop) workspace.drop(done.moving, drop, done.size);
    view.redraw();
    justDragged = armClick;
  };

  const endResize = (armClick: boolean) => {
    if (!resize) return;
    const done = resize;
    resize = null;
    release(done.pointer);
    done.strip.classList.remove('active');
    grid.classList.remove('resizing');
    view.freeze(false);
    view.redraw();
    justDragged = armClick;
  };

  grid.addEventListener('pointerdown', (e) => {
    justDragged = false;
    if (e.button !== 0 || !e.isPrimary || press || drag || resize || !(e.target instanceof Element)) return;
    const strip = e.target.closest<HTMLElement>('.hairline');
    if (strip) {
      const size = view.size();
      const line = workspace.hairlines(size).find((candidate) => candidate.id === strip.dataset.hairline);
      if (!line) return;
      e.preventDefault();
      resize = {
        pointer: e.pointerId, line: line.id, axis: line.axis, strip,
        origin: line.axis === 'x' ? e.clientX : e.clientY, at: line.axis === 'x' ? line.rect.x : line.rect.y,
      };
      capture(e.pointerId);
      strip.classList.add('active');
      grid.classList.add('resizing');
      view.freeze(true);
      return;
    }
    const pane = e.target.closest<HTMLElement>('[data-pane]');
    if (!pane) return;
    const id = Number(pane.dataset.pane);
    const chip = e.target.closest<HTMLElement>('.chip-name');
    if (e.target.closest('.grip')) {
      e.preventDefault();
      press = { pointer: e.pointerId, x: e.clientX, y: e.clientY, moving: { kind: 'pane', pane: id }, pane: id, row: null };
    } else if (chip) {
      press = { pointer: e.pointerId, x: e.clientX, y: e.clientY, moving: { kind: 'tab', tab: Number(chip.dataset.front) }, pane: id, row: pane.querySelector<HTMLElement>('.row') };
    }
  });

  document.addEventListener('pointermove', (e) => {
    if (resize && e.pointerId === resize.pointer) {
      const here = resize.axis === 'x' ? e.clientX : e.clientY;
      workspace.resize(resize.line, resize.at + (here - resize.origin), view.size());
    } else if (press && e.pointerId === press.pointer) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < START_DISTANCE) return;
      // a chip is a drag only once it leaves its row; along the row it reorders, which is a later ticket
      if (press.row && !outside(e, press.row)) return;
      begin(press, e);
    } else if (drag && e.pointerId === drag.pointer) update(e);
  });
  /** The pointer is let go (commit) or taken away (cancel); a cancel is followed by no click. */
  const end = (e: PointerEvent, commit: boolean) => {
    if (press && e.pointerId === press.pointer) press = null;
    if (drag && e.pointerId === drag.pointer) finish(commit, commit);
    if (resize && e.pointerId === resize.pointer) endResize(commit);
  };
  document.addEventListener('pointerup', (e) => end(e, true));
  document.addEventListener('pointercancel', (e) => end(e, false));
  // Esc leaves the button down, so the click that follows its release is still not a click; any other key disarms it
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drag) finish(false, true);
    else justDragged = false;
  });
  // the click that follows a drag is not a click on whatever the pointer is over
  document.addEventListener('click', (e) => {
    if (!justDragged) return;
    justDragged = false;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
}
