# namrata.os

Personal resume site for Namrata Gupta. The career story is told as a boot sequence:
four "releases" (v1.0 → v4.0), animated impact metrics, three case-study deep-dives,
and an interactive terminal.

Plain HTML/CSS/JS, so there's no build step and no dependencies.

```
index.html                     content: story, chapters, case studies, quick view
styles.css                     all styling (colors per version are CSS variables at the top)
main.js                        boot sequence, scroll reveals, counters, funnel, modals, terminal
audio.js                       original generative soundtrack + sound effects (Web Audio API, no audio files)
assets/Namrata_Gupta_Resume.pdf  the downloadable résumé (optional: download buttons appear only when this file exists)
.nojekyll                      tells GitHub Pages to serve files as-is
```

## Deploy to GitHub Pages

1. Create a repository on GitHub named **`<your-username>.github.io`**.
   With that name, the site will be at `https://<your-username>.github.io`.
2. Push these files to it:
   ```
   git init
   git add .
   git commit -m "Launch namrata.os"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-username>.github.io.git
   git push -u origin main
   ```
3. On GitHub, go to **Settings → Pages → Build and deployment**, then set
   Source = *Deploy from a branch*, Branch = `main`, folder `/ (root)`, and save.
4. Wait about a minute, then open `https://<your-username>.github.io`.

To use a custom domain (e.g. `namrata.dev`), add it under Settings → Pages → Custom domain,
and point the domain's DNS at GitHub Pages.

## Editing

- **Text:** everything lives in `index.html`. Each chapter is a `<section id="v1">` … `<section id="v4">`.
- **Animated numbers:** `<div class="num" data-count="90" data-prefix="−" data-suffix="%">`.
- **Terminal commands:** the `commands` object in `main.js`.
- **Boot log lines:** the `bootLines` array in `main.js`. The boot plays once per browser tab session.
  Visitors can skip it with the button or with Esc, Enter or Space, and it's skipped automatically
  when the visitor's system asks for reduced motion.

## Sound

Sound is **off by default**. Visitors turn it on with the "Sound" button in the top bar,
the "best experienced with sound" link in the hero, or the terminal commands
`sound on|off`, `music on|off`, `sfx on|off` and `mute`. The choice is remembered.

- **Music:** an original ambient score in A minor (Am9 → Fmaj7 → Cmaj7 → G6), generated live,
  with a randomized arpeggio, so it never loops exactly the same way.
- **Effects:** keystroke clicks, enter/error tones, boot beeps, a chord when boot completes,
  a chime per chapter (pitch rises with each version), and whooshes for case studies.
- Tweak the chords, scale and volumes at the top of the MUSIC and SOUND EFFECTS sections in `audio.js`.

## Preview locally

```
npx serve .
```
