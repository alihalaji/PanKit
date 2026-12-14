/* PanKit — App core — DOM helpers, search, command palette, favourites/recents,
   directory, drop zone, routing. Runs at load, as in the single-file app.
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


/* ================= HELPERS ================= */
/* Shared page scroll lock (menu, palette, language sheet share it).
   The lock toggles overflow on <html>, not <body>: since the stylesheet
   puts overflow-x:clip on html, body's overflow no longer propagates to
   the viewport, so body overflow:hidden alone does not stop scrolling.
   Counted, so nested overlays (menu -> language sheet) stay locked until
   the last one closes. */
var __pageLocks=0;
function lockPageScroll(){ if(__pageLocks++===0) document.documentElement.style.overflow="hidden"; }
function unlockPageScroll(){ if(__pageLocks>0 && --__pageLocks===0) document.documentElement.style.overflow=""; }
window.__lockPageScroll=lockPageScroll; window.__unlockPageScroll=unlockPageScroll;

function $(s, r){ return (r||document).querySelector(s); }

function $all(s, r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); }

function el(tag, cls, html){ var e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html;
  /* Inside-tool stage A: stamp plain-text headings/buttons/labels with their
     English source so scale.js can rewrite them in place on UI-file arrival
     or language switch (no builder re-run, no state loss). */
  if(((tag==="h3"||tag==="button"||tag==="label") || (cls && (" "+cls+" ").indexOf(" hint ")>=0)) && html!=null && !e.children.length && e.textContent.trim()){
    e.setAttribute("data-ui", e.textContent);
    if(typeof uiText==="function") e.textContent=uiText(e.textContent);
  }
  return e; }

function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }

function fmtBytes(n){ if(n==null||isNaN(n)) return "—"; if(n<1024) return n+" B"; if(n<1048576) return (n/1024).toFixed(1)+" KB"; return (n/1048576).toFixed(2)+" MB"; }

var toastTimer=null;

/* Stage (ج): toasts/messages translate at set-time via uiText() (scale.js,
   loaded last — typeof-guarded) and stamp their English source so a
   language switch rewrites them in place. Chrome toasts already localised
   via L() never match a ui key, so they pass through untouched and are
   not stamped. */
function toast(msg, action){ var t=$("#toast");
  if(typeof uiKnown==="function" && uiKnown(msg)){ t.setAttribute("data-ui", msg); }
  else { t.removeAttribute("data-ui"); t.removeAttribute("data-ui-last"); }
  var text=(typeof uiText==="function")?uiText(msg):msg;
  t.textContent="";
  var span=document.createElement("span"); span.textContent=text; t.appendChild(span);
  if(action && action.label){
    var btn=document.createElement("button"); btn.type="button"; btn.className="toast-btn";
    btn.textContent=action.label;
    btn.addEventListener("click", function(){ if(action.fn) action.fn(); });
    t.appendChild(btn); t.classList.add("action");
  } else t.classList.remove("action");
  if(t.hasAttribute("data-ui")) t.setAttribute("data-ui-last", text);
  t.classList.add("show"); clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){ t.classList.remove("show"); t.classList.remove("action"); },
    (action && action.duration) || 2400); }

function copyText(txt, msg){
  function done(){ toast(msg||L("toastCopied")); }
  if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(done, function(){ fallback(); }); } else fallback();
  function fallback(){ var ta=document.createElement("textarea"); ta.value=txt; ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); try{ document.execCommand("copy"); done(); }catch(e){ toast(L("toastCopyFailed")); } document.body.removeChild(ta); }
}

function download(blob, name){ var a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },600); }

function downloadText(text, name, type){ download(new Blob([text],{type:type||"text/plain;charset=utf-8"}), name); }

function msg(box, kind, text){ box.className="msg "+kind; box.setAttribute("data-ui", text);
  box.textContent=(typeof uiText==="function")?uiText(text):text;
  box.setAttribute("data-ui-last", box.textContent); box.hidden=false; }

function hideMsg(box){ box.hidden=true; }


/* ================= STATE (saved on this device only) ================= */
/* Favourites, recents and the theme choice persist in localStorage
   (slugs/settings only, never file data), following the Résumé Builder's
   key convention. Every access is wrapped: when storage is unavailable
   or blocked, an in-memory fallback keeps the app working exactly as
   before, for this session. */
var LS_FAVS="toolnest:favs", LS_RECENT="toolnest:recent", LS_THEME="toolnest:theme";
var __memStore={};
function storeGet(key){
  try{ var v=localStorage.getItem(key); if(v!=null) return v; }catch(e){ /* blocked — fall through to memory */ }
  return Object.prototype.hasOwnProperty.call(__memStore,key) ? __memStore[key] : null;
}
function storeSet(key, value){
  __memStore[key]=value;
  try{ localStorage.setItem(key, value); }catch(e){ /* blocked/full — memory fallback holds it */ }
}
/* Load a stored slug list: corrupt JSON or a non-array yields [], and
   unknown or alias slugs are dropped (recents render real tools only). */
