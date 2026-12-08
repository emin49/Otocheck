"""docs/ içeriğini tek dosyalık doküman görüntüleyiciye (site/index.html) gömer.
Kullanım: python3 docs/tools/build_site.py <template.html> <çıktı.html>"""
import base64, json, re, sys
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent
APPENDIX = [
    ('A', 'schema.prisma', 'Prisma şema taslağı', 'prisma'),
    ('B', 'raw-sql-constraints.sql', 'Kısıtlar, trigger, RLS (taslak)', 'sql'),
    ('C', 'constraint-tests.sql', 'DB kısıt testleri (Faz 2)', 'sql'),
]


def inline_images(md: str) -> str:
    def rep(m):
        f = DOCS / m.group(2)
        if not f.exists():
            return m.group(0)
        return f'![{m.group(1)}](data:image/png;base64,{base64.b64encode(f.read_bytes()).decode()})'
    return re.sub(r'!\[([^\]]*)\]\((assets/[^)]+\.png)\)', rep, md)


def main(template: str, out: str) -> None:
    docs = []
    for f in sorted(DOCS.glob('[0-9][0-9]-*.md')):
        md = inline_images(f.read_text())
        title = re.sub(r'^#\s*\d+\s*[—-]\s*', '', md.splitlines()[0]).strip()
        docs.append({'id': f'd-{f.name[:2]}', 'num': f.name[:2], 'file': f.name, 'title': title, 'md': md})
    docs.append({'id': 'd-readme', 'num': '·', 'file': 'README.md', 'title': 'Dizin ve durum',
                 'md': (DOCS / 'README.md').read_text()})
    for num, name, title, lang in APPENDIX:
        body = (DOCS / 'appendix' / name).read_text()
        md = f'# Ek {num} · {title}\n\n> Dosya: `docs/appendix/{name}` · Güncel kaynak: `infrastructure/database/`.\n\n```{lang}\n{body}\n```\n'
        docs.append({'id': f'd-ek-{num.lower()}', 'num': num, 'file': f'appendix/{name}', 'title': title, 'md': md})
    bench = DOCS / 'appendix' / 'rls-benchmark.md'
    docs.append({'id': 'd-ek-d', 'num': 'D', 'file': 'appendix/rls-benchmark.md', 'title': 'RLS ek yükü ölçümü',
                 'md': bench.read_text()})
    data = json.dumps(docs, ensure_ascii=False).replace('</', '<\\/')
    Path(out).write_text(Path(template).read_text().replace('__DATA__', data))
    print(f'{len(docs)} doküman → {out}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
