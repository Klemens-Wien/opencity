#!/bin/bash
# Gibt den Weltdaten einer fertigen Fassung einen eigenen Ordnernamen, damit kein Browser alte und neue Karten mischt.
# Aufruf: tools/welt_name.sh <dist-Ordner> <Name>
set -e; D=$1; N=$2; [ -d "$D/world" ] || { echo "kein world-Ordner in $D"; exit 1; }
sed -i "s#world/\(height\.bin\|haus\.bin\|meta\.json\|roads\.bin\|landmarks\.json\|ubahn\.json\|airport\.json\|map\.webp\|flow\.webp\|r_\)#$N/\1#g" "$D"/assets/*.js
if grep -oE '[^a-z]world/[a-z_]+' "$D"/assets/*.js; then echo "Pfad übersehen"; exit 1; fi; mv "$D/world" "$D/$N"
