// Serial protocol between the rig firmware and the page. Must match
// firmware/photodiode_rig/rig_core.h; test/rig.test.js checks the two against each other.
//
// Device to host, little-endian:
//   0xA5 0x5A type len payload[len] crc_lo crc_hi
//   crc = CRC-16/CCITT-FALSE over type, len and payload.
//   DATA   (1): u32 first_index, u8 flags, u8 n, n x u16 samples
//               each sample is the sum of `decim` consecutive 12-bit ADC readings
//               flags bit 0: ADC samples were lost before this packet (the index jumps)
//               flags bit 1: the output queue dropped packets before this packet
//               flags bit 2: the ADC FIFO overflowed before this packet (a reading may be missing)
//   PONG   (2): u8 id, u8 reserved, u32 raw ADC sample count when the ping arrived
//   INFO   (3): u8 proto, u8 fw_major, u8 fw_minor, u8 decim, u32 adc_rate_hz,
//               u16 samples_per_packet, u8 adc_bits, u8 reserved, char board[16]
//   STATUS (4): u32 lost_adc_samples, u32 dropped_packets, u32 next_index
// Host to device: 'S' restart the stream from index 0, 'X' stop, 'I' send INFO,
//   'P' followed by one id byte: reply with PONG.

export const MAGIC0 = 0xa5;
export const MAGIC1 = 0x5a;
export const PKT = Object.freeze({ DATA: 1, PONG: 2, INFO: 3, STATUS: 4 });
export const CMD = Object.freeze({ START: 0x53, STOP: 0x58, INFO: 0x49, PING: 0x50 });
export const PROTO_VERSION = 1;

const CRC_TABLE = (() => {
  const t = new Uint16Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i << 8;
    for (let b = 0; b < 8; b++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
    t[i] = c;
  }
  return t;
})();

export function crc16(bytes, start = 0, end = bytes.length) {
  let crc = 0xffff;
  for (let i = start; i < end; i++) crc = ((crc << 8) & 0xffff) ^ CRC_TABLE[((crc >> 8) ^ bytes[i]) & 0xff];
  return crc;
}

function decode(buf, typeAt, len) {
  const type = buf[typeAt];
  const p = typeAt + 2;
  const dv = new DataView(buf.buffer, buf.byteOffset + p, len);
  switch (type) {
    case PKT.DATA: {
      if (len < 6) return null;
      const n = dv.getUint8(5);
      if (len !== 6 + 2 * n) return null;
      const samples = new Uint16Array(n);
      for (let i = 0; i < n; i++) samples[i] = dv.getUint16(6 + 2 * i, true);
      return { type: 'data', first: dv.getUint32(0, true), flags: dv.getUint8(4), samples };
    }
    case PKT.PONG:
      if (len !== 6) return null;
      return { type: 'pong', id: dv.getUint8(0), raw: dv.getUint32(2, true) };
    case PKT.INFO: {
      if (len !== 28) return null;
      let board = '';
      for (let i = 12; i < 28; i++) {
        const c = dv.getUint8(i);
        if (!c) break;
        board += String.fromCharCode(c);
      }
      return {
        type: 'info',
        proto: dv.getUint8(0),
        fw: `${dv.getUint8(1)}.${dv.getUint8(2)}`,
        decim: dv.getUint8(3),
        adcRate: dv.getUint32(4, true),
        perPacket: dv.getUint16(8, true),
        adcBits: dv.getUint8(10),
        board,
      };
    }
    case PKT.STATUS:
      if (len !== 12) return null;
      return { type: 'status', lost: dv.getUint32(0, true), dropped: dv.getUint32(4, true), next: dv.getUint32(8, true) };
    default:
      return { type: 'unknown', code: type };
  }
}

// Incremental parser: push() raw bytes in any chunking; get decoded packets back.
// It resynchronizes on the magic bytes and a valid CRC, so a corrupted or partial packet
// costs only that packet.
export class PacketParser {
  constructor() {
    this.buf = new Uint8Array(1 << 14);
    this.len = 0;
    this.stats = { packets: 0, crcErrors: 0, skippedBytes: 0, badPackets: 0 };
  }

  push(chunk) {
    if (this.len + chunk.length > this.buf.length) {
      const nb = new Uint8Array(Math.max(this.buf.length * 2, this.len + chunk.length));
      nb.set(this.buf.subarray(0, this.len));
      this.buf = nb;
    }
    this.buf.set(chunk, this.len);
    this.len += chunk.length;
    const out = [];
    const b = this.buf;
    let i = 0;
    while (this.len - i >= 6) {
      if (b[i] !== MAGIC0 || b[i + 1] !== MAGIC1) {
        i++;
        this.stats.skippedBytes++;
        continue;
      }
      const L = b[i + 3];
      const total = 6 + L;
      if (this.len - i < total) break;
      const crc = b[i + 4 + L] | (b[i + 5 + L] << 8);
      if (crc16(b, i + 2, i + 4 + L) !== crc) {
        this.stats.crcErrors++;
        i++;
        continue;
      }
      const pkt = decode(b, i + 2, L);
      if (pkt) {
        out.push(pkt);
        this.stats.packets++;
      } else {
        this.stats.badPackets++;
      }
      i += total;
    }
    if (i > 0) {
      b.copyWithin(0, i, this.len);
      this.len -= i;
    }
    return out;
  }
}

