# Ink & Pip — диалог из теста голосами Silero v5_cis_base (MIT): Pip = ru_ekaterina, Ink = ru_alexandr.
# Каждая реплика в двух вариантах: обычная скорость и SSML rate=fast. Скорость ×1.15/×1.25 и паузы доводятся потом.
import os, zipfile, numpy as np, soundfile as sf, torch
from silero_stress import load_accentor
SR = 48000; os.makedirs('out/lines', exist_ok=True)
try:
    from silero import silero_tts
    model, _ = silero_tts(language='ru', speaker='v5_cis_base')
except Exception as e:
    print('pip silero failed, torch.hub:', e)
    model, _ = torch.hub.load('snakers4/silero-models', 'silero_tts', language='ru', speaker='v5_cis_base', trust_repo=True)
acc = load_accentor()
V = {'PIP': 'ru_ekaterina', 'INK': 'ru_alexandr'}
LINES = [('PIP', 'Инк, всё, я больше никогда не сплю!'), ('INK', 'Никогда? Даже сегодня?'), ('PIP', 'Сон — пустая трата времени!'),
         ('INK', 'Знаешь, треть жизни мы проводим во сне.'), ('PIP', 'Треть?! Это сколько?'), ('INK', 'Лет двадцать пять. С закрытыми глазами.'),
         ('PIP', 'Двадцать пять лет?! Сколько игр я бы прошла!')]
arr = lambda a: (a.numpy() if hasattr(a, 'numpy') else np.asarray(a)).astype(np.float32)
for i, (who, text) in enumerate(LINES):
    t = acc(text); print(i, who, t)
    sf.write(f'out/lines/{i:02d}_{who}_normal.wav', arr(model.apply_tts(text=t, speaker=V[who], sample_rate=SR)), SR)
    try:
        sf.write(f'out/lines/{i:02d}_{who}_fast.wav', arr(model.apply_tts(ssml_text=f'<speak><prosody rate="fast">{t}</prosody></speak>', speaker=V[who], sample_rate=SR)), SR)
    except Exception as e:
        print('ssml failed', e)
with zipfile.ZipFile('out/dialogue_lines.zip', 'w') as z:
    for f in sorted(os.listdir('out/lines')): z.write(f'out/lines/{f}', f)
open('out/notes.md', 'w').write('Pip = ru_ekaterina, Ink = ru_alexandr (Silero v5_cis_base, MIT). Raw lines: normal + SSML fast.\n')
