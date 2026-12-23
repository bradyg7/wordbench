// Makes the web-sized pictures from the approved mockup pictures. Run by hand when a picture changes:
//   node site/current/make-pictures.mjs [name ...]
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from '@playwright/test'
import {pictures, widths} from './pictures.mjs'
process.chdir(fileURLToPath(new URL('../../', import.meta.url)))
const only = process.argv.slice(2)
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const [name, [source]] of Object.entries(pictures)) {
    if (only.length && !only.includes(name)) continue
    const type = source.endsWith('.png') ? 'png' : 'jpeg'
    const data = `data:image/${type};base64,` + fs.readFileSync('.impeccable/mocks/' + source).toString('base64')
    const made = await page.evaluate(async ({data, widths}) => {
      const image = new Image(); image.src = data; await image.decode()
      return widths.map(w => {
        const canvas = document.createElement('canvas')
        canvas.width = w; canvas.height = Math.round(w * image.naturalHeight / image.naturalWidth)
        const context = canvas.getContext('2d'); context.imageSmoothingQuality = 'high'
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL('image/webp', .82).split(',')[1]
      })
    }, {data, widths})
    made.forEach((b, i) => fs.writeFileSync(`site/current/pictures/${name}-${widths[i]}.webp`, Buffer.from(b, 'base64')))
  }
} finally { await browser.close() }
