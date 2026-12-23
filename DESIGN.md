---
name: Wordbench website
description: The public Wordbench website only. One day in the Word, told in warm, full-width pictures.
colors:
  night: "#14100d"
  dusk: "#241a14"
  day: "#d4b391"
  ink: "#1d1a16"
  light: "#fbf3e4"
  cream: "#fdeccb"
  cream-hover: "#fff8e8"
  cream-pressed: "#efd9b0"
typography:
  display:
    fontFamily: "'Old Standard', 'Times New Roman', Times, serif"
    fontSize: "clamp(2.6rem, 6.4vw, 6rem)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.012em"
  headline:
    fontFamily: "'Old Standard', 'Times New Roman', Times, serif"
    fontSize: "clamp(2rem, 4.72vw, 5.2rem)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.012em"
  verse:
    fontFamily: "'Old Standard', 'Times New Roman', Times, serif"
    fontSize: "clamp(2.4rem, 4.58vw, 5.2rem)"
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: "-0.01em"
  title:
    fontFamily: "'Old Standard', 'Times New Roman', Times, serif"
    fontSize: "clamp(1.9rem, 3.47vw, 3.9rem)"
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Old Standard', 'Times New Roman', Times, serif"
    fontSize: "clamp(1.2rem, 0.94rem + 0.65vw, 1.75rem)"
    fontWeight: 400
    lineHeight: 1.45
  reading:
    fontFamily: "'Old Standard', 'Times New Roman', Times, serif"
    fontSize: "clamp(1.1875rem, 0.9rem + 0.65vw, 1.7rem)"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "'Old Standard', 'Times New Roman', Times, serif"
    fontSize: "clamp(1.0625rem, 1.53vw, 1.8rem)"
    fontWeight: 400
    lineHeight: 1.25
  button:
    fontFamily: "'Old Standard', 'Times New Roman', Times, serif"
    fontSize: "clamp(1.15rem, 1.74vw, 1.75rem)"
    fontWeight: 700
    lineHeight: 1.1
rounded:
  button: "7px"
  focus: "3px"
spacing:
  side: "clamp(1.25rem, 5.56vw, 6.7rem)"
  reading-block: "clamp(4rem, 8.6vw, 10rem)"
  phone-words: "3.5rem"
components:
  button-download:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.button}"
    padding: "0.92em 1.28em 0.84em"
  button-download-hover:
    backgroundColor: "{colors.cream-hover}"
  button-download-active:
    backgroundColor: "{colors.cream-pressed}"
  reading-section:
    backgroundColor: "{colors.day}"
    textColor: "{colors.ink}"
    typography: "{typography.reading}"
    width: "43rem"
  site-footer:
    backgroundColor: "{colors.dusk}"
    textColor: "{colors.light}"
---

# Design System: Wordbench website

**This file covers the public website only. It never applies to the desktop app.** The app is in this repository too. It has its own rules in `DESIGN_STANDARDS.md` and its own tokens in `ui/`. Do not carry a color, size or font from here into the app, or from the app into the website.

The shipped source is `site/current/`. Styles are in `style.css`, page structure in `build.mjs`, pictures in `pictures.mjs`, and words in `copy.md`.

## Overview

**Creative North Star: "One Day in the Word"**

The home page follows one day of Bible reading. It moves through the day in the order of Deuteronomy 6:7. Large, film-like photographs run edge to edge. People read by lamplight, on a frosty lane, on a couch and at sunrise. A few words sit above each picture.

The books come first and the app comes after. A visitor sees a table covered in study books. Then the same table holds one laptop. These are two separate pictures, with the list of books between them. After that, each phrase of the verse gets a picture of a person, then a picture of the screen that person is using.

The other pages use the same pictures and type in a quieter way. They open with one photograph, then give the reader plain text on warm ground. The site does not look like a software page. It has no feature cards, icons or badges.

**Key Characteristics:**
- Full-width photographs carry the page.
- One type family, Old Standard, in regular and bold.
- Warm browns, tan and cream, with one cream button style.
- One idea per picture, with few words.
- Nothing moves as the visitor scrolls.
- No scripts. The site is HTML, CSS, fonts and pictures.

