// Every picture on the site: file name, the mockup picture it was made from, and what someone who can't see it is told.
// The files in pictures/ are made by make-pictures.mjs. The app shown on the screens holds sample notes, never the person's own.
export const widths = [1000, 1536]
export const pictures = {
  morning: ['scenes/morning.png', 'A young man reads his Bible by lamplight at a kitchen table before sunrise.'],
  bench: ['shots/bench-full-2.png', 'A wooden table covered with an open Bible, a concordance, a dictionary, an interlinear and a notebook.'],
  table: ['shots/table-clear-2.app.jpg', 'The same table, cleared. One laptop sits on it with Wordbench open to a chapter of the Bible.'],
  doorway: ['shots/doorway.png', 'The young man stands at his open front door in a winter coat, closing his satchel.'],
  elder: ['shots/elder.png', 'A grandmother sits in her armchair with a laptop while her grandson, in a shirt and tie, leans in to read with her.'],
  'elder-screen': ['shots/elder-screen-2.app.jpg', 'Over their shoulders, the laptop shows a highlighted verse in Wordbench.'],
  walk: ['shots/walk.png', 'The young man walks a frosty lane between bare trees under a wide morning sky.'],
  'walk-screen': ['shots/walk-tablet-3.app.jpg', 'Sitting beside the same lane, he reads a chapter in Wordbench on a tablet.'],
  night: ['shots/night-wide.png', 'An older man lies on a couch under a blanket at night, reading a tablet by lamplight.'],
  'night-screen': ['shots/night-tablet-2.app.jpg', 'From where he lies, the tablet shows a highlighted passage in Wordbench.'],
  rise: ['shots/rise-wide.png', 'At sunrise the young man is back at his kitchen table with his Bible and a laptop.'],
  'rise-screen': ['shots/rise-5.app.jpg', 'Over his shoulder, his Bible lies open beside a laptop showing the same kind of page in Wordbench.'],
  group: ['shots/group.png', 'Six friends of different ages talk around a coffee table with a Bible, tablets and a laptop.'],
  'group-screen': ['shots/group-screen-2.app.jpg', 'One of them searches her notes in Wordbench on a tablet while the others talk.'],
  train: ['shots/train.png', 'A woman works on a laptop beside a train window at dusk.'],
  dawn: ['shots/dawn.png', 'An open Bible and a steaming mug on a dark kitchen table just before dawn.'],
  margins: ['shots/margins.png', 'A worn Bible with its margins filled with handwriting and a pencil resting in the fold.'],
  years: ['shots/years.png', 'A shelf of well-used notebooks with a Bible lying at the end of the row.'],
  chairs: ['shots/two-chairs.png', 'Two empty chairs at a small table, each with an open Bible in front of it.'],
  porch: ['shots/porch.app.jpg', 'A laptop with Wordbench open sits on a porch table beside a closed Bible.'],
  mend: ['shots/mend.png', 'Hands sew the spine of an old book back together at a workbench.'],
  above: ['shots/bench-above.png', 'Seen from above, the young man studies at a table covered in open books and notes.'],
}
// Old Standard, with the license that has to travel with it.
export const fontFiles=['oldstandard400.woff2','oldstandard700.woff2','oldstandard-OFL.txt']
export const pictureFiles = Object.keys(pictures).flatMap(name => widths.map(w => `pictures/${name}-${w}.webp`))
