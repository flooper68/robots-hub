import { expect, test } from "bun:test";
import { inParts } from "./ranges";

const bytes = new Uint8Array(1000).map((_, i) => i % 251);
// as the host gives it to a Worker: in pieces, and without a length
const file = () => new Response(new ReadableStream({ start(c) { for (let i = 0; i < 1000; i += 300) c.enqueue(bytes.slice(i, i + 300)); c.close(); } }), { headers: { "Content-Type": "video/mp4" } });
const get = (range?: string) => inParts(new Request("https://x.test/a.mp4", range ? { headers: { Range: range } } : {}), file());

test("a video is sent in the parts that are asked for", async () => {
  for (const [range, from, to] of [["bytes=0-1", 0, 1], ["bytes=250-649", 250, 649], ["bytes=300-", 300, 999], ["bytes=900-5000", 900, 999], ["bytes=-10", 990, 999]] as const) {
    const r = await get(range), got = new Uint8Array(await r.arrayBuffer());
    expect(r.status).toBe(206);
    expect(r.headers.get("Content-Range")).toBe(`bytes ${from}-${to}/1000`);
    expect([...got]).toEqual([...bytes.slice(from, to + 1)]);
  }
});
test("no range, or one it doesn't understand, gets the whole file", async () => {
  for (const range of [undefined, "bytes=0-1,5-6", "bytes=-", "lines=1-2"]) {
    const r = await get(range);
    expect(r.status).toBe(200); expect(r.headers.get("Accept-Ranges")).toBe("bytes"); expect((await r.arrayBuffer()).byteLength).toBe(1000);
  }
});
test("a part past the end is refused", async () => { const r = await get("bytes=1000-"); expect(r.status).toBe(416); expect(r.headers.get("Content-Range")).toBe("bytes */1000"); });
