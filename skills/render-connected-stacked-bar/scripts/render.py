#!/usr/bin/env python3
"""Connected vertical bars for a complete, already aggregated composition table."""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import os
from decimal import Decimal, InvalidOperation
from itertools import combinations
from pathlib import Path
import platform
import re
import tempfile
import warnings

import matplotlib as mpl
mpl.use("Agg")
from matplotlib import font_manager as fm
from matplotlib import pyplot as plt
from matplotlib.colors import to_hex
from matplotlib.patches import Polygon, Rectangle
from matplotlib.ticker import MaxNLocator, PercentFormatter, StrMethodFormatter
import numpy as np
from PIL import Image
from fontTools.ttLib import TTFont

DEFAULTS = dict(mode="proportion", columns={}, sample_labels={}, group_labels={}, title="",
                legend_title="Group", bar_width=0.7, ribbon_alpha=0.4, dpi=300, formats=["png"],
                font_family="Liberation Sans", show_counts=False, wrap=28)
ALLOWED = set(DEFAULTS) | {"unit","sample_order","group_order","palette","width","height","ylabel"}
COLORS = ["#166d74","#d86b44","#62549c","#70a65a","#ba4876","#4a90be",
          "#ad7d30","#5e6471","#ad4850","#007c54","#945a96","#537ab1"]


def require(cond, msg):
    if not cond:
        raise ValueError(msg)


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def unique_object(pairs):
    out = {}
    for k,v in pairs:
        require(k not in out, f"Duplicate JSON key: {k}")
        out[k] = v
    return out


def read_json(path):
    val = json.loads(Path(path).read_text(encoding="utf-8-sig"), object_pairs_hook=unique_object)
    require(isinstance(val,dict), "Expected JSON object")
    return val


def config(options):
    require(not (options.keys()-ALLOWED), f"Unknown configuration keys: {options.keys()-ALLOWED}")
    c = {**DEFAULTS, **options}
    require(c.get("unit") in ("count","percent","fraction"), "Declare unit: count, fraction or percent")
    require(c["mode"] in ("count","proportion"), "Invalid mode")
    require(type(c["show_counts"]) is bool, "show_counts must be boolean")
    require(not (c["show_counts"] or c["mode"]=="count") or c["unit"]=="count",
            "Absolute counts require count input")
    c.setdefault("ylabel","Count" if c["mode"]=="count" else "Share")
    for k in ("title","legend_title","ylabel","font_family"):
        require(isinstance(c[k],str), f"{k} must be text")
    for k in ("width","height","dpi","wrap","bar_width","ribbon_alpha"):
        if k in c:
            require(type(c[k]) in (int,float) and math.isfinite(c[k]), f"Invalid {k}")
    require(0 < c["bar_width"] < 1 and 0 <= c["ribbon_alpha"] <= 1, "Invalid bar width or alpha")
    require(type(c["dpi"]) is int and c["dpi"]>0 and type(c["wrap"]) is int and c["wrap"]>0,
            "dpi and wrap must be positive integers")
    require(isinstance(c["formats"],list) and c["formats"] and all(v in ("png","pdf") for v in c["formats"])
            and len(set(c["formats"]))==len(c["formats"]), "Use png and/or pdf once each")
    cols = c["columns"]
    require(isinstance(cols,dict) and set(cols)<={"sample","group","value"}, "Invalid column mapping")
    c["columns"] = {k:cols.get(k,k) for k in ("sample","group","value")}
    require(all(isinstance(v,str) and v for v in c["columns"].values()) and
            len(set(c["columns"].values()))==3, "Three distinct column names required")
    return c


