/** Unpacks gzip. Some hosts unpack a .gz file themselves, so anything else passes through. */
export async function inflate(payload: ArrayBuffer): Promise<ArrayBuffer> {
  const head = new Uint8Array(payload, 0, Math.min(2, payload.byteLength));
  if (head[0] !== 0x1f || head[1] !== 0x8b) return payload;
  return new Response(new Response(payload).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function fetchPacked(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return inflate(await response.arrayBuffer());
}
