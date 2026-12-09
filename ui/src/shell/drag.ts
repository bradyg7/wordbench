// Dragging in the shell (design/features/frame, F7, F8, F10, F11, F12, F13; S3 and S5 build calls): pointer events with
// the pointer captured, never the browser's drag and drop, so a mouse, a pen and a finger all drag the same way and
// the operating system's file drop never sees them. This is only the pointer's side: it finds the drop (drop.ts),
// asks the workspace what the arrangement would be (preview) and makes the move (drop); what is drawn is the
// window's, through DragView. A chip or a tab-list item pressed and moved while the pointer stays in its row or list
// is held and reordered there (reorder.ts finds where it lands); once the pointer leaves, the press becomes the drag
// of that tab, as from a row. The strip is dragged here too (F26, S10), by an empty part of it: stripplan.ts says which
// edge the pointer means.
import { placeHeld } from './reorder';
import type { Extent, Placing } from './reorder';
import { DRAG_APP_ATTR, DRAG_PLACE_ATTR, ENTRY_ATTR, endsLayer, make } from './dom';
import { isReopenKey } from './keys';
import { sideUnder } from './stripplan';
import { aimChanged, findDrop, layoutsShowing, pointerWindowSides } from './drop';
import type { Aim } from './drop';
import { layoutBoxAt, layoutsPicture } from './layoutpicture';
import type { Picture } from './layoutpicture';
import type { PaneBox } from './drop';
import { APP_IDS, LAYOUT_NAMES, LAYOUTS, NO_PANE } from './workspace';
import type { Drop, LayoutDrop, LayoutName, Moving, PaneId, Preview, Side, Size, TabId, Workspace } from './workspace';

/** A press on a grip or a chip becomes a drag only after the pointer moves this far (px), so a click still clicks. */
export const START_DISTANCE = 4;

/** The layouts as the window draws them: the picture, which layouts are offered (the others are dimmed), and the box lit. */
export interface LayoutsView { picture: Picture; offered: readonly LayoutName[]; lit: LayoutDrop | null }

/** Where a held chip or list item may move: the items along one axis, the held one, and the box it stays in. */
export interface HoldSetup {
  container: HTMLElement;
  axis: 'x' | 'y';
  items: Extent[];
  /** Which item is held. */
  at: number;
  bounds: { min: number; max: number };
}
/** Which thing is reordered: the chips of a row, or the items of the tab list. */
export type HoldKind = 'row' | 'list';

/** What the drag needs of the window. */
export interface DragView {
  /** Starts holding a chip or list item for reordering: measures the items; null when there is nothing to reorder. */
  hold(kind: HoldKind, pane: PaneId, tab: TabId): HoldSetup | null;
  /** Draws the held item `offset` px along its axis and the others `slides` aside (null: put back, no slide). */
  drawHold(state: Pick<Placing, 'offset' | 'slides'> | null): void;
  /** Puts the held tab at `index` among the others of its pane, in front. */
  reorder(kind: HoldKind, tab: TabId, index: number): void;
  /** Closes the tab list. */
  closeList(): void;
  /** A drag has started (the layouts and the panes are measured after this): the trail's list fades for a closed entry. */
  began(moving: Moving): void;
  /** The drag is over: `landed` when the drop made the move. */
  ended(moving: Moving, landed: boolean): void;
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
  strip: {
    element: HTMLElement;
    side(): Side;
    /** Draws the strip on this edge, the grid making room; `keep` is what makes it stay. */
    show(side: Side): void;
    keep(side: Side): void;
  };
}

interface Press {
  pointer: number; x: number; y: number; moving: Moving; pane: PaneId;
  /** The row or list the press stays in while it reorders; leaving it makes the press a drag. */
  row: HTMLElement | null;
  kind: HoldKind;
}
interface Hold { pointer: number; kind: HoldKind; tab: TabId; pane: PaneId; setup: HoldSetup; origin: number; index: number }
interface Drag {
  pointer: number; moving: Moving; pane: PaneId; boxes: PaneBox[]; sides: Side[]; size: Size; name: HTMLElement;
  /** What was last drawn for the pointer (null before the first move). */
  aim: Aim | null;
  /** The layouts' picture, and which layouts are offered for this move. */
  picture: Picture; offered: LayoutName[];
}
/** A press on an empty part of the strip: `from` is the edge it was on, `at` the one it shows on, `moved` that it is a drag by now. */
interface Carry { pointer: number; x: number; y: number; from: Side; at: Side; moved: boolean }
interface Resize { pointer: number; line: string; axis: 'x' | 'y'; origin: number; at: number; strip: HTMLElement }

/** What the window can do to a drag from outside it. */
export interface Dragging {
  /** Takes back whatever the pointer is doing: a drag or a held chip as Esc does; a resize ends where it is; a press that has not moved yet starts nothing. */
  cancel(): void;
}

