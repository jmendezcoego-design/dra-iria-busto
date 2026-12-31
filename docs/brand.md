# Brand and design notes

Based on a screen recording of @drairiabusto (30 December 2026): profile, highlights and several posts. Colours were sampled from compressed video, so they are close matches, not official values.

## What her profile already has

- **Line:** *Medicina que se entiende*. It is the site's headline.
- **Positioning:** médica, enfermera y dietista-nutricionista. Family health, without myths.
- **Voice:** warm, uses "tú", opens with a question, no guilt or alarm. "Precaución sí, miedo no."
- **Subjects:** blood tests, menopause, nutrition and glucose, strength, hormones, child safety.
- **Look:** navy, ice blue and gold, a classic serif with the key phrase in gold italics, an IB monogram.
- **Own devices:** the "Diccionario médico → español", and evidence sorted into *Demostrado*, *Se asocia* and *En estudio*. Both are features of the site.

## Colour

Variables at the top of `src/styles/global.css`.

| Name | Value | Use |
| --- | --- | --- |
| Fondo | `#F3F7FC` | Page background |
| Hielo | `#E1EBF6` | Quiet surfaces, footer |
| Oro | `#C6A566` | Details, sculpture |
| Oro texto | `#7D5B22` | Gold that is dark enough to read |
| Marino | `#0E1F3D` | Buttons, accents |
| Noche | `#0B1A35` | The one dark section |

## Type

**Cormorant Garamond** for headlines and **Inter** for text, the closest matches to her posts. Both are open source and served from the site itself.

## The sculpture

Five nested glass membranes with gold rims, cut open to reveal a navy core, on a plinth. Understanding something means opening it layer by layer. It suggests cells and tissue without depicting an organ.

It is live 3D. Visitors turn it by dragging, by touch or with the arrow keys, and scrolling the home page opens it layer by layer. It makes one small turn on loading to show that it moves, then stays still. Visitors who ask for reduced motion get no automatic or scroll movement, but can still turn it. Without WebGL, or with data saving on, a path-traced still from the same Blender scene takes its place.

Article pieces can be turned too. They use the same glass and gold, and each explains its subject: blood cells carrying iron, a muscle releasing messengers, collagen fibres hooked together, a grape cut lengthwise.

## Logo

Her original artwork, dark version with a transparent background (`src/assets/marca/`). It is for light backgrounds only: on navy the dark letters disappear, so use her light version there. The header places the monogram beside the name; the footer shows the complete logo. Only the browser icon is a simplified redraw.

## Portrait

Framed in an arch with a gold line, as in her Instagram posts.
