/* Host tests for rig_core.c: cc -std=c99 -Wall -Wextra -I../photodiode_rig test_core.c ../photodiode_rig/rig_core.c */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "rig_core.h"

static int failures = 0;
#define CHECK(cond, ...)                                  \
  do {                                                    \
    if (!(cond)) {                                        \
      failures++;                                         \
      fprintf(stderr, "FAIL %s:%d: ", __FILE__, __LINE__); \
      fprintf(stderr, __VA_ARGS__);                       \
      fprintf(stderr, "\n");                              \
    }                                                     \
  } while (0)

static uint16_t rd16(const uint8_t *p) { return (uint16_t)(p[0] | (p[1] << 8)); }
static uint32_t rd32(const uint8_t *p) { return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24); }

/* Drain the queue into a flat buffer in uneven chunks, like a USB buffer with limited room. */
static size_t drain(rig_queue_t *q, uint8_t *out, size_t cap, unsigned *seed) {
  size_t n = 0;
  for (;;) {
    const uint8_t *p;
    size_t k = rig_queue_peek(q, &p);
    if (!k) break;
    *seed = *seed * 1103515245u + 12345u;
    size_t room = 1 + (*seed >> 16) % 64;
    if (k > room) k = room;
    if (n + k > cap) break;
    memcpy(out + n, p, k);
    n += k;
    rig_queue_consume(q, k);
  }
  return n;
}

typedef struct {
  uint32_t first;
  uint8_t flags;
  uint8_t n;
  uint16_t s[RIG_SAMPLES_PER_PACKET];
} data_pkt;

/* Parse a flat stream; returns the number of DATA packets and checks every CRC. */
static int parse(const uint8_t *b, size_t n, data_pkt *out, int max, int *other) {
  size_t i = 0;
  int count = 0;
  *other = 0;
  while (i + 6 <= n) {
    CHECK(b[i] == RIG_MAGIC0 && b[i + 1] == RIG_MAGIC1, "lost framing at byte %zu", i);
    if (b[i] != RIG_MAGIC0 || b[i + 1] != RIG_MAGIC1) return count;
    uint8_t type = b[i + 2], len = b[i + 3];
    uint16_t crc = rd16(b + i + 4 + len);
    CHECK(crc == rig_crc16(b + i + 2, (size_t)len + 2), "bad crc at byte %zu", i);
    if (type == RIG_PKT_DATA && count < max) {
      data_pkt *d = &out[count++];
      d->first = rd32(b + i + 4);
      d->flags = b[i + 8];
      d->n = b[i + 9];
      CHECK(len == 6 + 2 * d->n, "data length %u for n=%u", len, d->n);
      for (int k = 0; k < d->n; k++) d->s[k] = rd16(b + i + 10 + 2 * k);
    } else {
      (*other)++;
    }
    i += 6u + len;
  }
  CHECK(i == n, "trailing bytes: %zu of %zu parsed", i, n);
  return count;
}

static uint16_t pattern(uint64_t i) { return (uint16_t)((i * 37u + (i >> 7)) & 0x0FFF); }

static rig_queue_t q; /* large: keep it off the stack */

