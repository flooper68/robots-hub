import { useEffect, useRef, useState } from "react";
import { copyOf, RobotThumb } from "../components/PlanList";
import { MechanismThumb, myName } from "../components/MechanismList";
import { toast } from "../components/Toasts";
import { Dot, Icon, Seg } from "../components/ui";
import { CAT_COLOR } from "../library/mechanisms";
import { fileName, MAX_BYTES, newLibrary, PlanFileError, writeLibrary } from "../plans/file";
import { fetchLibrary, findLibrary, hostOf, keepLibrary, libraryById, linkOf, removeLibrary, useLibraries, type Found, type Library } from "../plans/libraries";
import { LONG_LINK, openHash, openLink, pack, readSource } from "../plans/link";
import { LIMITS, type Plan } from "../plans/plan";
import { projectOf, usePlans, withCode } from "../plans/store";
import { useSiteTools } from "../sitetools";
import { useStore } from "../state";

const GUIDE = "https://robots.flooper.me/agent/guide.md";
const PROMPT = `Read ${GUIDE} and make me a library with `;
const SERVER = "https://robots.flooper.me/mcp";
const says = (e: unknown) => (e instanceof PlanFileError ? e.message : "This library can't be read.");
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** "2 robots, 5 mechanisms" */
function contents(plans: Plan[]) {
  const m = plans.filter(p => p.mech).length, r = plans.length - m;
  return [r && count(r, "robot"), m && count(m, "mechanism")].filter(Boolean).join(", ");
}
const here = () => location.origin + location.pathname;
async function copyText(text: string, done: string) {
  try { await navigator.clipboard.writeText(text); toast(done); } catch { toast("This browser didn't let the page copy it.", { bad: true }); }
}
function save(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" })), a = document.createElement("a");
  a.href = url; a.download = fileName(name).replace(".robot-plan", ".library"); a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  toast(`Saved as ${a.download}.`);
}

const Copy = ({ text, show = text, done }: { text: string; show?: string; done: string }) => (
  <div className="promptbox"><code>{show}</code><button className="btn" onClick={() => void copyText(text, done)}><Icon name="copy" size={13} />Copy</button></div>
);
type Way = "address" | "page" | "computer";
/** Three ways to let an agent build: the site's MCP server, the open page's own tools (WebMCP), and the tool for one computer. */
function WithAgent() {
  const [way, setWay] = useStore<Way>("agent:way", "address"), tools = useSiteTools();
  return (
    <>
      <p className="body">An agent can build robots and mechanisms for you, check them, and turn the motors to see that they work.</p>
      <Seg label="Way to connect" value={way} onChange={setWay} options={[["address", "In a chat app"], ["page", "In this page"], ["computer", "On your computer"]]} />
      {way === "address" && <>
        <ol className="ways">
          <li>Copy the address of Robots Hub's MCP server.<Copy text={SERVER} done="Address copied." /></li>
          <li>In Claude, open <b>Connectors</b>, press <b>Add</b>, then <b>Add custom connector</b>, paste it, and press <b>Continue</b>. The sign-in method is <b>No sign-in</b>. Other apps that take an MCP server by its address work too.</li>
          <li>Ask for something.<Copy text="Use Robots Hub to make me a library with " show="Use Robots Hub to make me a library with …" done="Copied. Paste it and say what you want." /></li>
        </ol>
        <p className="muted small">The agent gives you a link. The library is kept on this site, and deleted when nobody opens it for 180 days. <a href="/docs/make-a-library/#in-a-chat-app">More about this</a></p>
      </>}
      {way === "page" && <>
        <p className={`sitetools${tools ? " on" : ""}`} role="status"><Dot color={tools ? "#12866F" : "#C4C7CC"} />{tools ? `This browser can use the page's tools. ${tools} are ready.` : "This browser doesn't offer a page's tools to an agent."}</p>
        <ol className="ways">
          <li>{tools ? "Open the agent that belongs to this browser." : <>Open this page in the built-in browser of the <b>ChatGPT desktop app</b>, or in <b>Opera</b>, which has its own AI.</>}</li>
          <li>Ask for something.<Copy text="Use this page's tools to make me a mechanism that lifts and tips a bucket." done="Copied. Paste it to the agent." /></li>
          <li>Watch it in the editor. <b>Undo</b> takes back what the agent did, one change at a time.</li>
        </ol>
        <p className="muted small">This is WebMCP. It is new, and few browsers have it. What the agent makes is saved in this browser, like your own. <a href="/docs/make-a-library/#in-the-page-webmcp">Which browsers, and how to turn it on in Chrome</a></p>
      </>}
      {way === "computer" && <>
        <ol className="ways">
          <li>Give this to an agent that can run commands, such as Claude Code or Codex, and say what you want.<Copy text={PROMPT} show={`${PROMPT}…`} done="Copied. Paste it and say what you want." /></li>
          <li>It asks to download one file, which needs Node.js, and gives you a link at the end.</li>
        </ol>
        <p className="muted small">Nothing is uploaded: the whole library is in the link. <a href="/docs/make-a-library/#on-your-computer">More about this</a></p>
      </>}
    </>
  );
}

