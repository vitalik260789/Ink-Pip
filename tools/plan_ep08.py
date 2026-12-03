# Episode 08 plan: shots.json, words.json, config.json, cast.js from timeline/lines.json (segments keyed to line indices).
import json, re, sys
P = sys.argv[1]
L = json.load(open(P + '/timeline/lines.json')); lines, DUR = L['lines'], L['duration']
S = lambda i, d=-0.3: round(lines[i]['start'] + d, 2)
E_ = lambda i, d=0.0: round(lines[i]['end'] + d, 2)
T = [(0.0, 'room', {'part': 'start'}), (S(11), 'seabed', {'mode': 'on'}), (S(48), 'dc', {}), (S(71, 1.4), 'street', {'mode': 'day1'}),
     (S(108), 'street', {'mode': 'week4'}), (S(118), 'seabed', {'mode': 'break'}), (S(130), 'room', {'part': 'end'})]
SFX = [(S(0, 0.3), 'hit', -12), (S(2, 0.2), 'pop', -14), (S(7, 1.0), 'pop', -14), (S(10, 1.2), 'whoosh', -10), (S(11, 0.1), 'whoosh', -12), (S(12, 2.5), 'pop', -14),
       (S(14, 2.2), 'pop', -14), (S(18, 1.6), 'whoosh', -12), (S(20, 0.8), 'pop', -14), (S(22, 0.6), 'hit', -12), (S(24, 2.5), 'pop', -14), (S(30, 2.0), 'pop', -14),
       (S(32, 0.0), 'hit', -10), (S(35, 2.5), 'pop', -12), (S(36, 0.2), 'hit', -10), (S(39, 0.6), 'pop', -14), (S(39, 3.0), 'hit', -12), (S(43, 1.0), 'whoosh', -12),
       (S(48, -0.2), 'whoosh', -12), (S(49, 0.5), 'pop', -14), (S(51, 1.0), 'hit', -12), (S(64, 1.5), 'pop', -14), (S(66, 1.0), 'pop', -12), (S(66, 1.6), 'pop', -12),
       (S(66, 2.6), 'hit', -10), (S(70, 0.0), 'pop', -12), (S(70, 0.5), 'pop', -12), (S(70, 1.0), 'hit', -8), (S(71, 1.2), 'whoosh', -12), (S(71, 0.5), 'pop', -12),
       (S(74, 1.0), 'pop', -14), (S(76, 2.5), 'hit', -12), (S(84, 1.0), 'pop', -14), (S(85, 0.1), 'whoosh', -14), (S(88, 2.5), 'pop', -14), (S(91, 0.0), 'hit', -12),
       (S(98, 1.0), 'pop', -14), (S(100, 1.5), 'pop', -14), (S(105, 1.0), 'pop', -14), (S(108, -0.2), 'whoosh', -14), (S(108, 0.3), 'hit', -12), (S(112, 1.0), 'pop', -14),
       (S(115, 2.0), 'pop', -14), (S(118, -0.2), 'whoosh', -14), (S(119, 2.0), 'hit', -10), (S(121, 1.0), 'hit', -12), (S(125, 0.3), 'pop', -12), (S(127, 1.0), 'pop', -14),
       (S(130, -0.2), 'whoosh', -14), (S(131, 1.0), 'hit', -12), (S(133, 1.0), 'pop', -14), (S(146, 0.0), 'pop', -12)]
shots = []
for i, (a, kind, prm) in enumerate(T):
    b = T[i + 1][0] if i + 1 < len(T) else DUR
    spoken = ' '.join(l['text'] for l in lines if a - 0.2 <= l['start'] < b - 0.2)
    sfx = [{'at': round(t - a, 2), 'name': n, 'gain': gn} for t, n, gn in SFX if a <= t < b]
    tr = {'type': 'cut'} if i == 0 else {'type': 'fade', 'dur': 0.3}
    shots.append({'id': 's%03d' % (i + 1), 'start': a, 'end': round(b, 2), 'line': spoken, 'scene': kind, 'kind': kind, 'params': prm, 'in': tr, 'sfx': sfx, 'captions': True})
music = [{'start': 0, 'end': S(11), 'mood': 'playful', 'intensity': 0.45}, {'start': S(11), 'end': S(32), 'mood': 'wonder', 'intensity': 0.45}, {'start': S(32), 'end': S(48), 'mood': 'mystery', 'intensity': 0.45},
         {'start': S(48), 'end': S(71), 'mood': 'wonder', 'intensity': 0.45}, {'start': S(71), 'end': S(108), 'mood': 'tension', 'intensity': 0.45}, {'start': S(108), 'end': S(118), 'mood': 'hopeful', 'intensity': 0.45},
         {'start': S(118), 'end': S(130), 'mood': 'mystery', 'intensity': 0.45}, {'start': S(130), 'end': DUR, 'mood': 'playful', 'intensity': 0.5}]
TITLE = 'What If the Internet Shut Down for a Month?'
json.dump({'title': TITLE, 'duration': DUR, 'shots': shots, 'music': music}, open(P + '/story/shots.json', 'w'), indent=1)
words = []
for l in lines:
    toks = l['text'].split(); wts = [len(re.sub(r'[^A-Za-z0-9]', '', t)) + 1.5 for t in toks]; tot = sum(wts); d = l['end'] - l['start'] - 0.1; t = l['start'] + 0.03
    for tok, w in zip(toks, wts): dd = d * w / tot; words.append({'word': tok, 'start': round(t, 3), 'end': round(t + dd * 0.92, 3)}); t += dd
json.dump({'source': 'kokoro lines (proportional)', 'words': words}, open(P + '/timeline/words.json', 'w'))
cfg = {'title': TITLE, 'aspect': '16:9', 'resolution': '1080p', 'fps': 24, 'style': 'inkworld', 'voiceover': 'input/voiceover.wav', 'duration': DUR, 'captions': True, 'bars': 0,
       'fadeIn': 0.0, 'fadeOut': 0.6, 'music': {'enabled': True, 'gainDb': -16, 'seed': 8}, 'sfx': {'enabled': True, 'gainDb': -6}, 'loudness': -14, 'compress': True, 'lra': 3}
json.dump(cfg, open(P + '/config.json', 'w'), indent=1)
cast = open(P + '/../ep02-day-1-hour/scenes/cast.js').read().split('export const LINES')[0]
cast += 'export const LINES = [\n' + ',\n'.join("  ['%s', %.3f, %.3f]" % (l['who'], l['start'], l['end']) for l in lines) + '];\n'
cast += "export const talkOf = (who, gT) => { const L = LINES.find(l => l[0] === who && gT >= l[1] && gT <= l[2]); return L ? talkAmount(gT, L[1], L[2]) : 0; };\n"
open(P + '/scenes/cast.js', 'w').write(cast)
print(len(shots), 'shots', DUR); [print(s['id'], s['kind'], s['params'], s['start'], s['end']) for s in shots]
