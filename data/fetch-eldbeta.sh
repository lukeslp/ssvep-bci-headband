#!/bin/bash
# Fetch eldBETA (Liu 2022, 100 people aged 51 to 81; figshare 18032669, CC BY 4.0).
# Each person's archive (about 185 MB) holds the 28 MB epoch file plus raw recordings the
# bench does not use. This script downloads an archive, checks it against figshare's MD5,
# keeps only the epoch file (eldbeta/epochs/S#.mat) and deletes the archive: 18.6 GB is
# transferred and about 2.8 GB stays on disk. eldbeta/verified.txt records each MD5 check.
# Usage: data/fetch-eldbeta.sh [parallel downloads, default 6]
cd "$(dirname "$0")/eldbeta" || exit 1
mkdir -p epochs archives description
# Download one archive. A transfer that was cut short is resumed; a complete file with the wrong
# checksum is thrown away and fetched again. Prints one line per outcome and returns non-zero on
# failure, so the script's exit status tells the truth.
fetch() { # url file max-seconds
  if [ -s "$2" ]; then curl -sL -C - --max-time "$3" -o "$2" "$1"; else curl -sL --max-time "$3" -o "$2" "$1"; fi
}
one() {
  url=$1; name=$2; md5=$3
  sid=${name%.tar.gz}
  if [ "$sid" = "Description" ]; then dest=description; member=""; done_file=description/Description/README; limit=300
  else dest=epochs; member="./$sid.mat"; done_file="epochs/$sid.mat"; limit=1800; fi
  [ -f "$done_file" ] && grep -q "^$name $md5 ok" verified.txt 2>/dev/null && return 0
  for try in 1 2 3 4; do
    if fetch "$url" "archives/$name" "$limit"; then
      if [ "$(md5 -q "archives/$name" 2>/dev/null)" = "$md5" ]; then
        if tar -xzf "archives/$name" -C "$dest" $member; then
          rm -f "archives/$name"; echo "$name $md5 ok" >> verified.txt; echo "ok $sid"; return 0
        fi
        rm -f "archives/$name"
        echo "EXTRACT FAIL $name (the checksum was right, so the archive is not laid out as this script expects)"; return 1
      fi
      rm -f "archives/$name" # complete but wrong: start over
    fi
    sleep $((try * 10))
  done
  rm -f "archives/$name"
  echo "MD5 FAIL $name"; return 1
}
export -f one
export -f fetch
awk '{print $1, $2, $3}' manifest.txt | xargs -P "${1:-6}" -n 3 bash -c 'one "$0" "$1" "$2"'
status=$?
want=$(awk '$2 != "Description.tar.gz"' manifest.txt | wc -l | tr -d ' ')
have=$(ls epochs | wc -l | tr -d ' ')
echo "epoch files: $have of $want; verified: $(grep -c ' ok$' verified.txt 2>/dev/null || echo 0)"
[ "$status" -eq 0 ] && [ "$have" -eq "$want" ]
