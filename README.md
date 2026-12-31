# Dra. Iria Busto: health education website

Static site built with [Astro](https://astro.build), edited through [Decap CMS](https://decapcms.org) at `/admin`.
The site itself is in Spanish. Design rationale: `docs/brand.md`. Editing guide for the owner (Spanish): `docs/guia-de-edicion.md`.

## Run it

Needs Node 22.12 or later.

```bash
npm install
```

```bash
npm run dev
```

The site opens at `http://localhost:4321`. To use the editor locally, also run this in a second terminal, then open `http://localhost:4321/admin/index.html`:

```bash
npm run cms
```

## Publish it (Netlify)

1. Keep this folder in a GitHub repository.
2. `public/admin/config.yml` already names the repository. Update it if the repository moves.
3. In Netlify, import the repository. `netlify.toml` already holds the build settings.
4. For editor login, create a GitHub OAuth app with callback `https://api.netlify.com/auth/done`, and add its ID and secret in Netlify under the project's access settings (OAuth). The owner needs a GitHub account with write access to the repository.
5. Connect the domain and point `drairiabusto.es` to Netlify. The address is already set in `astro.config.mjs`.

Every save in the editor is a commit, so all changes can be undone. Netlify rebuilds the site after each one.

## Before going public

Missing facts appear on the site highlighted as "Pendiente". List them all:

```bash
grep -rn "Pendiente" src/content
```

- [ ] Dra. Busto approves the business page (text transcribed from a small screenshot) and adds workshop lengths
- [ ] Tax ID (NIF), message retention period, and hosting and email providers added to the legal pages
- [ ] The six articles, the dictionary and the evidence levels reviewed by her, with "Pendiente de revisión de la doctora" turned off
- [ ] Up to three Instagram posts chosen in the editor
- [ ] Legal pages reviewed by a data protection specialist, and the review notice at the top removed
- [ ] Contact form turned on only after the privacy policy is complete
- [ ] "Visible en buscadores" turned on. Until then the whole site asks search engines not to index it.

## Where things live

| What | Where |
| --- | --- |
| Articles, categories, dictionary, pages | `src/content/` |
| Home page, contact, social and general settings | `src/content/ajustes/` |
| Uploaded images | `src/assets/media/` |
| Colours, type, layout | `src/styles/global.css` |
| 3D scene (Blender, scripted) | `escultura/escultura.py` |
| Live 3D engine and interaction (three.js) | `src/scripts/motor3d.ts`, `src/scripts/escena.ts` |
| 3D models and backdrops | `public/modelos/` |

## Re-rendering the 3D scene

Needs Python 3.13 with `bpy`, `numpy`. Example:

```bash
python escultura/escultura.py --shot hero --out hero.png --w 1920 --h 1080 --samples 40
```

Shots: `hero`, `retrato` (mobile), `macro1–4`, `hematies`, `fibras`, `colageno`, `uvas`, `perlas`, `dialogo`, `equipo`.

Each live piece needs three files that share the same camera, defined both in `SHOTS` (Python) and `TOMAS` (`motor3d.ts`):

1. The still image, as above. It shows while the 3D loads, and stays if there is no WebGL.
2. The backdrop: add `--placa`, save as `public/modelos/fondo-<shot>.webp`.
3. The model: `--glb 1 --out <shot>.glb`, then compress it into `public/modelos/`:

```bash
npx @gltf-transform/cli optimize hero.glb public/modelos/hero.glb --compress meshopt --join false --flatten false --instance false --palette false --simplify false
```

Use `--instance true` for every shot except `hero`, whose layers must stay separate.