function loadSlugs(key){
  var out=[];
  try{
    var parsed=JSON.parse(storeGet(key)||"[]");
    if(Array.isArray(parsed)) parsed.forEach(function(s){
      if(typeof s==="string" && TOOLMAP[s] && !TOOLMAP[s].aliasOf && out.indexOf(s)===-1) out.push(s);
    });
  }catch(e){ /* corrupted save — start fresh */ }
  return out;
}
var favs = {};
        /* slug -> true */
loadSlugs(LS_FAVS).forEach(function(s){ favs[s]=true; });
var recent = loadSlugs(LS_RECENT).slice(0,8);
      /* slugs, most recent first */
var liveFilter = "all";
function saveFavs(){ storeSet(LS_FAVS, JSON.stringify(Object.keys(favs))); }
function saveRecent(){ storeSet(LS_RECENT, JSON.stringify(recent)); }


/* ================= THEME ================= */
(function(){
  function apply(dark){ document.documentElement.setAttribute("data-theme", dark?"dark":"light"); }
  /* A stored choice wins; first visit follows the system. The inline
     head script in index.html has usually applied this already (no
     flash of the wrong theme); re-applying the same value is harmless. */
  var stored=storeGet(LS_THEME);
  var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  apply(stored==="dark" ? true : stored==="light" ? false : prefersDark);
  $("#themeToggle").addEventListener("click", function(){
    var cur = document.documentElement.getAttribute("data-theme")==="dark";
    apply(!cur); storeSet(LS_THEME, !cur ? "dark" : "light");
    toast(L(!cur ? "toastDark" : "toastLight"));
  });
})();


/* ================= SEARCH ================= */
function searchTools(q, limit){
  q=(q||"").trim().toLowerCase(); limit=limit||8;
  var pool=[];
  /* Card/search descs come from the TM in non-English locales (tmDesc is
     defined in scale.js, loaded last — guard for the brief window before
     it exists; the TM re-render in loadTM fixes the transient English). */
  function cardDesc(t){ return (typeof tmDesc==="function" && tmDesc(t.slug, curLang)) || t.desc; }
  TOOLS.forEach(function(t){ pool.push({slug:t.slug, name:locName(t), desc:cardDesc(t), cat:t.cat, live:true, kw:t.kw+" "+t.name}); });
  DIRECTORY.forEach(function(d){ if(!TOOLMAP[d[0]]) pool.push({slug:d[0], name:locTitle(d[0]), desc:CATS[d[1][0]]?locCat(d[1][0])+" · "+L("toolsWord"):"", cat:d[1][0]||"utilities", live:false, kw:d[0].replace(/-/g," ")}); });
  if(!q) return pool.filter(function(p){return p.live;}).slice(0,limit);
  var scored=[];
  pool.forEach(function(p){
    var hay=(p.name+" "+p.slug.replace(/-/g," ")+" "+(p.kw||"")+" "+p.desc).toLowerCase(), s=0;
    if(p.name.toLowerCase()===q) s+=100;
    if(p.name.toLowerCase().indexOf(q)===0) s+=50;
    if(p.name.toLowerCase().indexOf(q)>-1) s+=30;
    if(p.slug.replace(/-/g," ").indexOf(q)>-1) s+=20;
    q.split(/\s+/).forEach(function(w){ if(w && hay.indexOf(w)>-1) s+=6; });
    if(p.live) s+=3;
    if(s>0) scored.push({p:p,s:s});
  });
  scored.sort(function(a,b){ return b.s-a.s; });
  return scored.slice(0,limit).map(function(x){ return x.p; });
}

function resultRow(item){
  var b=el("button","result-row");
  b.type="button";
  b.innerHTML='<span class="cat-dot" style="background:'+CATS[item.cat].color+'"></span>'+
    '<span><span class="rr-name">'+esc(item.name)+'</span><br/><span class="rr-desc">'+esc(item.desc)+'</span></span>'+
    '<span class="rr-meta">'+(item.live?'<span class="chip live"><span class="dot"></span>'+L("live")+'</span>':'<span class="chip">ROADMAP</span>')+'<span class="chip">'+esc(locCat(item.cat))+'</span></span>';
  b.addEventListener("click", function(){ openSearchItem(item); });
  return b;
}

function openSearchItem(item){
  closePalette();
  if(item.live){ location.hash=toolHash(item.slug); }
  else { location.hash="#/"+langPrefix()+"tools"; setTimeout(function(){ var ds=$("#dirSearch"); if(ds) ds.value=item.name; renderDirectory(); },80); }
}


