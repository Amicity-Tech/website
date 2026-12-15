# Amicity Tech – website

Teaser landing page, served with GitHub Pages from the root of `main`.

- `index.html` – page, styles, the box's display and the scroll chapters (text for screen readers)
- `app.js` – intro hand-over, the 3D house and box (three.js from jsDelivr), the display texts in English and German
- `content.enc.js` – the protected display texts (use cases, chapters), encrypted with the access code; edit them with `tools/content.mjs` (decrypt, edit the JSON, encrypt, never commit the JSON)
- `anim.js` – the intro animation, taken from the design canvas (artboard P1ProduktBox)

No build step: edit the files, push to `main`, the page updates within a minute or two.
