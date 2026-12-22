# Third-party notices

The MIT licence in [LICENSE](LICENSE) covers the code written for this project. It does not cover the files below, which keep their own licences.

## Part shapes: `app/public/ldraw/`

From the [LDraw parts library](https://library.ldraw.org/). Each file is by the author named in its `0 Author:` line and licensed as its `0 !LICENSE` line says: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and for some files also [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).

Changes: the files were extracted from the library, and each part was packed with its sub-files into one `.mpd` file. `s/12787s02.dat`, an embossed logo, was flattened and its edge lines removed. Its header says so.

The site's 3D forklift (`public/landing/forklift.glb`) and its videos and pictures (`public/landing/`, `src/assets/`) are made from the same shapes, under the same licences. For the `.glb`, meshes were simplified and compressed.

Every part with its author and licence is listed at <https://robots.flooper.me/credits/>.

## Python wheels: `app/vendor/pyodide/`

- Jedi: MIT. It contains typeshed (Apache-2.0, parts MIT) and django-stubs (MIT).
- parso: MIT, with some files under the PSF licence.

Their licence files are inside the wheels, and copied in `app/licences/`.

## Bundled runtimes and packages

Installed from npm and shipped with the built app, not stored in this repository:

- Pyodide: its npm package says Apache-2.0, its [source repository](https://github.com/pyodide/pyodide) is under MPL-2.0. It contains CPython and its standard library (PSF licence).
- Rapier: Apache-2.0.
- three.js, React, React Three Fiber, drei, Monaco Editor and the smaller packages they use: MIT. Monaco has further notices of its own.
- Hanken Grotesk and JetBrains Mono, the site's typefaces: SIL Open Font License 1.1.

The app's build writes the full texts to `licences.txt`, served at <https://robots.flooper.me/app/licences.txt>. The fonts' texts are in their npm packages.

## Set contents: `app/docs/set-inventory.json`

Compiled from [Rebrickable](https://rebrickable.com/downloads/) data and compared with [Brickset](https://brickset.com/).

## Trademarks

LEGO® is a trademark of the LEGO Group, which does not sponsor, authorise or endorse this project. SPIKE and Technic are also trademarks of the LEGO Group.
