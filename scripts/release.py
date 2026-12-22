"""Create allowlisted public downloads, plus optional local archives."""
import argparse
import hashlib
from pathlib import Path
import os
import shutil
import json
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
out = root / 'release'
version = json.loads((root/'package.json').read_text())['version']
topics = ('sales','channels','mix','refunds')
runtime = [
    'SKILL.md', 'LICENSE', 'agents/openai.yaml','references/cli.md',
    'assets/wishboard.html', 'assets/brand/wordmark.svg', 'assets/brand/wordmark.png', 'assets/brand/icon.png', 'assets/brand/wishboard.svg',
    'scripts/wishboard.mjs', 'scripts/report.mjs', 'references/catalog.json',
    'references/demo-results.json', 'references/templates.json', 'examples/template.json', 'references/agent.md','references/reporting.md', 'references/usage.md', 'references/使用与转交.md',
    'references/THIRD-PARTY-NOTICES.txt', 'examples/含汇总的门店明细.csv',
    'examples/门店晨报.html', 'examples/整理后门店明细.csv',
    'examples/风格与组件图鉴.html', 'examples/店铺经营.csv', 'examples/店铺经营概览.html',
]
source = [
    'scripts/record-demo.mjs','docs/guide.css','docs/wordmark.svg','docs/privacy.html','docs/cli.html','docs/evaluation.html',
    'platforms/doubao/plugin/plugin.json','platforms/doubao/plugin/project.json','platforms/doubao/plugin/com.doubao/cli.json',
    'platforms/doubao/plugin/skills/wishboard/SKILL.md',
    'tests/review.test.mjs','src/runtime.js','src/standalone.js','tests/distribution.py',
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


def portable():
    script=out/'wishboard-cli.mjs'
    shutil.copyfile(root/'dist/wishboard-cli.mjs',script)
    script.chmod(0o755)
    with TemporaryDirectory() as temp:
        folder=Path(temp)
        shutil.copyfile(script,folder/'wishboard.mjs')
        (folder/'wishboard.mjs').chmod(0o755)
        for item in ('LICENSE','references/THIRD-PARTY-NOTICES.txt'):
            (folder/Path(item).name).write_bytes(data(item))
        meta={'name':'wishboard-cli','version':version,'bin':{'wishboard':'wishboard.mjs'},'type':'module','engines':{'node':'>=20'},'license':'MIT','repository':'github:buttonsprite/wishboard','description':'Offline spreadsheet dashboards and recurring reports for agents'}
        (folder/'package.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
        subprocess.run(['npm','pack','--offline','--ignore-scripts','--silent','--pack-destination',str(out)],cwd=temp,check=True)
    return [script,out/f'wishboard-cli-{version}.tgz']


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--local', action='store_true', help='also write the two legacy local ZIPs in the parent directory')
    local = args.parse_args().local
    out.mkdir(exist_ok=True)
    regular = {'wishboard/' + p: data(p) for p in runtime}
    local_previews={f'assets/choices/{k}.png':data(f'docs/choices/{k}.png') for k in topics}
    regular.update({'wishboard/'+k:v for k,v in local_previews.items()})
    workbuddy = {p: data(p) for p in runtime if p != 'agents/openai.yaml' and not p.endswith(('概览.html','晨报.html'))}
    workbuddy.update(local_previews)
    workbuddy['SKILL.md'] = data('platforms/workbuddy/entry.md')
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
    plugin = {
        'plugin.json':data('platforms/doubao/plugin/plugin.json'),
        'com.doubao/cli.json':data('platforms/doubao/plugin/com.doubao/cli.json'),
        'com.doubao/assets/icon.png':data('assets/brand/icon.png'),
        'skills/wishboard/SKILL.md':data('platforms/doubao/plugin/skills/wishboard/SKILL.md'),
        'skills/wishboard/references/cli.md':data('references/cli.md'),
        'skills/wishboard/references/demo-results.json':data('references/demo-results.json'),
        'skills/wishboard/assets/stores.csv':data('examples/含汇总的门店明细.csv'),
        **{'skills/wishboard/'+k:v for k,v in local_previews.items()},
    }
    doubao.update(local_previews)
    pages = out / 'wishboard.html'
    shutil.copyfile(root / 'assets/wishboard.html', pages)
    downloads = [
        archive(out / 'wishboard-agent.zip', regular),
        archive(out / 'wishboard-workbuddy.zip', workbuddy),
        archive(out / 'wishboard-doubao.zip', doubao),
        archive(out / 'wishboard-doubao-plugin.zip',plugin),
        pages,
        *portable(),
    ]
    (out/'SHA256SUMS.txt').write_text(''.join(
        hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n' for p in downloads
    ), encoding='utf-8')
    if local:
        archive(root.parent/'Wishboard-Agent.zip', regular)
        archive(root.parent/'Wishboard.zip', {**{'wishboard/'+p:data(p) for p in runtime}, **{'wishboard/'+p: data(p) for p in source}})


if __name__ == '__main__':
    main()
