import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{
    name: 'styles-in-page', enforce: 'post', // the styles travel inside the page, so the first paint waits for nothing else
    generateBundle(_, out) {
      const page = out['index.html'], css = Object.values(out).find((f) => f.fileName.endsWith('.css'));
      if (page?.type !== 'asset' || css?.type !== 'asset') throw new Error('nothing to inline');
      const fonts = Object.keys(out).filter((f) => /plus-jakarta-sans-latin-wght-normal.*woff2$/.test(f)).map((f) => `<link rel="preload" href="/${f}" as="font" type="font/woff2" crossorigin>`).join('');
      const text = String(page.source), tag = /<link rel="stylesheet"[^>]*>/; if (!tag.test(text)) throw new Error('no stylesheet link');
      page.source = text.replace(tag, () => `${fonts}<style>${String(css.source)}</style>`);
    },
  }],
});
