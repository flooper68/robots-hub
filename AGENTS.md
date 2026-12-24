# Robots Hub: rules for agents

How a change is made, checked, reviewed and merged is in [docs/process.md](docs/process.md). Read it before you change anything. `CLAUDE.md` is a link to this file.

Read `app/MODELS.md` before making a robot or a mechanism, and `scripts/videos/README.md` before making a video.

## Adding a robot

- **One robot, one pull request, one deployment.** When the robot needs something the simulator can't do yet, add it in the same pull request, with a test and a line in the docs.
- **Every robot and every mechanism has a short clip without sound** that shows what it can do. It isn't finished without one. `app/MODELS.md` says what a clip shows and where it goes.
- **A reviewer who didn't make the clip gives it at least 9 out of 10.** Below that, change it and film it again.
- **Merge and deploy only after Přemysl has said yes** to that robot. Without the Cloudflare secrets in GitHub, a merge doesn't deploy: run `bun run build` and `bun run deploy` on `main`, then look at the live page.
- Take ideas from other people's models, and design our own. No copied steps, pictures, programs or names.

## Commits

Never credit an AI agent as author or co-author: no `Co-Authored-By` lines and no "Generated with" lines in commits, pull requests or code. The person who asked for the work is the author.

## Brain

Plans are in the owner's private wiki, [Brain](https://brain.flooper.me), project `personal`: the notes whose name contains `robots-hub`. Read the plan before you add a robot; if you cannot reach Brain, say so. Publish changes to its pages directly, and leave a draft only when the owner asks for one. Read the current revision first and save with its revision ID. Publishing there makes nothing public: a public link, a message or a deployment still needs the owner's yes.
