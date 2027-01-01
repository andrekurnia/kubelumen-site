# KubeLumen website

Plain HTML, CSS and JavaScript. There is nothing to install and no build step.

## Run it on your computer

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Then open http://localhost:4173. Press Ctrl+C to stop.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Home page |
| `features.html` | All features as questions, with a filter for each role |
| `beacon.html`, `dawn.html`, `vigil.html`, `spectrum.html`, `changes.html`, `report.html`, `move.html` | One page for each feature |
| `story.html` | One bad release in eight steps. Use the arrow keys and Full screen to present it |
| `download.html` | Installers and first steps |
| `security.html` | What the app does with keys and data |
| `404.html` | Page not found |
| `config.js` | Version, GitHub address and download links |
| `css/site.css` | All styles; colours are at the top |
| `js/lumi.js` | Lumi, the 3D character. The commands are at the top of the file |
| `assets/lumi/` | Still pictures of Lumi for computers without 3D |
| `js/light.js` | The 3D spotlight from Lumi's eyes in the closing section |
| `js/beam.js` | The lamp on the home page |
| `js/tour.js` | The live tour: a small working copy of the app with sample data |
| `js/features.js` | The interactive parts of the feature pages and the story |
| `js/site.js` | Menu, feature list, Lumi's replies and the safety demo |
| `assets/` | Logo, fonts and app screenshots from the KubeLumen repository |

The header and footer are repeated in all thirteen pages, and the row of feature links in the seven feature pages. If you change one, change the others.

## Before you publish

1. Fill in `config.js`. Empty download links show "Not published yet", and GitHub links stay hidden.
2. The site address is `https://kubelumen.andrekurnia.com`. If it changes, update `CNAME` and the `canonical` and `og:` lines in the HTML files.
   When the KubeLumen repository becomes public, remove "not public yet" from `download.html` and `security.html`.
3. Update the beta status lists in `index.html`, the labels in `features.html` and the feature pages, and the limits in `security.html`.
4. Set your host to use `404.html` for missing pages. That page expects the site at the root of the domain.
5. Do not upload `serve.ps1`. It is only for local use.

## Updating screenshots

Images come from `docs/screenshots/` in the KubeLumen repository and use sample data. Keep the same file names in `assets/img/`, and update `width` and `height` in the HTML if the size changes.

When you replace a picture or change a CSS or JavaScript file, raise the number after `?v=` where the HTML loads it. Without that, visitors can see the old file for a few hours.
