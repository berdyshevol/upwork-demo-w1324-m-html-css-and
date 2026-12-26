# Relativity Clock

## Live demo

https://upwork-demo-w1324-m-html-css-and.vercel.app


An interactive demo of the idea that **a year feels faster as you age**. A 90-year life is drawn as a circle of year segments. A clock hand sweeps it, and each full lap stands for one year *as it feels at your age*. Because the hand's speed is inversely proportional to age, it races at 5 and crawls at 60.

## What it demonstrates

- **Life circle (SVG, sized to the viewport):** 90 year segments. The years you have lived fill in from 12 o'clock clockwise.
- **Age control:** an age slider and a birth-date input that stay in sync.
- **Sweeping hand:** animated with `requestAnimationFrame` at `360° × speed / age` per second. A time-speed toggle (¼×, 1×, 4×) scales it.
- **Life events:** add a named event at any age to get a colored wedge at that age's position on the circle.
- **Findings:** a cycler with three hand-written comparisons of felt time, for example "a month at five weighs the same as a year at sixty".
- **Shareable state:** age, birth date, events and speed are encoded in the URL query string, so reloading the page or opening a copied link restores the same clock. Nothing is stored on a server.

## Run locally

```bash
pnpm install
pnpm dev            # http://localhost:3000
pnpm build          # production build
pnpm exec playwright install --with-deps chromium
pnpm test           # Playwright acceptance tests (set DEMO_TEST_PORT to change port)
```

Stack: Next.js (App Router), TypeScript, Tailwind CSS, Playwright.