/* hero search */
(function(){
  var input=$("#heroSearch"), box=$("#heroResults"), sel=-1, items=[];
  function render(){
    items=searchTools(input.value, 7); sel=-1;
    box.innerHTML="";
    if(!input.value.trim()){ box.hidden=true; return; }
    if(!items.length){ box.appendChild(el("div","result-row",'<span style="padding:4px 2px;color:var(--ink2)">'+esc(L("searchNoMatch").replace("{q}",input.value))+'</span>')); box.hidden=false; return; }
    items.forEach(function(it){ box.appendChild(resultRow(it)); });
    box.hidden=false;
  }
  input.addEventListener("input", render);
  input.addEventListener("focus", render);
  input.addEventListener("keydown", function(e){
    var rows=$all(".result-row", box);
    if(e.key==="ArrowDown"){ e.preventDefault(); sel=Math.min(sel+1, rows.length-1); }
    else if(e.key==="ArrowUp"){ e.preventDefault(); sel=Math.max(sel-1, 0); }
    else if(e.key==="Enter"){ e.preventDefault(); if(items[sel]||items[0]) openSearchItem(items[sel]||items[0]); return; }
    /* Phase 5 (5.1): Esc closes ONE layer — stop here so the document
       Esc handlers (palette/menu/lang picker) don't also fire. */
    else if(e.key==="Escape"){ box.hidden=true; e.stopPropagation(); return; } else return;
    rows.forEach(function(r,i){ r.classList.toggle("sel", i===sel); });
  });
  document.addEventListener("click", function(e){ if(!box.contains(e.target) && e.target!==input) box.hidden=true; });
  $("#heroGo").addEventListener("click", function(){ var it=searchTools(input.value,1)[0]; if(it) openSearchItem(it); else toast(L("toastNoMatch")); });
  $all(".quick-row button").forEach(function(b){ b.addEventListener("click", function(){ input.value=b.getAttribute("data-q"); render(); input.focus(); }); });
})();


/* ================= COMMAND PALETTE ================= */
var palSel=0, palItems=[];

function openPalette(){ var p=$("#palette"); if(!p.hidden) return; p.hidden=false; $("#paletteInput").value=""; renderPalette(""); setTimeout(function(){ $("#paletteInput").focus(); },30); lockPageScroll(); }

function closePalette(){ var p=$("#palette"); if(p.hidden) return; p.hidden=true; unlockPageScroll(); }

function renderPalette(q){
  palItems=searchTools(q, 9); palSel=0;
  var list=$("#paletteList"); list.innerHTML="";
  if(!palItems.length){ list.appendChild(el("div","result-row",'<span style="padding:4px 2px;color:var(--ink2)">'+esc(L("palNoMatch"))+'</span>')); return; }
  palItems.forEach(function(it,i){ var r=resultRow(it); if(i===palSel) r.classList.add("sel"); list.appendChild(r); });
}

$("#openPalette").addEventListener("click", openPalette);

$("#paletteInput").addEventListener("input", function(){ renderPalette(this.value); });

$("#paletteInput").addEventListener("keydown", function(e){
  var rows=$all(".result-row", $("#paletteList"));
  if(e.key==="ArrowDown"){ e.preventDefault(); palSel=Math.min(palSel+1, rows.length-1); }
  else if(e.key==="ArrowUp"){ e.preventDefault(); palSel=Math.max(palSel-1, 0); }
  else if(e.key==="Enter"){ e.preventDefault(); if(palItems[palSel]) openSearchItem(palItems[palSel]); return; }
  else return;
  rows.forEach(function(r,i){ r.classList.toggle("sel", i===palSel); });
});

$("#palette").addEventListener("click", function(e){ if(e.target===this) closePalette(); });

document.addEventListener("keydown", function(e){
  if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==="k"){ e.preventDefault(); $("#palette").hidden ? openPalette() : closePalette(); }
  /* Phase 5 (5.1): Esc closes ONE layer at a time, topmost first
     (lang picker z130 > palette z100 > mobile menu z90 > hero results).
     If the lang picker is open it owns this Esc (its handler is in
     lang-picker.js, registered after this one) — don't close the
     palette underneath it. When the palette does close, stop the
     event so the mobile-menu handler below doesn't close it too. */
  if(e.key==="Escape" && !$("#palette").hidden){
    var lp=$("#langPicker");
    if(lp && !lp.hidden) return;
    closePalette();
    e.stopImmediatePropagation();
  }
});


/* ================= HOME: LIVE CARDS ================= */
function starSVG(on){ return '<svg viewBox="0 0 24 24" fill="'+(on?"currentColor":"none")+'" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 3 2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3 1.3-6.2L3 9.5l6.3-.7Z"/></svg>'; }

function toolCard(t){
  var card=el("article","tcard");
  var isFav=!!favs[t.slug];
  card.innerHTML=
    '<button class="star-btn'+(isFav?" on":"")+'" type="button" aria-label="'+esc(L(isFav?"favRemove":"favAdd"))+': '+esc(locName(t))+'" title="'+esc(L("favTitle"))+'">'+starSVG(isFav)+'</button>'+
    '<div class="tc-top"><span class="tc-icon" style="background:'+CATS[t.cat].tint+'">'+ICONS[t.icon]+'</span></div>'+
    '<h3>'+esc(locName(t))+'</h3><p>'+esc((typeof tmDesc==="function" && tmDesc(t.slug, curLang)) || t.desc)+'</p>'+
    '<div class="tc-foot"><span class="chip live"><span class="dot"></span>'+L("live")+'</span><span class="chip"><span class="cat-dot" style="background:'+CATS[t.cat].color+'"></span>'+esc(locCat(t.cat))+'</span><span class="tc-open">'+esc(L("openTool"))+'</span></div>';
  card.addEventListener("click", function(){ location.hash=toolHash(t.slug); });
  card.setAttribute("tabindex","0"); card.setAttribute("role","link"); card.setAttribute("aria-label", locName(t)+" — "+L("openToolPlain"));
  card.addEventListener("keydown", function(e){ if(e.key==="Enter"){ location.hash=toolHash(t.slug); } });
  $(".star-btn", card).addEventListener("click", function(e){ e.stopPropagation(); toggleFav(t.slug); });
  return card;
}

