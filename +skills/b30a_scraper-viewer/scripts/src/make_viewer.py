#!/usr/bin/env python3
"""Build a single-file HTML viewer for scraper-viewer outputs.

Usage: python3 make_viewer.py <folder> <label> <out.html>

<folder> is a scrape run folder, e.g.
  ~/Tools/scraper-viewer/output/<slug>-<timestamp>

It picks up page.json, seo.json, aeo.json, schema.json and
product.csv when present. The CSV tab is a sortable table. Section is a fixed-width column that never
collapses; Field cells over 15 characters and other cells over 40 characters
(or holding JSON) collapse with a + control. Value-type columns are wide.
"""
from __future__ import annotations

import csv
import html
import json
import sys
from pathlib import Path

if len(sys.argv) != 4:
    sys.exit("usage: python3 make_viewer.py <base> <label> <out.html>")

base, label, out = sys.argv[1], sys.argv[2], sys.argv[3]
data = {}
order = []

json_tabs = [
    ("page", "page.json"),
    ("seo", "seo.json"),
    ("aeo", "aeo.json"),
    ("schema", "schema.json"),
]
for name, fname in json_tabs:
    p = Path(base) / fname
    if p.exists():
        data[name] = json.loads(p.read_text(encoding="utf-8"))
        order.append(name)

csv_path = Path(base) / "product.csv"
if csv_path.exists():
    with csv_path.open(encoding="utf-8", newline="") as fh:
        reader = csv.reader(fh)
        rows = [list(r) for r in reader]
    if rows:
        data["csv"] = {"columns": rows[0], "rows": rows[1:], "raw": csv_path.read_text(encoding="utf-8")}
    else:
        data["csv"] = {"columns": [], "rows": [], "raw": ""}
    order.append("csv")

if not data:
    sys.exit("no scraper JSON or product CSV files found for " + base)

# Keep tab order as built, not object insertion surprises
files = {"page": "page.json", "seo": "seo.json", "aeo": "aeo.json", "schema": "schema.json", "csv": "product.csv"}
payload = {"order": order, "tabs": data, "files": files}
blob = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")
title = html.escape(label + " scrape viewer")

page = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>__TITLE__</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;background:#f6f7f9;color:#222}
header{padding:16px 24px;background:#fff;border-bottom:1px solid #ddd}
h1{font-size:18px;margin:0}
nav{display:flex;flex-wrap:wrap;gap:8px;padding:12px 24px}
button{padding:6px 14px;border:1px solid #ccc;border-radius:6px;background:#fff;cursor:pointer}
button.on{background:#222;color:#fff}
main{padding:0 24px 24px}
details{margin-left:16px}
summary{cursor:pointer}
.k{color:#7a3e9d}.s{color:#1a7f37}.n{color:#0550ae}.nul{color:#888}
pre{white-space:pre-wrap;word-break:break-word;background:#fff;border:1px solid #ddd;border-radius:8px;padding:12px}
table.grid{border-collapse:collapse;width:100%;background:#fff}
table.grid th,table.grid td{border:1px solid #ddd;padding:6px 8px;text-align:left;vertical-align:top}
table.grid th{background:#eef0f3;cursor:pointer;user-select:none;white-space:nowrap}
table.grid th:hover{background:#e2e5ea}
table.grid tr:nth-child(even){background:#fafbfc}
.hint{color:#666;font-size:13px;margin:0 0 8px}
.tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:0 24px 12px}
.tools input{padding:6px 10px;border:1px solid #ccc;border-radius:6px;min-width:240px}
#count{color:#666;font-size:13px}
mark{background:#ffe066;padding:0}
td details.cell{margin:0}
td details.cell summary{cursor:pointer;color:#333;list-style:none}
td details.cell summary::-webkit-details-marker{display:none}
td details.cell summary::before{content:'+ ';color:#0550ae;font-weight:600}
td details.cell[open] summary::before{content:'- '}
td details.cell[open] summary .pv{display:none}
td details.cell summary .more{color:#0550ae;font-size:12px;margin-left:4px}
td details.cell[open] summary .more{display:none}
table.grid{table-layout:auto}
table.grid .seccol{width:6.5em;min-width:6.5em;max-width:6.5em;overflow-wrap:anywhere;font-weight:500}
table.grid .fldcol{width:11em;min-width:11em;overflow-wrap:anywhere}
table.grid .valcol{min-width:28em;word-break:break-word}
td details.cell summary .pv{word-break:break-word}
td .full{white-space:pre-wrap;word-break:break-word;margin:4px 0 0;font-family:ui-monospace,monospace;font-size:12px;background:#f6f8fa;border:1px solid #e1e4e8;border-radius:6px;padding:6px;max-height:420px;overflow:auto}
</style>
</head>
<body>
<header><h1>__TITLE__</h1></header>
<nav id="tabs"></nav>
<div class="tools"><input id="q" type="search" placeholder="Search this tab"><span id="count"></span>
<button id="copy">Copy</button><button id="dl">Download this file</button><button id="dlall">Download all</button></div>
<main>
  <div id="tree"></div>
  <h3 id="rawlabel">Raw JSON</h3>
  <pre id="raw"></pre>
</main>
<script>
const PAYLOAD=__BLOB__;
const DATA=PAYLOAD.tabs;
const ORDER=PAYLOAD.order;
let sortState={col:null,dir:1};

function esc(s){
  return String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
}
let Q='';
function hl(t){const s=String(t);if(!Q)return esc(s);const lo=s.toLowerCase(),q=Q.toLowerCase();let out='',i=0,j;while((j=lo.indexOf(q,i))!==-1){out+=esc(s.slice(i,j))+'<mark>'+esc(s.slice(j,j+q.length))+'</mark>';i=j+q.length;}return out+esc(s.slice(i));}
function hit(v){if(!Q)return true;return JSON.stringify(v).toLowerCase().includes(Q.toLowerCase());}
let CUR=null;
function rawText(n){return n==='csv'?(DATA.csv.raw||''):JSON.stringify(DATA[n],null,2);}
function save(n){const isCsv=n==='csv';const blob=new Blob([rawText(n)],{type:isCsv?'text/csv':'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(PAYLOAD.files&&PAYLOAD.files[n])||(n+(isCsv?'.csv':'.json'));document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
function render(v,k){
  if(Q && !hit(v) && !(k!==undefined && String(k).toLowerCase().includes(Q.toLowerCase())))return '';
  const key=k!==undefined?'<span class="k">'+hl(k)+'</span>: ':'';
  if(v===null)return '<div>'+key+'<span class="nul">null</span></div>';
  if(typeof v==='object'){
    const ent=Array.isArray(v)?v.map((x,i)=>[i,x]):Object.entries(v);
    return '<details open><summary>'+key+(Array.isArray(v)?'['+v.length+']':'{'+ent.length+'}')+'</summary>'+ent.map(([a,b])=>render(b,a)).join('')+'</details>';
  }
  const cls=typeof v==='string'?'s':'n';
  return '<div>'+key+'<span class="'+cls+'">'+hl(typeof v==='string'?JSON.stringify(v):v)+'</span></div>';
}
function cmp(a,b){
  const sa=String(a??'');
  const sb=String(b??'');
  const na=Number(sa.replace(/[^0-9.+-]/g,''));
  const nb=Number(sb.replace(/[^0-9.+-]/g,''));
  if(sa!=='' && sb!=='' && !Number.isNaN(na) && !Number.isNaN(nb) && /[0-9]/.test(sa) && /[0-9]/.test(sb)){
    return na-nb;
  }
  return sa.localeCompare(sb,undefined,{numeric:true,sensitivity:'base'});
}
const OPEN=new Set();
const LIMITS={section:Infinity,field:15};
const LIMIT=40;
function colName(c){return String(c).trim().toLowerCase();}
function colLimit(c){const n=colName(c);return n in LIMITS?LIMITS[n]:LIMIT;}
function colClass(c){const n=colName(c);return n==='section'?'seccol':n==='field'?'fldcol':'valcol';}
function prettyCell(v){const t=v.trim();if((t.startsWith('{')&&t.endsWith('}'))||(t.startsWith('[')&&t.endsWith(']'))){try{return {json:true,text:JSON.stringify(JSON.parse(t),null,2)};}catch(e){}}return {json:false,text:v};}
function isLong(v,lim){if(lim===Infinity)return false;return v.length>lim||v.indexOf(String.fromCharCode(10))!==-1||prettyCell(v).json;}
function cellHtml(v,key,lim){
  if(lim===undefined)lim=LIMIT;
  v=String(v??'');
  if(!isLong(v,lim))return hl(v);
  const p=prettyCell(v);
  const flat=v.split(String.fromCharCode(10)).join(' ');
  const preview=flat.slice(0,lim)+(flat.length>lim?'...':'');
  const ql=Q.toLowerCase();
  const hiddenHit=Q&&v.toLowerCase().includes(ql)&&!preview.toLowerCase().includes(ql);
  const open=OPEN.has(key)||hiddenHit;
  const label=p.json?'JSON':(v.length+' chars');
  return '<details class="cell" data-key="'+key+'"'+(open?' open':'')+'><summary><span class="pv">'+hl(preview)+'</span><span class="more">'+label+'</span></summary><div class="full">'+hl(p.text)+'</div></details>';
}
function renderCsv(tab){
  const cols=tab.columns||[];
  const rows=(tab.rows||[]).map((r,ix)=>({r,ix})).filter(o=>!Q||o.r.join(' ').toLowerCase().includes(Q.toLowerCase()));
  if(sortState.col!==null){
    const i=sortState.col, dir=sortState.dir;
    rows.sort((a,b)=>dir*cmp(a.r[i],b.r[i]));
  }
  let h='<p class="hint">Click a column header to sort. Section never collapses. Field cells over 15 characters and other cells over 40 characters, or holding JSON, are collapsed; click + to expand. Values come from the page; nothing is invented. <button id="expAll">Expand all</button> <button id="colAll">Collapse all</button></p>';
  h+='<table class="grid"><thead><tr>';
  cols.forEach((c,i)=>{
    const mark=sortState.col===i?(sortState.dir===1?' \\u25b2':' \\u25bc'):'';
    h+='<th data-i="'+i+'" class="'+colClass(c)+'">'+esc(c)+mark+'</th>';
  });
  h+='</tr></thead><tbody>';
  rows.forEach(o=>{
    h+='<tr>'+cols.map((c,i)=>{const v=o.r[i]??'';return '<td class="'+colClass(c)+'">'+cellHtml(v,o.ix+'_'+i,colLimit(c))+'</td>';}).join('')+'</tr>';
  });
  h+='</tbody></table>';
  return h;
}
function show(name){
  CUR=name;
  const cnt=document.getElementById('count');
  if(Q){const t=rawText(name).toLowerCase();let c=0,i=0,ql=Q.toLowerCase();while((i=t.indexOf(ql,i))!==-1){c++;i+=ql.length;}cnt.textContent=c+' match'+(c===1?'':'es');}else{cnt.textContent='';}
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.n===name));
  const raw=document.getElementById('raw');
  const rawlabel=document.getElementById('rawlabel');
  const tree=document.getElementById('tree');
  if(name==='csv'){
    tree.innerHTML=renderCsv(DATA.csv);
    rawlabel.textContent='Raw CSV';
    raw.textContent=DATA.csv.raw||'';
    tree.querySelectorAll('details.cell').forEach(d=>{d.addEventListener('toggle',()=>{if(d.open)OPEN.add(d.dataset.key);else OPEN.delete(d.dataset.key);});});
    const ea=document.getElementById('expAll'),ca=document.getElementById('colAll');
    if(ea)ea.onclick=()=>{tree.querySelectorAll('details.cell').forEach(d=>{d.open=true;OPEN.add(d.dataset.key);});};
    if(ca)ca.onclick=()=>{OPEN.clear();tree.querySelectorAll('details.cell').forEach(d=>{d.open=false;});};
    tree.querySelectorAll('th').forEach(th=>{
      th.onclick=()=>{
        const i=Number(th.dataset.i);
        if(sortState.col===i){sortState.dir=-sortState.dir;}
        else{sortState.col=i;sortState.dir=1;}
        show('csv');
      };
    });
  }else{
    tree.innerHTML=render(DATA[name]);
    rawlabel.textContent='Raw JSON';
    raw.textContent=JSON.stringify(DATA[name],null,2);
  }
}
const tabs=document.getElementById('tabs');
ORDER.forEach(n=>{
  const b=document.createElement('button');
  b.textContent=n.toUpperCase();
  b.dataset.n=n;
  b.onclick=()=>{if(n!=='csv'){sortState={col:null,dir:1};}show(n);};
  tabs.appendChild(b);
});
document.getElementById('q').oninput=e=>{Q=e.target.value.trim();show(CUR);};
document.getElementById('copy').onclick=async()=>{const b=document.getElementById('copy');try{await navigator.clipboard.writeText(rawText(CUR));b.textContent='Copied';}catch(e){b.textContent='Copy failed';}setTimeout(()=>b.textContent='Copy',1200);};
document.getElementById('dl').onclick=()=>save(CUR);
document.getElementById('dlall').onclick=()=>{ORDER.forEach((n,i)=>setTimeout(()=>save(n),i*300));};
show(ORDER[0]);
</script>
</body>
</html>
"""
page = page.replace("__TITLE__", title).replace("__BLOB__", blob)
Path(out).write_text(page, encoding="utf-8")
url = next((d.get("final_url") or d.get("requested_url") for d in (data.get(n) for n in ("page", "seo", "aeo", "schema"))
            if isinstance(d, dict) and (d.get("final_url") or d.get("requested_url"))), "")
print("  Viewer for page " + (url or label))
print("  Saved at: " + str(Path(out).resolve()))
missing = [n.upper() for n in files if n not in order]
if missing:
    print("  Missing (no file, so no tab): " + ", ".join(missing))
