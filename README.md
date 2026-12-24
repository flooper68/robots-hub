# Robots Hub

A browser workshop for one robotics kit. Build a robot one part at a time, then run its Python program on a simulated hub.

- **Open it**: <https://robots.flooper.me/app/>
- **Site**: <https://robots.flooper.me>
- **Docs**: <https://robots.flooper.me/docs/>
- **Credits**: <https://robots.flooper.me/credits/>, with the author of every part shape

![The forklift lifting a pallet in the simulator, next to its Python program](src/assets/simulator.png)

There are 19 robots and 50 small mechanisms, put in the order of a [course](https://robots.flooper.me/docs/course/) that starts with one pin and ends with a robot arm. How they move follows from which holes the pins and axles go into. The programs use the real hub's Python modules. You can also open libraries that other people made, or [have an agent make one](https://robots.flooper.me/docs/make-a-library/). You can make your own robots and mechanisms, saved in the browser and exported to a file. A model that works here can still fail on the table: see [the limits](https://robots.flooper.me/docs/limits/).

## Run it

You need [Bun](https://bun.sh/) and Node.js 22.23 or newer.

```bash
bun install
bun run dev       # http://localhost:4321, the app at /app/
bun run check     # types for the site and the app, and the app's tests
bun run build     # both into dist/, then checks internal links
bun run preview   # serves dist/, and the agents' server at /mcp
```

## What is where

- `src/`: the site (Astro). Landing page, docs, credits.
- `app/`: the app (Vite, React 18), with its own dependencies. See [app/README.md](app/README.md).
- `scripts/`: development server, type check, link check. `scripts/landing/` exports the landing page's 3D forklift and records its videos from the app. `scripts/videos/` films the tutorial videos of the course and the docs. [Its README](scripts/videos/README.md) says how.

More in the docs: [project structure](https://robots.flooper.me/docs/structure/), [add a robot](https://robots.flooper.me/docs/add-a-robot/).

## Deployment

`dist/` is static and is served by Cloudflare (`wrangler.jsonc`), with a small Worker for `/mcp`, the libraries agents make there, and the parts of a video that a browser asks for. A push to `main` deploys it when the repository has the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Without them, CI only checks and builds.

## Licence

The code is under the [MIT licence](LICENSE). The part shapes in `app/public/ldraw/` are by the authors of the LDraw library, under Creative Commons licences. Bundled runtimes keep theirs. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

LEGO® is a trademark of the LEGO Group, which does not sponsor, authorise or endorse this project.

Built by [Přemysl Ciompa](https://flooper.me). More at [flooper.me/projects](https://flooper.me/projects/).
