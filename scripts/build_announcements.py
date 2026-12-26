#!/usr/bin/env python3
"""Records the station announcements of the trolley: a woman in English, a man in Spanish, the woman again.

Voices: Kokoro-82M (Apache 2.0), https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX. Needs `pip install kokoro-onnx soundfile`
and ffmpeg. Give a folder with model_q8f16.onnx, af_heart.bin and em_alex.bin:
  python3 scripts/build_announcements.py <model-folder>
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile
from kokoro_onnx import Kokoro

OUT = Path(__file__).resolve().parents[1] / 'public/audio/trolley'
# Names as each voice should read them.
STATIONS = {
    'central': ('U C San Diego Central Campus', 'Yu Si San Diego, Céntral Campus'),
    'va': ('VA Medical Center', 'Vi Éi Médical Sénter'),
    'health': ('U C San Diego Health, La Hoya', 'Yu Si San Diego Jelz, La Joya'),
}


def main() -> None:
    models = Path(sys.argv[1])
    with tempfile.TemporaryDirectory() as tmp:
        voices = Path(tmp) / 'voices.npz'
        np.savez(voices, **{name: np.fromfile(models / f'{name}.bin', np.float32).reshape(-1, 1, 256) for name in ('af_heart', 'em_alex')})
        kokoro = Kokoro(str(models / 'model_q8f16.onnx'), str(voices))
        OUT.mkdir(parents=True, exist_ok=True)
        for name, (english, spanish) in STATIONS.items():
            parts = []
            for text, voice, lang in ((f'{english} is next.', 'af_heart', 'en-us'), (f'La siguiente estación, {spanish}.', 'em_alex', 'es-419'), (f'{english} is next.', 'af_heart', 'en-us')):
                print(name, lang, kokoro.tokenizer.phonemize(text, lang))
                sound, rate = kokoro.create(text, voice=voice, speed=0.94, lang=lang)
                parts += [sound * (0.12 / np.sqrt(np.mean(sound ** 2))), np.zeros(int(rate * 0.7), np.float32)]
            wav = Path(tmp) / f'{name}.wav'
            soundfile.write(wav, np.clip(np.concatenate(parts[:-1]), -1, 1), rate)
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-b:a', '40k', OUT / f'{name}.mp3'], check=True)


if __name__ == '__main__':
    main()
