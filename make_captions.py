#!/usr/bin/env python3
"""Build exact word-timed Ricks-Clips style captions from the locked voice alignment.

Rules enforced:
- 1..3 words per caption, <= 18 characters (fits one line at Montserrat Black 92px).
- Never cross a sentence boundary, colon, or quoted-dialogue boundary.
- Caption start = first word's speech start, end = last word's speech end (no future words).
- Strictly non-overlapping, monotone, every spoken word appears exactly once.
- Active word highlight uses the exact word index and its own [s, e] speech interval.
"""
import json
import re
from make_words import SCRIPT

FPS = 30
MAX_WORDS = 3
MAX_CHARS = 18


def norm(s):
    return s.lower().replace('ё', 'е')


def groups_from_script(words):
    clean = re.sub(r'<[^>]+>', ' ', SCRIPT)
    script_words = [m.group() for m in re.finditer(r'[^\s]+', clean)]
    assert len(script_words) == len(words), (len(script_words), len(words))
    for i, (a, b) in enumerate(zip(script_words, words)):
        assert norm(a) == norm(b['w']), (i, a, b['w'])

    def break_before(i):
        if i == 0:
            return False
        prev, cur = script_words[i - 1], script_words[i]
        # new sentence / clause / quoted line starts here
        return (bool(re.search(r'[.!?…:]$', prev))
                or cur.startswith('«')
                or prev.endswith('»')
                or prev in ('—', '–'))

    def break_after(i):
        return bool(re.search(r'[.!?…:]$', script_words[i])) or script_words[i].endswith('»')

    caps, cur = [], []
    for i, wd in enumerate(words):
        if cur and break_before(i):
            caps.append(cur)
            cur = []
        cur.append(i)
        txt = ' '.join(words[k]['w'] for k in cur)
        if len(cur) >= MAX_WORDS or len(txt) >= MAX_CHARS or break_after(i) or i == len(words) - 1:
            caps.append(cur)
            cur = []
    assert not cur
    return caps, script_words


def main():
    words = json.load(open('words_aligned.json', encoding='utf-8'))
    caps_idx, script_words = groups_from_script(words)

    import math
    caps = []
    for idx in caps_idx:
        text = ' '.join(words[k]['w'] for k in idx)
        # Never show a word before it is spoken (ceil), never keep it long after it ends.
        start = math.ceil(words[idx[0]]['s'] * FPS - 1e-6)
        end = math.ceil(words[idx[-1]]['e'] * FPS - 1e-6)
        if caps and start <= caps[-1]['end']:
            # whisper word windows can overlap by ~20 ms; shorten the previous caption
            # rather than showing the next word early.
            caps[-1]['end'] = start - 1
        if end <= start:
            end = start + 2
        caps.append({'start': start, 'end': end, 'text': text, 'wi': idx})

    # Hard verification: monotone, disjoint, exact transcript, no future words in a group.
    seen = []
    for i, c in enumerate(caps):
        assert c['start'] < c['end'], c
        if i:
            assert c['start'] > caps[i - 1]['end'], (caps[i - 1], c)
            assert c['start'] / FPS >= words[c['wi'][0]]['s'] - 0.002, (c, words[c['wi'][0]])
        assert c['end'] / FPS <= words[c['wi'][-1]]['e'] + 0.035, (c, words[c['wi'][-1]])
        seen.extend(c['wi'])
        for wi in c['wi']:
            assert words[wi]['s'] >= c['start'] / FPS - 0.035 and words[wi]['e'] <= c['end'] / FPS + 0.06
    assert seen == list(range(len(words))), 'word indices not a full ordered cover'
    assert ' '.join(script_words) == ' '.join(' '.join(words[k]['w'] for k in c['wi']) for c in caps)

    with open('web/words.js', 'w', encoding='utf-8') as f:
        f.write('export const WORDS = ' + json.dumps(words, ensure_ascii=False) + ';\n')
    with open('web/captions.js', 'w', encoding='utf-8') as f:
        f.write('export const CAPS = ' + json.dumps(caps, ensure_ascii=False) + ';\n')
    print(f'words={len(words)} captions={len(caps)} max_chars={max(len(c["text"]) for c in caps)} '
          f'max_words={max(len(c["wi"]) for c in caps)} last_end={caps[-1]["end"] / FPS:.2f}s')
    print('first:', [(round(c['start'] / FPS, 2), c['text']) for c in caps[:8]])


if __name__ == '__main__':
    main()