export function mountDrag(grid: HTMLElement, workspace: Workspace, view: DragView): Dragging {
  let press: Press | null = null;
  let drag: Drag | null = null;
  let hold: Hold | null = null;
  let resize: Resize | null = null;
  let carry: Carry | null = null;
  let justDragged = false;

  const capture = (pointer: number) => { try { grid.setPointerCapture(pointer); } catch { /* the pointer is already gone: the drag ends with it */ } };
  const release = (pointer: number) => { try { grid.releasePointerCapture(pointer); } catch { /* not captured */ } };

  const outside = (e: PointerEvent, box: HTMLElement) => {
    const r = box.getBoundingClientRect();
    return e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom;
  };

  const begin = (from: Press, e: PointerEvent) => {
    press = null;
    // something dragged in from outside the grid needs the whole grid in reach, so full screen ends first (S7)
    if (from.moving.kind === 'closed' || from.moving.kind === 'new') workspace.leaveFull();
    view.began(from.moving);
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

  /** A press on a chip or list item moved: it is held and reordered where the pointer is still in its row or list. */
  const beginHold = (from: Press, e: PointerEvent): boolean => {
    if (from.moving.kind !== 'tab') return false;
    const setup = view.hold(from.kind, from.pane, from.moving.tab);
    if (!setup) return false;
    press = null;
    hold = {
      pointer: from.pointer, kind: from.kind, tab: from.moving.tab, pane: from.pane, setup,
      origin: setup.axis === 'x' ? from.x : from.y, index: setup.at,
    };
    capture(from.pointer);
    // text selected before the press is cleared: a held chip is not part of a selection
    getSelection()?.removeAllRanges();
    moveHold(e);
    return true;
  };

  const moveHold = (e: PointerEvent) => {
    if (!hold) return;
    if (outside(e, hold.setup.container)) {
      // the pointer left the row or list: the chips go back and the press is the drag of that tab (S3)
      const done = hold;
      hold = null;
      view.drawHold(null);
      if (done.kind === 'list') view.closeList();
      const moving: Moving = { kind: 'tab', tab: done.tab };
      const from = { pointer: done.pointer, x: e.clientX, y: e.clientY, moving, pane: done.pane };
      begin({ ...from, row: null, kind: done.kind }, e);
      return;
    }
    const { axis, items, at, bounds } = hold.setup;
    const placing = placeHeld(items, at, (axis === 'x' ? e.clientX : e.clientY) - hold.origin, bounds);
    hold.index = placing.index;
    view.drawHold({ offset: placing.offset, slides: placing.slides });
  };

  /** Letting go puts the held tab where it landed, in front; Esc puts the chips back and changes nothing. */
  const finishHold = (commit: boolean, armClick: boolean) => {
    if (!hold) return;
    const done = hold;
    hold = null;
    release(done.pointer);
    view.drawHold(null);
    if (commit) view.reorder(done.kind, done.tab, done.index);
    justDragged = armClick;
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
    const landed = drop ? workspace.drop(done.moving, drop, done.size) : false;
    view.ended(done.moving, landed);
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

  const moveStrip = (e: PointerEvent) => {
    if (!carry) return;
    if (!carry.moved) {
      if (Math.hypot(e.clientX - carry.x, e.clientY - carry.y) < START_DISTANCE) return;
      carry.moved = true;
      view.freeze(true);
    }
    const side = sideUnder({ x: e.clientX, y: e.clientY }, { width: innerWidth, height: innerHeight }, carry.from);
    if (side === carry.at) return;
    carry.at = side;
    view.strip.show(side);
    view.redraw();
  };

  /** Letting go keeps the edge the strip shows on; Esc puts it back. Either way the text then reflows once. */
  const endStrip = (commit: boolean) => {
    if (!carry) return;
    const done = carry;
    carry = null;
    if (!done.moved) return;
    if (commit) view.strip.keep(done.at);
    else view.strip.show(done.from);
    view.freeze(false);
    view.redraw();
  };

  view.strip.element.addEventListener('pointerdown', (e) => {
    // a button of the strip is pressed, never dragged
    if (e.button !== 0 || !e.isPrimary || !(e.target instanceof Element) || e.target.closest('button')) return;
    // or the pointer would select the text it crosses
    e.preventDefault();
    const side = view.strip.side();
    carry = { pointer: e.pointerId, x: e.clientX, y: e.clientY, from: side, at: side, moved: false };
    try { view.strip.element.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone: the carry ends with it */ }
  });
  // the browser took the pointer away, or the window lost the focus mid-carry: the strip goes back, as with Esc, never left half-way
  view.strip.element.addEventListener('lostpointercapture', (e) => { if (carry && e.pointerId === carry.pointer) endStrip(false); });
  window.addEventListener('blur', () => endStrip(false));

  grid.addEventListener('pointerdown', (e) => {
    justDragged = false;
    if (e.button !== 0 || !e.isPrimary || press || drag || hold || resize || !(e.target instanceof Element)) return;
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
    // an entry of the trail, or an item of a list that opens a thing: pressed and moved, it is dragged into the grid (S7)
    const entry = e.target.closest<HTMLElement>(`[${ENTRY_ATTR}]`);
    const item = e.target.closest<HTMLElement>(`[${DRAG_APP_ATTR}]`);
    const from = { pointer: e.pointerId, x: e.clientX, y: e.clientY, pane: NO_PANE, row: null, kind: 'row' as const };
    if (entry) { press = { ...from, moving: { kind: 'closed', tab: Number(entry.getAttribute(ENTRY_ATTR)) } }; return; }
    // only an app of the strip is opened by a drag: a shell tab (the trail) is refused
    const app = APP_IDS.find((candidate) => candidate === item?.getAttribute(DRAG_APP_ATTR));
    const origin = item?.closest<HTMLElement>('.tab-content');
    if (item && app && origin) {
      press = { ...from, moving: { kind: 'new', spec: { app, place: item.getAttribute(DRAG_PLACE_ATTR) ?? '' }, from: Number(origin.dataset.tab) } };
      return;
    }
    const pane = e.target.closest<HTMLElement>('[data-pane]');
    if (!pane) return;
    const id = Number(pane.dataset.pane);
    const chip = e.target.closest<HTMLElement>('.chip-name');
    const listed = e.target.closest<HTMLElement>('.tab-item');
    const at = { pointer: e.pointerId, x: e.clientX, y: e.clientY, pane: id };
    if (e.target.closest('.grip')) {
      e.preventDefault();
      press = { ...at, moving: { kind: 'pane', pane: id }, row: null, kind: 'row' };
    } else if (chip) {
      const moving: Moving = { kind: 'tab', tab: Number(chip.dataset.front) };
      press = { ...at, moving, row: pane.querySelector<HTMLElement>('.row'), kind: 'row' };
    } else if (listed) {
      const moving: Moving = { kind: 'tab', tab: Number(listed.dataset.item) };
      press = { ...at, moving, row: listed.closest<HTMLElement>('.tab-list'), kind: 'list' };
    }
  });

  document.addEventListener('pointermove', (e) => {
    if (resize && e.pointerId === resize.pointer) {
      const here = resize.axis === 'x' ? e.clientX : e.clientY;
      workspace.resize(resize.line, resize.at + (here - resize.origin), view.size());
    } else if (press && e.pointerId === press.pointer) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < START_DISTANCE) return;
      // a chip or list item is reordered while the pointer stays in its row or list, and is a drag once it leaves
      if (press.row && !outside(e, press.row) && beginHold(press, e)) return;
      if (press.kind === 'list') view.closeList();
      begin(press, e);
    } else if (carry && e.pointerId === carry.pointer) moveStrip(e);
    else if (hold && e.pointerId === hold.pointer) moveHold(e);
    else if (drag && e.pointerId === drag.pointer) update(e);
  });
  /** The pointer is let go (commit) or taken away (cancel); a cancel is followed by no click. */
  const end = (e: PointerEvent, commit: boolean) => {
    if (press && e.pointerId === press.pointer) press = null;
    if (hold && e.pointerId === hold.pointer) finishHold(commit, commit);
    if (drag && e.pointerId === drag.pointer) finish(commit, commit);
    if (resize && e.pointerId === resize.pointer) endResize(commit);
    if (carry && e.pointerId === carry.pointer) endStrip(commit);
  };
  document.addEventListener('pointerup', (e) => end(e, true));
  document.addEventListener('pointercancel', (e) => end(e, false));
  // while something is held or a line is being dragged, the frame's keys do nothing, to the panes or to an open list: they
  // could close or move the very thing in hand. Esc is not stopped, as it takes the drag back
  document.addEventListener('keydown', (e) => {
    if (!(drag || hold || resize || carry?.moved) || e.key === 'Escape' || !(endsLayer(e) || isReopenKey(e))) return;
    // several are the browser's own keys too
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  // Esc leaves the button down, so the click that follows its release is still not a click; any other key disarms it
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && hold) { e.preventDefault(); finishHold(false, true); }
    else if (e.key === 'Escape' && drag) { e.preventDefault(); finish(false, true); }
    else if (e.key === 'Escape' && carry?.moved) { e.preventDefault(); endStrip(false); }
    else justDragged = false;
  });
  // a drag that removed the element it began on (a trail entry) is followed by no click at all, so the next press, anywhere, is a new one
  document.addEventListener('pointerdown', () => { justDragged = false; }, true);
  // the click that follows a drag is not a click on whatever the pointer is over
  document.addEventListener('click', (e) => {
    if (!justDragged) return;
    justDragged = false;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
  return {
    cancel() {
      press = null;
      finishHold(false, true);
      finish(false, true);
      endResize(true);
      endStrip(false);
    },
  };
}
