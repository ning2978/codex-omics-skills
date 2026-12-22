#!/usr/bin/env python3
"""Standalone scientific renderer. Statistical inputs must already be validated."""
import argparse
import csv
import hashlib
import io
import json
import math
import os
import platform
import re
import subprocess
import tempfile
import textwrap
import unicodedata
import warnings
from pathlib import Path

import matplotlib as mpl
mpl.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.patches import Rectangle
from fontTools.ttLib import TTFont
import numpy as np
from PIL import Image

INK = '#1b2535'
MUTED = '#49576a'
COLORS = ['#246c88','#cb5949','#31937c','#8865aa','#b78b2f','#d76396',
          '#475eac','#9f492a','#6b903b','#597985','#822451','#916649']
BASE = dict(title='', dpi=240, formats=['png'], font_family='Liberation Sans',
            columns={}, wrap=34, group_order=None, palette=None)


def check(condition, message):
    if not condition:
        raise ValueError(message)


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def unique(pairs):
    result = dict(pairs)
    check(len(pairs)==len(result), 'Duplicate JSON key')
    return result


def number(value):
    x = float(value)
    check(math.isfinite(x), f'Non-finite value {value!r}')
    return x


def order(seq, requested, name):
    keys = list(dict.fromkeys(seq))
    if requested is None:
        return keys
    check(isinstance(requested,list) and len(requested)==len(keys) and set(requested)==set(keys),
          f'{name} must cover each observed key exactly once')
    return requested


def palette(keys, mapping):
    if mapping is None:
        check(len(keys)<=len(COLORS), 'Provide a larger explicit palette')
        mapping = dict(zip(keys,COLORS))
    check(isinstance(mapping,dict) and all(re.fullmatch('#[0-9a-fA-F]{6}',mapping.get(k,'')) for k in keys),
          'Provide a #RRGGBB color for every category')
    colors = {k:mapping[k].lower() for k in keys}
    check(len(set(colors.values()))==len(keys),'Duplicate category color')
    return colors


def load(path, options):
    defaults = {**BASE,**SPEC}
    check(isinstance(options,dict),'Expected a JSON object')
    check(not options.keys()-defaults.keys(), f'Unknown settings {options.keys()-defaults.keys()}')
    cfg = {**defaults,**options}
    check(type(cfg['dpi']) is int and 72<=cfg['dpi']<=1200, 'dpi outside 72–1200')
    check(type(cfg['wrap']) is int and cfg['wrap']>=8,'wrap must be at least 8')
    formats = cfg['formats']
    check(isinstance(formats,list) and formats and len(set(formats))==len(formats)
          and set(formats)<={'pdf','png'},'Choose png and/or pdf once')
    check(isinstance(cfg['columns'],dict) and set(cfg['columns'])<=set(FIELDS),'Invalid column map')
    names = {k:cfg['columns'].get(k,k) for k in FIELDS}
    check(len(set(names.values()))==len(names),'Ambiguous column mapping')
    rows = []
    with path.open(encoding='utf-8-sig',newline='') as f:
        reader = csv.DictReader(f,delimiter='\t' if path.suffix.lower()=='.tsv' else ',')
        head = reader.fieldnames or []
        check(len(head)==len(set(head)) and set(names.values())<=set(head), f'Required fields {names}')
        for raw in reader:
            check(None not in raw and None not in raw.values(),f'Malformed row {reader.line_num}')
            r = {k:raw[v] for k,v in names.items()}
            check(all(x.strip() for x in r.values()),f'Missing value at row {reader.line_num}')
            rows.append(r)
    check(rows,'Empty input')
    cfg['group_order'] = order((r['group'] for r in rows),cfg['group_order'],'group_order')
    return cfg, prepare(rows,cfg)