def read_table(path,c):
    cols = list(c["columns"].values())
    values = {}
    with Path(path).open(encoding="utf-8-sig",newline="") as handle:
        reader = csv.DictReader(handle,delimiter="\t" if Path(path).suffix.lower()==".tsv" else ",")
        header = reader.fieldnames or []
        require(len(header)==len(set(header)) and set(cols)<=set(header), f"Missing/duplicate columns, need {cols}")
        for row in reader:
            require(None not in row and all(v is not None for v in row.values()), f"Malformed row {reader.line_num}")
            s,g,raw = (row[k] for k in cols)
            require(s.strip() and g.strip() and raw.strip(), f"Blank field at row {reader.line_num}")
            require((s,g) not in values, f"Duplicate observation: {(s,g)}")
            try:
                x = Decimal(raw)
            except InvalidOperation as e:
                raise ValueError(f"Invalid number at row {reader.line_num}") from e
            require(x.is_finite() and x>=0 and math.isfinite(float(x)), f"Invalid value at row {reader.line_num}")
            if c["unit"]=="count":
                require(x==x.to_integral_value() and x<=2**53, "Counts must be exactly representable nonnegative integers")
                values[s,g]=int(x)
            else:
                require(x<=(1 if c["unit"]=="fraction" else 100), "Share outside unit bounds")
                values[s,g]=float(x)
    require(values, "Empty table")
    for index,axis in enumerate(("sample","group")):
        keys=list(dict.fromkeys(k[index] for k in values))
        order=c.setdefault(axis+"_order",keys)
        require(isinstance(order,list) and all(isinstance(k,str) for k in order) and len(order)==len(keys) and set(order)==set(keys),
                f"{axis}_order must cover observed IDs exactly once")
        aliases=c[axis+"_labels"]
        require(isinstance(aliases,dict) and set(aliases)<=set(keys), f"Unknown {axis} label key")
        labels={k:aliases.get(k,k) for k in order}
        require(all(isinstance(t,str) and t.strip() for t in labels.values()) and
                len(set(labels.values()))==len(keys), f"Duplicate/blank {axis} labels")
        c[axis+"_labels"]=labels
    samples,groups=c["sample_order"],c["group_order"]
    missing=[(s,g) for s in samples for g in groups if (s,g) not in values]
    require(not missing, f"Missing combinations, not treated as zeros: {missing[:4]}")
    palette=c.get("palette")
    if palette is None:
        require(len(groups)<=len(COLORS), "Supply an explicit palette for >12 groups")
        palette=dict(zip(groups,COLORS))
    require(isinstance(palette,dict) and all(isinstance(palette.get(g),str) and
            re.fullmatch('#[0-9a-fA-F]{6}',palette[g]) for g in groups), "Supply #RRGGBB for every displayed group")
    c["palette"]={g:palette[g].lower() for g in groups}
    require(len(set(c["palette"].values()))==len(groups), "Duplicate group color")
    matrix=np.array([[values[s,g] for g in groups] for s in samples])
    totals=matrix.sum(axis=1,dtype=float)
    if c["unit"]=="count":
        require(all(0<sum(map(int,row))<=2**53 for row in matrix), "Zero or unrepresentable sample total")
        fractions=matrix/totals[:,None]
    else:
        fractions=matrix/(100 if c["unit"]=="percent" else 1)
        require(np.allclose(fractions.sum(axis=1),1,rtol=0,atol=1e-8), "Shares must sum to 1 or 100 per sample")
    heights=matrix.astype(float) if c["mode"]=="count" else fractions
    tops=heights[:,::-1].cumsum(axis=1)[:,::-1]
    bottoms=np.column_stack((tops[:,1:],np.zeros(len(samples))))
    return matrix,totals,fractions,bottoms,tops


def fonts(preferred,strings):
    chosen=[]
    used={}
    wanted={ord(ch) for t in strings for ch in t if not ch.isspace()}
    for family in dict.fromkeys((preferred,"DejaVu Sans","Droid Sans Fallback","Noto Sans CJK SC","WenQuanYi Zen Hei")):
        try:
            path=fm.findfont(fm.FontProperties(family=[family]),fallback_to_default=False)
        except ValueError:
            continue
        with TTFont(path,fontNumber=0) as font:
            chars=font.getBestCmap()
        if not chosen or wanted.intersection(chars):
            chosen.append(family)
            wanted.difference_update(chars)
            used[family]=dict(file=Path(path).name,sha256=sha(path))
        if not wanted:
            break
    require(chosen and not wanted, f"Missing font glyphs: {''.join(chr(x) for x in sorted(wanted)[:12])}")
    return chosen,used