int main(void) {
  /* CRC-16/CCITT-FALSE check value. */
  CHECK(rig_crc16((const uint8_t *)"123456789", 9) == 0x29B1, "crc check value 0x%04X", rig_crc16((const uint8_t *)"123456789", 9));

  /* Command parser. */
  {
    rig_cmd_t c = {0};
    uint8_t arg = 0;
    CHECK(rig_cmd_feed(&c, 'S', &arg) == RIG_CMD_START, "S");
    CHECK(rig_cmd_feed(&c, 'X', &arg) == RIG_CMD_STOP, "X");
    CHECK(rig_cmd_feed(&c, 'I', &arg) == RIG_CMD_INFO, "I");
    CHECK(rig_cmd_feed(&c, 'P', &arg) == RIG_CMD_NONE, "P waits for an id");
    CHECK(rig_cmd_feed(&c, 'S', &arg) == RIG_CMD_PING && arg == 'S', "an id byte equal to 'S' is still an id");
    CHECK(rig_cmd_feed(&c, 'z', &arg) == RIG_CMD_NONE, "unknown byte ignored");
  }

  /* Streaming with a loss: sums, indices, flags, packet boundaries. */
  {
    static uint8_t bytes[1 << 20];
    static data_pkt pk[4000];
    rig_stream_t s;
    rig_queue_init(&q);
    rig_stream_init(&s, &q, 5);
    unsigned seed = 1;
    size_t nb = 0;
    uint16_t raw[777];
    uint64_t pos = 0;
    const uint64_t loss_at = 20003, loss_n = 1234, total = 60000;
    while (pos < total) {
      size_t k = sizeof raw / sizeof raw[0];
      if (pos < loss_at && pos + k > loss_at) k = (size_t)(loss_at - pos);
      if (pos + k > total) k = (size_t)(total - pos);
      for (size_t i = 0; i < k; i++) raw[i] = (uint16_t)(pattern(pos + i) | 0xF000); /* high bits must be masked */
      rig_stream_raw(&s, raw, k);
      pos += k;
      if (pos == loss_at) {
        rig_stream_lost(&s, (uint32_t)loss_n);
        pos += loss_n;
      }
      nb += drain(&q, bytes + nb, sizeof bytes - nb, &seed);
    }
    rig_stream_flush(&s);
    nb += drain(&q, bytes + nb, sizeof bytes - nb, &seed);
    int other = 0;
    int np = parse(bytes, nb, pk, 4000, &other);
    CHECK(other == 0, "unexpected non-data packets: %d", other);
    uint32_t expect_idx = 0;
    int saw_flag = 0;
    long checked = 0;
    for (int p = 0; p < np; p++) {
      if (pk[p].first != expect_idx) {
        /* Only the loss may create a jump. Raw 20003..21236 are lost, so blocks 4000
         * (raw 20000..20004) through 4247 (raw 21235..21239) are incomplete. */
        CHECK(expect_idx == 4000 && pk[p].first == 4248, "jump from %u to %u", expect_idx, pk[p].first);
        CHECK(pk[p].flags & RIG_FLAG_ADC_LOST, "loss flag missing after the jump");
        saw_flag = 1;
      } else {
        CHECK(!(pk[p].flags & RIG_FLAG_ADC_LOST), "loss flag without a jump at %u", pk[p].first);
      }
      for (int k = 0; k < pk[p].n; k++) {
        uint32_t idx = pk[p].first + (uint32_t)k;
        uint32_t want = 0;
        for (uint64_t r = 0; r < 5; r++) want += pattern(UINT64_C(5) * idx + r);
        CHECK(pk[p].s[k] == want, "sample %u: %u != %u", idx, pk[p].s[k], want);
        checked++;
      }
      expect_idx = pk[p].first + pk[p].n;
    }
    CHECK(saw_flag, "never saw the loss");
    CHECK(expect_idx == total / 5, "last index %u", expect_idx);
    CHECK(checked == (long)(total / 5) - 248, "checked %ld samples", checked);
    CHECK(s.lost_raw == loss_n, "lost_raw %u", s.lost_raw);
  }

  /* Queue: full queue drops new packets and flags the next one; ping replies jump the
   * queue only between packets. */
  {
    rig_stream_t s;
    rig_queue_init(&q);
    rig_stream_init(&s, &q, 1);
    uint16_t raw[RIG_SAMPLES_PER_PACKET];
    for (int i = 0; i < RIG_SAMPLES_PER_PACKET; i++) raw[i] = (uint16_t)i;
    for (int p = 0; p < RIG_QUEUE_SLOTS + 3; p++) rig_stream_raw(&s, raw, RIG_SAMPLES_PER_PACKET);
    CHECK(q.count == RIG_QUEUE_SLOTS && q.dropped == 3, "count %u dropped %u", q.count, q.dropped);
    /* Start sending the first packet, then queue a pong: it must wait for that packet. */
    const uint8_t *ptr;
    size_t k = rig_queue_peek(&q, &ptr);
    CHECK(k == RIG_MAX_PACKET, "first packet length %zu", k);
    rig_queue_consume(&q, 10);
    uint8_t pong[16];
    size_t pn = rig_pack_pong(pong, 9, 123456);
    CHECK(rig_queue_push_prio(&q, pong, pn) == 0, "pong queued");
    k = rig_queue_peek(&q, &ptr);
    CHECK(k == RIG_MAX_PACKET - 10 && ptr[0] != RIG_MAGIC0, "continues the started packet");
    rig_queue_consume(&q, k);
    k = rig_queue_peek(&q, &ptr);
    CHECK(k == pn && ptr[2] == RIG_PKT_PONG && rd32(ptr + 6) == 123456, "pong goes next");
    rig_queue_consume(&q, 3);
    CHECK(rig_queue_push_prio(&q, pong, pn) == 1, "a pong in flight is not overwritten");
    k = rig_queue_peek(&q, &ptr);
    rig_queue_consume(&q, k);
    /* Free a slot and push: the new packet carries the queue-drop flag. */
    rig_stream_raw(&s, raw, RIG_SAMPLES_PER_PACKET);
    uint16_t last = (uint16_t)((q.head + q.count - 1) % RIG_QUEUE_SLOTS);
    CHECK(q.slot[last][8] & RIG_FLAG_QUEUE_DROP, "drop flag on the next queued packet");
  }

  /* Info and status packets. */
  {
    uint8_t b[RIG_MAX_PACKET];
    rig_info_t info = {5, 100000, 100, 12, "rp2040"};
    size_t n = rig_pack_info(b, &info);
    CHECK(n == 34 && b[3] == 28 && b[4] == RIG_PROTO_VERSION && b[7] == 5 && rd32(b + 8) == 100000 && rd16(b + 12) == 100 && b[14] == 12 && memcmp(b + 16, "rp2040", 6) == 0,
          "info packet layout");
    n = rig_pack_status(b, 7, 8, 9);
    CHECK(n == 18 && rd32(b + 4) == 7 && rd32(b + 8) == 8 && rd32(b + 12) == 9, "status packet layout");
  }

  if (failures) {
    fprintf(stderr, "%d failure(s)\n", failures);
    return 1;
  }
  printf("rig_core: all checks passed\n");
  return 0;
}
