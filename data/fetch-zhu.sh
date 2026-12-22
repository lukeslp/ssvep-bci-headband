#!/bin/bash
# Fetch the Zhu 2021 wearable SSVEP dataset (figshare 13560281, CC BY 4.0) and verify MD5s.
cd "$(dirname "$0")/zhu2021-wearable" || exit 1
fail=0
while read -r url name md5; do
  for try in 1 2 3 4; do
    if [ -f "$name" ] && [ "$(md5 -q "$name")" = "$md5" ]; then break; fi
    curl -sL --max-time 600 -o "$name" "$url" || sleep $((try*5))
  done
  if [ "$(md5 -q "$name")" != "$md5" ]; then echo "MD5 FAIL $name"; fail=1; fi
done < manifest.txt
echo "done fail=$fail"