def wrap(text,limit):
    lines=[]
    for line in text.split("\n"):
        while len(line)>limit:
            boundary=line.rfind(" ",0,limit+1)
            n=boundary if boundary>=limit//2 else limit
            lines.append(line[:n])
            line=line[n:].lstrip()
        lines.append(line)
    return "\n".join(lines)


def draw(c,data):
    matrix,totals,fractions,lo,hi=data
    samples,groups=c["sample_order"],c["group_order"]
    labels=[wrap(c["group_labels"][g],c["wrap"]) for g in groups]
    ticks=[wrap(c["sample_labels"][s],min(18,c["wrap"]))+
           (f"\n(n={int(totals[j]):,})" if c["show_counts"] else "") for j,s in enumerate(samples)]
    font_names,font_info=fonts(c["font_family"],[*labels,*ticks,c["title"],c["ylabel"],c["legend_title"],"0123456789%"])
    mpl.rcParams.update({"pdf.fonttype":42,"font.family":font_names,"text.parse_math":False,
                         "text.color":"#22272b","axes.labelcolor":"#22272b","axes.unicode_minus":False,
                         "savefig.bbox":None, "savefig.facecolor":"white"})
    # Measure labels in points; reserve margins independently from the data axes.
    require(c["dpi"]<=2400, "DPI above 2400 is not supported")
    fig=plt.figure(figsize=(2,2),dpi=c["dpi"],facecolor="white")
    renderer=fig.canvas.get_renderer()
    def size(t,pt=11,weight="normal"):
        obj=fig.text(0,0,t,fontsize=pt,fontweight=weight,linespacing=1.04)
        box=obj.get_window_extent(renderer)
        obj.remove()
        return box.width*72/c["dpi"],box.height*72/c["dpi"]
    title_size=size(c["title"],18,"bold")
    top=44.3+21*c["title"].count("\n") if c["title"] else 17
    bottom=27+13.75*max(t.count("\n") for t in ticks)
    bottom=max(bottom,16+max(size(t)[1] for t in ticks))
    left=max(67,40+size(f"{int(hi.max()):,}")[0]) if c["mode"]=="count" else 67
    legend_w=max([size(c["legend_title"],12,"bold")[0]]+[size(t)[0]+20 for t in labels])
    right=max(42+legend_w, (size(ticks[-1])[0]+20)/2)
    row_heights=[max(18,size(t)[1]+5) for t in labels]
    heading_h=max(19,size(c["legend_title"],12,"bold")[1]+7) if c["legend_title"] else 0
    legend_h=sum(row_heights)+heading_h
    needed=max(80,max(size(t)[0] for t in ticks)+9)
    w=c.setdefault("width",round(max(650,left+right+needed*len(samples),left+title_size[0]+28)/72+0.15,2))
    h=c.setdefault("height",round(max(375,legend_h+top+bottom+30,size(c["ylabel"],12)[0]+top+bottom+24)/72,2))
    W,H=w*72,h*72
    require(W>left+right+50 and H>top+bottom+40, "Canvas too small for labels")
    require(w*h*c["dpi"]**2<120_000_000,"Canvas is too large for raster validation")
    fig.set_size_inches(w,h)
    ax=fig.add_axes([left/W,bottom/H,(W-left-right)/W,(H-top-bottom)/H])
    width=c["bar_width"]
    bar_artists={}
    ribbon_artists={}
    geometry=[]
    for i,s in enumerate(samples):
        for j,g in enumerate(groups):
            color=c["palette"][g]
            a,b=float(lo[i,j]),float(hi[i,j])
            rect=Rectangle((i-width/2,a),width,b-a,facecolor=color,edgecolor="none",linewidth=0,antialiased=False,zorder=2)
            ax.add_patch(rect)
            bar_artists[i,j]=rect
            points=None
            if i:
                x0,x1=i-1+width/2,i-width/2
                points=[[x0,float(lo[i-1,j])],[x1,a],[x1,b],[x0,float(hi[i-1,j])]]
                if b>a or hi[i-1,j]>lo[i-1,j]:
                    poly=Polygon(points,closed=True,facecolor=color,edgecolor="none",linewidth=0,
                                 alpha=c["ribbon_alpha"],zorder=1)
                    ax.add_patch(poly)
                    ribbon_artists[i,j]=poly
            geometry.append(dict(sample=s,group=g,value=matrix[i,j].item(),fraction=float(fractions[i,j]),
                                 y0=a,y1=b,color=color,connection_from_previous=points))
    edge=max(.46,width/2+.01)
    ax.set_xlim(-edge,len(samples)-1+edge)
    if c["mode"]=="proportion":
        ax.set_ylim(0,1)
        ax.set_yticks([0,.25,.5,.75,1])
        ax.yaxis.set_major_formatter(PercentFormatter(xmax=1,decimals=0))
    else:
        locator=MaxNLocator(nbins=5,integer=True,steps=[1,2,2.5,5,10])
        ticks_y=locator.tick_values(0,float(hi.max()))
        ax.set_ylim(0,ticks_y[-1])
        ax.set_yticks(ticks_y)
        ax.yaxis.set_major_formatter(StrMethodFormatter("{x:,.0f}"))
    ax.set_xticks(range(len(samples)),ticks,fontsize=11,linespacing=1.36)
    ax.tick_params(axis="x",length=0,pad=5.1,labelcolor="#252a2d")
    ax.tick_params(axis="y",length=3,width=.8,pad=5.5,labelsize=11,color="#93989c",labelcolor="#34393b")
    ax.set_ylabel(c["ylabel"],fontsize=12,labelpad=9.5)
    ax.spines[["top","right","bottom"]].set_visible(False)
    ax.spines["left"].set(color="#93989c",linewidth=.8)
    title_artist=None
    if c["title"]:
        title_artist=ax.set_title(c["title"],loc="left",fontsize=18,weight="bold",pad=18)
    legend_x=W-right+19
    y=(H+bottom-top+legend_h)/2
    if c["legend_title"]:
        fig.text(legend_x/W,(y-8.2)/H,c["legend_title"],fontsize=12,weight="bold",va="center")
        y-=heading_h
    swatches=[]
    for k,g in enumerate(groups):
        center=y-row_heights[k]/2
        swatch=Rectangle((legend_x/W,(center-7.5)/H),15/W,15/H,facecolor=c["palette"][g],
                         transform=fig.transFigure,edgecolor="none")
        fig.add_artist(swatch)
        swatches.append(swatch)
        fig.text((legend_x+20.5)/W,center/H,labels[k],fontsize=11,va="center",linespacing=1.04)
        y-=row_heights[k]
    fig.canvas.draw()
    # Check actual artists including zero-height records and tapered connections.
    for (i,j),r in bar_artists.items():
        expected=matrix[i,j] if c["mode"]=="count" else fractions[i,j]
        require(math.isclose(r.get_height(),expected,abs_tol=1e-12),"Incorrect bar height")
        require(to_hex(r.get_facecolor())==to_hex(swatches[j].get_facecolor())==c["palette"][groups[j]],"Color mismatch")
        if (i,j) in ribbon_artists:
            last=bar_artists[i-1,j]
            p=ribbon_artists[i,j]
            endpoints=[(last.get_x()+last.get_width(),last.get_y()),(r.get_x(),r.get_y()),
                       (r.get_x(),r.get_y()+r.get_height()),(last.get_x()+last.get_width(),last.get_y()+last.get_height())]
            require(np.allclose(p.get_xy()[:4],endpoints,atol=1e-12,rtol=0) and
                    to_hex(p.get_facecolor())==c["palette"][groups[j]] and p.get_alpha()==c["ribbon_alpha"],
                    "Connection does not meet matching bars")
    texts=[*fig.texts,*ax.get_xticklabels(),ax.yaxis.label]
    if title_artist is not None:
        texts.append(title_artist)
    texts.extend(t.label1 for t in ax.yaxis.get_major_ticks() if ax.get_ylim()[0]<=t.get_loc()<=ax.get_ylim()[1])
    boxes=[(t.get_text(),t.get_window_extent()) for t in texts if t.get_text()]
    for t,box in boxes:
        require(fig.bbox.contains(*box.min) and fig.bbox.contains(*box.max),f"Clipped label {t!r}, enlarge canvas")
    for (t,bb),(u,other) in combinations(boxes,2):
        require(not bb.overlaps(other),f"Label overlap: {t!r}, {u!r}. Enlarge canvas or adjust wrap")
    return fig,dict(geometry=geometry,totals=dict(zip(samples,totals.tolist())),fonts=font_info,
                    ticks=ticks,legend=labels,drawn_ribbons=len(ribbon_artists),layout_points=[left,bottom,right,top],
                    checked=["heights","endpoints","palette","legend","text_bounds","text_overlap"])


