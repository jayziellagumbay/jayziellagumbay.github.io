# The Work Behind Every Build — Redesign ("Plan → Frame → Finish")

HTML + CSS + vanilla JavaScript. No build step, no dependencies, no external requests (fonts are self-hosted).
Your original project is untouched; this is a separate folder.

## Preview
Because of browser security rules, preview over a local server rather than double-clicking:

    cd construction-va-portfolio-redesign
    python3 -m http.server 8000      # then open http://localhost:8000

(Opening `index.html` directly also works, but the font preloads may log harmless warnings.)

## Publish on GitHub Pages
1. Create a repository and upload the **contents** of this folder (so `index.html` is at the repo root).
2. Settings → Pages → Deploy from a branch → `main` / root → Save.
3. Open the URL GitHub gives you. All paths are relative.

## What to replace
- **Portrait:** in `index.html` replace the `.portrait-slot` element's inner `.portrait-frame` with `<img src="assets/images/your-photo.webp" alt="Your name">` (keep the `.portrait-slot` wrapper; it is 3:4).
- **LinkedIn:** search `replace-this-placeholder` in `index.html` (2 places).
- **Video:** put your MP4 in `assets/videos/` and set `VIDEO_SRC` (and optionally `VIDEO_POSTER`) at the top of `js/main.js`.
- **Documents:** put PDFs or images in `assets/documents/` and set `file: 'assets/documents/name.pdf'` for that item in the `collections` object at the top of `js/main.js`. Items without a file show a clearly marked placeholder. Keep the "Fictional training and portfolio demonstration material" label.
- **Images:** swap files in `assets/images/` (keep the names, or edit `src`/`srcset`).

## How it is built
- `js/drawings.js` — the architectural linework (plan, elevation, framing detail, photo wireframes) as editable path data.
- `js/main.js` — one scroll loop driving: the fixed living drawing and page colour, the pinned hero→Approach scene, the case-study camera, the film frame, scan reveals and parallax; plus the archive and video dialogs.
- `css/styles.css` — design tokens at the top (`:root`); scroll lengths are `--opening-scroll`, `--case-scroll`, `--film-scroll`.

## Accessibility and motion
- `prefers-reduced-motion`: drawings and photo moves switch state instead of gliding; parallax and animations are off.
- Mobile (≤820px): the same pinned story uses a stacked layout and pans the photo to each pin.
- Skip link, keyboard-operable archive (Esc closes, ←/→ move between documents), focus returns to the trigger.

## Copy
All approved wording is unchanged. The Approach copy is the same sentences, split across four labelled beats (Incoming information, Project records, Materials and supplier follow-ups, Coordination) plus the closing line. Fictional-project disclaimers are kept visible.