/** The libraries opened in this browser, and how to open or make one. */
export function Libraries() {
  const libraries = useLibraries(), own = usePlans().filter(p => p.parts.length);
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<Found | null>(null);
  function open(e: React.FormEvent) {
    e.preventDefault();
    try { location.hash = openHash(readSource(address)); } catch (x) { setError(says(x)); }
  }
  async function read(f?: File) {
    if (!f) return;
    try {
      if (f.size > MAX_BYTES) throw new PlanFileError("The file is too big to be a library.");
      setError(null); setFile(findLibrary(await f.text(), null));
    } catch (x) { setError(`${f.name}: ${says(x)}`); }
  }
  if (file) return <Ask found={file} onCancel={() => setFile(null)} />;
  return (
    <>
      <header className="header">
        <span className="title">Libraries</span>
        <span className="sub">Robots and mechanisms other people made</span>
        <div className="right"><button className="btn primary" disabled={!own.length} title={own.length ? undefined : "Make a robot or a mechanism first"} onClick={() => setMaking(true)}><Icon name="plus" size={13} width={2.2} />Make a library</button></div>
      </header>
      {making && <MakeLibrary plans={own} onClose={() => setMaking(false)} />}
      <div className="content"><div className="pane libpage">
        {error && <div className="callout err importerr" role="alert"><span>{error}</span><button className="linkbtn" onClick={() => setError(null)}>Dismiss</button></div>}
        {libraries.length > 0 && (
          <section aria-label="Opened libraries" className="liblist">
            {libraries.map(l => (
              <a key={l.id} className="librow" href={`#/library/${l.id}`}>
                <span className="libpics">{l.plans.slice(0, 3).map(p => <span key={p.id} className="img"><Picture plan={p} /></span>)}</span>
                <span style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
                  <b style={{ fontWeight: 600 }}>{l.name}</b>
                  {l.about && <span className="clip2" style={{ color: "var(--text-2)" }}>{l.about}</span>}
                  <span className="muted" style={{ fontSize: 12 }}>{[l.by && `by ${l.by}`, contents(l.plans), `from ${hostOf(l.source)}`].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="muted">→</span>
              </a>
            ))}
          </section>
        )}
        <section className="libbox">
          <h2 className="h2">Open a library</h2>
          <p className="body">Paste its link, or the address of its file. A file on GitHub works as it is.</p>
          <form onSubmit={open} style={{ display: "flex", gap: 8 }}>
            <input className="input" value={address} onChange={e => { setAddress(e.target.value); setError(null); }} placeholder="https://github.com/…/library.json" aria-label="Link or address of a library" spellCheck={false} />
            <button className="btn primary tool" disabled={!address.trim()}>Open</button>
            <button type="button" className="btn tool" onClick={() => input.current?.click()}><Icon name="import" size={13} />From a file</button>
          </form>
          <input ref={input} type="file" accept=".json,application/json" hidden aria-label="Library file" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void read(f); }} />
        </section>
        <section className="libbox">
          <h2 className="h2">Make one with an agent</h2>
          <WithAgent />
        </section>
      </div></div>
    </>
  );
}

const Picture = ({ plan }: { plan: Plan }) => (plan.mech ? <MechanismThumb plan={plan} /> : <RobotThumb robot={projectOf(plan)} />);

/** #/open/…: gets a library and says what it is. It isn't kept until the person says so. */
export function OpenLibrary({ from }: { from: string }) {
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [again, setAgain] = useState(0);
  useEffect(() => {
    let alive = true;
    setFound(null); setError(null);
    (async () => fetchLibrary(readSource(from)))().then(f => alive && setFound(f), e => alive && setError(says(e)));
    return () => { alive = false; };
  }, [from, again]);
  if (found) return <Ask found={found} onCancel={() => { location.hash = "#/libraries"; }} />;
  return (
    <>
      <header className="header"><span className="title">Open a library</span></header>
      <div className="content"><div className="pane">
        {error
          ? <div className="empty" role="alert"><b>This library didn't open</b><span>{error}</span><span style={{ display: "flex", gap: 8 }}><button className="btn" onClick={() => setAgain(n => n + 1)}>Try again</button><a className="btn" href="#/libraries">Libraries</a></span></div>
          : <div className="empty" role="status"><span>Getting the library…</span></div>}
      </div></div>
    </>
  );
}

