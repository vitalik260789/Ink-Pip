# Ink & Pip — образцы русских голосов Silero (модель v5_cis_base, лицензия MIT — можно на монетизированном канале).
# Ударения ставит silero-stress (MIT). Результат: out/silero_picks.mp3, out/silero_all_ru.mp3, out/speakers.md
import os, subprocess, numpy as np, soundfile as sf, torch
from silero_stress import load_accentor

SR = 48000
os.makedirs('out', exist_ok=True)
try:
    from silero import silero_tts
    model, _ = silero_tts(language='ru', speaker='v5_cis_base')
except Exception as e:
    print('pip silero failed, using torch.hub:', e)
    model, _ = torch.hub.load('snakers4/silero-models', 'silero_tts', language='ru', speaker='v5_cis_base', trust_repo=True)
model.to(torch.device('cpu'))
acc = load_accentor()
ru = sorted(s for s in model.speakers if s.startswith('ru_'))
print('ru speakers:', ru)

PIP = 'Инк, всё, я больше никогда не сплю! Сон — пустая трата времени!'
INK = 'Знаешь, треть жизни мы проводим во сне. Это лет двадцать пять!'
NUM = ['один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять']

def say(text, spk):
    t = acc(text)
    a = model.apply_tts(text=t, speaker=spk, sample_rate=SR)
    return a.numpy() if hasattr(a, 'numpy') else np.asarray(a)

def write(parts, name):
    a = np.concatenate(parts).astype(np.float32); a = a / (np.abs(a).max() + 1e-9) * 0.8
    sf.write(f'out/{name}.wav', a, SR)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f'out/{name}.wav', '-af', 'loudnorm=I=-16', '-b:a', '160k', f'out/{name}.mp3'], check=True)
    os.remove(f'out/{name}.wav')

gap = lambda s: np.zeros(int(SR * s), np.float32)
md = ['# Silero v5_cis_base — русские голоса (MIT)', '']

# 1) короткая подборка: женские голоса на реплике Pip, мужские на реплике Ink
FEMALE = ['ru_ekaterina', 'ru_albina', 'ru_vika', 'ru_larisa', 'ru_aigul', 'ru_zinaida']
MALE = ['ru_eduard', 'ru_alexandr', 'ru_dmitriy', 'ru_bogdan', 'ru_igor']
picks = [(s, PIP) for s in FEMALE if s in ru][:4] + [(s, INK) for s in MALE if s in ru][:4]
parts = []; md += ['## silero_picks.mp3', '']
for n, (spk, text) in enumerate(picks):
    parts += [say(f'Голос номер {NUM[n]}.', spk), gap(0.3), say(text, spk), gap(0.9)]
    md.append(f'{n + 1}. `{spk}`')
write(parts, 'silero_picks')

# 2) все русские голоса модели (каждый говорит обе реплики)
parts = []; md += ['', '## silero_all_ru.mp3', '']
for n, spk in enumerate(ru):
    try:
        parts += [say(f'Голос {n + 1}.', spk), gap(0.25), say(PIP, spk), gap(0.35), say(INK, spk), gap(0.9)]
        md.append(f'{n + 1}. `{spk}`')
    except Exception as e:
        print('skip', spk, e)
write(parts, 'silero_all_ru')
open('out/speakers.md', 'w').write('\n'.join(md) + '\n')
print('\n'.join(md))
