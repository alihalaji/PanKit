/* PanKit — Shared builder helpers — panels, fields, file inputs, buttons,
   image/PDF shells, CSV helpers. Loaded before the tool files.
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


/* ================= SHARED BUILDER HELPERS ================= */
function panel(title){ var p=el("div","panel"); if(title){ var h=el("h3","",esc(typeof panelTitle==="function"?panelTitle(title):title)); h.removeAttribute("data-ui"); h.setAttribute("data-panel-title",title); p.appendChild(h); } return p; }

function uiStamp(e, en){ if(en==null||en==="") return e; e.setAttribute("data-ui", en); e.textContent=(typeof uiText==="function")?uiText(en):en; e.setAttribute("data-ui-last", e.textContent); return e; }
/* Stage (ج): direct status/empty-state setters stamp + translate in one
   call, so dynamic message instances rewrite on language switch. */
function uiSetText(e, en){ if(en==null) en=""; e.setAttribute("data-ui", en); e.textContent=(typeof uiText==="function")?uiText(en):en; e.setAttribute("data-ui-last", e.textContent); return e; }
function checkLabel(cb, label){ var l=el("label","ck"); l.appendChild(cb); l.appendChild(document.createTextNode(" ")); var sp=document.createElement("span"); uiStamp(sp,label); l.appendChild(sp); return l; }
function field(label, control, hint){ var f=el("div","field"); var id="f"+Math.random().toString(36).slice(2,8); var l=el("label"); var sp=document.createElement("span"); uiStamp(sp,label); l.appendChild(sp); l.setAttribute("for",id); control.id=id; f.appendChild(l); f.appendChild(control); if(hint){ var h=el("div","hint"); uiStamp(h,hint); f.appendChild(h); } return f; }

/* Stage (ب): stamp placeholder source so scale.js can rewrite the
   attribute in place on UI-file arrival / language switch. The input
   value is never touched. */
function uiStampPh(e, ph){ if(ph){ e.setAttribute("data-ui-ph", ph); e.placeholder=(typeof uiText==="function")?uiText(ph):ph; } else e.placeholder=""; return e; }
function textInput(ph, val){ var i=el("input","ti"); i.type="text"; uiStampPh(i,ph); if(val!=null) i.value=val; return i; }

function numInput(val){ var i=el("input","ti"); i.type="number"; if(val!=null) i.value=val; return i; }

function area(ph, plain){ var t=el("textarea","ta"+(plain?" plain":"")); uiStampPh(t,ph); t.spellcheck=false; return t; }

function select(opts, val){ var s=el("select","ti"); opts.forEach(function(o){ var op=document.createElement("option"); op.value=o[0]; uiStamp(op,o[1]); if(o[0]===val) op.selected=true; s.appendChild(op); }); return s; }

function range(min,max,val,step){ var r=el("input","ti"); r.type="range"; r.min=min; r.max=max; r.value=val; r.step=step||1; return r; }

function fileInput(accept, multiple){ var i=document.createElement("input"); i.type="file"; if(accept) i.accept=accept; if(multiple) i.multiple=true; return i; }

function btn(label, primary, fn){ var b=el("button","btn"+(primary?" primary":"")); b.type="button"; uiStamp(b,label); if(fn) b.addEventListener("click", fn); return b; }

function btnRow(){ return el("div","btn-row"); }

function msgBox(){ var m=el("div","msg"); m.hidden=true; return m; }

function outBox(){ return el("div","out"); }

function loadImageFile(file, cb){
  var url=URL.createObjectURL(file), img=new Image();
  img.onload=function(){ cb(img, url); };
  img.onerror=function(){ toast("Could not read that image"); URL.revokeObjectURL(url); };
  img.src=url;
}

function libGuard(lib, name){ if(typeof window[lib]==="undefined"){ toast(name+" library didn’t load — check your connection and reopen the tool"); return false; } return true; }


