#!/usr/bin/env python3
"""Align the exact narration transcript to Whisper token timings (monotonic DP)."""
import json
import re

SCRIPT = """<breath>Пираты поднимали торговый флаг, и торговые суда сами подпускали их к борту.<short pause>Дело в том, что в море флаг — это не украшение, а документ.<short pause>Чёрный флаг с черепом означал: перед тобой пират, беги или готовься к бою.<short pause>Поэтому пираты шли под чужим флагом: торговым, рыбацким или флагом «терпящего бедствие».<short pause>Жертва видела мирное судно и не меняла курс.<short pause><chuckles>Капитаны смеялись: «Пираты под торговым флагом?»<short pause>«Да это просто купцы с плохой репутацией».<short pause>«Может, они ещё и рыбу нам продадут?»<long pause>Но через час «торговое судно» подходило ближе.<short pause>На мачте дёргали верёвку — и торговый флаг падал.<short pause><gasp>На его месте поднимался чёрный.<short pause>Было уже поздно: расстояние сократилось до броска.<short pause>И вот здесь самое странное: пираты не гнались за кораблями.<short pause>Они заставляли корабли сами подойти к ним.<short pause><chuckles>Это как если бы грабитель стучался в дверь не с оружием, а с пиццей.<long pause>Капитаны думали, что флаг говорит, кто перед ними.<short pause>А пираты использовали флаг как маску.<short pause>Флаг не защищал — он обманывал.<long pause>На палубе лежал торговый флаг, а над мачтой уже развевался чёрный."""


def norm(s):
    s = s.lower().replace('ё', 'е')
    return ''.join(c for c in s if c.isalpha() or c.isdigit())


def main():
    d = json.load(open('whisper_out.json'))
    chars, times = [], []
    for seg in d['transcription']:
        for tok in seg['tokens']:
            t = tok['text'].strip()
            if not t or t.startswith('[_') or t.endswith('_]'):
                continue
            a = tok['offsets']['from'] / 1000.0
            b = tok['offsets']['to'] / 1000.0
            ct = norm(t)
            if not ct:
                continue
            for i, ch in enumerate(ct):
                chars.append(ch)
                frac = (i + 0.5) / len(ct)
                times.append(a + (b - a) * frac)

    clean = re.sub(r'<[^>]+>', ' ', SCRIPT)
    words, cs = [], 0
    for m in re.finditer(r'[^\s]+', clean):
        n = norm(m.group())
        words.append((m.group(), cs, cs + len(n)))
        cs += len(n)
    T = ''.join(norm(w[0]) for w in words)
    N, M = len(T), len(chars)
    print('target chars', N, 'whisper chars', M, 'words', len(words))

    match, mismatch, gap = 2.0, -1.0, -1.2
    prev = [(-1e9, 0) for _ in range(M + 1)]
    prev[0] = (0.0, -1)
    back = []
    for i in range(1, N + 1):
        cur = [(-1e9, 0) for _ in range(M + 1)]
        row = [0] * (M + 1)
        cur[0] = (prev[0][0] + gap, -1)
        row[0] = 1
        tc = T[i - 1]
        for j in range(1, M + 1):
            best, src = prev[j][0] + gap, -1
            if cur[j - 1][0] + gap > best:
                best, src = cur[j - 1][0] + gap, -2
            s = prev[j - 1][0] + (match if tc == chars[j - 1] else mismatch)
            if s > best:
                best, src = s, j - 1
            cur[j] = (best, src)
            row[j] = 1 if src == -1 else (2 if src == -2 else 3)
        back.append(row)
        prev = cur

    i, j = N, M
    align = {}
    while i > 0 or j > 0:
        if i == 0:
            j -= 1
            continue
        op = back[i - 1][j]
        if op == 3:
            align[i - 1] = j - 1
            i -= 1; j -= 1
        elif op == 1:
            i -= 1
        else:
            j -= 1

    out = []
    for wd, a, b in words:
        idx = [align[k] for k in range(a, b) if k in align]
        if idx:
            s = times[min(idx)]
            e = max(times[max(idx)] + 0.08, times[max(idx)] + 0.06)
        else:
            s = e = (out[-1]['e'] if out else 0.0)
        out.append({'w': wd, 's': round(s, 3), 'e': round(e, 3)})

    for k in range(1, len(out)):
        if out[k]['s'] < out[k - 1]['e'] - 0.02:
            out[k]['s'] = out[k - 1]['e']
        if out[k]['e'] < out[k]['s'] + 0.04:
            out[k]['e'] = out[k]['s'] + 0.06
    print('first', out[:5])
    print('last', out[-5:])
    print('span', out[0]['s'], out[-1]['e'])
    json.dump(out, open('words_aligned.json', 'w'), ensure_ascii=False)


if __name__ == '__main__':
    main()
