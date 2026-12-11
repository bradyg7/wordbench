// Each module of the rebuilt core uses only modules in the layers below its own, so the knot of modules that
// all needed each other cannot grow back, and the rebuilt core never reaches into the old one.
import { lineOf, moduleOf } from './rust.mjs';

export const about = {
  name: 'core-layers',
  rule: 'A module uses only modules in the layers below its own, and never the old wb-core.',
};

// A new module goes here, in the layer its job puts it, before it is written: an unknown module fails the scan.
export const LAYERS = [
  ['reference', 'database'],
  ['bible', 'study_folder'],
  ['annotation', 'margin_note', 'page', 'folder', 'trail', 'reading'],
  ['views', 'documents', 'tether'],
  ['command'],
];

const layerOf = (module) => LAYERS.findIndex((layer) => layer.includes(module));

export function check(path, { code }) {
  const module = moduleOf(path);
  const found = [];
  for (const m of code.matchAll(/\bwb_core::/g)) {
    found.push({ line: lineOf(code, m.index), message: 'uses the old wb-core; the rebuilt core stands alone' });
  }
  if (module === null) return found;
  const own = layerOf(module);
  if (own === -1) return [...found, { line: 1, message: `module ${module} is in no layer; add it to LAYERS in scripts/scan/core-layers.mjs` }];
  const used = [];
  for (const m of code.matchAll(/\bcrate::\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) used.push({ name: part.trim().split('::')[0], index: m.index });
  }
  for (const m of code.matchAll(/\bcrate::(\w+)/g)) used.push({ name: m[1], index: m.index });
  for (const { name, index } of used) {
    if (!name || name === module || /^[A-Z]/.test(name)) continue;
    const theirs = layerOf(name);
    const line = lineOf(code, index);
    if (theirs === -1) found.push({ line, message: `uses ${name}, which is in no layer` });
    else if (theirs >= own) {
      found.push({ line, message: `${module} (layer ${own + 1}) uses ${name} (layer ${theirs + 1}); a module uses only the layers below its own` });
    }
  }
  return found;
}
