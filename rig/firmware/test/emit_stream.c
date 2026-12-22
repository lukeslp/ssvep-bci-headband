/* Writes a byte stream from the real firmware core to stdout, for the JavaScript parser
 * test (rig/test/rig.test.js): INFO, data from a known reading pattern with a loss in the
 * middle, a ping reply and a status packet, drained in uneven chunks.
 * Build: cc -std=c99 -I../photodiode_rig emit_stream.c ../photodiode_rig/rig_core.c */
#include <stdio.h>
#include <string.h>

#include "rig_core.h"

static uint16_t pattern(unsigned long long i) { return (uint16_t)((i * 37u + (i >> 7)) & 0x0FFF); }

static rig_queue_t q;
static unsigned seed = 7;

static void drain(void) {
  for (;;) {
    const uint8_t *p;
    size_t k = rig_queue_peek(&q, &p);
    if (!k) return;
    seed = seed * 1103515245u + 12345u;
    size_t room = 1 + (seed >> 16) % 300;
    if (k > room) k = room;
    fwrite(p, 1, k, stdout);
    rig_queue_consume(&q, k);
  }
}

int main(void) {
  rig_stream_t s;
  rig_queue_init(&q);
  rig_stream_init(&s, &q, 5);
  uint8_t pkt[RIG_MAX_PACKET];
  const rig_info_t info = {5, 100000, RIG_SAMPLES_PER_PACKET, 12, "host-test"};
  rig_queue_push(&q, pkt, rig_pack_info(pkt, &info));
  uint16_t raw[500];
  unsigned long long pos = 0;
  const unsigned long long loss_at = 20003, loss_n = 1234, total = 50000;
  int ponged = 0;
  while (pos < total) {
    size_t k = 500;
    if (pos < loss_at && pos + k > loss_at) k = (size_t)(loss_at - pos);
    if (pos + k > total) k = (size_t)(total - pos);
    for (size_t i = 0; i < k; i++) raw[i] = pattern(pos + i);
    rig_stream_raw(&s, raw, k);
    pos += k;
    if (pos == loss_at) {
      rig_stream_lost(&s, (uint32_t)loss_n);
      pos += loss_n;
    }
    if (!ponged && pos > 30000) {
      rig_queue_push_prio(&q, pkt, rig_pack_pong(pkt, 42, 31337));
      ponged = 1;
    }
    drain();
  }
  rig_stream_flush(&s);
  rig_queue_push(&q, pkt, rig_pack_status(pkt, s.lost_raw, q.dropped, rig_stream_next_index(&s)));
  drain();
  return 0;
}
