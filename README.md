# Jeevan Baliji, portfolio

Vite and TypeScript, with no framework and no 3D library.

- `npm install`, then `npm run dev` to work on it
- `npm run build` writes the site to `dist/`
- `npm install --prefix demos && npm run demos` rebuilds the runnable projects in `public/demos/` from their GitHub repos

Text lives in `src/data.ts` and `index.html`.

## The light

Every picture of Jeevan is a real photograph. `src/light.ts` puts him in front of a plaster wall and lights them both.

The wall was rendered twice in Blender, once under the sun alone (`wall-sun.webp`) and once under the sky alone (`wall-sky.webp`), with his outline casting the shadow. The page adds the two back together with the sun of the moment, and passes a window and a palm in front of it. It follows the time in Hyderabad, and the slider moves it by hand. After dark a lamp comes on above the name. There is one wall for wide screens, one for phones, one for the last section and one for About, which is painted navy and has only his shadow on it. Each carries on upwards as plain plaster, for tall windows.

## The walk

The career section is four photographs. `frames` in `src/main.ts` says where the head is in each and how tall it is, so every photograph takes over at the size the last one reached, with a clean cut. The photographs are whole; only their colours were matched.

## Loading fast

A still of the wall (`public/me/still-*.webp`) is on screen first and the living light fades in over it. Browsers without WebGL 2 keep the still. After changing the look of the wall, run `tools/stills.mjs` again; its first lines say how.
