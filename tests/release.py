"""Test the archives as downloaded, independent of a development checkout."""
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import tempfile
from zipfile import ZipFile

root = Path(__file__).resolve().parent.parent
dist = root / 'release'
for row in (dist/'SHA256SUMS.txt').read_text().splitlines():
    checksum, name = row.split()
    assert hashlib.sha256((dist/name).read_bytes()).hexdigest()==checksum
assert (root/'docs/index.html').read_bytes()==(dist/'wishboard.html').read_bytes()
for index in ('README.md', 'SKILL.md'):
    first = (root/index).read_text(encoding='utf-8')[:1200]
    assert all(s in first for s in ['想从哪里开始','用我的表格','先试一份示例','连接已有数据源'])
for variant in ['agent','workbuddy','doubao']:
    path=dist/f'wishboard-{variant}.zip'
    with ZipFile(path) as z, tempfile.TemporaryDirectory() as folder:
        names=z.namelist()
        assert len(names)==len(set(names)) and all(not PurePosixPath(n).is_absolute() and '..' not in PurePosixPath(n).parts for n in names)
        assert not z.testzip()
        assert len(names)<1024 and sum(f.file_size for f in z.infolist())<16*1024**2
        assert max(f.file_size for f in z.infolist())<2*1024**2
        z.extractall(folder)
        base = Path(folder)/'wishboard' if variant=='agent' else Path(folder)
        entry=(base/'SKILL.md').read_text(encoding='utf-8')
        assert entry.startswith('---\nname: wishboard\n')
        for md in [base/'SKILL.md',*list((base/'references').glob('*.md'))]:
            for target in re.findall(r'\]\(([^)\n]+)\)',md.read_text(encoding='utf-8')):
                if not target.startswith(('https://','#')):
                    assert (md.parent/target).is_file(), (variant,md.name,target)
        if variant=='doubao':
            assert 'version: "0.1.0"' in entry and 'assets/icon.png' in names
            assert not any(n.endswith(('.js','.mjs','.py','.html')) for n in names)
            print('doubao: method-only package OK')
            continue
        def run(args):
            res=subprocess.run(['node',*args],cwd=base,capture_output=True,text=True,check=True,
                               env={'PATH':os.environ['PATH'],'HOME':folder,'NODE_PATH':''})
            return json.loads(res.stdout)
        cat=run(['scripts/wishboard.mjs','catalog'])
        assert len(cat['themes'])==36 and len(cat['library'])==84
        preview=run(['scripts/wishboard.mjs','inspect','examples/含汇总的门店明细.csv'])
        assert preview['records']==5 and preview['audit']['duplicates']==1
        built=run(['scripts/wishboard.mjs','build','examples/含汇总的门店明细.csv','--dedupe','--theme','swiss','--metric','实付金额','--out','board.html'])
        assert built['widgets'][0]['aggregate']==1600
        summary=run(['scripts/report.mjs','--board','board.html','--out','report'])
        assert '1,600' in summary['summary'] and (base/'report/复盘.md').exists()
        print(variant, 'unpacked CLI, local spreadsheet, report OK')