def fonts(preferred, strings):
    needed = {ord(ch) for s in strings for ch in s if not ch.isspace()}
    selected = {}
    for family in dict.fromkeys([preferred,'DejaVu Sans','Droid Sans Fallback','WenQuanYi Zen Hei','Noto Sans CJK SC']):
        try:
            path = fm.findfont(fm.FontProperties(family=[family]),fallback_to_default=False)
        except ValueError:
            continue
        with TTFont(path,fontNumber=0) as font:
            cmap = set(font.getBestCmap())
        if needed & cmap:
            selected[family] = sha(path)
            needed -= cmap
        if not needed:
            break
    check(not needed,'Missing glyphs '+''.join(map(chr,sorted(needed)[:15])))
    mpl.rcParams.update({'font.family':list(selected),'pdf.fonttype':42,'text.parse_math':False,
                         'savefig.facecolor':'white','axes.unicode_minus':False})
    return selected


def wrap(s,n):
    return '\n'.join(textwrap.fill(line,n,break_on_hyphens=False) for line in s.splitlines())


def width(s,pt=10):
    # Conservative in-inch text width, measured on the same font set as the figure.
    f = fm.FontProperties(size=pt)
    return max(MEASURE.get_text_width_height_descent(line,f,False)[0] for line in s.split('\n'))/144


def canvas(w,h,c):
    title = c['title']
    if title:
        w = max(w,width(title,14)+.5)
        h += .42
    check(w*h*(c['dpi']**2)<160_000_000,'Large canvas. Reduce dpi or split the panel.')
    fig = plt.figure(figsize=(w,h),dpi=120,facecolor='white')
    page = fig.add_axes([0,0,1,1],xlim=(0,w),ylim=(0,h))
    page.set_axis_off()
    if title:
        label(page,w/2,h-.25,title,14,'center',bold=True)
    return fig,page


def label(ax,x,y,s,pt=10,align='left',bold=False,color=INK,**kw):
    return ax.text(x,y,str(s),fontsize=pt,color=color,ha=align,va='center',
                   fontweight='bold' if bold else 'normal',linespacing=1.15,**kw)


def box(ax,x,y,w,h,color):
    ax.add_patch(Rectangle((x,y),w,h,facecolor=color,edgecolor='none'))


def legend(ax,x,y,names,c,dy):
    for name in names:
        marker = ax.scatter(x+.07,y,s=62,c=[c['palette'][name]],edgecolors='none')
        check(mpl.colors.to_hex(marker.get_facecolors()[0])==c['palette'][name],'Legend color mismatch')
        label(ax,x+.25,y,wrap(name,c['wrap']),10)
        y -= dy


def check_page(fig):
    fig.canvas.draw()
    texts = [a for a in fig.findobj(mpl.text.Text) if a.get_visible() and a.get_text()
             and a.axes is not None and a in a.axes.texts]
    bounds = [a.get_window_extent() for a in texts]
    for i,(b,t) in enumerate(zip(bounds,texts)):
        check(b.xmin>=0 and b.ymin>=0 and b.xmax<=fig.bbox.width and b.ymax<=fig.bbox.height,
              f'Clipped label {t.get_text()}')
        for a,u in zip(bounds[:i],texts[:i]):
            check(not a.overlaps(b), f'Overlapping labels {t.get_text()} and {u.get_text()}')
    return [t.get_text() for t in texts]


def verify_pdf(path,expected):
    details = subprocess.check_output(['pdffonts',path],text=True).splitlines()[2:]
    check(details and all('TrueType' in row and re.search(r'yes\s+(?:yes|no)\s+yes\s+\d+',row)
                          for row in details),'PDF needs embedded TrueType fonts with Unicode mapping')
    raw = subprocess.check_output(['pdftotext','-raw',path,'-'],text=True)
    clean = lambda s: ''.join(unicodedata.normalize('NFKC',s).split())
    missing = [s for s in expected if clean(s) not in clean(raw)]
    check(not missing, f'PDF text missing {missing}')
    png = subprocess.check_output(['pdftoppm','-singlefile','-scale-to','1200','-png',path])
    with Image.open(io.BytesIO(png)) as im:
        im.load()
        check(im.convert('L').getextrema()[0]<180,'Empty PDF render')
    return dict(fonts=details,labels=len(expected),rendered=True,editor_tested=False)


