/**
 * A part of a file, for a request with `Range`. The host's own file server always sends the whole file,
 * and Safari plays a video only from a server that can send parts. Anything unusual gets the whole file, which is allowed.
 * The file is read whole first, because here it comes without its length. The host takes no file over 25 MiB.
 */
export async function inParts(request: Request, whole: Response): Promise<Response> {
  if (whole.status !== 200) return whole;
  const headers = new Headers(whole.headers);
  headers.set("Accept-Ranges", "bytes");
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") ?? "");
  if (!m || (!m[1] && !m[2]) || request.headers.has("If-Range")) return new Response(whole.body, { status: 200, headers });
  const file = await whole.arrayBuffer(), size = file.byteLength;
  const from = m[1] ? +m[1] : Math.max(0, size - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  headers.delete("Content-Length"); // set from what is sent
  if (from > to) {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${from}-${to}/${size}`);
  return new Response(file.slice(from, to + 1), { status: 206, headers });
}
