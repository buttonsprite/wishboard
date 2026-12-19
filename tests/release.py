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
    first = (root/index).read_text(encoding='utf-8')[:2000]
    assert 'templates.json' in first and '想从哪里开始' not in first
    assert '哪些渠道卖得最好' in first and '交付格式' in first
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
        assert (base/'references/templates.json').read_bytes()==(root/'docs/templates.json').read_bytes()
        assert '想从哪里开始' not in entry
        assert entry.startswith('---\nname: wishboard\n')
        for md in [base/'SKILL.md',*list((base/'references').glob('*.md'))]:
            for target in re.findall(r'\]\(([^)\n]+)\)',md.read_text(encoding='utf-8')):
                if not target.startswith(('https://','#')):
                    assert (md.parent/target).is_file(), (variant,md.name,target)
        if variant=='doubao':
            assert 'version: "0.7.0"' in entry and 'assets/icon.png' in names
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
        run(['scripts/wishboard.mjs','build','examples/含汇总的门店明细.csv','--template','examples/template.json','--dedupe','--metric','实付金额','--group','门店','--out','from-template.html'])
        report=run(['scripts/report.mjs','--board','from-template.html','--out','weekly'])
        assert report['theme']=='swiss' and report['format']=='weekly'
        assert '1,600' in (base/'weekly/复盘.md').read_text(encoding='utf-8')
        look=run(['scripts/wishboard.mjs','preview','--demo','--topic','sales','--out','choose.html'])
        assert len(look['choices'])==4 and not (base/'output').exists()
        finished=run(['scripts/wishboard.mjs','deliver','choose.html','--choice','B','--format','all','--out','output'])
        assert len(finished['files'])==3 and finished['theme']=='terminal'
        print(variant, 'unpacked CLI, local spreadsheet, report, copied template OK')
        version=run(['scripts/wishboard.mjs','version'])
        assert version['version']=='0.7.0'
        project=run(['scripts/wishboard.mjs','run','examples/店铺经营.csv','--filter','小红书','--group','渠道','--period','7','--metric','销售额','--drill','渠道,品类,商品','--format','all','--share','--out','series'])
        assert project['visible']==70 and project['records']==2400 and project['metric']['value']==11771
        detail=run(['scripts/wishboard.mjs','explain','--project','series','--where','{"品类":"美妆"}','--by','商品'])
        assert detail['driver']['change']==474
        shared=Path(next(f for f in project['files'] if f.endswith('分享版.html'))).read_text(encoding='utf-8')
        assert all(x not in shared for x in ['wish-data','<script','天猫','云感精华水'])
        assert '11,771' in shared
        print(variant, 'v0.7.0 review, drill, external aggregate OK')
        demo=run(['scripts/wishboard.mjs','deliver','--demo','--topic','refunds','--choice','C','--format','all','--out','ready'])
        assert demo['analysis']['exception']['child']['change']==217
        follow=['scripts/wishboard.mjs','explain','--demo','--topic','refunds','--where','{"商品":"轻量防风外套"}','--by','渠道']
        assert run(follow)['extremes']['largestRateDrop'][0]['name']=='抖音'
        assert run(follow+['--compare','month'])['extremes']['largestRateDrop'][0]['name']=='天猫'