/** What is in a library, who says they made it, and the question whether to open it. */
function Ask({ found, onCancel }: { found: Found; onCancel: () => void }) {
  const { info, plans, source } = found, old = libraryById(found.key);
  const same = old?.text === found.text;
  function open() {
    if (!same) { const { saved } = keepLibrary(found); if (!saved) toast("This browser didn't save the library. It will be gone when you close the tab.", { bad: true }); }
    location.hash = `#/library/${found.key}`;
  }
  return (
    <>
      <header className="header"><nav className="crumbs" aria-label="Breadcrumb"><a href="#/libraries" className="muted" onClick={onCancel}>Libraries</a><span className="sep">/</span><span style={{ fontWeight: 500 }}>Open a library</span></nav></header>
      <div className="content"><div className="pane"><div className="askbox">
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <h1 className="h1p">{info.name}</h1>
          {info.about && <p className="body">{info.about}</p>}
          <span className="muted" style={{ fontSize: 12 }}>{[info.by && `by ${info.by}`, contents(plans), `from ${hostOf(source)}`].filter(Boolean).join(" · ")}</span>
        </div>
        <ul className="asklist">{plans.map(p => <li key={p.id}><b>{p.name}</b><span>{p.blurb}</span></li>)}</ul>
        <div className="callout"><span className="clbl">Before you run its programs</span><span className="tx">Someone else wrote them, and nobody here has checked them. They only run when you press Run, in this page, where they can read what Robots Hub has saved in this browser. <b>See the code</b> or <b>Edit code</b> shows what a program does.</span></div>
        {old && !same && <p className="body">You have an earlier version of this library. This one takes its place.</p>}
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn primary tool" onClick={open}>{same ? "Go to the library" : old ? "Open the new version" : "Open library"}</button>
          <button className="btn tool" onClick={onCancel}>Cancel</button>
        </div>
      </div></div></div>
    </>
  );
}

/** An opened library: everything in it, to try, build or copy. */
export function LibraryPage({ id }: { id: string }) {
  const l = useLibraries().find(x => x.id === id);
  if (!l) return <><header className="header"><span className="title">Libraries</span></header><div className="empty"><b>This library isn't in this browser</b><span><a href="#/libraries" style={{ color: "var(--blue)" }}>Open it again</a> from its link.</span></div></>;
  return <Shown l={l} />;
}
function Shown({ l }: { l: Library }) {
  const [busy, setBusy] = useState(false);
  const link = linkOf(l, here());
  async function refresh() {
    setBusy(true);
    try {
      const f = await fetchLibrary(l.source!);
      if (f.text === l.text) toast("You have the latest version."); else location.hash = openHash(l.source!);
    } catch (e) { toast(says(e), { bad: true }); }
    setBusy(false);
  }
  function remove() { const undo = removeLibrary(l.id); toast(`Removed “${l.name}”.`, { undo }); location.hash = "#/libraries"; }
  const groups = [["Robots", l.plans.filter(p => !p.mech)], ["Mechanisms", l.plans.filter(p => p.mech)]] as const;
  return (
    <>
      <header className="header">
        <nav className="crumbs" aria-label="Breadcrumb"><a href="#/libraries" className="muted">Libraries</a><span className="sep">/</span><span style={{ fontWeight: 500 }}>{l.name}</span></nav>
        <div className="right">
          {l.source && "url" in l.source && <button className="btn" onClick={() => void refresh()} disabled={busy}><Icon name="reset" size={13} />{busy ? "Checking…" : "Check for changes"}</button>}
          {link ? <button className="btn" onClick={() => void copyText(link, "Link copied.")}><Icon name="copy" size={13} />Copy link</button>
            : <button className="btn" onClick={() => save(l.text, l.name)}><Icon name="export" size={13} />Save file</button>}
          <button className="btn" onClick={remove}><Icon name="trash" size={13} />Remove</button>
        </div>
      </header>
      <div className="content"><div className="pane mechlist">
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <h1 className="h1p">{l.name}</h1>
          {l.about && <p className="body" style={{ maxWidth: "70ch" }}>{l.about}</p>}
          <span className="muted" style={{ fontSize: 12 }}>{[l.by && `by ${l.by}`, contents(l.plans), `from ${hostOf(l.source)}`].filter(Boolean).join(" · ")}</span>
        </div>
        {groups.map(([title, plans]) => plans.length > 0 && (
          <section key={title} aria-label={title} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 className="h2" style={{ display: "flex", alignItems: "center", gap: 8 }}>{title}<span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>{plans.length}</span></h2>
            <div className="mechgrid">{plans.map(p => (
              <div key={p.id} className="card owncard">
                <div className="img" style={{ height: 150 }}><Picture plan={p} /></div>
                <div className="bd">
                  <span className="n"><a className="planlink" style={{ fontSize: 13 }} href={`#/${p.mech ? "mechanisms" : "robot"}/${p.id}`}>{p.name}</a></span>
                  <span className="l">{p.blurb}</span>
                  <span className="m">{p.mech ? <><Dot color={CAT_COLOR[p.mech.cat]} />{p.mech.cat} · {count(p.mech.programs.length, "program")}</> : count(p.steps.length, "step")}</span>
                </div>
                <span className="rowactions"><button className="btn" onClick={() => toast(`Copied as “${takeCopy(p).name}”.`)}><Icon name="copy" size={13} />Copy to yours</button></span>
              </div>
            ))}</div>
          </section>
        ))}
      </div></div>
    </>
  );
}
/** Your own copy of something in a library. */
export const takeCopy = (p: Plan) => copyOf({ ...p, name: myName(p.name).slice(0, LIMITS.name) });

