# Hassaan Zafar, in one shot

A portfolio filmed as one continuous 3D camera move. It starts on a pair of clear glasses, flies through the lens, and passes a gyroscope of strengths, a Ludo board, a machine learning landscape, a chess game, a flappy bird, a neon hockey table, a particle heart and a field of columns before the particles settle into a portrait and hold still.

## Run it

Needs [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
npm run build
```

The site times the visitor's screen and adjusts sharpness to stay above 90 frames a second on 100 Hz and faster screens. Add `?quality=1` to the address to hold one level while testing (0 is the sharpest).

## Where things live

- `src/content.js`: name, about text, strengths, links, tools and goals
- `src/film.js`: scene lengths, camera path and colours
- `src/world/`: the 3D scenes and particle shapes
- `src/App.jsx` and `src/ui/`: text, buttons and navigation

Built with React, Vite, Three.js, React Three Fiber, Drei, GSAP ScrollTrigger, Framer Motion, Lenis and Tailwind CSS.
