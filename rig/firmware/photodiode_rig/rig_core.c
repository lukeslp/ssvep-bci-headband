/* See rig_core.h. */
#include "rig_core.h"

#include <string.h>

uint16_t rig_crc16(const uint8_t *data, size_t len) {
  uint16_t crc = 0xFFFF;
  while (len--) {
    crc ^= (uint16_t)(*data++) << 8;
    for (int i = 0; i < 8; i++) crc = (crc & 0x8000) ? (uint16_t)((crc << 1) ^ 0x1021) : (uint16_t)(crc << 1);
  }
  return crc;
}

static void put_u16(uint8_t *p, uint16_t v) {
  p[0] = (uint8_t)v;
  p[1] = (uint8_t)(v >> 8);
}

static void put_u32(uint8_t *p, uint32_t v) {
  p[0] = (uint8_t)v;
  p[1] = (uint8_t)(v >> 8);
  p[2] = (uint8_t)(v >> 16);
  p[3] = (uint8_t)(v >> 24);
}

/* Header and CRC around a payload already written at out + 4. */
static size_t finish_packet(uint8_t *out, uint8_t type, uint8_t len) {
  out[0] = RIG_MAGIC0;
  out[1] = RIG_MAGIC1;
  out[2] = type;
  out[3] = len;
  uint16_t crc = rig_crc16(out + 2, (size_t)len + 2);
  out[4 + len] = (uint8_t)crc;
  out[5 + len] = (uint8_t)(crc >> 8);
  return (size_t)len + 6;
}

size_t rig_pack_data(uint8_t *out, uint32_t first, uint8_t flags, const uint16_t *samples, uint8_t n) {
  if (n > RIG_SAMPLES_PER_PACKET) n = RIG_SAMPLES_PER_PACKET;
  uint8_t *p = out + 4;
  put_u32(p, first);
  p[4] = flags;
  p[5] = n;
  for (uint8_t i = 0; i < n; i++) put_u16(p + 6 + 2 * i, samples[i]);
  return finish_packet(out, RIG_PKT_DATA, (uint8_t)(6 + 2 * n));
}

size_t rig_pack_pong(uint8_t *out, uint8_t id, uint32_t raw_count) {
  uint8_t *p = out + 4;
  p[0] = id;
  p[1] = 0;
  put_u32(p + 2, raw_count);
  return finish_packet(out, RIG_PKT_PONG, 6);
}

size_t rig_pack_info(uint8_t *out, const rig_info_t *info) {
  uint8_t *p = out + 4;
  memset(p, 0, 28);
  p[0] = RIG_PROTO_VERSION;
  p[1] = RIG_FW_MAJOR;
  p[2] = RIG_FW_MINOR;
  p[3] = info->decim;
  put_u32(p + 4, info->adc_rate);
  put_u16(p + 8, info->per_packet);
  p[10] = info->adc_bits;
  p[11] = 0;
  if (info->board) {
    size_t n = strlen(info->board);
    if (n > 16) n = 16;
    memcpy(p + 12, info->board, n);
  }
  return finish_packet(out, RIG_PKT_INFO, 28);
}

size_t rig_pack_status(uint8_t *out, uint32_t lost, uint32_t dropped, uint32_t next_index) {
  uint8_t *p = out + 4;
  put_u32(p, lost);
  put_u32(p + 4, dropped);
  put_u32(p + 8, next_index);
  return finish_packet(out, RIG_PKT_STATUS, 12);
}

int rig_cmd_feed(rig_cmd_t *c, uint8_t byte, uint8_t *arg) {
  if (c->want_id) {
    c->want_id = 0;
    *arg = byte;
    return RIG_CMD_PING;
  }
  switch (byte) {
    case RIG_CMD_START:
    case RIG_CMD_STOP:
    case RIG_CMD_INFO:
      return byte;
    case RIG_CMD_PING:
      c->want_id = 1;
      return RIG_CMD_NONE;
    default:
      return RIG_CMD_NONE;
  }
}

void rig_queue_init(rig_queue_t *q) {
  q->head = 0;
  q->count = 0;
  q->prio_len = 0;
  q->off = 0;
  q->cur = 0;
  q->dropped = 0;
}

