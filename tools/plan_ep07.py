# Episode 07 plan: shots.json, words.json, config.json, cast.js from timeline/lines.json (segments keyed to line indices).
import json, re, sys
P = sys.argv[1]
L = json.load(open(P + '/timeline/lines.json')); lines, DUR = L['lines'], L['duration']
S = lambda i, d=-0.3: round(lines[i]['start'] + d, 2)
E_ = lambda i, d=0.0: round(lines[i]['end'] + d, 2)
T = [(0.0, 'room', {'part': 'start'}), (S(10), 'brain', {'mode': 'day'}), (S(28), 'brain', {'mode': 'wash'}), (S(50), 'brain', {'mode': 'tired'}),
     (S(72), 'brain', {'mode': 'dream'}), (S(92), 'sea', {}), (S(114), 'room', {'part': 'end'})]
SFX = [(S(0, 0.4), 'pop', -14), (S(5, 1.6), 'hit', -12), (S(7, 1.0), 'hit', -12), (S(9, 1.4), 'whoosh', -8), (S(10, 0.1), 'pop', -12), (S(11, 2.2), 'hit', -14),
       (S(12, 1.4), 'whoosh', -12), (S(15, 2.6), 'pop', -12), (S(19, 1.6), 'hit', -12), (S(21, 2.4), 'pop', -14), (S(21, 3.0), 'pop', -14), (S(25, 0.7), 'hit', -8),
       (S(27, 1.2), 'whoosh', -12), (S(28, 0.2), 'whoosh', -10), (S(31, 1.6), 'whoosh', -12), (S(35, 0.4), 'pop', -14), (S(38, 0.7), 'hit', -12), (S(41, 1.2), 'pop', -14),
       (S(49, 1.0), 'whoosh', -10), (S(50, -0.2), 'whoosh', -16), (S(52, 1.7), 'hit', -8), (S(53, 0.4), 'hit', -12), (S(57, 0.6), 'pop', -14), (S(57, 4.6), 'hit', -12),
       (S(61, 0.3), 'hit', -10), (S(62, 0.4), 'hit', -10), (S(69, 0.2), 'pop', -14), (S(71, 3.6), 'hit', -12), (S(72, -0.2), 'whoosh', -14), (S(75, 0.2), 'whoosh', -14),
       (S(77, -0.1), 'pop', -12), (S(81, 2.0), 'hit', -12), (S(82, 2.5), 'pop', -12), (S(88, 0.4), 'hit', -10), (S(91, 1.4), 'whoosh', -10), (S(92, -0.2), 'whoosh', -14),
       (S(93, 2.2), 'pop', -12), (S(97, 2.4), 'pop', -12), (S(101, 0.6), 'pop', -14), (S(103, 1.8), 'hit', -12), (S(107, 1.4), 'pop', -14), (S(109, 1.4), 'pop', -14),
       (S(114, -0.2), 'whoosh', -14), (S(117, 1.4), 'hit', -12), (S(121, 0.2), 'pop', -16), (S(122, 0.0), 'pop', -12)]
shots = []
for i, (a, kind, prm) in enumerate(T):
    b = T[i + 1][0] if i + 1 < len(T) else DUR
    spoken = ' '.join(l['text'] for l in lines if a - 0.2 <= l['start'] < b - 0.2)
    sfx = [{'at': round(t - a, 2), 'name': n, 'gain': gn} for t, n, gn in SFX if a <= t < b]
    tr = {'type': 'cut'} if i == 0 else {'type': 'fade', 'dur': 0.3}
    shots.append({'id': 's%03d' % (i + 1), 'start': a, 'end': round(b, 2), 'line': spoken, 'scene': kind, 'kind': kind, 'params': prm, 'in': tr, 'sfx': sfx, 'captions': True})
music = [{'start': 0, 'end': S(10), 'mood': 'playful', 'intensity': 0.45}, {'start': S(10), 'end': S(28), 'mood': 'wonder', 'intensity': 0.45}, {'start': S(28), 'end': S(50), 'mood': 'hopeful', 'intensity': 0.45},
         {'start': S(50), 'end': S(72), 'mood': 'tension', 'intensity': 0.45}, {'start': S(72), 'end': S(92), 'mood': 'mystery', 'intensity': 0.45},
         {'start': S(92), 'end': S(114), 'mood': 'wonder', 'intensity': 0.45}, {'start': S(114), 'end': DUR, 'mood': 'playful', 'intensity': 0.5}]
TITLE = 'What If You Never Slept?'
json.dump({'title': TITLE, 'duration': DUR, 'shots': shots, 'music': music}, open(P + '/story/shots.json', 'w'), indent=1)
words = []
for l in lines:
    toks = l['text'].split(); wts = [len(re.sub(r'[^A-Za-z0-9]', '', t)) + 1.5 for t in toks]; tot = sum(wts); d = l['end'] - l['start'] - 0.1; t = l['start'] + 0.03
    for tok, w in zip(toks, wts): dd = d * w / tot; words.append({'word': tok, 'start': round(t, 3), 'end': round(t + dd * 0.92, 3)}); t += dd
json.dump({'source': 'kokoro lines (proportional)', 'words': words}, open(P + '/timeline/words.json', 'w'))
cfg = {'title': TITLE, 'aspect': '16:9', 'resolution': '1080p', 'fps': 24, 'style': 'inkworld', 'voiceover': 'input/voiceover.wav', 'duration': DUR, 'captions': True, 'bars': 0,
       'fadeIn': 0.0, 'fadeOut': 0.6, 'music': {'enabled': True, 'gainDb': -16, 'seed': 7}, 'sfx': {'enabled': True, 'gainDb': -6}, 'loudness': -14, 'compress': True, 'lra': 3}
json.dump(cfg, open(P + '/config.json', 'w'), indent=1)
cast = open(P + '/../ep02-day-1-hour/scenes/cast.js').read().split('export const LINES')[0]
cast += 'export const LINES = [\n' + ',\n'.join("  ['%s', %.3f, %.3f]" % (l['who'], l['start'], l['end']) for l in lines) + '];\n'
cast += "export const talkOf = (who, gT) => { const L = LINES.find(l => l[0] === who && gT >= l[1] && gT <= l[2]); return L ? talkAmount(gT, L[1], L[2]) : 0; };\n"
open(P + '/scenes/cast.js', 'w').write(cast)
print(len(shots), 'shots', DUR); [print(s['id'], s['kind'], s['params'], s['start'], s['end']) for s in shots]
