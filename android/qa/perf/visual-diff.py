#!/usr/bin/env python3
"""Compare the __a / __b screenshot pairs written by visual-compare.cjs: share of pixels that differ (any channel > 16),
and a diff image (red) for every pair that is not identical. Usage: python3 visual-diff.py DIR [--limit 0.0]"""
import sys, os, glob
from PIL import Image, ImageChops
import numpy as np
d = sys.argv[1]; limit = float(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else 0.0
rows, bad = [], 0
for a in sorted(glob.glob(os.path.join(d, '*__a.png'))):
    b = a[:-7] + '__b.png'; name = os.path.basename(a)[:-7]
    if not os.path.exists(b): rows.append((name, 'missing b', None)); bad += 1; continue
    ia, ib = Image.open(a).convert('RGB'), Image.open(b).convert('RGB')
    if ia.size != ib.size: rows.append((name, f'size {ia.size} vs {ib.size}', None)); bad += 1; continue
    x, y = np.asarray(ia, dtype=np.int16), np.asarray(ib, dtype=np.int16)
    m = (np.abs(x - y) > 16).any(axis=2); share = m.mean() * 100
    if share > limit:
        bad += 1; out = np.asarray(ia).copy() // 3; out[m] = [255, 0, 0]; Image.fromarray(out.astype('uint8')).save(os.path.join(d, name + '__diff.png'))
    rows.append((name, f'{share:.3f}% differ', share))
for n, s, _ in rows: print(f'{n:52} {s}')
print(f'{len(rows)} pairs, {bad} over {limit}%')
