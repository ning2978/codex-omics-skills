"""One frozen neighborhood assignment per heatmap."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from textwrap import fill

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap, Normalize
import numpy as np
import pandas as pd
from PIL import Image


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def read(path):
    if path.suffix == ".parquet":
        return pd.read_parquet(path)
    return pd.read_csv(path, sep="\t" if ".tsv" in path.suffixes else ",",
                       dtype=str, keep_default_na=False)


def keyed(df):
    if "obs_name" in df:
        df = df.set_index("obs_name")
    require(df.index.name == "obs_name" and df.index.is_unique and df.index.notna().all()
            and (df.index.astype(str).str.strip() != "").all(), "invalid obs_name")
    require(df.sample_roi.notna().all() and df.sample_roi.astype(str).str.strip().ne("").all(),
            "missing sample_roi")
    return df


def calculate(d, a, cfg):
    d, a = keyed(d), keyed(a)
    require(len(d) == len(a) and d.index.isin(a.index).all(), "cell universe mismatch")
    a = a.loc[d.index]
    require((a.sample_roi.astype(str) == d.sample_roi.astype(str)).all(), "ROI mismatch")
    ns, features = cfg["namespace"], cfg["features"]
    pool = cfg.get("pool", features)
    require(bool(pool) and len(set(pool)) == len(pool) and set(pool) <= set(features)
            and len(features) == len(set(features)), "invalid contributor pool")
    own = d[cfg["phenotype"]].astype("string").fillna("")
    require(own.isin([""] + features).all(), "unknown contributor phenotype")
    raw = d[features].apply(pd.to_numeric).astype(float)
    require(np.isfinite(raw).all().all() and (raw >= 0).all().all()
            and (raw % 1 == 0).all().all(), "invalid counts")
    total = raw.sum(axis=1)
    for f in (d, a):
        if "neighbor_count" in f:
            require(total.eq(pd.to_numeric(f.neighbor_count)).all(), "invalid neighbor_count")
    one = pd.get_dummies(own, dtype=int).reindex(columns=features, fill_value=0)
    background = one.groupby(d.sample_roi, observed=True).transform("sum") - one
    require((raw <= background).all().all(), "count exceeds same-ROI background")
    y = a[ns].astype("string")
    require(y.notna().all() and (y.eq("unassigned") | y.str.fullmatch(
        re.escape(ns) + r"::RCN[0-9]+")).all(), "invalid assignment namespace")
    assigned = y.ne("unassigned")
    require(total[assigned].gt(0).all(), "assigned center with no neighbors")
    count, bg = raw[pool], background[pool]
    n = count.sum(axis=1)
    obs = count.div(n.replace(0, np.nan), axis=0)
    exp = bg.div(bg.sum(axis=1).replace(0, np.nan), axis=0)
    rows = []
    for label in sorted(y[assigned].unique(), key=lambda x: int(x.split("::RCN")[-1])):
        mask = y.eq(label)
        valid = mask & n.gt(0)
        O, E = obs.loc[valid].sum(), exp.loc[valid].sum()
        region = cfg.get("labels", {}).get(label, label.split("::")[-1])
        rows.append(pd.DataFrame(dict(region=region, assignment=label, cell=pool,
            centers=int(mask.sum()), valid_centers=int(valid.sum()), percent=100*mask.sum()/len(d),
            O=O.values, E=E.values, oe=(O/E.replace(0, np.nan)).values,
            fraction=obs.loc[valid].mean().values, background=exp.loc[valid].mean().values)))
    require(rows, "no assigned centers")
    return pd.concat(rows, ignore_index=True), dict(total=len(d), rois=d.sample_roi.nunique(),
        contributors=int(own.isin(pool).sum()), unassigned=int((~assigned).sum()),
        assigned_without_pool=int((assigned & n.eq(0)).sum()))


def matrix(z, cfg):
    z = z.copy()
    ns = cfg["namespace"]
    require(bool(ns.strip()) and z.assignment.str.fullmatch(re.escape(ns)+r"::RCN[0-9]+").all(),
            "invalid assignment namespace")
    require(not z.duplicated(["region","cell"]).any() and
            z[["assignment","region"]].drop_duplicates().shape[0] ==
            z.region.nunique() == z.assignment.nunique(), "duplicate or ambiguous region")
    for key in ["cell","region"]:
        require(z[key].astype(str).str.strip().ne("").all(), "empty label")
    for key in ["centers","percent","oe"]:
        z[key] = pd.to_numeric(z[key].replace({"NA":np.nan,"":np.nan}))
    require(z.centers.gt(0).all() and (z.centers%1 == 0).all() and z.percent.between(0,100).all()
            and z.groupby("region")[["centers","percent"]].nunique().eq(1).all().all(),
            "inconsistent center statistics")
    require((z.oe.dropna() >= 0).all() and np.isfinite(z.oe.dropna()).all(), "invalid O/E")
    if {"O","E"} <= set(z):
        sums = z[["O","E"]].apply(pd.to_numeric)
        require(np.isfinite(sums).all().all() and (sums>=0).all().all()
                and np.allclose(z.oe, sums.O/sums.E.replace(0,np.nan), equal_nan=True)
                and sums.O[sums.E==0].eq(0).all(), "inconsistent O/E")
    if cfg.get("total") is not None:
        require(np.allclose(z.percent,100*z.centers/cfg["total"],atol=.005),
                "incorrect center percentages")
    rows = cfg.get("order", list(z.region.unique()))
    cols = cfg.get("pool", cfg.get("features", list(z.cell.unique())))
    require(len(rows)==len(set(rows)) and len(cols)==len(set(cols)) and
            set(rows)==set(z.region) and set(cols)==set(z.cell) and len(rows)*len(cols)==len(z),
            "incomplete matrix or order")
    return z, z.pivot(index="region",columns="cell",values="oe").loc[rows,cols]


def plot(z, m, cfg, out):
    k, p = m.shape
    labels = [fill(x.replace(" / "," /\n"), 16, replace_whitespace=False) for x in m.columns]
    extra = max(0, max(map(lambda x: x.count("\n"), labels))-1)*.18
    left = 3.052 + max(0,max(map(len,m.index))-6)*.095
    w, h = 14 + (left-3.052) + 1.206*max(0,p-8), 1.6+.53*k+extra
    fig = plt.figure(figsize=(w,h))
    ax = fig.add_axes([left/w,.19/h,(w-left-1.302)/w,.53*k/h])
    limit = float(cfg.get("limit",3))
    require(np.isfinite(limit) and limit>0,"invalid log2 limit")
    cmap = LinearSegmentedColormap.from_list("fold",cfg.get("colors",
        ["#174680","#70aed4","#ffffff","#eb8872","#971536"]),257)
    cmap.set_bad("#dddddd")
    norm = Normalize(-limit,limit,clip=True)
    with np.errstate(divide="ignore"):
        values = np.maximum(np.log2(m.to_numpy()),-limit)
    img = ax.imshow(values,aspect="auto",norm=norm,cmap=cmap)
    for (i,j),v in np.ndenumerate(m.to_numpy()):
        rgb = cmap(norm(values[i,j]))[:3]
        txt = "NA" if np.isnan(v) else ("0×" if v==0 else
              (f"{v:.2f}×" if .01<=v<10000 else f"{v:.2g}×"))
        ax.text(j,i,txt,ha="center",va="center",fontsize=11,
                color="white" if np.dot(rgb,[.299,.587,.114])<.55 else "#132438")
    ax.set_xticks(range(p),labels,fontsize=10.5)
    ax.xaxis.tick_top()
    stats = z.groupby("region").first()
    width = max(6,max(map(len,m.index)))
    ax.set_yticks(range(k),[f"{r:{width}} {stats.at[r,'centers']:7,.0f}  {stats.at[r,'percent']:5.2f}%"
                            for r in m.index],fontfamily="monospace",fontsize=10.5)
    ax.tick_params(length=0,pad=9)
    for i in range(k-1): ax.axhline(i+.5,lw=1,color="white")
    for j in range(p-1): ax.axvline(j+.5,lw=1,color="white")
    for sp in ax.spines.values(): sp.set_visible(False)
    fig.text((left-.112)/w,1-(1.16+extra)/h,"RCN    Centers   Share",
             fontfamily="monospace",ha="right",fontsize=10.5,color="#405467")
    fig.text(.02,1-.41/h,cfg.get("title","Neighborhood enrichment"),fontsize=17,
             weight="bold",color="#102e46")
    fig.text(1-1.302/w,1-.4/h,cfg.get("context",""),ha="right",fontsize=11,color="#405467")
    pad = .15 if k>1 else .08
    cb = fig.colorbar(img,cax=fig.add_axes([1-.98/w,(.19+pad)/h,.168/w,(.53*k-2*pad)/h]),
                      ticks=np.linspace(-limit,limit,7 if k>=5 else 3))
    cb.outline.set_visible(False)
    cb.ax.set_title("log₂(O/E)",fontsize=10,pad=12)
    fig.canvas.draw()
    renderer = fig.canvas.get_renderer()
    boxes = [t.get_window_extent(renderer) for t in fig.texts[1:]]
    require(not boxes[0].overlaps(boxes[1]) or not fig.texts[2].get_text(),
            "shorten title or context")
    matplotlib.rcParams["pdf.fonttype"]=42
    for fmt in cfg.get("formats",["png"]):
        require(fmt in ("png","pdf"),"unsupported format")
        fig.savefig(out/("heatmap."+fmt),dpi=cfg.get("dpi",220))
    plt.close(fig)
    with Image.open(out/"heatmap.png") as im:
        im.load()
        return im.size


def main():
    parser = argparse.ArgumentParser()
    for key in ["input","config","out","assignments"]:
        parser.add_argument("--"+key,type=Path,required=key!="assignments")
    args = parser.parse_args()
    cfg = json.loads(args.config.read_text())
    z, meta = read(args.input), {}
    if args.assignments:
        z, meta = calculate(z,read(args.assignments),cfg)
    z, m = matrix(z,cfg)
    require("png" in cfg.get("formats",["png"]), "PNG is required")
    out = args.out
    out.mkdir(parents=True,exist_ok=True)
    require(not any(out.iterdir()),"use an empty output directory")
    z.to_csv(out/"enrichment.csv",index=False,na_rep="NA")
    meta["pixels"] = plot(z,m,cfg,out)
    meta.update(config=cfg,rows=list(m.index),columns=list(m.columns),missing=int(m.isna().sum().sum()),
                inputs={str(f):digest(f) for f in [args.input,args.assignments,args.config,Path(__file__)] if f},
                outputs={f.name:digest(f) for f in out.iterdir()})
    (out/"validation.json").write_text(json.dumps(meta,indent=2,ensure_ascii=False)+"\n")


if __name__ == "__main__":
    main()
