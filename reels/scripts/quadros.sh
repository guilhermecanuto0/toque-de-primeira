#!/bin/zsh
# Folha de quadros de um reel: ./scripts/quadros.sh out/x.mp4 saida.jpg t1 t2 ...
v=$1; o=$2; shift 2; tmp=$(mktemp -d); i=0
for t in "$@"; do ffmpeg -v error -y -ss $t -i "$v" -frames:v 1 -vf "scale=360:640" "$tmp/$(printf %02d $i).png"; i=$((i+1)); done
ffmpeg -v error -y -pattern_type glob -i "$tmp/*.png" -vf "tile=${#@}x1" "$o"; rm -rf "$tmp"
