import { expect, type Page } from '@playwright/test';

// A stand-in for the Tauri bridge, so a spec can send the shell the lines `wb do` would (ui/src/shell/api.ts) and read
// what is printed. Nothing else of the desktop app is there.

interface Bridge {
  /** Every command the page asked of Rust, in order. */
  asked: string[];
  replies: Record<number, unknown>;
  listener?: (event: { event: string; id: number; payload: { id: number; line: string } }) => void;
  next: number;
}
declare global {
  interface Window { bridge?: Bridge; __TAURI_INTERNALS__?: unknown }
}

/** Puts the stand-in in the page; call it before the page is opened. */
export async function standIn(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const callbacks = new Map<number, unknown>();
    const bridge: Bridge = { asked: [], replies: {}, next: 1 };
    window.bridge = bridge;
    window.__TAURI_INTERNALS__ = {
      transformCallback(callback: unknown) { const id = callbacks.size + 1; callbacks.set(id, callback); return id; },
      invoke(command: string, args: { event?: string; handler?: number; id?: number; reply?: unknown }) {
        bridge.asked.push(command);
        if (command === 'plugin:event|listen' && args.event === 'wb-do') bridge.listener = callbacks.get(args.handler!) as Bridge['listener'];
        if (command === 'do_done') bridge.replies[args.id!] = args.reply;
        return Promise.resolve(1);
      },
    };
  });
}

/** What `wb do <line>` would print: sends the line as the app does and waits for the shell's reply. */
export async function wbDo(page: Page, line: string): Promise<{ ok: boolean; said?: string; error?: string }> {
  const id = await page.evaluate((words) => {
    const bridge = window.bridge!;
    const call = bridge.next++;
    bridge.listener!({ event: 'wb-do', id: 1, payload: { id: call, line: words } });
    return call;
  }, line);
  const reply = () => page.evaluate((call) => window.bridge!.replies[call] ?? null, id);
  await expect.poll(reply).not.toBeNull();
  return (await reply()) as { ok: boolean; said?: string; error?: string };
}
