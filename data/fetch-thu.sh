#!/bin/bash
# Fetch the Tsinghua SSVEP Benchmark (Wang 2017, 35 subjects) and BETA (Liu 2020, 70 subjects).
# Source: https://bci.med.tsinghua.edu.cn/download.html . Size is checked against Content-Length.
B=https://bci.med.tsinghua.edu.cn/upload
get() { # url dest
  local url=$1 dest=$2 want
  want=$(curl -sI --max-time 60 "$url" | awk 'tolower($1)=="content-length:"{print $2}' | tr -d '\r')
  for try in 1 2 3 4 5; do
    [ -f "$dest" ] && [ "$(stat -f%z "$dest")" = "$want" ] && { echo "ok $dest $want"; return 0; }
    curl -sL --max-time 3600 -C - -o "$dest" "$url" || sleep $((try*10))
  done
  [ "$(stat -f%z "$dest")" = "$want" ] && echo "ok $dest" || echo "SIZE FAIL $dest"
}
case "$1" in
  benchmark)
    mkdir -p "$(dirname "$0")/thu-benchmark" && cd "$(dirname "$0")/thu-benchmark" || exit 1
    for f in Readme.txt Sub_info.txt 64-channels.loc Freq_Phase.mat; do get "$B/yijun/$f" "$f"; done
    for i in $(seq 1 35); do get "$B/yijun/S$i.mat.7z" "S$i.mat.7z"; done ;;
  beta)
    mkdir -p "$(dirname "$0")/beta" && cd "$(dirname "$0")/beta" || exit 1
    for f in note.pdf description.pdf; do get "$B/liubingchuan/$f" "$f"; done
    for r in S1-S10 S11-S20 S21-S30 S31-S40 S41-S50 S51-S60 S61-S70; do get "$B/liubingchuan/$r.tar.gz" "$r.tar.gz"; done ;;
esac
echo "done $1"
