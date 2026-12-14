---
name: BuildSquire design
description: Dark, quiet companion that shows the next Age of Empires II build step in an overlay.
colors:
  surface: "#191919"
  panel: "#242424"
  field: "#1d1d1d"
  ink: "#f4f4f4"
  muted: "#b9b9b9"
  rule: "#414141"
  control-border: "#858585"
  accent: "#f3b74c"
  accent-hover: "#ffca6e"
  accent-pressed: "#d9a03a"
  accent-ink: "#1a1408"
  green: "#6fe0a1"
  green-soft: "#20372b"
  warm-panel: "#221d15"
  warm-rule: "#40341f"
  rail: "#1f1f1f"
  frame-fill: "#202020"
  disabled-fill: "#282828"
  disabled-ink: "#999999"
  error: "#ffab9a"
  selection: "#4a3a1e"
typography:
  display:
    fontFamily: "Asul, Georgia, serif"
    fontSize: "clamp(2.75rem, 5.6vw, 5.5rem)"
    fontWeight: 700
    lineHeight: 0.94
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.038em"
  title:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
  label:
    fontFamily: "system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: "1.4"
  numeric:
    fontFamily: "system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "1.25"
    fontFeature: "tnum"
rounded:
  control: "8px"
  card: "14px"
  button: "12px"
  pill: "999px"
  frame: "16px"
  panel: "20px"
  inset: "10px"
spacing:
  gutter: "clamp(1.25rem, 5vw, 4rem)"
  control-y: "9px"
  control-x: "13px"
  section: "24px"
components:
  button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "9px 13px"
    height: "46px"
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.control}"
    padding: "9px 13px"
    height: "46px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-primary-pressed:
    backgroundColor: "{colors.accent-pressed}"
  button-icon:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    size: "32px"
    height: "32px"
  input:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "9px 13px"
    height: "46px"
  card-import:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "21px"
  download-button:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.pill}"
    padding: "14px 19px"
---

# Design System: BuildSquire

<!-- impeccable:design-map -->
Name: BuildSquire design
Colors: primary: accent #f3b74c; secondary: green #6fe0a1; neutral: surface #191919; warm: warm-panel #221d15; error: error #ffab9a; primary: accent-hover #ffca6e; primary: accent-pressed #d9a03a; neutral: panel #242424; neutral: field #1d1d1d (+12 more in the sidecar)
Fonts: Asul (display); system-ui (headline, title, body, label, numeric)
Type sizes: display clamp(2.75rem, 5.6vw, 5.5rem), headline 2.75rem, title 1.375rem, body 16px, label 14px, numeric 13px
Spacing: gutter clamp(1.25rem, 5vw, 4rem), control-y 9px, control-x 13px, section 24px
Radius: control 8px, card 14px, button 12px, pill 999px, frame 16px, panel 20px
North Star: "The Instrument Panel"
Rules:
- The One Gold Rule. `#f3b74c` marks the action that advances the build, the hero accent word, the capability line icons, and homepage links. Do not use it for body text or borders.
- The One Primary Rule. On the homepage, only the hero download button uses the gold fill as a page action. The header Download is a secondary outline pill, and the code links are gold text links. The interactive overlay demo keeps the overlay's gold Next control inside its window.
- The Green Progress Rule. `#6fe0a1` marks position: step counts, progress, and the current session.
- The Numbers Line Up Rule. Every count, step number, and progress value uses tabular figures.
- The No Shadow Rule. The app stays flat; only the homepage match frame carries a shadow.
Don't:
- Don't use gold or mint as decoration. Gold is limited to the rule above; mint marks position only.
- Don't add a third accent hue. Error `#ffab9a` is the only other warm color.
- Don't add a shadow to a control or a card.
- Don't put two gold-filled page actions in one viewport.
- Don't use the pill radius in the app.
- Don't load Asul in the app.
- Don't center the launcher body text.
Do:
- Do keep the surface ladder: `#191919` surface, `#242424` panel, `#1d1d1d` field.
- Do use gold `#f3b74c` for the action that advances the build.
- Do use mint `#6fe0a1` for step counts, progress, and the current session.
- Do set `font-variant-numeric: tabular-nums` on any count or step value.
- Do reuse the shared `:root` tokens, so the launcher, overlay, and homepage stay equal.
- Do check contrast against `#191919` before you add a text color.
Components (16): Buttons, Inputs, Saved Build Rows, Overlay Step, Overlay Navigation, Homepage, Primary Button, Secondary Button, Icon Button, URL Input, Saved Build Row, Error Message, Overlay Step List, Overlay Step Navigation, Download Button, Code Link
Full: .impeccable/design-full.md (read a section when you need its detail)
