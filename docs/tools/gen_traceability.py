#!/usr/bin/env python3
"""Regenerates docs/26-traceability-matrix.md from 06, 11 and 12. Usage: python3 docs/tools/gen_traceability.py"""
import re, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def rd(n): return open(os.path.join(D, n), encoding='utf-8').read().splitlines()
us = {}
for line in rd('11-user-stories.md'):
    m = re.match(r'\| (US-\d{3}) \| (.+?) \| (.+?) \| (\d+) \| (\S+) \|', line)
    if m: us[m.group(1)] = dict(fr=m.group(3), rel=m.group(5), ac=[])
for line in rd('12-acceptance-criteria.md'):
    m = re.match(r'\| (AC-\d{3}) \| (US-\d{3}) \|', line)
    if m: us[m.group(2)]['ac'].append(m.group(1))
for v in us.values(): v['ac'].sort()
frs, frmod, mod = [], {}, None
for line in rd('06-functional-requirements.md'):
    h = re.match(r'## (M\d+) — (.+?) \((BRQ[^)]*)\)', line)
    if h: mod = h.groups()
    m = re.match(r'\| (FR-\d{3}) \| .+ \| (\w) \| (\S+) \|$', line.strip())
    if m: frs.append(m.groups()); frmod[m.group(1)] = mod
def expand(s):
    out = set()
    for a, b in re.findall(r'FR-(\d{3})(?:[–-](\d{3}))?', s):
        a = int(a); b = int(b) if b else a
        out.update(f'FR-{i:03d}' for i in range(a, b + 1))
    return out
cov = {}
for k, v in us.items():
    for f in expand(v['fr']): cov.setdefault(f, []).append(k)
def rng(lst):
    if not lst: return '—'
    n = [int(x[3:]) for x in lst]
    if len(n) > 1 and n == list(range(n[0], n[-1] + 1)): return f'{lst[0]}…{lst[-1]}'
    return ', '.join(lst)
L = ['# 26 — İzlenebilirlik Matrisi', '',
     '> Bu doküman [06](06-functional-requirements.md), [11](11-user-stories.md) ve [12](12-acceptance-criteria.md) dosyalarından `docs/tools/gen_traceability.py` ile **üretilir**; elle düzenlenmez.',
     '> Zincir: **BRQ → FR → US → AC → TC** (TC numarası AC ile aynıdır — [22 §3](22-test-strategy.md)).', '',
     '## 1. Kullanıcı hikâyesi → kabul kriteri → test', '', '| US | FR | AC | TC | Sürüm |', '|---|---|---|---|---|']
for k, v in us.items():
    L.append(f"| {k} | {v['fr']} | {rng(v['ac'])} | {rng([a.replace('AC', 'TC') for a in v['ac']])} | {v['rel']} |")
L += ['', '## 2. Fonksiyonel gereksinim kapsamı', '', '| FR | Modül | BRQ | Öncelik | Sürüm | Karşılayan US | Durum |', '|---|---|---|---|---|---|---|']
gaps = []
for f, p, r in frs:
    m = frmod[f]; u = cov.get(f, [])
    if u: st = 'Kapsandı'
    elif r != 'MVP': st = 'MVP sonrası — hikâye ilgili fazda yazılacak'
    else: st = 'EKSİK: MVP ama hikâyesi yok'; gaps.append(f)
    L.append(f"| {f} | {m[0]} {m[1]} | {m[2]} | {p} | {r} | {', '.join(u) or '—'} | {st} |")
mvp = [f for f, p, r in frs if r == 'MVP']
L += ['', '## 3. Özet', '',
      f"- Toplam FR: **{len(frs)}** · MVP FR: **{len(mvp)}** · Hikâyeyle kapsanan MVP FR: **{sum(f in cov for f in mvp)}**",
      f"- Kullanıcı hikâyesi: **{len(us)}** · Kabul kriteri: **{sum(len(v['ac']) for v in us.values())}** (+ 6 çapraz kesen AC-X)",
      f"- Hikâyesi olmayan MVP FR: **{', '.join(gaps) if gaps else 'yok'}**",
      f"- Kabul kriteri olmayan hikâye: **{', '.join(k for k, v in us.items() if not v['ac']) or 'yok'}**"]
open(os.path.join(D, '26-traceability-matrix.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print('gaps:', gaps)
