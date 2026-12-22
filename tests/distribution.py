"""Run every offline format after moving it outside the repository."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import json
import os
import shutil
import subprocess
import tarfile

root = Path(__file__).resolve().parents[1]
release = root / 'release'
version = json.loads((root / 'package.json').read_text())['version']
node = shutil.which('node')
if not node:
    raise RuntimeError('Node.js 20+ required')


def read(path):
    return path.read_text(encoding='utf-8')


def execute(folder, *command):
    env = dict(PATH=os.environ['PATH'], HOME=str(folder), NODE_PATH='', npm_config_offline='true')
    output = subprocess.run(command, cwd=folder, env=env, capture_output=True, text=True)
    if output.returncode:
        raise AssertionError(output.stderr[-700:])
    return output.stdout


def verify(folder, path, label):
    folder.mkdir(parents=True, exist_ok=True)
    def call(*args):
        return json.loads(execute(folder, *path, *args))
    status = call('doctor')
    assert status['ready'] and status['template'] and status['version'] == version
    assert status['distribution'] == ('skill' if label == 'workbuddy' else 'standalone')
    assert call('version')['version'] == version
    src = folder / '上周 订单.csv'
    src.write_text('日期,门店,实付金额\n2026-12-01,北门,500\n2026-12-01,南门,1100\n')
    assert call('inspect', src)['records'] == 2
    result = call('run', src, '--metric', '实付金额', '--period', '1', '--mode', 'append',
                  '--format', 'all', '--out', '门店 周报')
    assert result['metric']['value'] == 1600 and not result['metric']['coverage']['comparable']
    new = folder / '本周 订单.csv'
    new.write_text('实付金额,门店,日期\n550,北门,2026-12-02\n1200,南门,2026-12-02\n')
    current = call('run', new, '--out', '门店 周报')
    assert current['metric']['value'] == 1750 and current['metric']['previous'] == 1600
    assert call('run', '--out', '门店 周报')['unchanged']
    answer = call('explain', '--project', '门店 周报', '--filter', '北门')
    assert answer['metric']['value'] == 550
    shared = call('share','--project','门店 周报','--filter','北门','--out','汇总.html')
    text=read(Path(shared['out']))
    assert '550' in text and all(k not in text for k in ['南门','<script','wish-data','.csv'])
    delivery = call('deliver', '--demo', '--topic', 'refunds', '--choice', 'C', '--format', 'all',
                    '--out', '商品退款')
    assert delivery['analysis']['exception']['change'] == 247
    assert delivery['analysis']['exception']['child']['change'] == 217
    assert len(delivery['files']) == 3
    board = folder/'商品退款/看板.html'
    assert 'id="wish-data"' in read(board)
    if label != 'workbuddy':
        review=call('report','--board',board,'--format','weekly','--out','本地复盘')
        assert '7,552' in review['summary']
    print(label, status['node'], 'OK')


def main():
    with TemporaryDirectory() as directory:
        folder=Path(directory)
        cli=folder/'独立工具.mjs'
        shutil.copyfile(release/'wishboard-cli.mjs',cli)
        verify(folder/'移动后 无依赖',[node,cli],'single')
        archive=release/f'wishboard-cli-{version}.tgz'
        with tarfile.open(archive) as tar:
            assert set(tar.getnames())=={'package/'+n for n in ('package.json','wishboard.mjs','LICENSE','THIRD-PARTY-NOTICES.txt')}
        prefix=folder/'离线 安装'
        execute(folder,'npm','install','--offline','--prefix',prefix,'--no-fund','--no-audit','--ignore-scripts',archive)
        executable=prefix/'node_modules/.bin'/('wishboard.cmd' if os.name=='nt' else 'wishboard')
        verify(folder/'安装版',[executable],'npm')
        with ZipFile(release/'wishboard-workbuddy.zip') as z:
            assert not z.testzip()
            dest=folder/'.workbuddy/skills/wishboard'
            z.extractall(dest)
            entry=read(dest/'SKILL.md')
            for field in ['slug: wishboard','displayName: Wishboard','version: "'+version+'"','summary:', 'description:']:
                assert field in entry
            for topic in ['sales','channels','mix','refunds']:
                assert (dest/f'assets/choices/{topic}.png').read_bytes()==(root/f'docs/choices/{topic}.png').read_bytes()
            verify(folder/'工作区',[node,dest/'scripts/wishboard.mjs'],'workbuddy')
            assert len([p for p in dest.rglob('*') if p.is_file()])==len(z.filelist)



def verify_plugin():
    with ZipFile(release/'wishboard-doubao-plugin.zip') as z:
        assert not z.testzip()
        assert len(z.filelist)<1024 and sum(i.file_size for i in z.filelist)<=16*1024**2
        assert all('/../' not in '/'+p and not p.startswith('/') and not p.endswith(('.exe','.mjs','.js','.env')) for p in z.namelist())
        manifest = json.loads(z.read('plugin.json'))
        assert manifest['name']=='wishboard' and manifest['version']==version
        ext=manifest['extensions']['com.doubao']
        assert ext['isMinorIncluded']=='true' and ext['pluginVisiblePlatforms']==['pc']
        assert ext['privacyPolicyUrl']=='https://buttonsprite.github.io/wishboard/privacy.html'
        assert len(manifest['description'])<=300 and len(ext['displayName']['zh'])<=128
        icon=z.read(ext['icon'][2:])
        assert icon[:8]==b'\x89PNG\r\n\x1a\n' and len(icon)<500*1024
        assert int.from_bytes(icon[16:20],'big')==int.from_bytes(icon[20:24],'big')==512
        assert 'project.json' not in z.namelist()
        entry=z.read('skills/wishboard/SKILL.md').decode()
        assert 'name: wishboard\n' in entry and 'display_description:' in entry and 'display_name:' in entry
        assert len(entry.split('description: ')[1].splitlines()[0])<=300
        spec=json.loads(z.read('com.doubao/cli.json'))['connectors']
        assert list(spec)==['wishboard']
        connector=spec['wishboard']
        target=f'https://github.com/buttonsprite/wishboard/releases/download/v{version}/wishboard-cli-{version}.tgz'
        assert connector['install']['default']==['npm install -g '+target+' --ignore-scripts --no-audit --no-fund']
        assert connector['versionCheck']['default']==['wishboard --version']
        assert z.read('skills/wishboard/references/cli.md')==(root/'references/cli.md').read_bytes()
        for topic in ['sales','channels','mix','refunds']:
            assert z.read(f'skills/wishboard/assets/choices/{topic}.png')==(root/f'docs/choices/{topic}.png').read_bytes()
        print('Doubao manifest, CLI contract, skill references and image dimensions OK')


if __name__=='__main__':
    main()
    verify_plugin()
