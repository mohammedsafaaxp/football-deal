// A small MQTT 3.1.1 client over WebSocket: subscribe, and publish messages that the broker keeps (an empty one clears it).
const text = new TextEncoder();
const size = n => { const out = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; out.push(b); } while (n); return out; };
const str = s => { const b = text.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const packet = (type, body) => new Uint8Array([type, ...size(body.length), ...body]);

export function connect({ url, user }, topics, { ready, message, closed }) {
  const ws = new WebSocket(url, 'mqtt'); ws.binaryType = 'arraybuffer';
  let data = new Uint8Array(), beat, over = false, heard = Date.now();
  const end = () => { if (over) return; over = true; clearInterval(beat); clearTimeout(slow); try { ws.close(); } catch {} closed(); };
  const slow = setTimeout(end, 12000), send = p => { if (ws.readyState === 1) ws.send(p); };
  const read = at => { let n = 0, by = 1, b; do { if (at >= data.length) return null; b = data[at++]; n += (b & 127) * by; by *= 128; } while (b & 128); return [n, at]; };
  ws.onopen = () => send(packet(0x10, [...str('MQTT'), 4, user ? 0xc2 : 2, 0, 40, ...str('fd' + crypto.randomUUID().replaceAll('-', '').slice(0, 20)), ...(user ? [...str(user), ...str(user)] : [])]));
  ws.onclose = ws.onerror = end;
  ws.onmessage = e => {
    heard = Date.now(); const more = new Uint8Array(e.data), all = new Uint8Array(data.length + more.length); all.set(data); all.set(more, data.length); data = all;
    while (data.length > 1) {
      const head = read(1); if (!head || data.length < head[1] + head[0]) return;
      const type = data[0] >> 4, body = data.slice(head[1], head[1] + head[0]), rest = data.slice(head[1] + head[0]);
      if (type === 2) { if (body[1]) return end(); send(packet(0x82, [0, 1, ...topics.flatMap(t => [...str(t), 0])])); }
      if (type === 9) { clearTimeout(slow); ready(); }
      if (type === 3) { const n = body[0] * 256 + body[1], topic = new TextDecoder().decode(body.slice(2, 2 + n)); message(topic, body.slice(2 + n)); }
      data = rest;
    }
  };
  beat = setInterval(() => { if (Date.now() - heard > 45000) end(); else send(new Uint8Array([0xc0, 0])); }, 18000);
  return { end, publish: (topic, bytes, keep = true) => send(packet(keep ? 0x31 : 0x30, [...str(topic), ...bytes])) };
}
