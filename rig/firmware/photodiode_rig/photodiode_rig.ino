// Photodiode timing rig: firmware for a Raspberry Pi Pico (RP2040) running the
// arduino-pico core (Earle Philhower's "Raspberry Pi Pico/RP2040/RP2350" boards package).
//
// The ADC samples the transimpedance amplifier on GPIO26 at 100,000 readings per second,
// timed by the ADC's own 48 MHz clock and moved by DMA into a ring buffer, so sampling
// never waits on USB. The main loop sums each run of five readings into one output
// sample (20,000 per second, about 50 microseconds apart), frames them into packets with
// a running sample index, and writes only as many bytes as the USB buffer has room for.
// A ping from the page is answered with the ADC reading count at the moment it arrived,
// which lets the page put both clocks on one timeline.
//
// Wire format: rig_core.h and rig/web/protocol.js.

#include <Arduino.h>

#include "hardware/adc.h"
#include "hardware/dma.h"
#include "hardware/timer.h"
#include "rig_core.h"

#define ADC_GPIO 26            // GPIO26 is ADC input 0 (Pico pin 31)
#define ADC_INPUT 0
#define ADC_RATE 100000u       // readings per second
#define DECIM 5                // readings summed per output sample: 20,000 samples per second
#define RING_BITS 15           // DMA ring of 2^15 bytes: 16,384 readings, 164 ms at 100 kHz
#define RING_N (1u << (RING_BITS - 1))
#define RING_US ((uint64_t)RING_N * 1000000ull / ADC_RATE)

// The pico-sdk keys its own chip differences on PICO_RP2040 (1 on the RP2040).
#if PICO_RP2040
#define BOARD_NAME "rp2040"
#else
#define BOARD_NAME "rp2350"
#endif

// The DMA ring wraps on its address bits, so the buffer must be aligned to its size.
static uint16_t ring[RING_N] __attribute__((aligned(1u << RING_BITS)));
static int dma_ch = -1;
static uint32_t ring_read = 0;   // next ring index to process
static uint64_t raw_total = 0;   // readings accounted for since the stream started (lost ones included)
static uint64_t start_us = 0, last_service_us = 0;
static bool streaming = false;
static uint32_t last_status_ms = 0, last_led_ms = 0;
static bool led_on = false;

static rig_queue_t queue;
static rig_stream_t stream;
static rig_cmd_t cmd;
static const rig_info_t info = {DECIM, ADC_RATE, RIG_SAMPLES_PER_PACKET, 12, BOARD_NAME};

static uint32_t ring_write_index() {
  uint32_t addr = (uint32_t)dma_hw->ch[dma_ch].write_addr;
  return ((addr - (uint32_t)(uintptr_t)ring) >> 1) & (RING_N - 1);
}

static void stop_adc() {
  adc_run(false);
  // Clear the channel's enable bit before aborting (RP2350 erratum E5; harmless on RP2040).
  hw_clear_bits(&dma_hw->ch[dma_ch].al1_ctrl, DMA_CH0_CTRL_TRIG_EN_BITS);
  dma_channel_abort(dma_ch);
  adc_fifo_drain();
  streaming = false;
}

static void start_adc() {
  stop_adc();
  // The overflow flag is sticky. Clear one left over from before this start (write 1 to clear),
  // so the first packet of a new stream does not report an overflow that is not its own.
  adc_hw->fcs = adc_hw->fcs;
  dma_channel_config c = dma_channel_get_default_config(dma_ch);
  channel_config_set_transfer_data_size(&c, DMA_SIZE_16);
  channel_config_set_read_increment(&c, false);
  channel_config_set_write_increment(&c, true);
  channel_config_set_ring(&c, true, RING_BITS);
  channel_config_set_dreq(&c, DREQ_ADC);
  // 0xFFFFFFFF transfers: about 11.9 hours on the RP2040. On the RP2350 the top four bits
  // are a mode field and 0xF means endless (the value dma_encode_endless_transfer_count()
  // returns). The position comes from the write address either way.
  dma_channel_configure(dma_ch, &c, ring, &adc_hw->fifo, 0xFFFFFFFFu, true);
  ring_read = 0;
  raw_total = 0;
  rig_stream_init(&stream, &queue, DECIM);
  start_us = last_service_us = time_us_64();
  adc_run(true);
  streaming = true;
}

static void push(const uint8_t *pkt, size_t n) { rig_queue_push(&queue, pkt, n); }

static void send_info() {
  uint8_t pkt[RIG_MAX_PACKET];
  push(pkt, rig_pack_info(pkt, &info));
}

static uint32_t fifo_overflows = 0;

