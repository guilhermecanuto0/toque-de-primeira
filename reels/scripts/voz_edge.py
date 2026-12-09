#!/usr/bin/env python3
"""Narração grátis com as vozes neurais da Microsoft (as mesmas do Azure) via edge-tts.

Uso: python3 voz_edge.py <texto.txt> <saida.mp3> <saida.json> [voz] [velocidade] [tom, ex.: -4Hz]
Grava o áudio e um JSON com o tempo de cada palavra: [{"w": "Cachoeiro", "s": 0.12, "e": 0.61}, ...]
"""
import asyncio
import json
import sys

import edge_tts


async def main():
    txt, mp3, out_json = sys.argv[1:4]
    voice = sys.argv[4] if len(sys.argv) > 4 else "pt-BR-AntonioNeural"
    rate = sys.argv[5] if len(sys.argv) > 5 else "+8%"
    pitch = sys.argv[6] if len(sys.argv) > 6 and sys.argv[6] else "+0Hz"
    text = open(txt, encoding="utf-8").read().strip()
    com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    words = []
    with open(mp3, "wb") as f:
        async for chunk in com.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                s = chunk["offset"] / 1e7
                words.append({"w": chunk["text"], "s": round(s, 3), "e": round(s + chunk["duration"] / 1e7, 3)})
    if not words:
        raise SystemExit("edge-tts não devolveu o tempo das palavras")
    json.dump(words, open(out_json, "w", encoding="utf-8"), ensure_ascii=False)


asyncio.run(main())
