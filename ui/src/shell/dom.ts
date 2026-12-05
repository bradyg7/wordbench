// One way to make an element, for the window, the strip and the test app.
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', attrs: Record<string, string> = {}, text = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  if (text) element.textContent = text;
  return element;
}

/** The inside of a 24 by 24 SVG icon, drawn in the text colour. */
export const icon = (inner: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
