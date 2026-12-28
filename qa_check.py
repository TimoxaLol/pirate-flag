#!/usr/bin/env python3
"""Fail if any QA preview frame is black or visually flat (Pillow only)."""
import glob
import sys
from PIL import Image, ImageStat

DIR = sys.argv[1] if len(sys.argv) > 1 else 'preview'
bad = []
for f in sorted(glob.glob(f'{DIR}/f*.png')):
    im = Image.open(f).convert('RGB')
    w, h = im.size
    im = im.crop((0, 0, w, int(h * 1500 / 1920)))
    st = ImageStat.Stat(im)
    m = sum(st.mean) / 3
    s = sum(st.stddev) / 3
    if m < 8 or s < 12:
        bad.append((f, round(m, 1), round(s, 1)))
print('BLACK/DULL:', bad)
assert not bad
