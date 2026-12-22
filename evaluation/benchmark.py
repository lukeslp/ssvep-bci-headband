"""Replay the ten original Nakanishi MAT files through the browser decoder."""
import argparse
import json
from pathlib import Path
import subprocess
from tempfile import NamedTemporaryFile

from scipy.io import loadmat

TAGS = [9.25, 11.25, 13.25, 9.75, 11.75, 13.75, 10.25, 12.25, 14.25, 10.75, 12.75, 14.75]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=args.output.parent, delete=False, mode="w", encoding="utf8") as output:
        temporary = Path(output.name)
        try:
            with subprocess.Popen(["node", str(Path(__file__).with_name("score.mjs"))],
                                  stdin=subprocess.PIPE, stdout=output, text=True) as worker:
                # Always close stdin, including when a dataset file is missing.
                with worker.stdin as stream:
                    for subject in range(1, 11):
                        eeg = loadmat(args.dataset / f"s{subject}.mat", variable_names=["eeg"])["eeg"]
                        if eeg.shape != (12, 8, 1114, 15):
                            raise ValueError(f"Unexpected EEG dimensions for participant {subject}")
                        for index, hz in enumerate(TAGS):
                            for trial in range(15):
                                rows = eeg[index, 5:8, :, trial].T.tolist()
                                stream.write(json.dumps(dict(subject=subject, hz=hz, trial=trial+1, rows=rows), allow_nan=False) + "\n")
                if worker.wait() != 0:
                    raise RuntimeError("Replay failed")
            output.close()
            temporary.replace(args.output)
        finally:
            temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
