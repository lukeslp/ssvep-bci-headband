/* Hardware-independent core of the photodiode rig firmware: packet framing, CRC,
 * decimation, a non-blocking output queue and the command parser. Plain C so the same
 * file builds in the Arduino sketch and in the host tests (firmware/test).
 * The wire format must match rig/web/protocol.js. */
#ifndef RIG_CORE_H
#define RIG_CORE_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define RIG_PROTO_VERSION 1
#define RIG_FW_MAJOR 1
#define RIG_FW_MINOR 0

#define RIG_MAGIC0 0xA5
#define RIG_MAGIC1 0x5A
#define RIG_PKT_DATA 1
#define RIG_PKT_PONG 2
#define RIG_PKT_INFO 3
#define RIG_PKT_STATUS 4

#define RIG_FLAG_ADC_LOST 0x01   /* ADC samples were lost before this packet */
#define RIG_FLAG_QUEUE_DROP 0x02 /* the output queue dropped packets before this packet */
#define RIG_FLAG_FIFO_OVER 0x04  /* the ADC FIFO overflowed before this packet: a reading may be missing */

#define RIG_SAMPLES_PER_PACKET 100
#define RIG_MAX_PACKET (6 + 6 + 2 * RIG_SAMPLES_PER_PACKET)
#define RIG_QUEUE_SLOTS 96 /* 96 data packets = 480 ms at 20,000 samples/s */

#define RIG_CMD_NONE 0
#define RIG_CMD_START 'S'
#define RIG_CMD_STOP 'X'
#define RIG_CMD_INFO 'I'
#define RIG_CMD_PING 'P'

/* CRC-16/CCITT-FALSE: polynomial 0x1021, initial value 0xFFFF, no reflection. */
uint16_t rig_crc16(const uint8_t *data, size_t len);

typedef struct {
  uint8_t decim;
  uint32_t adc_rate;
  uint16_t per_packet;
  uint8_t adc_bits;
  const char *board;
} rig_info_t;

/* Packet builders write into out (at least RIG_MAX_PACKET bytes) and return the length. */
size_t rig_pack_data(uint8_t *out, uint32_t first, uint8_t flags, const uint16_t *samples, uint8_t n);
size_t rig_pack_pong(uint8_t *out, uint8_t id, uint32_t raw_count);
size_t rig_pack_info(uint8_t *out, const rig_info_t *info);
size_t rig_pack_status(uint8_t *out, uint32_t lost, uint32_t dropped, uint32_t next_index);

/* Command parser: feed host bytes one at a time. Returns a RIG_CMD_* code; for
 * RIG_CMD_PING, *arg receives the ping id (the byte after 'P'). */
typedef struct {
  uint8_t want_id;
} rig_cmd_t;
int rig_cmd_feed(rig_cmd_t *c, uint8_t byte, uint8_t *arg);

/* Output queue: whole packets in fixed slots, sent as byte runs of any size so the
 * caller can write only what the USB buffer has room for. One priority slot (ping
 * replies) goes out as soon as the packet in progress finishes. When the queue is full
 * a new data packet is dropped and counted, never a packet that has started to go out. */
typedef struct {
  uint8_t slot[RIG_QUEUE_SLOTS][RIG_MAX_PACKET];
  uint16_t len[RIG_QUEUE_SLOTS];
  uint16_t head;
  uint16_t count;
  uint8_t prio[32];
  uint16_t prio_len;
  uint16_t off;
  uint8_t cur; /* 0: none in progress, 1: slot[head], 2: prio */
  uint32_t dropped;
} rig_queue_t;

void rig_queue_init(rig_queue_t *q);
int rig_queue_push(rig_queue_t *q, const uint8_t *pkt, size_t len); /* 0 queued, 1 dropped */
int rig_queue_push_prio(rig_queue_t *q, const uint8_t *pkt, size_t len);
size_t rig_queue_peek(rig_queue_t *q, const uint8_t **ptr);
void rig_queue_consume(rig_queue_t *q, size_t n);
int rig_queue_empty(const rig_queue_t *q);

/* Streamer: 12-bit ADC readings in, DATA packets out. Output sample k is the sum of raw
 * readings decim*k .. decim*k + decim - 1; a block with any reading missing is skipped,
 * and a packet never spans a skipped index. */
typedef struct {
  rig_queue_t *q;
  uint8_t decim;
  uint8_t phase;  /* position of the next reading within its block, 0..decim-1 */
  uint32_t block; /* index of the block the next reading belongs to */
  uint32_t acc;
  uint8_t acc_n;
  uint16_t buf[RIG_SAMPLES_PER_PACKET];
  uint8_t nbuf;
  uint32_t buf_first;
  uint8_t pending_flags;
  uint32_t lost_raw;
} rig_stream_t;

void rig_stream_init(rig_stream_t *s, rig_queue_t *q, uint8_t decim);
void rig_stream_raw(rig_stream_t *s, const uint16_t *raw, size_t n);
void rig_stream_lost(rig_stream_t *s, uint32_t n);
void rig_stream_flush(rig_stream_t *s);
uint32_t rig_stream_next_index(const rig_stream_t *s);

#ifdef __cplusplus
}
#endif

#endif /* RIG_CORE_H */
