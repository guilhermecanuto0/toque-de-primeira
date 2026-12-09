#!/bin/zsh
# Renderiza todos os PNGs da Direção B a partir das páginas pg-*.html
F="${0:A:h}"; P="$F/../png"; R="$F/render.sh"
node "$F/gerar.cjs" || exit 1
"$R" "$F/pg-avatar.html"        "$P/avatar.png"                 1080 1080
"$R" "$F/pg-logo-claro.html"    "$P/logo-horizontal-claro.png"  1600 640
"$R" "$F/pg-logo-escuro.html"   "$P/logo-horizontal-escuro.png" 1600 640
"$R" "$F/pg-logo-vertical.html" "$P/logo-vertical.png"          1600 900
"$R" "$F/pg-capa-reel.html"     "$P/capa-reel.png"              1080 1920
"$R" "$F/pg-capa-reel-plantao.html" "$P/capa-reel-plantao.png" 1080 1920
"$R" "$F/pg-selo-reel.html"     "$P/selo-reel.png"              1080 420
"$R" "$F/pg-destaques.html"     "$P/destaques.png"              1600 420
"$R" "$F/pg-teste-pequeno.html" "$P/teste-pequeno.png"          1200 440
node "$F/rascunhos.cjs" && "$R" "$F/rascunhos.html" "$P/rascunhos.png" 1000 1660
ls -la "$P"