def render(path,options,out,palette_file=None):
    c=config(options)
    inputs={"table":sha(path)}
    if palette_file:
        require("palette" not in options,"Specify the palette only once")
        c["palette"]=read_json(palette_file)
        inputs["palette"]=sha(palette_file)
    data=read_table(path,c)
    prefix=Path(out)
    prefix.parent.mkdir(parents=True,exist_ok=True)
    files={k:prefix.parent/(prefix.name+"."+k) for k in c["formats"]+["json"]}
    require(not any(p.exists() for p in files.values()),"Choose a new output prefix")
    with mpl.rc_context(), warnings.catch_warnings(), tempfile.TemporaryDirectory(dir=prefix.parent) as tmp:
        warnings.filterwarnings("error",message="Glyph .* missing from font")
        existing=set(plt.get_fignums())
        try:
            fig,record=draw(c,data)
            record.update(config=c,source_sha256=inputs,version="1.0",software=dict(
                python=platform.python_version(),matplotlib=mpl.__version__,numpy=np.__version__,pillow=Image.__version__),
                renderer_sha256=sha(__file__),outputs={},rows=int(data[0].size),zeros=int((data[0]==0).sum()))
            for fmt in c["formats"]:
                dest=Path(tmp)/files[fmt].name
                fig.savefig(dest,format=fmt,dpi=c["dpi"],facecolor="white")
                require(dest.stat().st_size>0,"Empty output")
                if fmt=="png":
                    with Image.open(dest) as img:
                        img.load()
                        record["pixels"]=list(img.size)
                record["outputs"][dest.name]=sha(dest)
            record["pdf_fonttype"]=42
            (Path(tmp)/files["json"].name).write_text(json.dumps(record,ensure_ascii=False,indent=2,allow_nan=False)+"\n")
            for dest in files.values():
                os.link(Path(tmp)/dest.name,dest)
        finally:
            for n in set(plt.get_fignums())-existing:
                plt.close(n)
    return record


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input",type=Path,required=True)
    parser.add_argument("--config",type=Path,required=True)
    parser.add_argument("--out",type=Path,required=True,help="New output prefix without extension")
    parser.add_argument("--palette",type=Path,help="Optional JSON label-to-hex mapping")
    args=parser.parse_args()
    try:
        result=render(args.input,read_json(args.config),args.out,args.palette)
        print(json.dumps({"outputs":result["outputs"],"rows":result["rows"],"zeros":result["zeros"]}))
    except (OSError,ValueError,TypeError,csv.Error,UserWarning) as error:
        parser.error(str(error))
