#!/bin/zsh
# uso: render.sh arquivo.html saida.png LARGURA ALTURA
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --virtual-time-budget=5000 --allow-file-access-from-files \
  --window-size=$3,$4 --screenshot="$2" "file://$1" >/dev/null 2>&1