function toggleFav(slug){
  if(favs[slug]){ delete favs[slug]; toast(L("toastFavRemoved")); } else { favs[slug]=true; toast(L("toastFavAdded")); }
  saveFavs();
  renderLiveCards(); syncToolFav();
}

function renderLiveCards(){
  var wrap=$("#collectionCards"), empty=$("#collectionEmpty");
  if(!wrap) return;
  wrap.innerHTML="";
  var list=[];
  if(liveFilter==="fav") list=TOOLS.filter(function(t){ return favs[t.slug]; });
  else if(liveFilter==="recent") list=recent.map(function(s){ return TOOLMAP[s]; }).filter(function(t){ return t && !t.aliasOf; });
  list.forEach(function(t){ wrap.appendChild(toolCard(t)); });
  if(empty){
    if(!list.length){
      empty.hidden=false;
      empty.textContent = L(liveFilter==="fav" ? "collFavEmpty" : "collRecentEmpty");
    } else empty.hidden=true;
  }
}

$all(".seg button").forEach(function(b){ b.addEventListener("click", function(){
  $all(".seg button").forEach(function(x){ x.setAttribute("aria-pressed","false"); });
  b.setAttribute("aria-pressed","true"); liveFilter=b.getAttribute("data-filter"); renderLiveCards();
}); });


/* ================= HOME: BENTO ================= */
(function(){
  var bento=$("#bento");
  CAT_ORDER.forEach(function(key, i){
    var c=CATS[key];
    var liveHere=TOOLS.filter(function(t){ return t.cat===key && !t.aliasOf; }).length;
    var card=el("button","cat-card"+(i<2?" big":""));
    card.type="button";
    card.innerHTML='<span class="cc-bar" style="background:'+c.color+'"></span><h3>'+esc(c.name)+'</h3><p>'+esc(c.desc)+'</p>'+
      '<span class="cc-meta"><span class="chip">'+CAT_LISTINGS[key]+' listings</span>'+(liveHere?'<span class="chip live"><span class="dot"></span>'+liveHere+' live now</span>':'<span class="chip">On the roadmap</span>')+'</span>';
    card.addEventListener("click", function(){ location.hash = catHash(key); });
    bento.appendChild(card);
  });
  var sel=$("#dirCat");
  CAT_ORDER.forEach(function(key){ var o=document.createElement("option"); o.value=key; o.textContent=CATS[key].name+" ("+CAT_LISTINGS[key]+")"; sel.appendChild(o); });
})();


/* ================= HOME: DIRECTORY ================= */
var dirLimit=60;

function dirResults(){
  var q=$("#dirSearch").value.trim().toLowerCase(), cat=$("#dirCat").value;
  return DIRECTORY.filter(function(d){
    var entry=TOOLMAP[d[0]];
    if(entry && entry.aliasOf) return false; /* aliases route via search, not the directory */
    if(cat && d[1].indexOf(cat)===-1) return false;
    if(q && d[0].replace(/-/g," ").indexOf(q)===-1 && titleize(d[0]).toLowerCase().indexOf(q)===-1 && locTitle(d[0]).toLowerCase().indexOf(q)===-1 && !(entry && entry.name.toLowerCase().indexOf(q)>-1)) return false;
    return true;
  });
}

function renderDirectory(){
  var res=dirResults(), list=$("#dirList"); list.innerHTML="";
  $("#dirCount").textContent=res.length+" / "+REAL_TOOL_COUNT+" "+L("toolsWord");
  res.slice(0, dirLimit).forEach(function(d){
    var slug=d[0], live=!!TOOLMAP[slug], primary=d[1][0]||"utilities";
    var row=el("div","dir-row");
    row.innerHTML='<span class="cat-dot" style="background:'+(CATS[primary]?CATS[primary].color:"var(--ink3)")+'"></span><span class="dr-name">'+esc(locTitle(slug))+'</span>'+
      '<span class="chip">'+esc(locCat(primary))+'</span>'+
      (d[1].length>1?'<span class="chip more">+'+(d[1].length-1)+' '+esc(L("moreChip"))+'</span>':"");
    if(live){ var b=el("button","dr-open",L("openTool")); b.type="button"; b.addEventListener("click", function(){ location.hash=toolHash(slug); }); row.appendChild(b); }
    else row.appendChild(el("span","dr-soon",L("planned")));
    list.appendChild(row);
  });
  if(!res.length) list.appendChild(el("div","dir-row",'<span style="color:var(--ink2)">'+esc(L("noToolsMatch"))+'</span>'));
  if(res.length>dirLimit){
    var more=el("button","dir-more",L("showMore").replace("{n}",res.length-dirLimit));
    more.type="button";
    more.addEventListener("click", function(){ dirLimit+=120; renderDirectory(); });
    list.appendChild(more);
  }
}

$("#dirSearch").addEventListener("input", function(){ dirLimit=60; renderDirectory(); });

$("#dirCat").addEventListener("change", function(){ dirLimit=60; renderDirectory(); });


