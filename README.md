# Jeevan Baliji, portfolio

Vite, TypeScript and three.js. The 3D character is sculpted in code and painted from the original render.

- `npm install`, then `npm run dev` to work on it
- `npm run build` writes the site to `dist/`
- `npm run sculpt` rebuilds the character mesh in `public/models/`
- `npm install --prefix demos && npm run demos` rebuilds the runnable projects in `public/demos/` from their GitHub repos

Text lives in `src/data.ts` and `index.html`. `lab.html` is a development turntable and is not part of the build.

## Loading fast

The page paints a still of the desk (`public/still`) straight away, then `src/world.ts` loads the live scene behind it and fades it in. After changing the look of the hero, take the stills again, or the fade will show a jump. After changing the reflections, open `tools/bake.html` on the dev server and save the result as `public/models/env.mz`. Give a new material its own shader options only when it needs them: every extra shader makes a first visit slower.
