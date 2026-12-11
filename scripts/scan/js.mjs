const REGEX_AFTER = /(^|[(,=:[!&|?{};+\-*%<>~^]|\breturn|\btypeof|\bcase)\s*$/;

export function commentsInJs(text) {
  const comments = [];
  const lineAt = (k) => text.slice(0, k).split('\n').length;
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '/' && next === '/') {
      const end = text.indexOf('\n', i) === -1 ? text.length : text.indexOf('\n', i);
      comments.push({ line: lineAt(i), text: text.slice(i, end) });
      i = end;
    } else if (c === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      const k = end === -1 ? text.length : end + 2;
      comments.push({ line: lineAt(i), text: text.slice(i, k) });
      i = k;
    } else if (c === '/' && REGEX_AFTER.test(text.slice(Math.max(0, i - 12), i))) {
      let k = i + 1;
      let inClass = false;
      while (k < text.length && text[k] !== '\n' && (inClass || text[k] !== '/')) {
        if (text[k] === '\\') k++;
        else if (text[k] === '[') inClass = true;
        else if (text[k] === ']') inClass = false;
        k++;
      }
      i = k + 1;
    } else if (c === '"' || c === "'" || c === '`') {
      let k = i + 1;
      while (k < text.length && text[k] !== c) k += text[k] === '\\' ? 2 : 1;
      i = k + 1;
    } else i++;
  }
  return comments;
}
