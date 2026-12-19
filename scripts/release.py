"""Create allowlisted public downloads, plus optional local archives."""
import argparse
import hashlib
from pathlib import Path
import os
import shutil
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
out = root / 'release'
runtime = [
    'SKILL.md', 'LICENSE', 'agents/openai.yaml',
    'assets/wishboard.html', 'assets/brand/wordmark.svg', 'assets/brand/wordmark.png', 'assets/brand/icon.png', 'assets/brand/wishboard.svg',
    'scripts/wishboard.mjs', 'scripts/report.mjs', 'references/catalog.json',
    'references/demo-results.json', 'references/templates.json', 'examples/template.json', 'references/agent.md','references/reporting.md', 'references/usage.md', 'references/使用与转交.md',
    'references/THIRD-PARTY-NOTICES.txt', 'examples/含汇总的门店明细.csv',
    'examples/门店晨报.html', 'examples/整理后门店明细.csv',
    'examples/风格与组件图鉴.html', 'examples/店铺经营.csv', 'examples/店铺经营概览.html',
]
source = [
    'tests/review.test.mjs',
    *[f'docs/demo/{topic}{suffix}' for topic in ('channels','refunds','sales','mix')
      for suffix in ('.txt','.md','.json','-A.html','-B.html','-C.html','-D.html')],
    'docs/weekly.html', 'docs/share.html', 'examples/weekly.md', 'assets/brand/weekly.png',
    'docs/demo-results.json', 'docs/choices/channels.png','docs/choices/mix.png','docs/choices/refunds.png','docs/choices/sales.png',
    'AGENTS.md', 'README.md', 'README.en.md', 'CONTRIBUTING.md',
    'index.html', 'package.json', 'package-lock.json', 'vite.config.js',
    '.gitignore', '.gitattributes', 'docs/index.html', 'docs/.nojekyll','docs/templates.json',
    'scripts/package.mjs', 'scripts/notices.mjs', 'scripts/release.py',
    'assets/brand/editor.png', 'assets/brand/gallery.png',
    'platforms/README.md', 'platforms/workbuddy/entry.md',
    'platforms/doubao/SKILL.md', 'platforms/doubao/guide.md',
    'src/insights.js','src/Reading.jsx','src/windows.js','src/options.js','src/series.js','src/share.js',
    'tests/agent.test.mjs','tests/reading.mjs',
    'src/Comparison.jsx','src/choices.js','src/TemplateGallery.jsx','src/templates.css','src/templates.js','src/Dialogs.jsx', 'src/Explorer.jsx', 'src/GitHub.jsx', 'src/Palette.jsx',
    'src/catalog.js', 'src/cli.js', 'src/data.js', 'src/github-source.js',
    'src/github.css', 'src/import.js', 'src/io.js', 'src/main.jsx', 'src/report.js',
    'src/style.css', 'src/summaries.js', 'src/viz.jsx',
    'tests/choices.test.mjs','tests/choices.mjs','tests/templates.test.mjs','tests/browser.mjs', 'tests/data.test.mjs', 'tests/launch.mjs',
    'tests/preview.mjs', 'tests/report.test.mjs', 'tests/release.py',
]


def data(name):
    path = root / name
    if not path.is_file() or path.is_symlink() or root not in path.resolve().parents:
        raise ValueError(name)
    return path.read_bytes()


def archive(target, entries):
    tmp = target.with_suffix('.tmp')
    with ZipFile(tmp, 'w', compression=ZIP_DEFLATED) as z:
        for name, payload in sorted(entries.items()):
            meta = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            meta.compress_type = ZIP_DEFLATED
            meta.create_system = 3
            meta.external_attr = 0o100644 << 16
            z.writestr(meta, payload)
    with ZipFile(tmp) as z:
        assert not z.testzip() and len(z.namelist()) == len(entries)
    os.replace(tmp, target)
    print(target.name, len(entries), target.stat().st_size)
    return target


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--local', action='store_true', help='also write the two legacy local ZIPs in the parent directory')
    local = args.parse_args().local
    out.mkdir(exist_ok=True)
    regular = {'wishboard/' + p: data(p) for p in runtime}
    workbuddy = {p: data(p) for p in runtime if p != 'agents/openai.yaml'}
    workbuddy['SKILL.md'] = workbuddy['SKILL.md'].replace(b'# Wishboard\n', b'# Wishboard\n\n'+data('platforms/workbuddy/entry.md')+b'\n', 1)
    doubao = {
        'SKILL.md': data('platforms/doubao/SKILL.md'),
        'LICENSE': data('LICENSE'),
        'references/demo-results.json': data('references/demo-results.json'),
        'references/guide.md': data('platforms/doubao/guide.md'),
        'references/catalog.json': data('references/catalog.json'),
        'references/templates.json':data('references/templates.json'),
        'references/THIRD-PARTY-NOTICES.txt': data('references/THIRD-PARTY-NOTICES.txt'),
        'assets/icon.png': data('assets/brand/icon.png'),
        'assets/gallery.png': data('assets/brand/gallery.png'),
        'assets/stores.csv': data('examples/含汇总的门店明细.csv'),
    }
    pages = out / 'wishboard.html'
    shutil.copyfile(root / 'assets/wishboard.html', pages)
    downloads = [
        archive(out / 'wishboard-agent.zip', regular),
        archive(out / 'wishboard-workbuddy.zip', workbuddy),
        archive(out / 'wishboard-doubao.zip', doubao),
        pages,
    ]
    (out/'SHA256SUMS.txt').write_text(''.join(
        hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n' for p in downloads
    ), encoding='utf-8')
    if local:
        archive(root.parent/'Wishboard-Agent.zip', regular)
        archive(root.parent/'Wishboard.zip', {**regular, **{'wishboard/'+p: data(p) for p in source}})


if __name__ == '__main__':
    main()
