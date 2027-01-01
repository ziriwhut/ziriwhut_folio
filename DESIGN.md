# Design Rules

This template is a minimalist acting portfolio. Every visual decision below is
deliberate and should survive future phases.

## Layout and spacing

- Whitespace is structural: sections are separated by large vertical rhythm
  (`py-16` and up), never by heavier decoration.
- Content is left-aligned on a single reading column; supporting detail sits in
  smaller metadata columns, not competing card grids.
- Section rhythm is varied: a profile block, a credits list, album spreads, and
  a contact block must not collapse into identical repeated modules.

## Color and surface

- Six semantic tokens drive everything: `--bg`, `--surface`, `--text`,
  `--muted`, `--accent`, `--border`, plus `--radius` for corner scale.
- Elevation is expressed with `--surface` and 1px hairline borders
  (`border-line`), never box shadows, glows, or gradients.
- `--accent` is reserved for active tab indicators, primary CTAs, and small
  badges. It never colors body text, large fills, or decorative shapes.

## Typography

- Inter (`--font-sans`) carries Latin body and UI text; IBM Plex Sans Thai
  (`--font-thai`) carries Thai copy so both scripts share one editorial voice.
- Hierarchy comes from size and weight steps only. No letter-spaced all-caps
  shouting beyond small section labels.

## Components

- Buttons: solid accent fill for the one primary action per view; 1px border
  outline for everything else. Corners follow `--radius`.
- Media sits in hairline-bordered frames with captions in `--muted`.
- Feedback states (hover, focus-visible) change color or border only; no
  scale, bounce, or float animations. Motion is limited to color transitions.
