"""Stream three posterior EEG channels from a BrainFlow board in microvolts."""
import argparse
import csv
import math
import sys
import time


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--board-id", type=int, required=True)
    parser.add_argument("--serial-port", default="")
    parser.add_argument("--mac-address", default="")
    parser.add_argument("--channels", nargs=3, type=int, default=[1, 2, 3], metavar=("O1", "Oz", "O2"))
    parser.add_argument("--seconds", type=float, default=30)
    args = parser.parse_args()
    if not math.isfinite(args.seconds) or args.seconds <= 0:
        parser.error("Duration must be positive and finite")
    try:
        from brainflow.board_shim import BoardShim, BrainFlowInputParams
    except ImportError:
        parser.exit(2, "Install the optional brainflow package for acquisition.\n")
    available = BoardShim.get_eeg_channels(args.board_id)
    if len(set(args.channels)) != 3 or any(i < 1 or i > len(available) for i in args.channels):
        parser.error("Provide three distinct one-based EEG channel indices")
    channels = [available[i - 1] for i in args.channels]
    rate = BoardShim.get_sampling_rate(args.board_id)
    if not 100 <= rate <= 2000:
        parser.error("Supported sample rates are 100–2000 Hz")
    timestamp = BoardShim.get_timestamp_channel(args.board_id)
    params = BrainFlowInputParams()
    params.serial_port = args.serial_port
    params.mac_address = args.mac_address
    board = BoardShim(args.board_id, params)
    board.prepare_session()
    try:
        board.start_stream()
        try:
            source = "SDK synthetic board" if args.board_id == -1 else "Board " + str(args.board_id)
            print(f"{source}, reported sample rate {rate} Hz", file=sys.stderr, flush=True)
            writer = csv.writer(sys.stdout, lineterminator="\n")
            writer.writerow(["O1", "Oz", "O2"])
            previous = None
            end = time.monotonic() + args.seconds
            while time.monotonic() < end:
                time.sleep(.05)
                data = board.get_board_data()
                for i in range(data.shape[1]):
                    stamp = float(data[timestamp, i])
                    row = [float(data[ch, i]) for ch in channels]
                    if not math.isfinite(stamp) or not all(map(math.isfinite, row)):
                        print("# gap")
                        previous = None
                        continue
                    if previous is not None and (stamp < previous or stamp - previous > .35):
                        print("# gap")
                    writer.writerow(row)
                    previous = stamp
                sys.stdout.flush()
        finally:
            board.stop_stream()
    finally:
        board.release_session()


if __name__ == "__main__":
    main()