/* ================= DROP ZONE ROUTING ================= */
var droppedFile=null;

var ROUTES = [
 {test:function(f){ return /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(f.name); }, labelKey:"labelImage", tools:["photo-editor","image-compress","image-convert","image-crop","image-resize","image-to-ascii"]},
 {test:function(f){ return f.type==="application/pdf" || /\.pdf$/i.test(f.name); }, labelKey:"labelPdf", tools:["pdf-viewer","pdf-studio","pdf-inspector","pdf-merge","pdf-split","pdf-extract","pdf-rotate","pdf-to-text","pdf-to-png","pdf-word-counter"]},
 {test:function(f){ return /\.enc$/i.test(f.name); }, labelKey:"labelEnc", tools:["decrypt-file","pdf-change-password"]},
 {test:function(f){ return /\.docx$/i.test(f.name); }, labelKey:"labelDocx", tools:["docx-to-pdf","file-inspector","file-type-detector"]},
 {test:function(f){ return /\.pptx$/i.test(f.name); }, labelKey:"labelPptx", tools:["pptx-to-pdf","file-inspector","file-type-detector"]},
 {test:function(f){ return /\.csv$/i.test(f.name) || f.type==="text/csv"; }, labelKey:"labelCsv", tools:["csv-studio","csv-to-json","csv-analyzer","csv-cleaner","json-to-csv","csv-validator"]},
 {test:function(f){ return /\.json$/i.test(f.name) || f.type==="application/json"; }, labelKey:"labelJson", tools:["json-studio","json-formatter","json-validator","json-viewer","json-to-csv","yaml-json"]},
 {test:function(f){ return /\.tsv$/i.test(f.name); }, labelKey:"labelTsv", tools:["tsv-to-csv","csv-studio","csv-analyzer"]},
 {test:function(f){ return /\.(ya?ml)$/i.test(f.name); }, labelKey:"labelYaml", tools:["yaml-json","json-studio","json-to-csv"]},
 {test:function(f){ return /\.zip$/i.test(f.name) || f.type==="application/zip"; }, labelKey:"labelZip", tools:["zip-browser","zip-tool","zip-create","file-inspector"]},
 {test:function(f){ return /^text\//.test(f.type) || /\.(txt|md)$/i.test(f.name); }, labelKey:"labelText", tools:["word-counter","text-analyzer","markdown-editor","markdown-to-html","text-cleaner","find-replace","text-to-pdf","diff-checker"]}
];

function routeFile(file){
  droppedFile=file;
  var box=$("#routeBox");
  var route=null;
  for(var i=0;i<ROUTES.length;i++){ if(ROUTES[i].test(file)){ route=ROUTES[i]; break; } }
  box.hidden=false;
  if(!route){
    box.innerHTML='<h4>“'+esc(file.name)+'” — '+fmtBytes(file.size)+'</h4><p>'+esc(L("routeUnknown"))+'</p>';
    return;
  }
  box.innerHTML='<h4>'+esc(L("thatsA").replace("{label}",L(route.labelKey)))+' “'+esc(file.name)+'” ('+fmtBytes(file.size)+')</h4><p>'+esc(L("routePick"))+'</p>';
  var wrap=el("div","route-tools");
  route.tools.forEach(function(slug){ var t=TOOLMAP[slug]; if(!t) return; var b=el("button","",""+esc(locName(t))); b.type="button"; b.addEventListener("click", function(){ pendingFile={file:file, slug:slug}; location.hash=toolHash(slug); }); wrap.appendChild(b); });
  box.appendChild(wrap);
  box.scrollIntoView({behavior:"smooth", block:"nearest"});
}

var pendingFile=null;

(function(){
  var dz=$("#dropzone");
  ["dragenter","dragover"].forEach(function(ev){ dz.addEventListener(ev, function(e){ e.preventDefault(); dz.classList.add("drag"); }); });
  ["dragleave","drop"].forEach(function(ev){ dz.addEventListener(ev, function(e){ e.preventDefault(); dz.classList.remove("drag"); }); });
  dz.addEventListener("drop", function(e){ var f=e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if(f) routeFile(f); });
  $("#dzBrowse").addEventListener("click", function(){ $("#dzInput").click(); });
  $("#dzInput").addEventListener("change", function(){ if(this.files[0]) routeFile(this.files[0]); this.value=""; });
  document.addEventListener("paste", function(e){
    var hv=$("#homeView"); if(!hv || hv.hidden) return;
    var t=e.target;
    if(t && (t.tagName==="INPUT" || t.tagName==="TEXTAREA" || t.tagName==="SELECT" || t.isContentEditable)) return;
    var f=e.clipboardData && e.clipboardData.files && e.clipboardData.files[0];
    if(f) routeFile(f);
  });
  document.addEventListener("dragover", function(e){ e.preventDefault(); });
  document.addEventListener("drop", function(e){ e.preventDefault(); });
})();


/* ================= ROUTER + TOOL SHELL ================= */
var currentTool=null;

function syncToolFav(){
  if(!currentTool) return;
  var b=$("#toolFav"), on=!!favs[currentTool.slug];
  b.innerHTML=(on?"★":"☆")+" "+L("favBtn");
}

/* Alias resolution: a merged-away slug opens its surviving workbench with
   the alias's preset (e.g. #/tool/jpg-to-png opens Image Converter with
   JPG→PNG selected). The URL keeps the old slug; currentTool is the
   survivor. Builders receive the preset as a 2nd argument and via
   window.__toolPreset (set on every openTool call, preset or null). */
function resolveTool(slug){
  var t=TOOLMAP[slug]; if(!t) return null;
  var preset=null, hops=0;
  while(t && t.aliasOf && hops<3){ preset=t.preset||null; t=TOOLMAP[t.aliasOf]; hops++; }
  return t ? {tool:t, preset:preset} : null;
}

function openTool(slug){
  if(typeof BUILDERS==="undefined") return; /* builders not loaded yet — scale.js re-routes once they are */
  var res=resolveTool(slug); if(!res){ location.hash=homeHash(); return; }
  var t=res.tool, preset=res.preset;
  /* Phase 3, option B: the header shows the ALIAS's own name/desc — the
     strings the static alias page renders (locName + registry desc) —
     while everything else (currentTool, builder, preset, recent,
     favourites, related) stays on the surviving workbench. */
  var aliasEntry=TOOLMAP[slug];
  var headerTool=(aliasEntry && aliasEntry!==t) ? aliasEntry : t;
  /* Phase 3, alias-header persistence: applyLocale() (scale.js) re-renders
     #toolName/#toolDesc from currentTool (the survivor) on language switch,
     so remember the alias header here; null for a real tool. Set on every
     openTool call, and only consulted while currentTool is set. */
  window.__aliasHeader=(headerTool!==t) ? headerTool : null;
  window.__toolPreset=preset||null;
  currentTool=t;
  recent=[t.slug].concat(recent.filter(function(s){ return s!==t.slug; })).slice(0,8);
  saveRecent();
  renderLiveCards();
  $("#homeView").hidden=true; $("#toolView").hidden=false; var cv0=$("#catView"); if(cv0) cv0.hidden=true; ["#toolsView","#collectionView","#moreView","#howView"].forEach(function(s){ var n=$(s); if(n) n.hidden=true; });
  $("#crumbCat").textContent=locCat(t.cat)+" · "+L("toolsWord");
  /* HTTP Client special privacy line (Phase 3, fix 2): always visible.
     The static page carries the special line; the runtime sets it here
     (applyLocale() writes the normal freeLine) and never hides it.
     Phase 3 fix round: the privacy line comes from the TM in non-English
     locales (http-client: the special line). While the TM is still
     loading, leave the static translated line untouched — never English. */
  var fl=$("#freeLine");
  if(fl){
    fl.style.display="";
    var flText = (typeof tmPrivacy==="function") ? tmPrivacy(t.slug, curLang) : null;
    if(flText) fl.textContent = flText;
    else if(curLang==="en") fl.textContent=(t.slug==="http-client") ? L("freeLineHttp") : L("freeLine");
  }
  var icon=$("#toolIcon"); icon.style.background=CATS[t.cat].tint; icon.innerHTML=ICONS[t.icon];
  /* Names pending: keep the static correct tool name (see scale.js). */
  if(typeof namesPending!=="function" || !namesPending()) $("#toolName").textContent=locName(headerTool);
  /* TM desc (alias pages: the resolved real tool's TM desc — the TM has
     no alias entries). While the TM is still loading, leave the static
     translated desc untouched — never English. */
  var oDesc = (typeof tmDesc==="function") ? tmDesc(headerTool.slug, curLang) : null;
  if(oDesc) $("#toolDesc").textContent=oDesc;
  else if(curLang==="en") $("#toolDesc").textContent=headerTool.desc;
  syncToolFav();
  var body=$("#toolBody"); body.innerHTML="";
  BUILDERS[t.slug](body, preset);
  /* Stages B+C UI strings are tool-only payload; stage A was loaded by
     setLang/boot. Fetch/merge now and rewrite in place on arrival. */
  if(typeof loadToolUI==="function") loadToolUI();
  if(typeof updateToolUI==="function") updateToolUI();
  /* How-steps via the mapped template (scale.js howState/setToolSteps):
     no-how tools lose the section, English shows the sub-template or
     generic steps, non-English shows the TM template steps. While the
     TM slice is still loading the state is "pending" and the static
     translated steps stay untouched — never English. */
  if(typeof setToolSteps==="function" && typeof howState==="function")
    setToolSteps(howState(t.slug, curLang));
  var rel=$("#relatedCards"); rel.innerHTML="";
  TOOLS.filter(function(x){ return !x.aliasOf && x.slug!==t.slug && (x.cat===t.cat || (DIRMAP[t.slug]||[]).indexOf(x.cat)>-1); })
    .concat(TOOLS.filter(function(x){ return !x.aliasOf && x.slug!==t.slug; }))
    .filter(function(x,i,a){ return a.indexOf(x)===i; }).slice(0,4)
    .forEach(function(x){ rel.appendChild(toolCard(x)); });
  window.scrollTo(0,0);
  if(pendingFile && pendingFile.slug===slug){ var pf=pendingFile; pendingFile=null; setTimeout(function(){ if(window.__acceptDropped) window.__acceptDropped(pf.file); }, 50); }
}

function showHome(){ currentTool=null; window.__acceptDropped=null; $("#toolView").hidden=true; var cv=$("#catView"); if(cv) cv.hidden=true; ["#toolsView","#collectionView","#moreView","#howView","#contactView","#privacyView"].forEach(function(s){ var n=$(s); if(n) n.hidden=true; }); $("#homeView").hidden=false; }

function route(){
  var h=location.hash||"#/";
  var parts=h.replace(/^#\//,"").split("/").filter(Boolean);
  var lang="en";
  if(parts.length && LANGSET[parts[0]]){ lang=parts[0]; parts=parts.slice(1); }
  if(lang!==curLang){ if(typeof setLang==="function") setLang(lang); else curLang=lang; }
  if(parts[0]==="tool" && parts[1]) openTool(parts[1]);
  else if(parts[0]==="cat" && parts[1] && typeof openCat==="function") openCat(parts[1]);
  else if(parts[0]==="tools" && typeof showTools==="function") showTools();
  else if((parts[0]==="favorites" || parts[0]==="recent") && typeof showCollection==="function") showCollection(parts[0]);
  else if(parts[0]==="languages" && typeof showMore==="function") showMore();
  else if(parts[0]==="how" && typeof showHow==="function") showHow();
  else if(parts[0]==="contact" && typeof showContact==="function") showContact();
  else if(parts[0]==="privacy" && typeof showPrivacy==="function") showPrivacy();
  else showHome();
  if(typeof updateSEO==="function") updateSEO();
  if(typeof syncNav==="function") syncNav(parts[0]||"discover");
}

window.addEventListener("hashchange", route);

$("#backHome").addEventListener("click", function(){ location.hash=homeHash(); });

$("#toolFav").addEventListener("click", function(){ if(currentTool) toggleFav(currentTool.slug); });

$all('a[href^="#"]').forEach(function(a){
  a.addEventListener("click", function(e){
    var id=a.getAttribute("href");
    if(id.length>1 && id.indexOf("#/")!==0){ e.preventDefault(); if(location.hash.indexOf("/tool/")>-1 || location.hash.indexOf("/cat/")>-1){ location.hash=homeHash(); setTimeout(function(){ var t=$(id); if(t) t.scrollIntoView({behavior:"smooth"}); },80); } else { var t=$(id); if(t) t.scrollIntoView({behavior:"smooth"}); } }
  });
});


renderLiveCards();

renderDirectory();

/* First route() runs before shared.js defines BUILDERS (script order), so a
   deep link to a tool would throw ReferenceError here. scale.js (loaded last)
   calls route() again once every builder exists — only route now if the
   builders are already defined. */
if(typeof BUILDERS!=="undefined") route();


/* ================= MOBILE MENU ================= */
(function(){
  var btn=$("#menuBtn"), menu=$("#mobileMenu");
  if(!btn||!menu) return;
  var lastFocus=null;
  /* Note: #mmLangBtn's click is bound once in lang-picker.js. A second
     binding here would call openLangPicker twice and toggle the sheet
     straight back shut. */
  function syncLabels(){
    var map={mNavLive:"#navLive",mNavAll:"#navAll",mNavRecent:"#navRecent",mNavFav:"#navFav",mNavHow:"#navRoad"};
    Object.keys(map).forEach(function(id){ var src=$(map[id]), dst=$("#"+id); if(src&&dst) dst.textContent=src.textContent; });
    if(typeof syncLangPicker==="function") syncLangPicker();
    var th=$("#menuThemeToggle");
    if(th) th.textContent=L(document.documentElement.getAttribute("data-theme")==="dark"?"lightMode":"darkMode");
  }
  function openMenu(){
    lastFocus=document.activeElement;
    syncLabels();
    menu.hidden=false;
    btn.setAttribute("aria-expanded","true");
    btn.setAttribute("aria-label",L("ariaCloseMenu"));
    lockPageScroll();
    var first=$(".mm-nav a", menu); if(first) first.focus();
  }
  function closeMenu(){
    if(menu.hidden) return;
    menu.hidden=true;
    btn.setAttribute("aria-expanded","false");
    btn.setAttribute("aria-label",L("ariaOpenMenu"));
    unlockPageScroll();
    if(lastFocus&&lastFocus.focus) lastFocus.focus(); else btn.focus();
  }
  btn.addEventListener("click", function(){ if(menu.hidden) openMenu(); else closeMenu(); });
  var closer=$("#menuClose"); if(closer) closer.addEventListener("click", closeMenu);
  $all("[data-mm-close]", menu).forEach(function(n){ n.addEventListener("click", closeMenu); });
  $all(".mm-nav a, .mm-support", menu).forEach(function(a){ a.addEventListener("click", closeMenu); });
  var mt=$("#menuThemeToggle");
  if(mt) mt.addEventListener("click", function(){ $("#themeToggle").click(); closeMenu(); });
  /* Phase 5 (5.1): the menu is the lowest overlay layer — if the lang
     picker or palette is open above it, that layer owns this Esc and
     the menu stays open for the next one. */
  document.addEventListener("keydown", function(e){
    if(e.key!=="Escape" || menu.hidden) return;
    var lp=$("#langPicker"), pal=$("#palette");
    if((lp && !lp.hidden) || (pal && !pal.hidden)) return;
    closeMenu();
  });
  window.addEventListener("hashchange", closeMenu);
})();

/* ================= SCROLL REVEAL + ROUTE TRANSITIONS ================= */
(function(){
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var VIEWS=["#homeView","#toolsView","#collectionView","#moreView","#howView","#contactView","#privacyView","#toolView","#catView"];
  function visibleView(){
    for(var i=0;i<VIEWS.length;i++){ var n=$(VIEWS[i]); if(n&&!n.hidden) return n; }
    return null;
  }
  function playEnter(){
    if(reduced) return;
    var v=visibleView(); if(!v) return;
    v.classList.remove("view-enter"); void v.offsetWidth; v.classList.add("view-enter");
  }
  window.addEventListener("hashchange", function(){ setTimeout(playEnter, 0); });
  playEnter();
  if(reduced || !("IntersectionObserver" in window)) return;
  var targets=[];
  $all("#homeView section.blk").forEach(function(s){ targets.push(s); });
  $all(".feat-card, .mini-card").forEach(function(c, i){ c.style.transitionDelay=((i%3)*60)+"ms"; targets.push(c); });
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(!en.isIntersecting) return;
      en.target.classList.add("in");
      io.unobserve(en.target);
      setTimeout(function(){ en.target.style.transitionDelay=""; }, 750);
    });
  }, {threshold:0.08, rootMargin:"0px 0px -4% 0px"});
  targets.forEach(function(t){ t.classList.add("reveal"); io.observe(t); });
})();