/* ================= IMAGE TOOLS ================= */
function imageToolShell(root, opts){
  /* opts: {acceptLabel, onImage(img,file), extra(panel), outputTitle} */
  var p=panel();
  var fi=fileInput("image/*");
  var drop=el("div","hint","…or drop an image anywhere on this page’s home drop zone and pick this tool.");
  p.appendChild(field(opts.label||"Choose an image", fi));
  p.appendChild(drop);
  var info=el("div","kv"); info.hidden=true; p.appendChild(info);
  var canvas=el("canvas","preview"); canvas.style.display="none"; p.appendChild(canvas);
  root.appendChild(p);
  var state={img:null, file:null, url:null};
  function handle(file){
    if(!file || !/^image\//.test(file.type) && !/\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name)){ toast("That file isn’t an image"); return; }
    loadImageFile(file, function(img, url){
      state.img=img; state.file=file; state.url=url;
      canvas.style.display="block";
      info.hidden=false;
      info.innerHTML='<div class="k"><b>'+img.naturalWidth+' × '+img.naturalHeight+'</b><span data-ui="Original dimensions">'+esc(typeof uiText==="function"?uiText("Original dimensions"):"Original dimensions")+'</span></div><div class="k"><b>'+fmtBytes(file.size)+'</b><span data-ui="Original size · '+esc(file.type.replace("image/","").toUpperCase()||"—")+'">'+esc(typeof uiText==="function"?uiText("Original size · "+(file.type.replace("image/","").toUpperCase()||"—")):"Original size · "+(file.type.replace("image/","").toUpperCase()||"—"))+'</span></div>';
      if(opts.onImage) opts.onImage(state, canvas);
    });
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); toast("Loaded “"+f.name+"”"); };
  return {panel:p, state:state, canvas:canvas, handle:handle};
}

function drawCover(ctx, img, w, h, filter){
  ctx.filter=filter||"none"; ctx.clearRect(0,0,w,h); ctx.drawImage(img,0,0,w,h); ctx.filter="none";
}


/* BUILDERS registry — populated by the tool files loaded after this one.
   Phase 5 (5.6): alias slugs (aliasOf in data.js) keep their own
   BUILDERS definitions DELIBERATELY — do not delete them as orphans.
   Alias routes resolve to a surviving workbench with a preset, but
   workbenches also call alias builders directly as sub-components
   (e.g. timers -> stopwatch/timer/countdown-timer/pomodoro-timer,
   marketing-rates -> markup/conversion-rate/ctr/cpm/cpc/roas,
   qr-generator -> wifi-qr/vcard-qr, design/utilities hosts ->
   dpi/viewport calculators, html-playground -> css-playground).
   Deleting an "unused" alias builder breaks those composite tools
   even though its own route never invokes it. check-registry.js
   guards the slug/builder/alias counts — keep it green. */
var BUILDERS = {};


/* ================= PDF TOOLS (pdf-lib) ================= */
function pdfPanel(root, title){
  var p=panel(title); root.appendChild(p); return p;
}

async function readBuf(file){ return await file.arrayBuffer(); }


/* ================= CSV HELPERS ================= */
function parseCSV(text, delim){
  delim=delim||",";
  var rows=[], row=[], cur="", inQ=false;
  for(var i=0;i<text.length;i++){
    var ch=text[i], nx=text[i+1];
    if(inQ){
      if(ch==='"' && nx==='"'){ cur+='"'; i++; }
      else if(ch==='"'){ inQ=false; }
      else cur+=ch;
    } else {
      if(ch==='"'){ inQ=true; }
      else if(ch===delim){ row.push(cur); cur=""; }
      else if(ch==="\n"){ row.push(cur); rows.push(row); row=[]; cur=""; }
      else if(ch==="\r"){ /* skip */ }
      else cur+=ch;
    }
  }
  if(cur.length||row.length){ row.push(cur); rows.push(row); }
  return rows.filter(function(r){ return !(r.length===1 && r[0]===""); });
}

function detectDelim(text){
  var first=(text.split(/\r?\n/)[0]||"");
  var counts={",":(first.match(/,/g)||[]).length, ";":(first.match(/;/g)||[]).length, "\t":(first.match(/\t/g)||[]).length, "|":(first.match(/\|/g)||[]).length};
  var best=",", bv=-1; Object.keys(counts).forEach(function(k){ if(counts[k]>bv){ bv=counts[k]; best=k; } });
  return best;
}

function toCSV(rows, delim){
  return rows.map(function(r){ return r.map(function(c){ c=String(c==null?"":c); return /["\n,]/.test(c)||c.indexOf(delim)>-1 ? '"'+c.replace(/"/g,'""')+'"' : c; }).join(delim); }).join("\n");
}

var SAMPLE_CSV="name,team,score\nAda Lovelace,Engineering,98\nGrace Hopper,Engineering,95\nAlan Turing,Research,99\nEdsger Dijkstra,Research,91\nBarbara Liskov,Engineering,97";