static void service_adc() {
  uint64_t now = time_us_64();
  // The DMA drains the ADC FIFO at one sample, so it should never overflow. If it does, a
  // reading is gone and later sample times shift by 10 microseconds: flag it to the page.
  if (adc_hw->fcs & ADC_FCS_OVER_BITS) {
    adc_hw->fcs = adc_hw->fcs; // OVER is write-1-to-clear; the other fields are written back unchanged
    stream.pending_flags |= RIG_FLAG_FIFO_OVER;
    fifo_overflows++;
  }
  uint32_t w = ring_write_index();
  uint32_t avail = (w - ring_read) & (RING_N - 1);
  if (now - last_service_us > RING_US * 9 / 10) {
    // The loop was held up long enough that the DMA may have lapped the ring. Count the
    // readings taken since the start, mark the unprocessed ones lost, and restart from the
    // newest. The RP2040's transfer counter gives the exact count; the RP2350 runs its
    // channel in endless mode, so it falls back on elapsed time (within a reading or two).
#if PICO_RP2040
    uint64_t expected = 0xFFFFFFFFull - (uint64_t)dma_hw->ch[dma_ch].transfer_count;
    w = (uint32_t)(expected & (RING_N - 1)); // the ring slot of reading number `expected`
#else
    uint64_t expected = (now - start_us) * ADC_RATE / 1000000ull;
#endif
    uint64_t lost = expected > raw_total ? expected - raw_total : 0;
    rig_stream_lost(&stream, (uint32_t)lost);
    raw_total += lost;
    ring_read = w;
    avail = 0;
  }
  last_service_us = now;
  if (avail) {
    uint32_t first = ring_read, n1 = avail;
    if (first + n1 > RING_N) {
      n1 = RING_N - first;
      rig_stream_raw(&stream, &ring[first], n1);
      rig_stream_raw(&stream, &ring[0], avail - n1);
    } else {
      rig_stream_raw(&stream, &ring[first], n1);
    }
    ring_read = w;
    raw_total += avail;
  }
  uint32_t ms = millis();
  if (ms - last_status_ms >= 1000) {
    last_status_ms = ms;
    uint8_t pkt[RIG_MAX_PACKET];
    push(pkt, rig_pack_status(pkt, stream.lost_raw, queue.dropped, rig_stream_next_index(&stream)));
  }
}

void setup() {
  Serial.begin(115200);  // USB CDC; the baud rate is ignored
  pinMode(LED_BUILTIN, OUTPUT);
#if defined(ARDUINO_RASPBERRY_PI_PICO) || defined(ARDUINO_RASPBERRY_PI_PICO_2)
  // Pico and Pico 2 only: force the on-board regulator into PWM mode, which lowers ripple
  // on the ADC reference (Raspberry Pi Pico datasheet, ADC section).
  pinMode(23, OUTPUT);
  digitalWrite(23, HIGH);
#endif
  adc_init();
  adc_gpio_init(ADC_GPIO);
  adc_select_input(ADC_INPUT);
  // FIFO on, DMA request on, request at one sample, no error bit, keep all 12 bits.
  adc_fifo_setup(true, true, 1, false, false);
  // One reading every (1 + div) cycles of the 48 MHz ADC clock: div 479 gives 100 kHz.
  adc_set_clkdiv(48000000.0f / ADC_RATE - 1.0f);
  dma_ch = dma_claim_unused_channel(true);
  rig_queue_init(&queue);
  rig_stream_init(&stream, &queue, DECIM);
}

void loop() {
  while (Serial.available() > 0) {
    uint8_t arg = 0;
    int c = rig_cmd_feed(&cmd, (uint8_t)Serial.read(), &arg);
    if (c == RIG_CMD_START) {
      rig_queue_init(&queue);
      send_info();
      start_adc();
    } else if (c == RIG_CMD_STOP) {
      stop_adc();
      rig_stream_flush(&stream);
    } else if (c == RIG_CMD_INFO) {
      send_info();
    } else if (c == RIG_CMD_PING) {
      // Catch up first, so a ring lap is noticed (and counted) before the count is taken.
      if (streaming) service_adc();
      uint32_t raw = streaming ? (uint32_t)(raw_total + ((ring_write_index() - ring_read) & (RING_N - 1))) : 0;
      uint8_t pkt[16];
      rig_queue_push_prio(&queue, pkt, rig_pack_pong(pkt, arg, raw));
    }
  }

  if (streaming) service_adc();

  // The page closed the port (DTR dropped): stop and discard anything unsent.
  if (streaming && !Serial) {
    stop_adc();
    rig_queue_init(&queue);
  }

  // Never block: write only what the USB buffer can take right now.
  int room = Serial.availableForWrite();
  while (room > 0) {
    const uint8_t *p;
    size_t n = rig_queue_peek(&queue, &p);
    if (!n) break;
    if (n > (size_t)room) n = (size_t)room;
    size_t wrote = Serial.write(p, n);
    if (!wrote) break;
    rig_queue_consume(&queue, wrote);
    room -= (int)wrote;
  }

  // LED: blinks 4 times a second while streaming, stays on when idle.
  uint32_t ms = millis();
  if (streaming) {
    if (ms - last_led_ms >= 125) {
      last_led_ms = ms;
      led_on = !led_on;
      digitalWrite(LED_BUILTIN, led_on);
    }
  } else if (!led_on) {
    led_on = true;
    digitalWrite(LED_BUILTIN, HIGH);
  }
}
