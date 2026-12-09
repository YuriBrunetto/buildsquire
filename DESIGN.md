# BuildSquire design

BuildSquire uses warm parchment, brown ink, and bronze controls in the launcher and homepage. The desktop app also has a dark palette for the launcher and overlay. [Desktop tokens](src/App.css#L1) · [Homepage tokens](docs/styles.css#L9)

| Role | Light value | Use |
| --- | --- | --- |
| Surface | `#f5efe3` | Launcher and site backgrounds |
| Ink | `#2c241b` | Headings and primary text |
| Muted | `#695b49` | Descriptions, captions, and platform details |
| Accent | `#89501f` | Stacked-window mark, active controls, links, and focus outlines |
| Website panel | `#eee3d0` | Release status and footer |

The stacked-window mark uses an outlined window in front of a second one. The homepage uses the [SVG mark](docs/assets/buildsquire.svg) in the wordmark and as its favicon. Asul Bold is reserved for website headings and walkthrough numbers. Supporting text uses the system sans-serif.

The homepage shows BuildSquire over a real practice match. The narrow view uses a crop around the overlay, while the caption describes the current step in text. The release status is readable and carries no link before distribution. [Homepage markup](docs/index.html) · [Gameplay verification](SPEC.md#4-verify-the-packaged-mvp)
