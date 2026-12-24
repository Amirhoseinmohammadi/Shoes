"""Fixed local checks only. Run from the Shoes root on Linux."""
from pathlib import Path
import os, re, secrets, shutil, socket, subprocess as sp, sys, tempfile

root = Path(__file__).resolve().parents[1]
os.chdir(root)
mode = sys.argv[1]
assert mode in ('changes', 'quick', 'full')
if mode == 'changes':
    def git(*args):
        return sp.check_output(['git', '--no-optional-locks', *args], text=True).rstrip()
    print('HEAD', git('rev-parse', '--short', 'HEAD'))
    paths = ['src','prisma','tests','public','docs','package.json','package-lock.json']
    status = git('status','--porcelain','-uall','--',*paths)
    base = ['HEAD']
    if not status:
        base = ['HEAD^','HEAD'] if git('rev-list','--count','HEAD') != '1' else []
        print('Clean; last commit:')
        status = git('show','--format=','--name-status','HEAD','--',*paths)
    rows = status.splitlines()
    print(len(rows), 'paths')
    # Give the reviewer precise line ranges without sending entire patches.
    ranges = {}
    if base:
        patch = git('diff','--no-ext-diff','--no-textconv','-U0',*base,'--',*paths)
        name = None
        for line in patch.splitlines():
            if line.startswith('diff --git '):
                name = None
            elif line.startswith('+++ b/') and name is None:
                name = line[6:]
            elif name and line.startswith('@@ '):
                ranges.setdefault(name,[]).append(line.split()[2])
    for row in rows[:120]:
        chunks = ranges.get(row[3:] if status and base==['HEAD'] else row[2:],[])
        print(row[:160], ' '.join(chunks[:3]), '…' if len(chunks)>3 else '')
    if len(rows)>120:
        print('Truncated:',len(rows)-120)
    sys.exit()

# Fail closed on systems without Landlock. Dependencies stay read-only.
access = 'write-file,remove-dir,remove-file,make-char,make-dir,make-reg,make-sock,make-fifo,make-block,make-sym,refer,truncate'
with tempfile.TemporaryDirectory(prefix='artman-qa-',dir='/tmp') as tmp:
    work = Path(tmp)
    for name in ['src','tests','prisma','public','package.json','tsconfig.json','next-env.d.ts',
                 'next.config.js','postcss.config.js','.eslintrc.json']:
        p = root/name
        if p.is_symlink() or not p.exists():
            continue
        if p.is_dir():
            shutil.copytree(p,work/name,ignore=lambda base,names: [
                n for n in names if n.startswith('.env') or n.endswith(('.pem','.key','.db'))
                or (Path(base)/n).is_symlink()])
        else:
            shutil.copyfile(p,work/name)
    (work/'node_modules').symlink_to(root/'node_modules')
    env = dict(PATH=os.environ['PATH'], HOME=tmp, TMPDIR=tmp, NEXT_TELEMETRY_DISABLED='1',
               npm_config_offline='true', DATABASE_URL='postgresql://localhost:1/disabled',
               TELEGRAM_REAL_SEND_ENABLED='false', OTP_REAL_SEND_ENABLED='false', CI='1')
    guard = ['setpriv','--no-new-privs','--landlock-access','fs:'+access,
             '--landlock-rule','path-beneath:'+access+':'+tmp,
             '--landlock-rule','path-beneath:write-file:/dev/null','--']
    results = []
    def check(label,cmd,limit=90):
        try:
            proc = sp.run(guard+cmd.split(),cwd=tmp,env=env,stdout=sp.PIPE,
                          stderr=sp.STDOUT,timeout=limit,text=True,errors='replace')
        except (OSError,sp.TimeoutExpired):
            print(label,'BLOCKED: runtime unavailable or timeout')
            results.append(False)
            return False
        out = proc.stdout
        status = 'FAIL' if proc.returncode else 'PASS'
        if cmd.startswith('node '):
            if not proc.returncode and (not re.search(r'pass [1-9]',out) or re.search(r'skipped [1-9]',out)):
                status = 'BLOCKED'
        print(label,status,', '.join(re.findall(r'(?:pass|fail|skipped) \d+',out)),flush=True)
        if proc.returncode:
            lines = [s for s in out.splitlines() if re.search(r'error|failed|✖|setpriv:|\.mjs:\d+',s,re.I)]
            for line in lines[:4]:
                if not re.search('secret|token|key|password|://|cookie',line,re.I):
                    print(line[:170])
        results.append(status=='PASS')
        return results[-1]
    check('cartons','node tests/cartons.test.cjs')
    check('phase1','node tests/phase1_regression.test.mjs')
    check('types','node_modules/.bin/tsc --noEmit --incremental false')
    if mode=='full':
        check('lint','node_modules/.bin/next lint --no-cache')
        if check('build','node_modules/.bin/next build',300):
            pg = root/'.opencode/qa-runtime/node_modules/@embedded-postgres/linux-x64/native/bin'
            def pgcmd(binary,*args):
                sp.run(guard+[str(pg/binary),*args],cwd=tmp,env=env,check=True,
                       stdout=sp.DEVNULL,stderr=sp.DEVNULL,timeout=60)
            with socket.socket() as sock:
                sock.bind(('127.0.0.1',0))
                port = sock.getsockname()[1]
            password = secrets.token_hex(24)
            (work/'pgpass').write_text(password+'\n')
            try:
                pgcmd('initdb','-D','db','-U','postgres','--auth=scram-sha-256','--pwfile=pgpass')
                (work/'pgpass').unlink()
                pgcmd('pg_ctl','-D','db','-l','pg.log','-o',f'-p {port} -h 127.0.0.1 -k {tmp}','-w','start')
                try:
                    env['DATABASE_URL_TEST'] = f'postgresql://postgres:{password}@127.0.0.1:{port}/postgres?schema=public'
                    check('orders','node tests/artman_v2_e2e.test.mjs',180)
                finally:
                    pgcmd('pg_ctl','-D','db','-m','fast','-w','stop')
            except (OSError,sp.SubprocessError) as err:
                print('orders BLOCKED: local PostgreSQL',type(err).__name__)
                results.append(False)
        else:
            print('orders BLOCKED: build failed')
    sys.exit(0 if all(results) else 1)
