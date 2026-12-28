---
title: Make a library with an agent
description: An agent builds robots and mechanisms, checks them, and gives you a link. In a chat app, in your browser, or on your computer.
---

An agent is an AI program that can use tools. A library is a collection of robots and mechanisms with a name. You can make one in the app or have an agent make it, and share it as a link. Robots Hub needs no account.

Without an agent, [make one from your own things](#make-one-from-your-own-things). There are three ways to let an agent build. If you are not sure, take the first: there is nothing to install. The chat app does need an account of its own, and that has an age limit. Claude is for people of 18 and over. ChatGPT is from 13, with a parent's permission. With a child, do this part together, on the adult's account.

| Where | What you need | Where the result is |
|---|---|---|
| [In a chat app](#in-a-chat-app) | Claude, or another chat app that can connect to tools by their address (an MCP server) | A library on this site, with a link |
| [In the page](#in-the-page-webmcp) | A browser that lets an agent use a page's tools (WebMCP). Few do so far | Your own things, in that browser |
| [On your computer](#on-your-computer) | An agent that can run commands, and Node.js | A file on your computer, and a link |

The tools are the same everywhere. With them the agent can:

- copy one of the 50 mechanisms and 61 robots of the app, and change it (a copied robot comes without its scenery, and without gravity and contact; where there is a choice, as with the hopper's legs, it has the first kind)
- find out where a part fits, and put it there
- check what isn't joined, and what is in the same place as something else
- turn a motor and read what moves, how far, and what gets in the way
- write the explanation, the build steps and the programs
- make the link

## In a chat app

An MCP server is an address where an agent finds tools it can use. The one for Robots Hub is:

```
https://robots.flooper.me/mcp
```

**Claude.** Open **Connectors**, press **Add**, then **Add custom connector**. Paste the address, press **Continue**, and check the name. The sign-in method is **No sign-in**. Then press **Add**. In a team, an owner adds it in the organisation's settings. [Claude's help page](https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp) has the details.

**ChatGPT.** In December 2026, OpenAI's help page lists custom MCP servers only for the Business, Enterprise and Edu plans, on the web. A personal account may not have them. Where yours does, open **Plugins**, press the plus, and choose **Add custom MCP server**. [The help page](https://help.openai.com/en/articles/12584461) has the details.

**Claude Code and Codex.** One command:

```bash
claude mcp add --transport http robots-hub https://robots.flooper.me/mcp
```

```bash
codex mcp add robots-hub --url https://robots.flooper.me/mcp
```

Then ask: "Use Robots Hub to make me a library with three pairs of gears, each with a different speed."

[Programs and lessons with an agent](/docs/ask-an-agent/) shows what else to ask for: a program for a robot, or a lesson of your own.

The agent gives you a link early on. It stays the same while the agent works: open it, and press **Check for changes** to see more.

What to know about it:

- The library is kept on this site. Everybody who has the link can see it. Don't put anything private in it.
- There are no accounts. The agent gets a key, and whoever has the key can change or delete the library. Ask the agent for it if you want to go on in another chat.
- A library that nobody opens or changes for 180 days is deleted. You can ask the agent to delete it sooner. People who opened it keep their copy.

## In the page (WebMCP)

With WebMCP a page offers its tools to an agent in the browser. The agent then works on the robots and mechanisms you have in the app, and you see each part appear in the editor. **Undo** takes back what it did, one change at a time. Nothing is sent to this site. The agent itself sees what it reads and builds.

It is a [draft of a web standard](https://webmachinelearning.github.io/webmcp/), and only some browsers have it. In December 2026:

| Browser | How |
|---|---|
| ChatGPT desktop app | In its built-in browser. [OpenAI's help page](https://help.openai.com/en/articles/20001423) says which models and accounts |
| Opera One, GX, Air and Neon | In its own AI chat. [Opera's announcement](https://blogs.opera.com/news/2026/12/opera-is-the-first-browser-company-to-let-its-built-in-ai-work-with-websites-ai-tools-through-webmcp/) shows how |
| Brave | Announced for January 2027 |
| Chrome | For trying out: a setting and an extension, below |
| Safari, Firefox | Not yet |

The [list of browsers](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md) is kept up to date by the people who write the standard.

### Try it

1. Open [the workshop](/app/#/libraries) in one of these browsers. Under **Make one with an agent**, choose **In this page**. It says whether the browser can use the page's tools.
2. Open the browser's agent next to the page. In ChatGPT, **Site tools** in the address bar lists the tools.
3. Ask for something small first: "Use this page's tools to add a motor on a frame, and put a 12-tooth gear on its axle."
4. The editor opens and the parts appear. Then go on: "Add a 36-tooth gear that it drives, and check how far it turns."
5. Press **Try it** to turn the motor yourself.

The agent may ask before it changes or deletes something. If it deletes one of your things, the page shows **Undo** for a moment.

### In Chrome

Chrome has WebMCP behind a setting for now, and needs an extension as the agent:

1. Open `chrome://flags/#enable-webmcp-testing`, choose **Enabled**, and restart Chrome.
2. Install Google's [Model Context Tool Inspector](https://chromewebstore.google.com/detail/model-context-tool-inspec/gbpdfapgefenggkahomfgkhfehlcenpd). It lists the page's tools and can run them one by one. To ask in words, it needs a Gemini API key.
3. Open the workshop, and the extension on top of it.

[Chrome's page about WebMCP](https://developer.chrome.com/docs/ai/webmcp) has more.

## On your computer

You need an agent that can run commands, such as Claude Code or Codex, and [Node.js](https://nodejs.org/) 20.12 or newer. Give it this:

```
Read https://robots.flooper.me/agent/guide.md and make me a library with …
```

[The guide](https://robots.flooper.me/agent/guide.md) tells it about a small tool, one file that it downloads and runs. The tool changes only library files, and it sends nothing anywhere. It is in [the repository](https://github.com/flooper68/robots-hub/tree/main/app/agent) with the rest of the code.

The same file also runs as an MCP server on your own computer. Download [robots-hub.mjs](https://robots.flooper.me/agent/robots-hub.mjs), and put its full path in this command:

```bash
claude mcp add robots-hub -- node /full/path/robots-hub.mjs mcp
```

## Make one from your own things

First make a [plan](/docs/make-a-plan/) or a [mechanism](/docs/make-a-mechanism/). Then press **Make a library** in [Libraries](/app/#/libraries). The button is grey until you have made something. Choose which of your plans and mechanisms go in. **Copy link** gives you a link, **Save file** a file.

## Share it

A library that an agent made on this site has a short link already. For the others there are two ways.

**In a link.** The whole library is in the link itself, after the `#`. Browsers don't send that part to a server, so only the people who have the link can see it. One mechanism takes about 2,000 to 4,000 characters. Chat apps can cut links that are much longer than 8,000, so for more than three or four mechanisms a file is safer.

**As a file.** Put the file in a public GitHub repository, or anywhere else that lets other websites read it, and share its address. People paste it into [Libraries](/app/#/libraries). When you change the file, they get the new version with **Check for changes**.

## Open one

A link shows what is in the library, who says they made it, and where it comes from. It opens when you press **Open library**, and stays in this browser until you remove it.

You can try everything in it, but not change it. **Copy to yours** makes a copy that you can.

Programs in a library were written by somebody else, and nobody here has checked them. They run only when you press Run. They run in the page, so they can read what Robots Hub has saved in your browser. **See the code** on a robot, or **Edit code** on a mechanism, shows what a program does.

## What it can't do

- The agent's tools don't run programs, and they leave out gravity and contact. Try those in the app.
- They can use the parts the editor has, not every part in the sets.
- [The simulator's limits](/docs/limits/) apply here too.
