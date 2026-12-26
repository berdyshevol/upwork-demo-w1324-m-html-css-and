# Relativity Clock

A small web version of the Relativity Clock. Concept and original design by Jacob Reed.

Live: https://upwork-demo-w1324-m-html-css-and.vercel.app

## The idea

The circle is a whole life so far. One year is a slice of it: 1/5 of the circle at age 5, 1/60 at age 60. The slice gets thinner with age, which is one way to picture why years seem to speed up.

## What it does

- **Age:** move the slider, or enter a birth date.
- **Green slice:** one day, week, month or year as a share of the life so far.
- **Hand:** each second adds one chosen unit to the age. One lap is the whole life, so the hand slows down as the life grows. Click the disc to pause.
- **Life events:** a named period becomes a coloured wedge measured from birth. With no end date it is still going.
- **Findings:** pairs of periods that are the same share of a life, such as a month at 5 and a year at 60.

Dates and events stay in the page: nothing is stored or sent.

## Files

- `index.html`: the page
- `style.css`: the look
- `script.js`: time, drawing (SVG) and controls

Plain HTML, CSS and JavaScript, with no framework, libraries or build step. Open `index.html` in a browser to run it.

## Tests

```bash
npm install
npx playwright install chromium
npm test
```
