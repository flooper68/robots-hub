---
title: Make a library with an agent
description: An agent on your computer builds robots and mechanisms, checks them, and gives you a link that opens them in the workshop.
---

A library is a collection of robots and mechanisms with a name. It is one file. You can make it in the app or have an agent make it, and share it as a link. It needs no server and no account.

## Ask an agent

You need an agent that can run commands on your computer, such as Claude Code or Codex, and [Node.js](https://nodejs.org/) 20.12 or newer. Give it this:

```
Read https://robots.flooper.me/agent/guide.md and make me a library with …
```

Say what should be in it: "three gear trains with different ratios", or "a linkage that lifts and tips a bucket".

[The guide](https://robots.flooper.me/agent/guide.md) tells it about a small tool, one file that it downloads and runs on your computer. With it the agent can:

- copy one of the 37 mechanisms and 4 robots of the app, and change it
- find out where a part fits, and put it there
- check what isn't joined, and what is in the same place as something else
- turn a motor and read what moves, how far, and what gets in the way
- write the explanation, the build steps and the programs
- make the link

The tool changes only library files, and it sends nothing anywhere. It is in [the repository](https://github.com/flooper68/robots-hub/tree/main/app/agent) with the rest of the code.

### As an MCP server

The same file can run as an MCP server on your own computer, if you use it often:

```bash
claude mcp add robots-hub -- node /full/path/robots-hub.mjs mcp
```

## Make one from your own things

Press **Make a library** in [Libraries](/app/#/libraries), and choose which of your plans and mechanisms go in. **Copy link** gives you a link, **Save file** a file.

## Share it

**In a link.** The whole library is in the link itself, after the `#`. Browsers don't send that part to a server, so only the people who have the link can see it. One mechanism takes about a thousand characters. Chat apps can cut links that are much longer than 8,000.

**As a file.** Put the file in a public GitHub repository, or anywhere else that lets other websites read it, and share its address. People paste it into [Libraries](/app/#/libraries). When you change the file, they get the new version with **Check for changes**.

## Open one

A link shows what is in the library, who says they made it, and where it comes from. It opens when you press **Open library**, and stays in this browser until you remove it.

You can try everything in it, but not change it. **Copy to yours** makes a copy that you can.

Programs in a library were written by somebody else, and nobody here has checked them. They run only when you press Run. They run in the page, so they can read what Robots Hub has saved in your browser. **Edit code** shows what a program does.

## What it can't do

- The agent's tool doesn't run programs, and it leaves out gravity and contact. Try those in the app.
- It can use the parts the editor has, not every part in the sets.
- [The simulator's limits](/docs/limits/) apply here too.