## Colors

The colors come from lamplight, wood and old paper: near-black browns, a warm tan, and cream.

### Primary
- **Lamplight Cream** (`cream`): the download button, the focus ring on dark ground, and selected text.
- **Bright Cream** (`cream-hover`): the button under the pointer.
- **Pressed Cream** (`cream-pressed`): the button while it is pressed.

### Neutral
- **Night Brown** (`night`): the page background and the browser theme color.
- **Dusk Brown** (`dusk`): the footer, the closing section of the purpose page, and the ground behind the list of books.
- **Daylight Tan** (`day`): the ground for long reading.
- **Printed Ink** (`ink`): text on tan, on cream, and on the brightest pictures.
- **Paper Light** (`light`): text on dark pictures and dark ground.

### Named Rules
**The Ground From the Picture Rule.** On the home page at every size, and on the other pages at 900px and below, words sit above the picture on a flat color taken from that picture. The picture then fades up into it. Choose a new ground for each new picture.

**The Measured Text Rule.** Text on a photograph must reach 4.5:1 against the real pixels behind it. The site check measures this at ten widths. Use Paper Light on dark pictures and Printed Ink on bright ones.

## Typography

**All text:** Old Standard, with Times New Roman, Times and serif as fallbacks.

Old Standard looks like the type in an old printed Bible. The site ships two files, regular (400) and bold (700). It has no italic file. Figures are lining figures.

### Hierarchy
- **Display** (regular, `display`): the one main heading on each page. The Download page uses a smaller size, clamp(2.3rem, 4.03vw, 4.8rem), because more text shares its picture.
- **Headline** (regular, `headline`): section headings on pictures and in the purpose letter.
- **Verse** (regular, `verse`): each phrase of the verse, up to 9.5em wide. The full verse is smaller, clamp(1.65rem, 3.47vw, 4.1rem), with a line height of 1.3. Its reference follows in body size.
- **Title** (regular, `title`): a sentence set large inside the letter. Journal headings use the same size with a line height of 1.06.
- **Body** (regular, `body`): text that rests on a picture.
- **Reading** (regular, `reading`): the letter, the journal and the plain pages, up to 43rem wide.
- **Label** (`label`): the list of books. The name is bold and 1.3 times larger. The line under it is regular.
- **Button** (bold, `button`): the download button.

Headings, verses and large sentences use balanced line breaks. Long reading uses `text-wrap: pretty`.

### Named Rules
**The Names and Buttons Rule.** Bold is for names and buttons. Names include Wordbench, each book, a release number, a file name and a signature. Headings, scripture and sentences are regular. Size gives them their weight.

**The Upright Scripture Rule.** Scripture is set upright, in the same type as everything else. It is never put in italics for style.

## Layout

Pictures fill the page from edge to edge, up to 1920px wide. The design is drawn at 1440px, and one unit (`--u`) is one pixel of that drawing. On pages other than Home, picture heights and the positions of words use that unit in wide windows.

- **Side margin:** `side`, the same for the menu, words, the journal and the footer.
- **Home:** one column at every size. Words come first, then the picture. Pictures are 3:2 from 600px, no taller than the larger of 115% of the window and 40rem. On phones they are 4:5, the table and the group of friends stay 3:2, and the search picture is square. In windows wider than 900px, the opening picture starts up to 12.5rem higher, beside the button, so the reader shows in the first view.
- **Other pages, wide windows:** words rest on the pictures. Most pictures are 810 to 1090 units tall. Support, Release history and Privacy open with a shorter picture, 460 units tall.
- **Reading column:** starts 380 units from the left and is up to 43rem wide.
- **Journal:** the date sits in a 240-unit column. The entry sits beside it.
- **Reading space:** `reading-block` above and below each tan section.

At 900px and below, the other pages use the home page's one-column layout. Their pictures are 4:5 on phones and 3:2 from 600px, and the short openings stay 3:2. The footer always sits on plain ground.

