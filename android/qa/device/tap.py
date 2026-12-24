#!/usr/bin/env python3
"""Prints 'x y' of the first enabled button in a uiautomator dump whose text is one of the given words (in order)."""
import re, sys, xml.etree.ElementTree as ET
nodes = list(ET.parse(sys.argv[1]).getroot().iter('node'))
for word in [w.lower() for w in sys.argv[2:]]:
    for n in nodes:
        if (n.get('text') or '').strip().lower() == word and n.get('enabled') == 'true':
            x1, y1, x2, y2 = map(int, re.findall(r'\d+', n.get('bounds')))
            print((x1 + x2) // 2, (y1 + y2) // 2, word)
            sys.exit(0)
sys.exit(1)
