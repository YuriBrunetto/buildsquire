# BuildSquire design

## Desktop app

The launcher and overlay share one dark gray palette. The palette is independent of the system appearance. The interface uses the system sans-serif. Overlay actions use 16 px type at the default scale, with smaller follow-ups and tabular progress numbers. [Desktop tokens](src/App.css#L1) · [Overlay actions](src/pages/overlay/index.tsx#L174)

| Role | Value | Use |
| --- | --- | --- |
| Surface | `#191919` | Launcher background |
| Panel | `#242424` | Overlay and launcher panels |
| Ink | `#f4f4f4` | Primary text and focus outlines |
| Muted | `#b9b9b9` | Supporting text and progress |
| Primary control | `#dedede` | Primary button background |
| Error | `#ffab9a` | Error text and invalid fields |

The [stacked-window SVG](docs/assets/buildsquire.svg) uses a dark gray tile and light strokes. It serves as the launcher mark, the source for the packaged icons, and the homepage mark and favicon.

## Homepage

The homepage uses warm parchment, brown ink, and bronze controls. [Homepage tokens](docs/styles.css#L9)

| Role | Light value | Use |
| --- | --- | --- |
| Surface | `#f5efe3` | Site background |
| Ink | `#2c241b` | Headings and primary text |
| Muted | `#695b49` | Descriptions, captions, and platform details |
| Accent | `#89501f` | Active controls, links, and focus outlines |
| Website panel | `#eee3d0` | Release status and footer |

Website headings and walkthrough numbers use Asul Bold. Supporting text uses the system sans-serif.

The homepage shows BuildSquire over a real practice match. The narrow view uses a crop around the overlay, while the caption describes the current step in text. The release status is readable and carries no link before distribution. [Homepage markup](docs/index.html) · [Gameplay verification](SPEC.md#4-verify-the-packaged-mvp)