def main():
    global MEASURE
    from matplotlib.backends.backend_agg import RendererAgg
    MEASURE = RendererAgg(1,1,144)
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('input','config','out'):
        parser.add_argument('--'+name,type=Path,required=True)
    a = parser.parse_args()
    options = json.loads(a.config.read_text(encoding='utf-8-sig'),object_pairs_hook=unique)
    c,data = load(a.input,options)
    prefix = a.out
    prefix.parent.mkdir(parents=True,exist_ok=True)
    check(all(not Path(str(prefix)+'.'+ext).exists() for ext in ['json','png','pdf']),'Use a new output prefix')
    os.environ.setdefault('SOURCE_DATE_EPOCH','946684800')
    warnings.filterwarnings('error',message='Glyph .* missing from font.*')
    font_hashes = fonts(c['font_family'],['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 (.%)/−',c['title'],*strings(c,data)])
    fig,details = plot(c,data)
    texts = check_page(fig)
    report = dict(settings=c,inputs={'table':sha(a.input),'config':sha(a.config),'renderer':sha(__file__)},
                  python=platform.python_version(),matplotlib=mpl.__version__,numpy=np.__version__,
                  fonts=font_hashes,labels=texts,canvas_inches=fig.get_size_inches().tolist(),
                  data=details,sha256={},source_date_epoch=os.environ['SOURCE_DATE_EPOCH'])
    with tempfile.TemporaryDirectory(dir=prefix.parent) as tmp:
        paths = []
        for ext in c['formats']:
            path = Path(tmp)/(prefix.name+'.'+ext)
            fig.savefig(path,dpi=c['dpi'],format=ext)
            if ext=='png':
                with Image.open(path) as im:
                    im.load()
                    check(im.convert('L').getextrema()[0]<180,'Empty PNG')
                    report['pixels']=im.size
            else:
                report['pdf']=verify_pdf(path,texts)
            paths.append(path)
            report['sha256'][ext]=sha(path)
        report['status']='PASS'
        meta=Path(tmp)/(prefix.name+'.json')
        meta.write_text(json.dumps(report,ensure_ascii=False,allow_nan=False,indent=2)+'\n')
        for path in paths+[meta]:
            os.link(path,prefix.parent/path.name)
    plt.close(fig)

DOT = False

FIELDS = ['gene','group','value','program'] + (['percent'] if DOT else [])
SPEC = dict(gene_order=None,program_palette=None,limits=None,value_label='Scaled expression',
            gradient=(['#fcfbfd','#efedf5','#dadaeb','#bcbddc','#9e9ac8','#807dba','#6a51a3','#4a1486']
                      if DOT else ['#7454a6','#fffdfa','#c44334']),column_width=.48,row_height=.26)
if DOT:
    SPEC['max_diameter'] = 14


def prepare(rows,c):
    genes = c['gene_order'] = order((r['gene'] for r in rows),c['gene_order'],'gene_order')
    names = c['group_order']
    c['palette'] = palette(names,c['palette'])
    matrix = {}
    blocks = {}
    for r in rows:
        gene,group = r['gene'],r['group']
        check((gene,group) not in matrix,'Duplicate gene/group')
        check(blocks.setdefault(gene,r['program'])==r['program'],'Ambiguous gene program')
        r['value'] = number(r['value'])
        if DOT:
            r['percent'] = number(r['percent'])
            check(0<=r['percent']<=100,'percent outside 0–100')
        matrix[gene,group] = r
    check(len(matrix)==len(genes)*len(names),'Incomplete matrix. Missing cells cannot be assigned zero.')
    runs = []
    for gene in genes:
        program = blocks[gene]
        if not runs or runs[-1]!=program:
            check(program not in runs,'A marker block must be contiguous')
            runs.append(program)
    c['program_palette'] = palette(runs,c['program_palette'])
    bound = max(1.,max(abs(r['value']) for r in rows))
    if c['limits'] is None:
        c['limits'] = [-bound,bound]
    lo,hi = map(number,c['limits'])
    check(lo<hi and all(lo<=r['value']<=hi for r in rows),'Color limits must include all values')
    check(len(c['gradient'])>=2 and all(re.fullmatch('#[0-9a-fA-F]{6}',s) for s in c['gradient']),'Invalid gradient')
    check(c['column_width']>=.24 and c['row_height']>=.21,'Matrix too tight')
    if DOT:
        check(0<c['max_diameter']<min(c['column_width'],c['row_height'])*72-1,'Bubble exceeds slot')
    return [matrix[g,k] for g in genes for k in names]