/** A library from what you made yourself: a link, or a file to put online. */
function MakeLibrary({ plans, onClose }: { plans: Plan[]; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(""), [by, setBy] = useState(""), [about, setAbout] = useState("");
  const [off, setOff] = useState<Set<string>>(new Set());
  const [id] = useState(() => newLibrary("").id);
  const [link, setLink] = useState("");
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); d.addEventListener("close", onClose); return () => d.removeEventListener("close", onClose); }, [onClose]);
  const picked = plans.filter(p => !off.has(p.id)), title = name.trim() || "My library";
  const text = picked.length ? writeLibrary({ id, name: title, by: by.trim(), about: about.trim() }, picked.map(withCode)) : "";
  useEffect(() => { let alive = true; if (text) void pack(text).then(z => alive && setLink(openLink({ packed: z }, here()))); return () => { alive = false; }; }, [text]);
  return (
    <dialog ref={ref} className="partdialog newplan" aria-labelledby="makelib-title" onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <form onSubmit={e => { e.preventDefault(); void copyText(link, "Link copied."); }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h2 className="h1p" id="makelib-title" style={{ flex: 1 }}>Make a library</h2>
          <button type="button" className="btn ghost" style={{ padding: "0 6px" }} onClick={() => ref.current?.close()} aria-label="Close"><Icon name="close" /></button>
        </div>
        <label className="field"><span>Name</span><input className="input" autoFocus value={name} maxLength={LIMITS.name} placeholder="My library" onChange={e => setName(e.target.value)} /></label>
        <label className="field"><span>Made by (optional, everyone with the link sees it)</span><input className="input" value={by} maxLength={LIMITS.name} onChange={e => setBy(e.target.value)} /></label>
        <label className="field"><span>What it is about (optional)</span><textarea className="input" rows={2} value={about} maxLength={LIMITS.text} onChange={e => setAbout(e.target.value)} /></label>
        <fieldset className="picklist">
          <legend className="fieldlabel">What is in it</legend>
          {plans.map(p => <label key={p.id} className="checkline"><input type="checkbox" checked={!off.has(p.id)} onChange={() => setOff(s => { const n = new Set(s); if (!n.delete(p.id)) n.add(p.id); return n; })} /><span>{p.name}<small>{p.mech ? p.mech.cat : "Robot"}</small></span></label>)}
        </fieldset>
        <p className="muted" style={{ fontSize: 12 }}>{!picked.length ? "Choose at least one." : link.length > LONG_LINK
          ? `The link is ${Math.round(link.length / 1000)} thousand characters long, and some chat apps cut long links. A file on GitHub works better: save it, put it there, and share its address.`
          : "The whole library is in the link. Nothing is uploaded."}</p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className="btn tool" disabled={!picked.length} onClick={() => save(text, title)}><Icon name="export" size={13} />Save file</button>
          <button className="btn primary tool" disabled={!picked.length || !link}><Icon name="copy" size={13} />Copy link</button>
        </div>
      </form>
    </dialog>
  );
}