int rig_queue_push(rig_queue_t *q, const uint8_t *pkt, size_t len) {
  if (len > RIG_MAX_PACKET || q->count >= RIG_QUEUE_SLOTS) {
    q->dropped++;
    return 1;
  }
  uint16_t i = (uint16_t)((q->head + q->count) % RIG_QUEUE_SLOTS);
  memcpy(q->slot[i], pkt, len);
  q->len[i] = (uint16_t)len;
  q->count++;
  return 0;
}

int rig_queue_push_prio(rig_queue_t *q, const uint8_t *pkt, size_t len) {
  if (len > sizeof q->prio || q->cur == 2) return 1; /* never overwrite bytes already going out */
  memcpy(q->prio, pkt, len);
  q->prio_len = (uint16_t)len;
  return 0;
}

size_t rig_queue_peek(rig_queue_t *q, const uint8_t **ptr) {
  if (q->cur == 0) {
    if (q->prio_len) q->cur = 2;
    else if (q->count) q->cur = 1;
    else return 0;
    q->off = 0;
  }
  if (q->cur == 2) {
    *ptr = q->prio + q->off;
    return (size_t)(q->prio_len - q->off);
  }
  *ptr = q->slot[q->head] + q->off;
  return (size_t)(q->len[q->head] - q->off);
}

void rig_queue_consume(rig_queue_t *q, size_t n) {
  q->off = (uint16_t)(q->off + n);
  if (q->cur == 2 && q->off >= q->prio_len) {
    q->prio_len = 0;
    q->cur = 0;
  } else if (q->cur == 1 && q->off >= q->len[q->head]) {
    q->head = (uint16_t)((q->head + 1) % RIG_QUEUE_SLOTS);
    q->count--;
    q->cur = 0;
  }
}

int rig_queue_empty(const rig_queue_t *q) { return q->count == 0 && q->prio_len == 0; }

void rig_stream_init(rig_stream_t *s, rig_queue_t *q, uint8_t decim) {
  memset(s, 0, sizeof *s);
  s->q = q;
  s->decim = decim ? decim : 1;
}

void rig_stream_flush(rig_stream_t *s) {
  if (!s->nbuf) return;
  uint8_t pkt[RIG_MAX_PACKET];
  size_t n = rig_pack_data(pkt, s->buf_first, s->pending_flags, s->buf, s->nbuf);
  s->pending_flags = 0;
  if (rig_queue_push(s->q, pkt, n)) s->pending_flags |= RIG_FLAG_QUEUE_DROP;
  s->nbuf = 0;
}

static void emit(rig_stream_t *s, uint32_t index, uint16_t value) {
  if (s->nbuf && index != s->buf_first + s->nbuf) rig_stream_flush(s);
  if (!s->nbuf) s->buf_first = index;
  s->buf[s->nbuf++] = value;
  if (s->nbuf == RIG_SAMPLES_PER_PACKET) rig_stream_flush(s);
}

/* No 64-bit division here: the Cortex-M0+ has no divide instruction, and this runs for
 * every reading. */
void rig_stream_raw(rig_stream_t *s, const uint16_t *raw, size_t n) {
  const uint8_t d = s->decim;
  for (size_t i = 0; i < n; i++) {
    if (s->phase == 0) {
      s->acc = 0;
      s->acc_n = 0;
    }
    s->acc += raw[i] & 0x0FFF;
    s->acc_n++;
    if (++s->phase == d) {
      if (s->acc_n == d) emit(s, s->block, (uint16_t)s->acc);
      s->block++;
      s->phase = 0;
    }
  }
}

void rig_stream_lost(rig_stream_t *s, uint32_t n) {
  if (!n) return;
  uint32_t total = (uint32_t)s->phase + n;
  s->block += total / s->decim;
  s->phase = (uint8_t)(total % s->decim);
  s->acc = 0;
  s->acc_n = 0;
  s->lost_raw += n;
  rig_stream_flush(s);
  s->pending_flags |= RIG_FLAG_ADC_LOST;
}

uint32_t rig_stream_next_index(const rig_stream_t *s) { return s->phase ? s->block + 1 : s->block; }
