---
title: Make a library with an agent
description: An agent builds robots and mechanisms, checks them, and gives you a link. In a chat app, in the page with WebMCP, or on your computer.
---

A library is a collection of robots and mechanisms with a name. You can make one in the app or have an agent make it, and share it as a link. Nobody needs an account.

There are three ways to let an agent build:

| Where | What you need | Where the result is |
|---|---|---|
| [In a chat app](#in-a-chat-app) | Claude, or another app that takes an MCP server by its address | A library on this site, with a link |
| [In the page](#in-the-page-webmcp) | A browser with WebMCP and an agent | Your own things, in that browser |
| [On your computer](#on-your-computer) | An agent that can run commands, and Node.js | A file on your computer, and a link |

The tools are the same everywhere. With them the agent can:

- copy one of the 50 mechanisms and 10 robots of the app, and change it
- find out where a part fits, and put it there
- check what isn't joined, and what is in the same place as something else
- turn a motor and read what moves, how far, and what gets in the way
- write the explanation, the build steps and the programs
- make the link

## In a chat app

The address of the MCP server is:

```
https://robots.flooper.me/mcp
```

**Claude.** Open **Connectors**, press **Add**, then **Add custom connector**. Give it a name and paste the address. It needs no sign-in. In a team, an owner adds it in the organization's settings. [Claude's help page](https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp) has the details.

**ChatGPT.** Custom MCP servers depend on the plan. Where yours has them, open **Settings**, then **Plugins**, press the plus, and choose **Add custom MCP server**. [OpenAI's help page](https://help.openai.com/en/articles/12584461) says which plans.

**Claude Code and Codex.** One command:

```bash
claude mcp add --transport http robots-hub https://robots.flooper.me/mcp
```

```bash
codex mcp add robots-hub --url https://robots.flooper.me/mcp
```

Then ask: "Use Robots Hub to make me a library with three gear trains with different ratios."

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

The same file also runs as an MCP server on your own computer:

```bash
claude mcp add robots-hub -- node /full/path/robots-hub.mjs mcp
```

## Make one from your own things

Press **Make a library** in [Libraries](/app/#/libraries), and choose which of your plans and mechanisms go in. **Copy link** gives you a link, **Save file** a file.

## Share it

A library that an agent made on this site has a short link already. For the others there are two ways.

**In a link.** The whole library is in the link itself, after the `#`. Browsers don't send that part to a server, so only the people who have the link can see it. One mechanism takes about a thousand characters. Chat apps can cut links that are much longer than 8,000.

**As a file.** Put the file in a public GitHub repository, or anywhere else that lets other websites read it, and share its address. People paste it into [Libraries](/app/#/libraries). When you change the file, they get the new version with **Check for changes**.

## Open one

A link shows what is in the library, who says they made it, and where it comes from. It opens when you press **Open library**, and stays in this browser until you remove it.

You can try everything in it, but not change it. **Copy to yours** makes a copy that you can.

Programs in a library were written by somebody else, and nobody here has checked them. They run only when you press Run. They run in the page, so they can read what Robots Hub has saved in your browser. **Edit code** shows what a program does.

## What it can't do

- The agent's tools don't run programs, and they leave out gravity and contact. Try those in the app.
- They can use the parts the editor has, not every part in the sets.
- [The simulator's limits](/docs/limits/) apply here too.