def strings(c,data):
    return [*c['group_order'],*c['gene_order'],*c['program_palette'],c['value_label']]


def plot(c,data):
    genes,groups = c['gene_order'],c['group_order']
    programs = {r['gene']:r['program'] for r in data}
    block_order = list(dict.fromkeys(programs[g] for g in genes))
    labs = [wrap(g,c['wrap']) for g in groups]
    dx,dy = c['column_width'],c['row_height']
    step = .125+.17*max(1+t.count('\n') for t in labs)
    prog_width = max(width(k,9.5) for k in block_order)
    left = .64+prog_width+max(width(g,10) for g in genes)
    right = left+dx*len(groups)
    key = right+.38
    kw = max(2.23,max(map(width,labs))+.34,width(c['value_label'],11)+.12)
    key_height = step*len(groups)+1.35+(.96 if DOT else 0)
    mat_height = dy*len(genes)+.40
    h = max(mat_height,key_height)+.40
    fig,ax = canvas(key+kw+.17,h,c)
    top = (h+mat_height)/2-.39
    lo,hi = c['limits']
    cmap = mpl.colors.LinearSegmentedColormap.from_list('expression',c['gradient'],N=1024)
    norm = mpl.colors.Normalize(lo,hi)
    for i,name in enumerate(groups):
        x = left+dx*i
        color = c['palette'][name]
        if DOT:
            ax.scatter(x+dx/2,top+.19,s=92,c=[color],edgecolors='none')
        else:
            box(ax,x+.009,top+.08,dx-.018,.18,color)
    for i,gene in enumerate(genes):
        y = top-dy*(i+.5)
        label(ax,left-.10,y,gene,9.5,'right')
        prog = programs[gene]
        if i==0 or prog!=programs[genes[i-1]]:
            length = dy*sum(programs[g]==prog for g in genes)
            edge = top-dy*i
            box(ax,prog_width+.26,edge-length+.013,.105,length-.026,c['program_palette'][prog])
            label(ax,prog_width+.17,edge-length/2,prog,9.5,'right',color=MUTED)
            if i:
                box(ax,left,edge-.012,right-left,.024,'#e4e6ed' if DOT else 'white')
        for j in range(len(groups)):
            r = data[i*len(groups)+j]
            x = left+dx*(j+.5)
            r['fill'] = mpl.colors.to_hex(cmap(norm(r['value'])))
            if DOT:
                r['area_pt2'] = c['max_diameter']**2*r['percent']/100
                if r['area_pt2']>0:
                    ax.scatter(x,y,s=r['area_pt2'],c=[r['fill']],edgecolors='#242133',linewidths=.43)
            else:
                gap = .014 if i and programs[genes[i-1]]!=prog else .004
                box(ax,x-dx/2+.005,y-dy/2+.004,dx-.01,dy-.004-gap,r['fill'])
    y = (h+key_height)/2
    legend(ax,key,y-step/2,groups,c,step)
    y -= step*len(groups)+.38
    label(ax,key,y,c['value_label'],10.5,bold=True)
    bar = min(kw-.22,2.48)
    for i in range(180):
        box(ax,key+bar*i/180,y-.36,bar/180+.002,.14,cmap(i/179))
    for i,v in enumerate(np.linspace(lo,hi,5)):
        label(ax,key+i*bar/4,y-.52,f'{v:.3g}',9,'center',color=MUTED)
    if DOT:
        y -= 1.02
        label(ax,key,y,'Percent expressed',10.5,bold=True)
        for i,p in enumerate([0,25,50,75,100]):
            x = key+i*bar/4
            if p:
                ax.scatter(x,y-.36,s=c['max_diameter']**2*p/100,facecolor='#eeeef5',
                           edgecolors='#242133',linewidths=.55)
            label(ax,x,y-.64,p,9,'center',color=MUTED)
    return fig,dict(matrix=data,program_order=block_order,normalization='none',clustered=False)


if __name__=='__main__':
    main()