// Collects DATA packets into one sample array by index. Missing ranges are recorded and
// filled by linear interpolation in toArray(), so the analyzer can flag any measurement
// that overlaps them.
const RESTART_BACKSTEP = 4096; // output samples, about 0.2 s: far more than any packet overlap

export class SampleStore {
  constructor() {
    this.parts = [];
    this.first = null;
    this.next = null;
    this.count = 0;
    this.gaps = [];
    this.duplicates = 0;
    this.lost = 0;
    this.restarts = 0;
  }

  add(first, samples) {
    if (this.first === null) {
      this.first = first;
      this.next = first;
    }
    // The device counts from zero each time it starts streaming, so an index far behind the
    // one expected means the stream restarted (the device was reset or reconnected). Those
    // samples belong to a different time base: count the restart and keep them out.
    if (first + RESTART_BACKSTEP < this.next) {
      this.restarts++;
      return;
    }
    if (first < this.next) {
      const skip = this.next - first;
      this.duplicates += Math.min(skip, samples.length);
      if (skip >= samples.length) return;
      samples = samples.subarray(skip);
      first = this.next;
    }
    if (first > this.next) {
      const n = first - this.next;
      this.gaps.push([this.next - this.first, n]);
      this.lost += n;
      this.parts.push(n); // a number marks a gap of that many samples
      this.count += n;
    }
    this.parts.push(Uint16Array.from(samples));
    this.count += samples.length;
    this.next = first + samples.length;
  }

  // Latest n samples (for a live level meter), ignoring gaps.
  tail(n) {
    const out = [];
    for (let p = this.parts.length - 1; p >= 0 && out.length < n; p--) {
      const part = this.parts[p];
      if (typeof part === 'number') continue;
      for (let i = part.length - 1; i >= 0 && out.length < n; i--) out.push(part[i]);
    }
    return out;
  }

  toArray() {
    const out = new Uint16Array(this.count);
    let o = 0;
    let prev = null;
    for (let p = 0; p < this.parts.length; p++) {
      const part = this.parts[p];
      if (typeof part === 'number') {
        const nextPart = this.parts[p + 1];
        const a = prev ?? (nextPart ? nextPart[0] : 0);
        const z = nextPart && typeof nextPart !== 'number' ? nextPart[0] : a;
        for (let i = 0; i < part; i++) out[o + i] = Math.round(a + ((z - a) * (i + 1)) / (part + 1));
        o += part;
      } else {
        out.set(part, o);
        o += part.length;
        prev = part[part.length - 1];
      }
    }
    return { samples: out, gaps: this.gaps.map((g) => [...g]), firstIndex: this.first ?? 0 };
  }
}

export function encodePing(id) {
  return new Uint8Array([CMD.PING, id & 0xff]);
}

// Builds device packets in JavaScript. Used by tests and the simulator's byte path; the
// firmware has its own C implementation, and the tests compare the two byte for byte.
export function encodePacket(type, payload) {
  const out = new Uint8Array(6 + payload.length);
  out[0] = MAGIC0;
  out[1] = MAGIC1;
  out[2] = type;
  out[3] = payload.length;
  out.set(payload, 4);
  const crc = crc16(out, 2, 4 + payload.length);
  out[4 + payload.length] = crc & 0xff;
  out[5 + payload.length] = crc >> 8;
  return out;
}

export function encodeData(first, flags, samples) {
  const p = new Uint8Array(6 + 2 * samples.length);
  const dv = new DataView(p.buffer);
  dv.setUint32(0, first >>> 0, true);
  dv.setUint8(4, flags);
  dv.setUint8(5, samples.length);
  samples.forEach((s, i) => dv.setUint16(6 + 2 * i, s, true));
  return encodePacket(PKT.DATA, p);
}

// Base64 helpers for capture files (samples are stored as little-endian u16).
export function u16ToBase64(u16) {
  const bytes = new Uint8Array(u16.buffer, u16.byteOffset, u16.byteLength);
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function base64ToU16(b64) {
  let bytes;
  if (typeof Buffer !== 'undefined') bytes = new Uint8Array(Buffer.from(b64, 'base64'));
  else {
    const s = atob(b64);
    bytes = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  }
  const out = new Uint16Array(bytes.length >> 1);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < out.length; i++) out[i] = dv.getUint16(2 * i, true);
  return out;
}