/* ================= PWA: installable + offline =================
   Registers sw.js (same-origin, so it works on static GitHub Pages).
   The worker is network-first for HTML/JSON/plain JS/CSS and
   stale-while-revalidate for content-hashed JS/CSS, so a new deploy
   reaches users on their next visit and repeat visits are fast;
   offline, the cached shell serves. After registration, ask the
   worker (when idle) to warm its cache with the tool modules + eager
   vendor libs that the trimmed precache no longer installs up front,
   so a first visit followed by offline still opens tools.
   No-ops on file:// and in browsers without service workers. */
(function(){
  if(!("serviceWorker" in navigator)) return;
  if(location.protocol!=="http:" && location.protocol!=="https:") return;
  var hadController=!!navigator.serviceWorker.controller;
  /* Warm the runtime cache in the background (Phase 4 precache trim):
     tool modules + vendor libs are already downloaded by this page, so
     warming is normally an HTTP-cache hit; it only populates Cache
     Storage for offline. Wait for serviceWorker.ready — at register()
     time there may be no active worker yet, and an idle callback can
     fire before activation, which would silently drop the message.
     Idle-timed so it never competes with first paint or interaction.
     Re-armed on controllerchange so a freshly updated worker warms
     its own cache too. */
  var warmSent=false;
  function scheduleWarm(){
    if(warmSent) return;
    navigator.serviceWorker.ready.then(function(reg){
      var send=function(){
        if(warmSent) return;
        var sw=(reg&&reg.active)||navigator.serviceWorker.controller;
        if(sw){ warmSent=true; sw.postMessage({type:"WARM"}); }
      };
      if(window.requestIdleCallback) requestIdleCallback(send,{timeout:3000});
      else setTimeout(send,1000);
    }).catch(function(){});
  }
  navigator.serviceWorker.addEventListener("controllerchange", function(){
    if(hadController) toast(L("toastUpdated"), { label:L("toastReload"), duration:8000,
      fn:function(){ location.reload(); } });
    warmSent=false; scheduleWarm();
  });
  window.addEventListener("load", function(){
    /* Absolute registration (Phase 3, fix 3): a relative "sw.js" resolves
       against the page URL and 404s on prerendered pages at depth
       (e.g. /PanKit/tools/pdf-merge/). The site lives at /PanKit/ on
       GitHub Pages and at / on a local root dev server; derive the base
       from the first path segment so both work. */
    var seg=(location.pathname||"/").split("/").filter(Boolean);
    var base=(seg.length && (seg[0]==="PanKit" || seg[0]==="Toolnest")) ? "/"+seg[0] : "";
    navigator.serviceWorker.register(base+"/sw.js").then(function(reg){
      /* Ask for an update check now instead of waiting for the browser's
         next navigation check: after a deploy, the new worker installs,
         skipWaiting + clients.claim activate it, and the toast above
         prompts the reload that swaps the in-memory runtime. */
      if(reg && reg.update) reg.update().catch(function(){});
      /* Belt and braces: if an updated worker is waiting (or arrives),
         tell it to activate now instead of waiting for all tabs to
         close. The worker also skipWaiting()s on install. */
      var nudge=function(w){ if(w && navigator.serviceWorker.controller) w.postMessage({type:"SKIP_WAITING"}); };
      if(reg){
        nudge(reg.waiting);
        reg.addEventListener("updatefound", function(){
          var w=reg.installing;
          if(w) w.addEventListener("statechange", function(){
            if(w.state==="installed") nudge(w);
          });
        });
      }
      scheduleWarm();
    }).catch(function(){ /* offline-capable is best-effort */ });
  });
})();