### Named Rules
**The Order of the Verse Rule.** The home scenes follow Deuteronomy 6:7: in the house, by the way, lying down, rising up. Each phrase has its person first and its screen second. Do not change the order to suit a picture.

## Elevation & Depth

The site is flat. It has no drop shadows. Depth comes from the light inside each photograph.

**Shadow Vocabulary**
- **Focus ring** (`box-shadow: 0 0 0 4px #1d1a16`): a dark ring inside the cream focus outline, so focus shows on any picture. It is not decoration.

A soft dark gradient may sit between a picture and its words. It is strongest at the left, behind the text, and is gone before it reaches the person or object that matters. The menu has its own gradient at the top. Neither is used on the home page or at 900px and below.

## Shapes

Shapes are plain and square. Pictures have square corners. The button has gently rounded corners (`button`). The focus ring is slightly rounded (`focus`).

Thin lines appear in one place, above each release in the release history (1px, ink at 35%). Some pictures fade at an edge into the ground beside them. A picture under words fades in over its top 24%.

## Components

### Download button
Warm, solid and easy to find. It is cream with bold ink text. It brightens on hover and darkens when pressed. The hover color takes 0.18 seconds, or no time with reduced motion. It has no icon. The home page has two, one at the start and one at the end. The Purpose and Download pages have one each.

### Links
Links keep the color of the text around them and have a thin underline. The underline thickens on hover. Focus shows a 3px outline, 4px away, in cream on dark ground and ink on tan.

### Menu
The menu rests at the top of the opening scene, above everything else in it, so every link can be clicked at every size. Wordbench is bold at the left. Our purpose, Development and Download are regular at the right. The current page is underlined, and so is a link under the pointer. The menu wraps on narrow screens and does not collapse behind a button.

### Footer
A single row of underlined links that wraps when it needs to. It links to every page except Home.

### Picture scene
The main building block. It is one photograph with a few words, a verse phrase, or no words at all. Every picture has alt text that says what is happening. The opening picture loads first and the rest load as they are needed.

### List of books
The list sits under the table picture. Each entry gives a book's name in bold and what it is for in a short line. It stands beside a close view of that book. The list has one column on phones and two from 600px.

### The table and the laptop
A visitor sees the table of books, then the list, then the same table with one laptop. The two pictures follow each other as plain pictures.

### Letter
Long reading on tan, in one column. A few sentences are set large to give the eye a rest. A full-width picture may break up a long letter.

### Release entry
A release number in bold that opens to show its notes. The newest is open. It uses the browser's own disclosure control and its triangle marker.

### Pictures
Pictures should look like stills from one film. Light comes from a lamp, a window or the sky. Materials are wood, paper, wool and frost. People are absorbed in reading or in each other, and never pose for the camera.

The scenes are illustrations. Do not present them as real users. Screens in the pictures show the app with sample notes, never a person's own notes. Each picture ships as WebP at 1000px and 1536px wide.

## Do's and Don'ts

### Do:
- **Do** let photographs run edge to edge.
- **Do** show the table of books and the app that replaces it in separate moments.
- **Do** show each book beside its own name.
- **Do** use Old Standard regular for reading and headings, and bold for names and buttons.
- **Do** generate scripture from the Bible database with `make-verse.mjs`. Show its reference with the full verse.
- **Do** keep each picture to one idea and a few words.
- **Do** describe the app as it is today, and check each feature against the current release.

### Don't:
- **Don't** apply this file to the desktop app.
- **Don't** type or paste scripture by hand, and don't change its words.
- **Don't** put scripture in italics for style.
- **Don't** place flat blue bands between or behind sections. Blue belongs inside a photograph, as sky, frost or evening light.
- **Don't** crowd a picture with extra labels, notes or buttons.
- **Don't** advertise the app as perfect or finished.
- **Don't** add scroll animation. It was tried on the home page and felt clunky.
- **Don't** add feature cards, icons or badges.
- **Don't** add scripts or analytics.
