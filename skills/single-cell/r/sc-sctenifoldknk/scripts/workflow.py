"""Run with the chosen Python interpreter; installs nothing, never overwrites."""
import argparse, json, os, signal, subprocess, sys, time, shutil, importlib.metadata
from pathlib import Path
from prepare import prepare, sha
from validate import validate

DEFAULTS=dict(seed=42,max_cells=1000,max_genes=1000,min_detection=.1,networks=10,network_cells=500,cpus=8,timeout=1800)

def tree_rss(pid):
    try:
        rss=int(Path(f'/proc/{pid}/statm').read_text().split()[1])*os.sysconf('SC_PAGE_SIZE')
        return rss+sum(tree_rss(int(c)) for c in Path(f'/proc/{pid}/task/{pid}/children').read_text().split())
    except (OSError,ValueError,IndexError): return 0

def execute(c,out,mode):
    env=os.environ.copy()
    for k in ['R_LIBS','R_LIBS_USER','R_LIBS_SITE']: env[k]=c['r_library']
    for k in ['R_ENVIRON_USER','R_PROFILE_USER','R_ENVIRON','R_PROFILE']: env[k]='/dev/null'
    for k in ['OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','VECLIB_MAXIMUM_THREADS','NUMEXPR_NUM_THREADS']: env[k]='1'
    cpus=sorted(os.sched_getaffinity(0))[:c['cpus']]
    cmd=[c['rscript'],'--vanilla',str(Path(__file__).with_name('run.R')),str(out),mode,str(out/'config.json')]
    start=time.monotonic(); peak=0; timedout=False
    with (out/'logs'/f'{mode}.log').open('w') as log:
        proc=subprocess.Popen(cmd,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True,preexec_fn=lambda:os.sched_setaffinity(0,cpus))
        while proc.poll() is None:
            peak=max(peak,tree_rss(proc.pid))
            if time.monotonic()-start>c['timeout']:
                timedout=True; os.killpg(proc.pid,signal.SIGTERM)
                try: proc.wait(timeout=10)
                except subprocess.TimeoutExpired: os.killpg(proc.pid,signal.SIGKILL); proc.wait()
                break
            time.sleep(.5)
    rec=dict(mode=mode,exit_code=proc.returncode,timeout=timedout,wall_seconds=time.monotonic()-start,peak_process_tree_rss_bytes=peak,cpu_affinity=cpus,command=cmd)
    (out/'logs'/f'{mode}_resources.json').write_text(json.dumps(rec,indent=2))
    if proc.returncode or timedout: raise RuntimeError(f'{mode} failed: see logs; timeout={timedout}')


def main():
    p=argparse.ArgumentParser(); p.add_argument('mode',choices=['preflight','smoke','single-ko']); p.add_argument('--config',required=True); p.add_argument('--output',required=True)
    a=p.parse_args(); out=Path(a.output).resolve(); out.mkdir(parents=True,exist_ok=False)
    status=dict(technical_status='RUNNING',interpretation_status='NOT_EVALUATED',stage='configuration')
    try:
        c=DEFAULTS|json.loads(Path(a.config).read_text())
        for k in ['max_cells','max_genes','networks','network_cells','cpus','timeout']:
            if type(c[k]) is not int or c[k]<1: raise ValueError('invalid '+k)
        if type(c['seed']) is not int or c['seed']<0 or not 0<c['min_detection']<=1: raise ValueError('invalid seed/detection')
        if c['max_genes']<4 or c['network_cells']<4: raise ValueError('gene/cell limit below algorithm dimensions')
        for k in ['rscript','r_library']: c[k]=str(Path(c[k]).resolve(strict=True))
        if a.mode=='single-ko' and (not isinstance(c.get('target'),str) or not c['target'].strip()): raise ValueError('one explicit target required')
        (out/'config.json').write_text(json.dumps(c,indent=2)); (out/'environment').mkdir(); (out/'logs').mkdir()
        shutil.copyfile(Path(__file__).parents[1]/'references/source-lock.json',out/'environment/reference_source_lock.json')
        (out/'environment/python.json').write_text(json.dumps(dict(executable=sys.executable,version=sys.version,packages={k:importlib.metadata.version(k) for k in ['numpy','scipy','pandas','anndata']}),indent=2))
        status['stage']='preflight'; execute(c,out,'preflight')
        if a.mode=='single-ko':
            status['stage']='preparation'; prepare(c,out/'input')
        for mode in ([] if a.mode=='preflight' else ['official'] if a.mode=='smoke' else ['real','repeat']):
            status['stage']=mode; execute(c,out,mode)
        if a.mode!='preflight':
            status['stage']='validation'; checks=validate(out,a.mode)
            (out/'validation.json').write_text(json.dumps(checks,indent=2))
            if not all(checks.values()): raise RuntimeError('validation failed')
            import pandas as pd
            status['interpretation_status']=pd.read_csv(out/('official_validation.csv' if a.mode=='smoke' else 'real_validation.csv')).interpretation.iloc[0]
        status.update(technical_status='PASS',stage='complete')
    except Exception as e:
        status.update(technical_status='FAIL',reason=str(e)); raise
    finally:
        if (out/'interpretation.json').exists(): status.update(json.loads((out/'interpretation.json').read_text()))
        (out/'status.json').write_text(json.dumps(status,indent=2))
        meta=json.loads((out/'input/provenance.json').read_text()) if (out/'input/provenance.json').exists() else {}
        (out/'README.md').write_text('# scTenifoldKnk run\n\n'+json.dumps(status,indent=2)+'\n\nCoverage: '+json.dumps(meta,ensure_ascii=False)+'\n\nDefault configuration is subset exploration (at most 1,000 cells and 1,000 genes). Network perturbation statistics are not measured expression changes or causal evidence. Candidate annotations remain candidate. No enrichment or direction prediction is performed.\n\nSee config.json, input/, *_knockout_results.csv, *_networks_result.rds, environment/, logs/ and validation.json. Resource RSS sums descendants and may double-count shared memory.\n')
        (out/'manifest.json').write_text(json.dumps({str(p.relative_to(out)):sha(p) for p in out.rglob('*') if p.is_file() and p.name!='manifest.json'},indent=2))

if __name__=='__main__': main()
