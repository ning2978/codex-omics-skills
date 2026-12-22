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

FIELDS = ['group','database','term','pvalue','fdr','count','direction','correction']
SPEC = dict(database_order=None,threshold=None,top_n=None,zero_floor=None,panel_width=5.35,wrap=50)


def prepare(rows,c):
    dbs = c['database_order'] = order((r['database'] for r in rows),c['database_order'],'database_order')
    c['palette'] = palette(dbs,c['palette'])
    threshold,limit,floor = c['threshold'],c['top_n'],c['zero_floor']
    check(threshold is None or 0<number(threshold)<=1,'Invalid FDR threshold')
    check(limit is None or (type(limit) is int and limit>=1),'Invalid top_n')
    check(floor is None or 0<number(floor)<1,'Invalid zero_floor')
    seen = set()
    panels = {}
    for r in rows:
        key = r['group'],r['database']
        token = (*key,r['term'])
        check(token not in seen,'Duplicate pathway within a panel')
        seen.add(token)
        for col in ['fdr','pvalue']:
            r[col] = number(r[col])
            check(0<=r[col]<=1, f'{col} outside 0–1')
        check(re.fullmatch('[0-9]+',r['count']),'Expected a nonnegative integer count')
        r['count'] = int(r['count'])
        panels.setdefault(key,[]).append(r)
    output = {}
    for g in c['group_order']:
        for db in dbs:
            panel = panels.get((g,db),[])
            if not panel:
                continue
            check(len({(r['direction'],r['correction']) for r in panel})==1,'Mixed direction or correction within panel')
            keep = [r for r in panel if threshold is None or r['fdr']<threshold]
            keep.sort(key=lambda r:(r['fdr'],r['pvalue'],r['term']))
            for r in keep[:limit]:
                check(r['fdr']>0 or floor is not None,'Zero FDR needs an explicit display-only zero_floor')
                r['score'] = -math.log10(r['fdr'] or floor)
                r['floored'] = r['fdr']==0
                output.setdefault((g,db),[]).append(r)
    check(output,'No selected pathways')
    return output


def strings(c,data):
    return ['−log₁₀(FDR)',*c['group_order'],*c['database_order'],*[r['term'] for z in data.values() for r in z]]


def plot(c,data):
    from matplotlib.ticker import MaxNLocator
    labels = [wrap(r['term'],c['wrap']) for z in data.values() for r in z]
    panel = max(c['panel_width'],max(width(s,10) for s in labels)+.85,
                max(width(g,12)+width(d,12)+.9 for g,d in data))
    nb = min(len(data),2) if len(c['database_order'])==2 else 1
    heights,slots = [],[]
    keys = list(data)
    def rowheight(r):
        return .32+.18*(wrap(r['term'],c['wrap']).count('\n')+1)
    for i in range(0,len(data),nb):
        panels = [data[k] for k in keys[i:i+nb]]
        slots.append([max(rowheight(z[j]) for z in panels if j<len(z)) for j in range(max(map(len,panels)))])
        heights.append(.88+sum(slots[-1]))
    gap = .43
    h = .20+sum(heights)+gap*(len(heights)-1)
    fig,ax = canvas(.42+nb*panel+(nb-1)*gap,h,c)
    upper = max(1.,max(r['score'] for z in data.values() for r in z))
    ticks = MaxNLocator(nbins=5).tick_values(0,upper)
    for index,((g,db),terms) in enumerate(data.items()):
        row,col = divmod(index,nb)
        left = .21+col*(panel+gap)
        end = left+panel
        top = h-.13-sum(heights[:row])-row*gap
        color = c['palette'][db]
        box(ax,left,top-.24,.07,.23,color)
        label(ax,left+.16,top-.13,db,12,bold=True)
        label(ax,end,top-.13,g,11,'right',bold=True)
        y = top-.36
        start = left+.58
        length = panel-.64
        baseline = top-heights[row]+.40
        for r,rh in zip(terms,slots[row]):
            label(ax,start,y-(rh-.26)/2,wrap(r['term'],c['wrap']),10)
            y -= rh
            box(ax,start,y+.087,length*r['score']/ticks[-1],.117,color)
            center = left+.20
            yy = y+rh/2
            ax.scatter(center,yy,s=375,c=[color],edgecolors='none')
            lum = np.dot(mpl.colors.to_rgb(color),[.299,.587,.114])
            label(ax,center,yy,r['count'],9,'center',bold=True,color=INK if lum>.56 else 'white')
        box(ax,start,baseline,length,.009,'#8994a3')
        for tick in ticks:
            x = start+length*tick/ticks[-1]
            box(ax,x-.004,baseline-.045,.008,.045,'#8994a3')
            label(ax,x,baseline-.14,f'{tick:g}',9,'center',color=MUTED)
        label(ax,left+.2,baseline-.14,'Hits',9,'center',bold=True)
        label(ax,start+length/2,baseline-.35,'−log₁₀(FDR)',10,'center')
    return fig,dict(display=[r for z in data.values() for r in z],axis_ticks=ticks.tolist(),
                    metric='-log10(FDR)',sort=['fdr','pvalue','term'])


if __name__=='__main__':
    main()
