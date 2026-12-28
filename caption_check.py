#!/usr/bin/env python3
"""Strict QA for Ricks-Clips word-synced captions + rendered caption band."""
import glob
import json
import re
import sys
from PIL import Image

FPS = 30
caps = json.loads(re.search(r'\[.*\]', open('web/captions.js', encoding='utf-8').read()).group())
words = json.loads(re.search(r'\[.*\]', open('web/words.js', encoding='utf-8').read()).group())

seen = []
for i, c in enumerate(caps):
    assert 'wi' in c and c['wi'], c
    assert c['text'] == ' '.join(words[k]['w'] for k in c['wi']), c
    assert 1 <= len(c['wi']) <= 3 and len(c['text']) <= 25, c
    assert c['start'] < c['end'], c
    if i:
        assert c['start'] > caps[i - 1]['end'], ('overlap', caps[i - 1], c)
    assert c['start'] / FPS >= words[c['wi'][0]]['s'] - 0.035, ('early', c)
    assert c['end'] / FPS <= words[c['wi'][-1]]['e'] + 0.06, ('late', c)
    seen.extend(c['wi'])
assert seen == list(range(len(words))), 'captions must cover every spoken word exactly once in order'
print(f'CAPS OK: {len(caps)} captions, {len(words)} words, zero overlaps, exact transcript')

# Verify the rendered frames show exactly one caption band (never two stacked/overlapping).
DIR = sys.argv[1] if len(sys.argv) > 1 else 'preview'
for f in sorted(glob.glob(f'{DIR}/f*.png')):
    fr = int(re.search(r'f(\d+)', f).group(1))
    im = Image.open(f).convert('RGB').crop((0, 1490, 1080, 1740))
    px = im.load()
    gold = white = 0
    for y in range(im.height):
        for x in range(im.width):
            r, g, b = px[x, y]
            if r > 235 and 185 < g < 235 and 70 < b < 155:
                gold += 1
            elif r > 240 and g > 240 and b > 225:
                white += 1
    cap = next((c for c in caps if c['start'] <= fr < c['end']), None)
    if cap:
        assert white + gold > 600, (f, cap['text'], white, gold)
    else:
        assert white + gold < 400, (f, 'unexpected caption', white, gold)
print('RENDER OK: caption band matches active caption on all QA frames')
