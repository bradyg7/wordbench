// Fetches the home page's verse from the Bible database, so it is never typed by hand:
//   node site/current/make-verse.mjs <path to wb>      (set WB_STUDY_DIR to an empty scratch folder first)
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
const wb = process.argv[2] || 'wb', reference = 'Deut 6:7'
const line = execFileSync(wb, ['text', reference], {encoding: 'utf8'}).split(/\r?\n/).find(l => l.startsWith('7 '))
assert(line, 'No verse came back')
fs.writeFileSync(new URL('verse.json', import.meta.url), JSON.stringify({generatedBy: `wb text "${reference}"`, reference: 'Deuteronomy 6:7', text: line.slice(2)}, null, 2) + '\n')
