/* PanKit — Data tools — 38 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


/* ---- CSV Studio ---- */
/* Preset {mode:"sort"} (csv-sort-filter alias) is accepted and ignored — the studio already sorts/filters. */
BUILDERS["csv-studio"]=function(root, preset){
  var p=panel("Your CSV");
  var fi=fileInput(".csv,text/csv");
  var input=area("Paste CSV here, open a file, or load the sample…"); input.value=SAMPLE_CSV;
  p.appendChild(field("Open a CSV file", fi));
  p.appendChild(field("CSV data", input));
  var row1=btnRow();
  var stats=el("div","kv"); stats.hidden=true;
  var filterIn=textInput("Filter rows containing…");
  var m=msgBox();
  var tableWrap=el("div","tbl-wrap"); tableWrap.style.marginTop="12px"; tableWrap.hidden=true;
  var rows=[], sortCol=-1, sortAsc=true;
  function currentRows(){
    var q=filterIn.value.trim().toLowerCase();
    var body=rows.slice(1);
    if(q) body=body.filter(function(r){ return r.join(" ").toLowerCase().indexOf(q)>-1; });
    if(sortCol>=0) body.sort(function(a,b){ var x=a[sortCol]||"", y=b[sortCol]||""; var nx=parseFloat(x), ny=parseFloat(y); var cmp=(!isNaN(nx)&&!isNaN(ny))? nx-ny : String(x).localeCompare(String(y)); return sortAsc?cmp:-cmp; });
    return body;
  }
  function render(){
    rows=parseCSV(input.value, detectDelim(input.value));
    if(!rows.length){ tableWrap.hidden=true; stats.hidden=true; return; }
    var body=currentRows();
    stats.hidden=false;
    stats.innerHTML='<div class="k"><b>'+(rows.length-1)+'</b><span>Data rows</span></div><div class="k"><b>'+rows[0].length+'</b><span>Columns</span></div><div class="k"><b>'+body.length+'</b><span>After filter</span></div>';
    var html='<table class="tbl"><thead><tr>'+rows[0].map(function(h,ci){ return '<th><button type="button" style="all:unset;cursor:pointer;font:inherit" data-col="'+ci+'">'+esc(h)+(sortCol===ci?(sortAsc?" ↑":" ↓"):"")+'</button></th>'; }).join("")+'</tr></thead><tbody>';
    body.slice(0,200).forEach(function(r){ html+="<tr>"+rows[0].map(function(_,ci){ return "<td>"+esc(r[ci]==null?"":r[ci])+"</td>"; }).join("")+"</tr>"; });
    html+="</tbody></table>";
    if(body.length>200) html+='<p style="padding:10px 14px;margin:0;color:var(--ink2);font-size:13px">Showing first 200 of '+body.length+' rows — the export includes all of them.</p>';
    tableWrap.innerHTML=html; tableWrap.hidden=false;
    $all("th button", tableWrap).forEach(function(b){ b.addEventListener("click", function(){ var c=+b.getAttribute("data-col"); if(sortCol===c) sortAsc=!sortAsc; else { sortCol=c; sortAsc=true; } render(); }); });
  }
  row1.appendChild(btn("Load sample", false, function(){ input.value=SAMPLE_CSV; render(); }));
  row1.appendChild(btn("Remove duplicate rows", false, function(){
    rows=parseCSV(input.value, detectDelim(input.value)); if(rows.length<2) return;
    var seen={}, out=[rows[0]], removed=0;
    rows.slice(1).forEach(function(r){ var k=r.join("\u0001"); if(seen[k]) removed++; else { seen[k]=1; out.push(r); } });
    input.value=toCSV(out, detectDelim(input.value)); render(); msg(m,"ok","Removed "+removed+" duplicate row"+(removed===1?"":"s")+".");
  }));
  row1.appendChild(btn("Download cleaned CSV", true, function(){
    var body=currentRows(); downloadText(toCSV([rows[0]].concat(body), ","), "csv-studio-export.csv", "text/csv;charset=utf-8");
  }));
  p.appendChild(row1);
  p.appendChild(field("Filter", filterIn));
  p.appendChild(stats); p.appendChild(tableWrap); p.appendChild(m);
  root.appendChild(p);
  input.addEventListener("input", render);
  filterIn.addEventListener("input", render);
  fi.addEventListener("change", function(){ var f=fi.files[0]; if(!f) return; f.text().then(function(t){ input.value=t; render(); }); });
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; render(); toast("Loaded “"+f.name+"”"); }); };
  render();
};


/* ---- CSV to JSON ---- */
BUILDERS["csv-to-json"]=function(root){
  var p=panel("Convert CSV to JSON");
  var fi=fileInput(".csv,text/csv");
  var input=area("Paste CSV here…"); input.value=SAMPLE_CSV;
  var delimSel=select([["auto","Auto-detect"],[",","Comma ,"],[";","Semicolon ;"],["\t","Tab"],["|","Pipe |"]],"auto");
  var headers=el("input"); headers.type="checkbox"; headers.checked=true;
  var hl=el("label","ck"); hl.appendChild(headers); hl.appendChild(document.createTextNode(" First row is headers"));
  p.appendChild(field("Open a CSV file", fi));
  p.appendChild(field("CSV data", input));
  p.appendChild(field("Delimiter", delimSel)); p.appendChild(hl);
  var out=outBox(); var m=msgBox();
  var row=btnRow();
  function convert(){
    var d=delimSel.value==="auto"?detectDelim(input.value):delimSel.value;
    var rows=parseCSV(input.value, d);
    if(!rows.length){ msg(m,"err","Paste some CSV first."); out.textContent=""; return; }
    var result;
    if(headers.checked){
      var head=rows[0];
      result=rows.slice(1).map(function(r){ var o={}; head.forEach(function(h,ci){ var v=r[ci]==null?"":r[ci]; var n=Number(v); o[h]=(v!=="" && !isNaN(n) && /^-?\d+(\.\d+)?$/.test(v))? n : v; }); return o; });
    } else result=rows;
    out.textContent=JSON.stringify(result, null, 2);
    msg(m,"ok","Converted "+(headers.checked?result.length:rows.length)+" rows · delimiter “"+(d==="\t"?"tab":d)+"”.");
  }
  row.appendChild(btn("Convert", true, convert));
  row.appendChild(btn("Copy JSON", false, function(){ if(out.textContent) copyText(out.textContent); }));
  row.appendChild(btn("Download .json", false, function(){ if(out.textContent) downloadText(out.textContent, "converted.json", "application/json"); }));
  p.appendChild(row); p.appendChild(out); p.appendChild(m);
  root.appendChild(p);
  fi.addEventListener("change", function(){ var f=fi.files[0]; if(f) f.text().then(function(t){ input.value=t; convert(); }); });
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; convert(); toast("Loaded “"+f.name+"”"); }); };
  convert();
};


/* ---- JSON Formatter ---- */
BUILDERS["json-formatter"]=function(root, preset){
  var p=panel("Format JSON");
  var input=area('Paste JSON here — e.g. {"name":"Ada","skills":["math","code"],"active":true}');
  input.value='{"name":"Ada","skills":["math","code"],"active":true}';
  var indent=select([["2","2 spaces"],["4","4 spaces"],["\t","Tab"],["0","Minified"]],"2");
  p.appendChild(field("JSON input", input));
  p.appendChild(field("Indentation", indent));
  var out=outBox(); var m=msgBox();
  var row=btnRow();
  function run(sortKeys){
    try{
      var obj=JSON.parse(input.value);
      if(sortKeys) obj=sortDeep(obj);
      out.textContent = indent.value==="0" ? JSON.stringify(obj) : JSON.stringify(obj, null, indent.value==="\t"?"\t":+indent.value);
      msg(m,"ok","Valid JSON — formatted.");
    }catch(e){ out.textContent=""; msg(m,"err","Invalid JSON: "+e.message); }
  }
  function sortDeep(o){ if(Array.isArray(o)) return o.map(sortDeep); if(o && typeof o==="object"){ var r={}; Object.keys(o).sort().forEach(function(k){ r[k]=sortDeep(o[k]); }); return r; } return o; }
  row.appendChild(btn("Format", true, function(){ run(false); }));
  row.appendChild(btn("Sort keys & format", false, function(){ run(true); }));
  row.appendChild(btn("Copy output", false, function(){ if(out.textContent) copyText(out.textContent); }));
  row.appendChild(btn("Download .json", false, function(){ if(out.textContent) downloadText(out.textContent, "formatted.json", "application/json"); }));
  p.appendChild(row); p.appendChild(out); p.appendChild(m);
  root.appendChild(p);
  fi0();
  function fi0(){ /* file drop support */ window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; run(false); toast("Loaded “"+f.name+"”"); }); }; }
  /* Presets: {mode:"minify"} → Minified indent on load; {mode:"sort"} → sort keys & format on load. */
  if(preset && preset.mode==="minify"){ indent.value="0"; run(false); }
  else if(preset && preset.mode==="sort"){ run(true); }
  else run(false);
};


/* ---- JSON Validator ---- */
BUILDERS["json-validator"]=function(root){
  var p=panel("Validate JSON");
  var input=area('Paste JSON to check — try breaking it: {"a": 1, }');
  input.value='{"user":{"name":"Ada","roles":["admin","editor"]},"active":true,"score":98.5}';
  p.appendChild(field("JSON input", input));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var out=outBox(); var m=msgBox();
  function statsOf(o){
    var keys=0, maxDepth=0, arrays=0, strings=0, numbers=0, bools=0, nulls=0;
    (function walk(v, d){ maxDepth=Math.max(maxDepth,d);
      if(Array.isArray(v)){ arrays++; v.forEach(function(x){ walk(x,d+1); }); }
      else if(v && typeof v==="object"){ Object.keys(v).forEach(function(k){ keys++; walk(v[k], d+1); }); }
      else if(typeof v==="string") strings++; else if(typeof v==="number") numbers++; else if(typeof v==="boolean") bools++; else nulls++;
    })(o,1);
    return {keys:keys, depth:maxDepth, arrays:arrays, strings:strings, numbers:numbers, bools:bools, nulls:nulls};
  }
  function validate(){
    var text=input.value;
    try{
      var obj=JSON.parse(text); var s=statsOf(obj);
      stats.hidden=false;
      stats.innerHTML='<div class="k"><b>'+s.keys+'</b><span>Keys</span></div><div class="k"><b>'+s.depth+'</b><span>Max depth</span></div><div class="k"><b>'+s.arrays+'</b><span>Arrays</span></div><div class="k"><b>'+(s.strings+s.numbers+s.bools+s.nulls)+'</b><span>Scalar values</span></div>';
      out.textContent=JSON.stringify(obj, null, 2).slice(0, 4000);
      msg(m,"ok","✓ Valid JSON. "+s.strings+" strings · "+s.numbers+" numbers · "+s.bools+" booleans · "+s.nulls+" nulls.");
    }catch(e){
      stats.hidden=true; out.textContent="";
      var posMatch=/position (\d+)/i.exec(e.message), extra="";
      if(posMatch){ var pos=+posMatch[1]; var upto=text.slice(0,pos); var line=upto.split("\n").length; var col=pos-upto.lastIndexOf("\n"); extra=" Look near line "+line+", column "+col+"."; }
      msg(m,"err","✗ Invalid JSON: "+e.message+extra);
    }
  }
  var row=btnRow();
  row.appendChild(btn("Validate", true, validate));
  row.appendChild(btn("Validate as I type: on", false, function(){ this.textContent="Live validation on — just type"; }));
  p.appendChild(row); p.appendChild(out); p.appendChild(m);
  root.appendChild(p);
  input.addEventListener("input", validate);
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; validate(); toast("Loaded “"+f.name+"”"); }); };
  validate();
};


/* ---------- JSON tools ---------- */
BUILDERS["json-studio"]=function(root, preset){
  var p=panel("JSON Studio — format, validate, explore & compare");
  var SAMPLE_STUDIO='{"store":{"name":"PanKit Books","location":"London","books":[{"title":"The Pragmatic Programmer","author":"Andrew Hunt","price":42.5,"inStock":true},{"title":"Clean Code","author":"Robert C. Martin","price":38,"inStock":true},{"title":"Structure and Interpretation of Computer Programs","author":"Harold Abelson","price":55.99,"inStock":false}],"tags":["programming","bestsellers"],"owner":{"name":"Ada","since":2019,"active":true},"meta":{"total":3,"currency":"GBP"}}}';
  var fi=fileInput(".json,application/json");
  var input=area("Paste JSON here…"); input.value=SAMPLE_STUDIO;
  p.appendChild(field("Open a JSON file", fi));
  p.appendChild(field("JSON input", input));
  var indentSel=select([["2","2 spaces"],["4","4 spaces"],["\t","Tab"]],"2");
  var sortCb=el("input"); sortCb.type="checkbox";
  var sortLab=el("label","ck"); sortLab.appendChild(sortCb); sortLab.appendChild(document.createTextNode(" Sort keys A–Z"));
  var ctrlRow=el("div"); ctrlRow.style.cssText="display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin:4px 0 2px";
  ctrlRow.appendChild(field("Indentation", indentSel)); ctrlRow.appendChild(sortLab);
  p.appendChild(ctrlRow);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var errBox=msgBox(); p.appendChild(errBox);
  var row=btnRow();
  var doc=null, parseErr=null, currentView="raw";
  var qpQuery="$.store.books[*].title", diffBText='{"store":{"name":"PanKit Books","location":"Oxford","books":[{"title":"The Pragmatic Programmer","author":"Andrew Hunt","price":42.5,"inStock":true},{"title":"Clean Code","author":"Robert C. Martin","price":39,"inStock":true},{"title":"Structure and Interpretation of Computer Programs","author":"Harold Abelson","price":55.99,"inStock":false}],"tags":["programming","bestsellers"],"owner":{"name":"Ada","since":2019,"active":true},"meta":{"total":4,"currency":"GBP"}}}';
  var tblChoice=0, tblSortKey=null, tblSortAsc=true;
  var exp={text:"", name:"", type:"text/plain;charset=utf-8"};

  function indentVal(){ return indentSel.value==="\t"? "\t" : +indentSel.value; }
  function renderStats(){
    if(!doc){ stats.hidden=true; return; }
    var s=dJsonStats(doc);
    stats.hidden=false;
    stats.innerHTML=kvStats([[s.keys,"Keys"],[s.objects,"Objects"],[s.arrays,"Arrays"],[s.depth,"Max depth"],[s.strings+s.numbers+s.bools+s.nulls,"Scalar values"]]);
  }
  function errLineCol(e, text){
    if(/line \d+/i.test(e.message||"")) return ""; /* message already carries line/column */
    var m2=/position (\d+)/i.exec(e.message||"");
    if(m2){ var pos=+m2[1], upto=text.slice(0,pos); var line=upto.split("\n").length; var col=pos-upto.lastIndexOf("\n"); return " (line "+line+", column "+col+")"; }
    var m3=/line (\d+) column (\d+)/i.exec(e.message||"");
    if(m3) return " (line "+m3[1]+", column "+m3[2]+")";
    return "";
  }
  function parse(){
    var text=input.value;
    if(!text.trim()){ doc=null; parseErr=null; hideMsg(errBox); stats.hidden=true; renderCurrent(); return; }
    try{ doc=JSON.parse(text); parseErr=null; hideMsg(errBox); renderStats(); }
    catch(e){ doc=null; parseErr=e; stats.hidden=true; msg(errBox,"err","Invalid JSON: "+e.message+errLineCol(e,text)); }
    renderCurrent();
  }
  function formatDoc(minify){
    if(!doc) return;
    var v=sortCb.checked? dSortDeep(doc): doc;
    input.value=minify? JSON.stringify(v) : JSON.stringify(v, null, indentVal());
    parse();
  }
  row.appendChild(btn("Format", true, function(){ formatDoc(false); }));
  row.appendChild(btn("Minify", false, function(){ formatDoc(true); }));
  row.appendChild(btn("Load sample", false, function(){ input.value=SAMPLE_STUDIO; parse(); }));
  row.appendChild(btn("Download .json", false, function(){ if(doc) downloadText(JSON.stringify(sortCb.checked? dSortDeep(doc): doc, null, indentVal()), "studio.json", "application/json"); }));
  p.appendChild(row);

  /* ---- view tabs ---- */
  p.appendChild(el("h3","","Views"));
  var tabs=btnRow(); tabs.id="json-studio-tabs";
  var tabBtns={};
  ["Raw","Tree","Table","Schema","JSONPath","Diff"].forEach(function(v){
    var b=btn(v, v==="raw", function(){ setView(v.toLowerCase()); });
    b.setAttribute("data-view", v.toLowerCase());
    tabBtns[v.toLowerCase()]=b; tabs.appendChild(b);
  });
  p.appendChild(tabs);
  var viewWrap=el("div"); viewWrap.id="json-studio-view"; viewWrap.style.marginTop="12px";
  p.appendChild(viewWrap);
  var viewMsg=msgBox(); p.appendChild(viewMsg);
  function setView(v){
    currentView=v;
    Object.keys(tabBtns).forEach(function(k){ tabBtns[k].className="btn"+(k===v?" primary":""); });
    renderCurrent();
  }
  function needDoc(){
    if(doc) return true;
    viewWrap.innerHTML='<p style="color:var(--ink2);font-size:13.5px;margin:4px 0">Fix the JSON error above to use this view.</p>';
    return false;
  }

  /* ---- Tree (editable) ---- */
  function parseEdited(text){
    var t=String(text).trim();
    if(t==="") return "";
    try{ return JSON.parse(t); }catch(e){ return t; }
  }
  function getAt(path){ var cur=doc; for(var i=0;i<path.length;i++) cur=cur[path[i]]; return cur; }
  function setAt(path, v){ var cur=doc; for(var i=0;i<path.length-1;i++) cur=cur[path[i]]; cur[path[path.length-1]]=v; }
  function delAt(path){ var cur=doc; for(var i=0;i<path.length-1;i++) cur=cur[path[i]]; if(Array.isArray(cur)) cur.splice(path[path.length-1],1); else delete cur[path[path.length-1]]; }
  function syncRaw(){ input.value=JSON.stringify(doc, null, 2); renderStats(); }
  function treeNode(val, label, path){
    var t=dType(val);
    if(t==="object"||t==="array"){
      var det=el("details"); det.open=true; det.style.marginLeft="16px";
      var sum=el("summary"); sum.style.cursor="pointer"; sum.style.padding="2px 0";
      sum.innerHTML="<b>"+esc(label)+"</b> <span class=\"chip\">"+(t==="array"? "array · "+val.length : "object · "+Object.keys(val).length+" keys")+"</span>";
      det.appendChild(sum);
      if(t==="array") val.forEach(function(x,i){ det.appendChild(treeNode(x, "["+i+"]", path.concat([i]))); });
      else Object.keys(val).forEach(function(k){ det.appendChild(treeNode(val[k], k, path.concat([k]))); });
      var addRow=el("div"); addRow.style.cssText="margin:6px 0 6px 16px;display:flex;gap:6px;flex-wrap:wrap;align-items:center";
      if(t==="object"){
        var kIn=textInput("new key"); kIn.style.width="130px";
        var vIn=textInput('value, e.g. "text" or 42'); vIn.style.width="180px";
        addRow.appendChild(kIn); addRow.appendChild(vIn);
        addRow.appendChild(btn("Add key", false, function(){
          var k=kIn.value.trim(); if(!k){ toast("Type a key name first"); return; }
          setAt(path.concat([k]), parseEdited(vIn.value)); syncRaw(); renderCurrent();
        }));
      } else {
        var vIn2=textInput('new item, e.g. "text" or 42'); vIn2.style.width="200px";
        addRow.appendChild(vIn2);
        addRow.appendChild(btn("Add item", false, function(){ getAt(path).push(parseEdited(vIn2.value)); syncRaw(); renderCurrent(); }));
      }
      if(path.length) addRow.appendChild(btn("Remove this "+t, false, function(){ delAt(path); syncRaw(); renderCurrent(); }));
      det.appendChild(addRow);
      return det;
    }
    var r=el("div"); r.style.cssText="margin-left:16px;padding:3px 0;display:flex;gap:6px;align-items:center;flex-wrap:wrap";
    var lab=el("b"); lab.textContent=label+": "; r.appendChild(lab);
    var inp=textInput(""); inp.value=JSON.stringify(val); inp.style.width="230px"; inp.style.maxWidth="100%";
    inp.setAttribute("data-tree-path", path.join("."));
    inp.addEventListener("change", function(){ setAt(path, parseEdited(inp.value)); syncRaw(); });
    r.appendChild(inp);
    var chip=el("span","chip"); chip.textContent=t; r.appendChild(chip);
    var rm=btn("✕", false, function(){ delAt(path); syncRaw(); renderCurrent(); }); rm.style.padding="2px 8px";
    r.appendChild(rm);
    return r;
  }

  /* ---- Table ---- */
  function isPlainObj(x){ return x && typeof x==="object" && !Array.isArray(x); }
  function findAoO(v, path, out){
    if(Array.isArray(v) && v.length && v.every(isPlainObj)) out.push({path:path, rows:v});
    if(Array.isArray(v)) v.forEach(function(x,i){ findAoO(x, path+"["+i+"]", out); });
    else if(v && typeof v==="object") Object.keys(v).forEach(function(k){ findAoO(v[k], path+"."+k, out); });
  }
  function renderTable(){
    var found=[]; findAoO(doc, "$", found);
    if(!found.length){ viewWrap.innerHTML='<p style="color:var(--ink2);font-size:13.5px;margin:4px 0">No array of objects found in this document — the Table view needs one (e.g. <span class="mono">$.store.books</span>).</p>'; return; }
    var wrap=el("div");
    var choice=found[Math.min(tblChoice, found.length-1)];
    if(found.length>1){
      var sel=select(found.map(function(f,i){ return [String(i), f.path+" ("+f.rows.length+" rows)"]; }), String(Math.min(tblChoice, found.length-1)));
      sel.addEventListener("change", function(){ tblChoice=+sel.value; tblSortKey=null; renderCurrent(); });
      wrap.appendChild(field("Array to show", sel));
    } else {
      wrap.appendChild(el("p","","Showing <b class=\"mono\">"+esc(choice.path)+"</b> — "+choice.rows.length+" rows. Click a column header to sort."));
    }
    var keys=[]; choice.rows.forEach(function(o){ Object.keys(o).forEach(function(k){ if(keys.indexOf(k)===-1) keys.push(k); }); });
    var rows=choice.rows.slice();
    if(tblSortKey!=null){
      rows.sort(function(a,b){
        var x=a[tblSortKey], y=b[tblSortKey];
        var nx=parseFloat(x), ny=parseFloat(y);
        var cmp=(!isNaN(nx)&&!isNaN(ny)&&typeof x!=="boolean"&&typeof y!=="boolean")? nx-ny : String(x==null?"":x).localeCompare(String(y==null?"":y));
        return tblSortAsc? cmp : -cmp;
      });
    }
    var html='<div class="tbl-wrap"><table class="tbl"><thead><tr>'+keys.map(function(k){ return '<th><button type="button" data-sortkey="'+esc(k)+'" style="all:unset;cursor:pointer;font:inherit">'+esc(k)+(tblSortKey===k? (tblSortAsc?" ↑":" ↓"):"")+'</button></th>'; }).join("")+'</tr></thead><tbody>';
    rows.slice(0,200).forEach(function(o){ html+="<tr>"+keys.map(function(k){ var v=o[k]; return "<td>"+esc(v==null?"":(typeof v==="object"? JSON.stringify(v): v))+"</td>"; }).join("")+"</tr>"; });
    html+="</tbody></table></div>";
    if(rows.length>200) html+='<p style="color:var(--ink2);font-size:13px;margin:8px 0 0">Showing first 200 of '+rows.length+' rows.</p>';
    var tw=el("div"); tw.innerHTML=html; wrap.appendChild(tw);
    $all("th button", tw).forEach(function(b){ b.addEventListener("click", function(){ var k=b.getAttribute("data-sortkey"); if(tblSortKey===k) tblSortAsc=!tblSortAsc; else { tblSortKey=k; tblSortAsc=true; } renderCurrent(); }); });
    viewWrap.innerHTML=""; viewWrap.appendChild(wrap);
  }

  /* ---- Schema ---- */
  function schemaOf(v){
    if(v===null) return {type:"null"};
    if(Array.isArray(v)){
      var s={type:"array"};
      if(v.length){
        if(v.every(isPlainObj)){
          var merged={type:"object", properties:{}, required:[]};
          v.forEach(function(x){ Object.keys(x).forEach(function(k){ if(!(k in merged.properties)) merged.properties[k]=schemaOf(x[k]); }); });
          merged.required=Object.keys(merged.properties); s.items=merged;
        } else s.items=schemaOf(v[0]);
      }
      return s;
    }
    if(typeof v==="object"){ var props={}, req=[]; Object.keys(v).forEach(function(k){ props[k]=schemaOf(v[k]); req.push(k); }); return {type:"object", properties:props, required:req}; }
    if(typeof v==="number") return {type: Number.isInteger(v)? "integer":"number"};
    if(typeof v==="string"){ var s2={type:"string"}; if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) s2.format="email"; else if(/^https?:\/\//.test(v)) s2.format="uri"; else if(/^\d{4}-\d{2}-\d{2}/.test(v)) s2.format="date-time"; return s2; }
    if(typeof v==="boolean") return {type:"boolean"};
    return {};
  }

  /* ---- JSONPath ---- */
  function jpTokens(path){
    var s=String(path||"").trim();
    if(!s || s.charAt(0)!=="$") return null;
    s=s.slice(1); var out=[], i=0;
    while(i<s.length){
      if(s[i]==="." && s[i+1]==="."){
        out.push(".."); i+=2;
        var mk=/^[A-Za-z_$][\w$]*/.exec(s.slice(i));
        if(mk){ out.push(mk[0]); i+=mk[0].length; continue; }
        if(s[i]==="*"){ out.push("*"); i++; continue; }
        if(s[i]==="[") continue;
        return null;
      }
      if(s[i]==="."){
        i++;
        if(s[i]==="*"){ out.push("*"); i++; continue; }
        var m2=/^[A-Za-z_$][\w$]*/.exec(s.slice(i));
        if(!m2) return null;
        out.push(m2[0]); i+=m2[0].length; continue;
      }
      if(s[i]==="["){
        var j=s.indexOf("]", i); if(j<0) return null;
        var inner=s.slice(i+1, j).trim();
        if(inner==="*") out.push("*");
        else if(/^(['"]).*\1$/.test(inner)) out.push(inner.slice(1,-1));
        else if(/^\d+$/.test(inner)) out.push(inner);
        else return null;
        i=j+1; continue;
      }
      return null;
    }
    return out;
  }
  function jpApply(node, tok, out){
    var v=node.value;
    if(tok==="*"){
      if(Array.isArray(v)) v.forEach(function(x,i){ out.push({path:node.path+"["+i+"]", value:x}); });
      else if(v && typeof v==="object") Object.keys(v).forEach(function(k){ out.push({path:node.path+"."+k, value:v[k]}); });
    } else if(/^\d+$/.test(tok)){
      if(Array.isArray(v) && +tok<v.length) out.push({path:node.path+"["+tok+"]", value:v[+tok]});
    } else if(v && typeof v==="object" && !Array.isArray(v) && tok in v){
      out.push({path:node.path+"."+tok, value:v[tok]});
    }
  }
  function jpEval(rootVal, toks){
    var cur=[{path:"$", value:rootVal}];
    for(var ti=0; ti<toks.length; ti++){
      var tok=toks[ti];
      if(tok===".."){
        var nextTok=toks[++ti]; if(nextTok==null) return cur;
        var expanded=[];
        cur.forEach(function(n){ (function walk(v,pp){ expanded.push({path:pp, value:v}); if(Array.isArray(v)) v.forEach(function(x,i){ walk(x, pp+"["+i+"]"); }); else if(v && typeof v==="object") Object.keys(v).forEach(function(k){ walk(v[k], pp+"."+k); }); })(n.value, n.path); });
        cur=[]; expanded.forEach(function(n){ jpApply(n, nextTok, cur); });
        continue;
      }
      var next=[]; cur.forEach(function(n){ jpApply(n, tok, next); }); cur=next;
    }
    return cur;
  }
  function runJsonPath(){
    var toks=jpTokens(qpQuery);
    var resBox=$("#json-studio-jp-out");
    if(!toks){ if(resBox) resBox.textContent="Could not parse that path. Try $.store.books[*].title, $.store.owner.name or $..title."; msg(viewMsg,"err","Could not parse that JSONPath."); return; }
    var matches=jpEval(doc, toks);
    if(resBox) resBox.textContent=matches.length? matches.map(function(m2){ return m2.path+"  →  "+JSON.stringify(m2.value); }).join("\n") : "No matches for that path.";
    msg(viewMsg, matches.length? "ok":"info", matches.length+" match"+(matches.length===1?"":"es")+" for "+qpQuery+".");
  }

  /* ---- Diff ---- */
  function diffLines(av, bv, path, lines){
    var ta=dType(av), tb=dType(bv);
    if(ta!==tb){ lines.push({t:"~", s:path+": "+JSON.stringify(av)+"  →  "+JSON.stringify(bv)+"  (type "+ta+" → "+tb+")"}); return; }
    if(ta==="object"){
      var keys={}; Object.keys(av).forEach(function(k){ keys[k]=1; }); Object.keys(bv).forEach(function(k){ keys[k]=1; });
      Object.keys(keys).forEach(function(k){
        var p2=path+"."+k;
        if(!(k in av)) lines.push({t:"+", s:p2+": "+JSON.stringify(bv[k])});
        else if(!(k in bv)) lines.push({t:"-", s:p2+": "+JSON.stringify(av[k])});
        else diffLines(av[k], bv[k], p2, lines);
      });
      return;
    }
    if(ta==="array"){
      var n=Math.max(av.length, bv.length);
      for(var i=0;i<n;i++){ var p3=path+"["+i+"]"; if(i>=av.length) lines.push({t:"+", s:p3+": "+JSON.stringify(bv[i])}); else if(i>=bv.length) lines.push({t:"-", s:p3+": "+JSON.stringify(av[i])}); else diffLines(av[i], bv[i], p3, lines); }
      return;
    }
    if(av!==bv) lines.push({t:"~", s:path+": "+JSON.stringify(av)+"  →  "+JSON.stringify(bv)});
  }
  function runDiff(){
    var outEl=$("#json-studio-diff-out");
    var bVal=($("#json-studio-diff-b")||{}).value||"";
    var vb;
    try{ vb=JSON.parse(bVal); }catch(e){ if(outEl) outEl.textContent=""; msg(viewMsg,"err","Second JSON is invalid: "+e.message+errLineCol(e,bVal)); return; }
    var lines=[]; diffLines(doc, vb, "$", lines);
    var added=lines.filter(function(x){return x.t==="+";}).length, removed=lines.filter(function(x){return x.t==="-";}).length, changed=lines.filter(function(x){return x.t==="~";}).length;
    if(outEl) outEl.textContent=lines.length? lines.map(function(x){ return x.t+" "+x.s; }).join("\n") : "No differences — the two documents are structurally identical.";
    msg(viewMsg, lines.length? "info":"ok", lines.length? added+" added · "+removed+" removed · "+changed+" changed." : "Identical documents.");
  }

  /* ---- Exports ---- */
  function yamlScalar(v){
    if(v===null) return "null";
    if(typeof v==="number"||typeof v==="boolean") return String(v);
    var s=String(v);
    if(s==="" || /^\s|\s$/.test(s) || /[:#\-\?\[\]{},&*!|>'"%@`]/.test(s.charAt(0)) || s.indexOf(": ")>-1 || s.indexOf(" #")>-1 || /^(true|false|null|~|yes|no|on|off)$/i.test(s) || /^-?\d+(\.\d+)?$/.test(s)) return JSON.stringify(s);
    return s;
  }
  function yamlKey(k){
    return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(k)? k : JSON.stringify(k);
  }
  function yamlLines(v, ind, out){
    var pad=new Array(ind+1).join("  ");
    if(v && typeof v==="object"){
      if(Array.isArray(v)){
        if(!v.length){ out.push(pad+"[]"); return; }
        v.forEach(function(x){
          if(x && typeof x==="object"){ out.push(pad+"-"); yamlLines(x, ind+1, out); }
          else out.push(pad+"- "+yamlScalar(x));
        });
        return;
      }
      var keys=Object.keys(v);
      if(!keys.length){ out.push(pad+"{}"); return; }
      keys.forEach(function(k){
        var x=v[k];
        if(x && typeof x==="object"){ out.push(pad+yamlKey(k)+":"); yamlLines(x, ind+1, out); }
        else out.push(pad+yamlKey(k)+": "+yamlScalar(x));
      });
      return;
    }
    out.push(pad+yamlScalar(v));
  }
  function toYaml(v){ var out=[]; yamlLines(v, 0, out); return out.join("\n")+"\n"; }
  function toCsv(){
    var target=null;
    if(Array.isArray(doc) && doc.length && doc.every(isPlainObj)) target={rows:doc};
    else { var found=[]; findAoO(doc, "$", found); target=found[0]||null; }
    if(!target) throw new Error("CSV export needs an array of objects — none found in this document.");
    var keys=[]; target.rows.forEach(function(o){ Object.keys(o).forEach(function(k){ if(keys.indexOf(k)===-1) keys.push(k); }); });
    var rows=[keys];
    target.rows.forEach(function(o){ rows.push(keys.map(function(k){ var v=o[k]; if(v==null) return ""; if(typeof v==="object") return JSON.stringify(v); return v; })); });
    return dEmitCsv(rows, ",", "minimal");
  }
  function pascal(s){ return String(s).split(/[^A-Za-z0-9]+/).filter(Boolean).map(function(w){ return w.charAt(0).toUpperCase()+w.slice(1); }).join("")||"Value"; }
  function toTypeScript(){
    var ifaces={}, order=[];
    function typeFor(v, hint){
      if(v===null) return "null";
      if(Array.isArray(v)){ if(!v.length) return "unknown[]"; var ts=[]; v.forEach(function(it){ var t=typeFor(it, hint); if(ts.indexOf(t)===-1) ts.push(t); }); return (ts.length>1? "("+ts.join(" | ")+")" : ts[0])+"[]"; }
      if(typeof v==="object"){
        var name=pascal(hint||"Root");
        if(!ifaces[name]){
          ifaces[name]={}; order.push(name);
          Object.keys(v).forEach(function(k){ ifaces[name][k]=typeFor(v[k], k); });
        } else {
          Object.keys(v).forEach(function(k){
            var t=typeFor(v[k], k);
            if(!(k in ifaces[name])) ifaces[name][k]=t;
            else if(ifaces[name][k]!==t && ifaces[name][k].indexOf(t)===-1) ifaces[name][k]+=" | "+t;
          });
        }
        return name;
      }
      if(typeof v==="number") return "number";
      if(typeof v==="string") return "string";
      if(typeof v==="boolean") return "boolean";
      return "unknown";
    }
    var rootType=typeFor(doc, "Root");
    var names=order.slice();
    names.sort(function(a,b){ return a==="Root"? -1 : b==="Root"? 1 : 0; });
    var lines=[];
    if(!(doc && typeof doc==="object" && !Array.isArray(doc))) lines.push("type Root = "+rootType+";\n");
    names.forEach(function(name){
      lines.push("interface "+name+" {");
      Object.keys(ifaces[name]).forEach(function(k){ var key=/^[A-Za-z_$][\w$]*$/.test(k)? k : JSON.stringify(k); lines.push("  "+key+": "+ifaces[name][k]+";"); });
      lines.push("}"); lines.push("");
    });
    return lines.join("\n").trim()+"\n";
  }
  function doExport(kind){
    if(!doc){ msg(viewMsg,"err","Paste valid JSON first."); return; }
    try{
      if(kind==="csv"){ exp={text:toCsv(), name:"studio-export.csv", type:"text/csv;charset=utf-8"}; }
      else if(kind==="yaml"){ exp={text:toYaml(doc), name:"studio-export.yaml", type:"text/yaml;charset=utf-8"}; }
      else { exp={text:toTypeScript(), name:"studio-types.ts", type:"text/plain;charset=utf-8"}; }
    }catch(e){ msg(viewMsg,"err",e.message); return; }
    var outEl=$("#json-studio-export-out");
    if(outEl) outEl.textContent=exp.text;
    var dl=$("#json-studio-export-dl"); if(dl) dl.hidden=false;
    var cp=$("#json-studio-export-cp"); if(cp) cp.hidden=false;
    msg(viewMsg,"ok","Export ready — "+exp.text.length+" characters.");
  }

  /* ---- view renderer ---- */
  function renderCurrent(){
    hideMsg(viewMsg);
    if(currentView==="raw"){
      viewWrap.innerHTML="";
      if(!doc){ needDoc(); return; }
      var o=outBox(); o.textContent=JSON.stringify(sortCb.checked? dSortDeep(doc): doc, null, indentVal());
      viewWrap.appendChild(el("p","","Formatted JSON (read-only — edit in the textarea above)."));
      viewWrap.appendChild(o);
      return;
    }
    if(!needDoc()) return;
    if(currentView==="tree"){
      viewWrap.innerHTML="";
      viewWrap.appendChild(el("p","","Click a value to edit it — changes update the Raw JSON above. Add keys/items or remove nodes with the buttons."));
      viewWrap.appendChild(treeNode(doc, "$", []));
      return;
    }
    if(currentView==="table"){ renderTable(); return; }
    if(currentView==="schema"){
      viewWrap.innerHTML="";
      var body=schemaOf(doc);
      var out={"$schema":"http://json-schema.org/draft-07/schema#", title:"Root"};
      Object.keys(body).forEach(function(k){ out[k]=body[k]; });
      var o2=outBox(); o2.textContent=JSON.stringify(out, null, 2);
      viewWrap.appendChild(el("p","","Inferred JSON Schema — every key seen is marked required; array items use the merged shape of all elements."));
      viewWrap.appendChild(o2);
      return;
    }
    if(currentView==="jsonpath"){
      viewWrap.innerHTML="";
      var qp=textInput("e.g. $.store.books[*].title"); qp.value=qpQuery;
      qp.addEventListener("input", function(){ qpQuery=qp.value; });
      viewWrap.appendChild(field("JSONPath query", qp));
      qp.id="json-studio-jp";
      var qr=btnRow();
      qr.appendChild(btn("Run query", true, runJsonPath));
      qr.appendChild(btn("Try $.store.books[*].title", false, function(){ qpQuery="$.store.books[*].title"; qp.value=qpQuery; runJsonPath(); }));
      qr.appendChild(btn("Try $..title", false, function(){ qpQuery="$..title"; qp.value=qpQuery; runJsonPath(); }));
      viewWrap.appendChild(qr);
      var ro=outBox(); ro.id="json-studio-jp-out"; viewWrap.appendChild(ro);
      runJsonPath();
      return;
    }
    if(currentView==="diff"){
      viewWrap.innerHTML="";
      var b=area("Paste the second JSON here…"); b.value=diffBText;
      b.addEventListener("input", function(){ diffBText=b.value; runDiff(); });
      viewWrap.appendChild(field("Second JSON", b));
      b.id="json-studio-diff-b";
      var dr=btnRow();
      dr.appendChild(btn("Compare", true, runDiff));
      dr.appendChild(btn("Swap sides", false, function(){ var t=input.value; input.value=b.value; b.value=t; diffBText=b.value; parse(); runDiff(); }));
      viewWrap.appendChild(dr);
      var dOut=outBox(); dOut.id="json-studio-diff-out"; viewWrap.appendChild(dOut);
      runDiff();
      return;
    }
  }

  /* ---- exports UI ---- */
  p.appendChild(el("h3","","Export"));
  var exRow=btnRow();
  exRow.appendChild(btn("Export CSV", false, function(){ doExport("csv"); }));
  exRow.appendChild(btn("Export YAML", false, function(){ doExport("yaml"); }));
  exRow.appendChild(btn("Export TypeScript", false, function(){ doExport("ts"); }));
  p.appendChild(exRow);
  var exOut=outBox(); exOut.id="json-studio-export-out"; p.appendChild(exOut);
  var exActs=btnRow();
  var cpB=btn("Copy export", false, function(){ if(exp.text) copyText(exp.text); }); cpB.id="json-studio-export-cp"; cpB.hidden=true;
  var dlB=btn("Download export", true, function(){ if(exp.text) downloadText(exp.text, exp.name, exp.type); }); dlB.id="json-studio-export-dl"; dlB.hidden=true;
  exActs.appendChild(cpB); exActs.appendChild(dlB);
  p.appendChild(exActs);
  p.appendChild(viewMsg);
  root.appendChild(p);
  indentSel.addEventListener("change", function(){ formatDoc(false); });
  sortCb.addEventListener("change", function(){ formatDoc(false); });
  input.addEventListener("input", parse);
  fi.addEventListener("change", function(){ var f=fi.files[0]; if(f) f.text().then(function(t){ input.value=t; parse(); }); });
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; parse(); toast("Loaded “"+f.name+"”"); }); };
  parse();
  /* Preset: {mode:"tree"} (json-viewer alias) — open the Tree view and expand every node. */
  if(preset && preset.mode==="tree"){
    setView("tree");
    var ds=root.querySelectorAll("details");
    for(var i=0;i<ds.length;i++) ds[i].open=true;
    if(ds.length) ds[0].scrollIntoView({block:"nearest"});
  }
};

BUILDERS["json-viewer"]=function(root){
  jsonWorkbench(root,{title:"JSON Viewer — collapsible tree", sample:SAMPLE_JSON_NESTED, outputLabel:"Tree",
    transform:function(val){
      var s=dJsonStats(val);
      return {text:JSON.stringify(val,null,2), html:dTreeHtml(val), stats:kvStats([[s.keys,"Keys"],[s.depth,"Max depth"],[s.arrays,"Arrays"]]), msg:"Tip: click any object or array label to collapse it. Formatted JSON is below the tree."};
    }});
};

BUILDERS["json-minifier"]=function(root){
  jsonWorkbench(root,{title:"Minify JSON", sample:SAMPLE_JSON_NESTED, downloadName:"minified.json",
    transform:function(val,ctx,raw){
      var pretty=JSON.stringify(val,null,2), min=JSON.stringify(val);
      var saving=pretty.length? Math.round((1-min.length/pretty.length)*100):0;
      return {text:min, stats:kvStats([[pretty.length,"Pretty bytes"],[min.length,"Minified bytes"],["−"+saving+"%","Saving"]])};
    }});
};

BUILDERS["json-sort-keys"]=function(root){
  jsonWorkbench(root,{title:"Sort JSON keys A–Z at every depth", sample:'{"zebra":1,"apple":{"dog":4,"cat":3},"mango":[ {"b":2,"a":1} ]}', downloadName:"sorted.json",
    controls:function(c,ctx,r){ ctrlSelect(c,"Indent",[["2","2 spaces"],["4","4 spaces"]],"indent",ctx,r,"2"); },
    transform:function(val,ctx){ return JSON.stringify(dSortDeep(val), null, +ctx.options.indent); }});
};

BUILDERS["json-flatten"]=function(root){
  jsonWorkbench(root,{title:"Flatten nested JSON", sample:SAMPLE_JSON_NESTED, downloadName:"flattened.json",
    controls:function(c,ctx,r){ ctrlSelect(c,"Separator",[[".","Dot ."],["_","Underscore _"],["/","Slash /"]],"sep",ctx,r,"."); },
    transform:function(val,ctx){ var out={}; dFlattenInto(val,"",ctx.options.sep||".",out); return {text:JSON.stringify(out,null,2), stats:kvStats([[Object.keys(out).length,"Flattened keys"]])}; }});
};

BUILDERS["json-unflatten"]=function(root){
  jsonWorkbench(root,{title:"Unflatten dot-notation JSON", sample:'{"user.name":"Ada","user.address.city":"London","tags.0":"math","tags.1":"code"}', downloadName:"unflattened.json",
    controls:function(c,ctx,r){ ctrlSelect(c,"Separator",[[".","Dot ."],["_","Underscore _"],["/","Slash /"]],"sep",ctx,r,"."); },
    transform:function(val,ctx){ if(!val||typeof val!=="object"||Array.isArray(val)) throw new Error("Input must be a flat JSON object."); var out=dUnflatten(val, ctx.options.sep||"."); return {text:JSON.stringify(out,null,2), msg:"Numeric key segments become array indices. Keys that contain the separator character itself can't be split reliably."}; }});
};

BUILDERS["json-escape"]=function(root){
  jsonWorkbench(root,{title:"Escape JSON / text for a string", raw:true, file:false, sample:'{"name":"Ada","quote":"She said \\"hi\\""}', downloadName:"escaped.txt", downloadType:"text/plain;charset=utf-8", outputLabel:"Escaped string",
    transform:function(raw){ var escStr=JSON.stringify(raw); return {text:escStr, stats:kvStats([[raw.length,"Input chars"],[escStr.length,"Escaped chars"]]), msg:"The result includes the surrounding double quotes, ready to paste into a string."}; }});
};

BUILDERS["json-unescape"]=function(root){
  jsonWorkbench(root,{title:"Unescape an escaped JSON string", raw:true, file:false, sample:'"{\\"name\\":\\"Ada\\",\\"tags\\":[\\"math\\",\\"code\\"]}"', downloadName:"unescaped.json", outputLabel:"Unescaped, pretty-printed",
    transform:function(raw){
      var s=raw.trim(); var un;
      try{ un=JSON.parse(s); if(typeof un!=="string") throw new Error("That parsed as JSON but not as a string — paste the quoted, escaped form."); }
      catch(e){ try{ un=JSON.parse('"'+s.replace(/"/g,'\\"')+'"'); }catch(e2){ throw new Error("Could not unescape: "+e.message); } }
      try{ var obj=JSON.parse(un); return {text:JSON.stringify(obj,null,2), msg:"Unescaped content was itself JSON — pretty-printed for you."}; }
      catch(e3){ return un; }
    }});
};

BUILDERS["json-to-csv"]=function(root){
  jsonWorkbench(root,{title:"Convert JSON to CSV", sample:SAMPLE_JSON, downloadName:"converted.csv", downloadType:"text/csv;charset=utf-8", outputLabel:"CSV output",
    transform:function(val){
      var arr=Array.isArray(val)? val : [val];
      if(!arr.length) throw new Error("Empty array — nothing to convert.");
      if(typeof arr[0]!=="object" || arr[0]===null){
        return {text:dEmitCsv([["value"]].concat(arr.map(function(x){ return [x]; })),","), msg:"Array of plain values — exported as a single “value” column."};
      }
      var keys=[]; arr.forEach(function(o){ if(o && typeof o==="object") Object.keys(o).forEach(function(k){ if(keys.indexOf(k)===-1) keys.push(k); }); });
      var rows=[keys]; arr.forEach(function(o){ rows.push(keys.map(function(k){ var v=o? o[k] : null; if(v==null) return ""; if(typeof v==="object") return JSON.stringify(v); return v; })); });
      return {text:dEmitCsv(rows,",","minimal"), stats:kvStats([[arr.length,"Rows"],[keys.length,"Columns (union of keys)"]])};
    }});
};

BUILDERS["json-diff"]=function(root){
  var p=panel("Compare two JSON documents");
  var grid=el("div","grid2"); var l=el("div"), r2=el("div");
  var a=area("First JSON…"); a.value=SAMPLE_JSON_NESTED;
  var b=area("Second JSON…"); b.value='{"user":{"name":"Ada","address":{"city":"Oxford","postcode":"N1"}},"tags":["math","code","poetry"],"active":true}';
  l.appendChild(field("Original JSON", a)); r2.appendChild(field("Changed JSON", b));
  grid.appendChild(l); grid.appendChild(r2); p.appendChild(grid);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var out=outBox(); p.appendChild(out);
  var m=msgBox(); p.appendChild(m);
  function diff(av, bv, path, lines){
    var ta=dType(av), tb=dType(bv);
    if(ta!==tb){ lines.push({t:"~", s:path+": "+JSON.stringify(av)+"  →  "+JSON.stringify(bv)+"  (type "+ta+" → "+tb+")"}); return; }
    if(ta==="object"){
      var keys={}; Object.keys(av).forEach(function(k){ keys[k]=1; }); Object.keys(bv).forEach(function(k){ keys[k]=1; });
      Object.keys(keys).forEach(function(k){
        var p2=path+"."+k;
        if(!(k in av)) lines.push({t:"+", s:p2+": "+JSON.stringify(bv[k])});
        else if(!(k in bv)) lines.push({t:"-", s:p2+": "+JSON.stringify(av[k])});
        else diff(av[k], bv[k], p2, lines);
      });
      return;
    }
    if(ta==="array"){
      var n=Math.max(av.length, bv.length);
      for(var i=0;i<n;i++){ var p3=path+"["+i+"]"; if(i>=av.length) lines.push({t:"+", s:p3+": "+JSON.stringify(bv[i])}); else if(i>=bv.length) lines.push({t:"-", s:p3+": "+JSON.stringify(av[i])}); else diff(av[i], bv[i], p3, lines); }
      return;
    }
    if(av!==bv) lines.push({t:"~", s:path+": "+JSON.stringify(av)+"  →  "+JSON.stringify(bv)});
  }
  function run(){
    var va, vb;
    try{ va=JSON.parse(a.value); }catch(e){ msg(m,"err","Original is invalid JSON: "+e.message); out.textContent=""; stats.hidden=true; return; }
    try{ vb=JSON.parse(b.value); }catch(e){ msg(m,"err","Changed is invalid JSON: "+e.message); out.textContent=""; stats.hidden=true; return; }
    var lines=[]; diff(va, vb, "$", lines);
    var added=lines.filter(function(x){return x.t==="+";}).length, removed=lines.filter(function(x){return x.t==="-";}).length, changed=lines.filter(function(x){return x.t==="~";}).length;
    stats.hidden=false; stats.innerHTML=kvStats([[added,"Added"],[removed,"Removed"],[changed,"Changed"],[lines.length===0?"Identical":"Different","Verdict"]]);
    out.textContent=lines.length? lines.map(function(x){ return x.t+" "+x.s; }).join("\n") : "No differences — the two documents are structurally identical.";
    if(lines.length) hideMsg(m); else msg(m,"ok","Identical documents.");
  }
  var row=btnRow(); row.appendChild(btn("Compare", true, run)); row.appendChild(btn("Swap sides", false, function(){ var t=a.value; a.value=b.value; b.value=t; run(); })); row.appendChild(btn("Copy diff", false, function(){ if(out.textContent) copyText(out.textContent); }));
  p.appendChild(row); root.appendChild(p);
  a.addEventListener("input", run); b.addEventListener("input", run); run();
};

BUILDERS["json-schema"]=function(root){
  function schemaOf(v){
    if(v===null) return {type:"null"};
    if(Array.isArray(v)){ var s={type:"array"}; if(v.length) s.items=schemaOf(v[0]); return s; }
    if(typeof v==="object"){ var props={}, req=[]; Object.keys(v).forEach(function(k){ props[k]=schemaOf(v[k]); req.push(k); }); return {type:"object", properties:props, required:req}; }
    if(typeof v==="number") return {type: Number.isInteger(v)? "integer":"number"};
    if(typeof v==="string"){ var s2={type:"string"}; if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) s2.format="email"; else if(/^https?:\/\//.test(v)) s2.format="uri"; else if(/^\d{4}-\d{2}-\d{2}/.test(v)) s2.format="date-time"; return s2; }
    if(typeof v==="boolean") return {type:"boolean"};
    return {};
  }
  jsonWorkbench(root,{title:"Generate a JSON Schema from sample JSON", sample:SAMPLE_JSON_NESTED, downloadName:"schema.json",
    controls:function(c,ctx,r){ ctrlText(c,"Schema title","title",ctx,r,"Root"); },
    transform:function(val,ctx){ var body=schemaOf(val); var out={"$schema":"http://json-schema.org/draft-07/schema#", title:ctx.options.title||"Root"}; Object.keys(body).forEach(function(k){ out[k]=body[k]; }); return {text:JSON.stringify(out,null,2), msg:"Inferred from this one sample: every key seen is marked required, and array items use the first element's shape."}; }});
};

BUILDERS["json-path"]=function(root){
  function tokens(path){
    var s=String(path||"").trim(); if(s.charAt(0)==="$") s=s.slice(1);
    var out=[]; if(s && s.charAt(0)!=="." && s.charAt(0)!=="["){ var first=s.split(/[.[]/)[0]; if(first){ out.push(first); s=s.slice(first.length); } }
    var re=/\.([A-Za-z_$][\w$]*)|\.(\*)|\[(\d+)\]|\['([^']*)'\]|\["([^"]*)"\]|\[(\*)\]/g, m;
    while((m=re.exec(s))!==null) out.push(m[1]||m[2]||m[3]||m[4]||m[5]||m[6]);
    return out;
  }
  function evaluate(rootVal, path){
    var toks=tokens(path), current=[{path:"$", value:rootVal}];
    toks.forEach(function(tok){
      var next=[];
      current.forEach(function(node){
        var v=node.value;
        if(tok==="*"){ if(Array.isArray(v)) v.forEach(function(x,i){ next.push({path:node.path+"["+i+"]", value:x}); }); else if(v && typeof v==="object") Object.keys(v).forEach(function(k){ next.push({path:node.path+"."+k, value:v[k]}); }); }
        else if(/^\d+$/.test(tok)){ if(Array.isArray(v) && +tok<v.length) next.push({path:node.path+"["+tok+"]", value:v[+tok]}); else if(v && typeof v==="object" && v[tok]!==undefined) next.push({path:node.path+"["+tok+"]", value:v[tok]}); }
        else if(v && typeof v==="object" && tok in Object(v)) next.push({path:node.path+"."+tok, value:v[tok]});
      });
      current=next;
    });
    return current;
  }
  function allPaths(v, path, out){
    if(v && typeof v==="object"){
      if(Array.isArray(v)) v.forEach(function(x,i){ allPaths(x, path+"["+i+"]", out); });
      else Object.keys(v).forEach(function(k){ allPaths(v[k], path+"."+k, out); });
    } else out.push(path+" = "+JSON.stringify(v));
  }
  jsonWorkbench(root,{title:"Query JSON with a path", sample:SAMPLE_JSON_NESTED, download:false, outputLabel:"Matches",
    controls:function(c,ctx,r){ ctrlText(c,"Path — e.g. $.user.address.city, $.tags[0], $.orders[*].total","path",ctx,r,"$.user.address.city"); ctrlCheck(c,"List every leaf path instead","all",ctx,r,false); },
    transform:function(val,ctx){
      if(ctx.options.all){ var out=[]; allPaths(val,"$",out); return {text:out.join("\n"), stats:kvStats([[out.length,"Leaf paths"]])}; }
      var matches=evaluate(val, ctx.options.path||"$");
      if(!matches.length) return {text:"", msg:"No matches for that path. Try $.user, $.tags[*] or list every path.", msgKind:"info", stats:kvStats([[0,"Matches"]])};
      return {text:matches.map(function(m2){ return m2.path+"  →  "+JSON.stringify(m2.value); }).join("\n"), stats:kvStats([[matches.length,"Matches"]])};
    }});
};

BUILDERS["json-to-typescript"]=function(root){
  function pascal(s){ return String(s).split(/[^A-Za-z0-9]+/).filter(Boolean).map(function(w){ return w.charAt(0).toUpperCase()+w.slice(1); }).join("")||"Value"; }
  jsonWorkbench(root,{title:"Infer TypeScript interfaces from JSON", sample:SAMPLE_JSON_NESTED, downloadName:"types.ts", downloadType:"text/plain;charset=utf-8", outputLabel:"TypeScript",
    controls:function(c,ctx,r){ ctrlText(c,"Root interface name","rootName",ctx,r,"Root"); },
    transform:function(val,ctx){
      var ifaces={}, order=[];
      function typeFor(v, hint){
        if(v===null) return "null";
        if(Array.isArray(v)){ if(!v.length) return "unknown[]"; var ts=[]; v.forEach(function(item){ var t=typeFor(item, hint); if(ts.indexOf(t)===-1) ts.push(t); }); var inner=ts.length>1? "("+ts.join(" | ")+")" : ts[0]; return inner+"[]"; }
        if(typeof v==="object"){
          var name=pascal(hint||ctx.options.rootName||"Root");
          if(!ifaces[name]){ ifaces[name]={}; order.push(name); var fields=ifaces[name]; Object.keys(v).forEach(function(k){ fields[k]=typeFor(v[k], k); }); }
          return name;
        }
        if(typeof v==="number") return "number";
        if(typeof v==="string") return "string";
        if(typeof v==="boolean") return "boolean";
        return "unknown";
      }
      var rootType=typeFor(val, ctx.options.rootName||"Root");
      var rootName=pascal(ctx.options.rootName||"Root");
      var names=order.slice();
      names.sort(function(a,b){ return a===rootName? -1 : b===rootName? 1 : 0; });
      var lines=[];
      if(!(val && typeof val==="object" && !Array.isArray(val))) lines.push("type "+rootName+" = "+rootType+";\n");
      names.forEach(function(name){
        lines.push("interface "+name+" {");
        Object.keys(ifaces[name]).forEach(function(k){ var key=/^[A-Za-z_$][\w$]*$/.test(k)? k : JSON.stringify(k); lines.push("  "+key+": "+ifaces[name][k]+";"); });
        lines.push("}");
        lines.push("");
      });
      return {text:lines.join("\n").trim(), stats:kvStats([[names.length,"Interfaces"],[dJsonStats(val).keys,"Keys typed"]]), msg:"Inferred from one sample — check optional fields and unions before shipping."};
    }});
};

BUILDERS["json-to-sql"]=function(root, preset){
  var createCb=null;
  var api=jsonWorkbench(root,{title:"Convert a JSON array to SQL", sample:SAMPLE_JSON, downloadName:"insert.sql", downloadType:"text/plain;charset=utf-8", outputLabel:"SQL",
    controls:function(c,ctx,r){ ctrlText(c,"Table name","table",ctx,r,"my_table"); ctrlSelect(c,"Dialect",[["standard","Standard / PostgreSQL"],["mysql","MySQL"],["sqlite","SQLite"]],"dialect",ctx,r,"standard"); createCb=ctrlCheck(c,"Include CREATE TABLE","create",ctx,r,true); },
    transform:function(val,ctx){
      var arr=Array.isArray(val)? val : [val];
      if(!arr.length || typeof arr[0]!=="object" || arr[0]===null) throw new Error("Expected a JSON array of objects.");
      var keys=[]; arr.forEach(function(o){ Object.keys(o).forEach(function(k){ if(keys.indexOf(k)===-1) keys.push(k); }); });
      var types=keys.map(function(k){ for(var i=0;i<arr.length;i++){ var v=arr[i][k]; if(v==null) continue; if(typeof v==="number") return "number"; if(typeof v==="boolean") return "boolean"; return "text"; } return "text"; });
      var rowsValues=arr.map(function(o){ return keys.map(function(k){ var v=o[k]; if(v!=null && typeof v==="object") return JSON.stringify(v); return v==null? null : v; }); });
      return {text:dSqlScript(keys, types, rowsValues, ctx.options.table||"my_table", ctx.options.dialect||"standard", ctx.options.create!==false), stats:kvStats([[arr.length,"Rows"],[keys.length,"Columns"]])};
    }});
  /* Preset: {mode:"insert-only"} — omit the CREATE TABLE statement. */
  if(preset && preset.mode==="insert-only" && createCb){
    createCb.checked=false; api.ctx.options.create=false; api.run();
  }
};

BUILDERS["csv-analyzer"]=function(root){
  csvWorkbench(root,{title:"Analyse a CSV — profile every column", outputLabel:"Column profile", download:false,
    transform:function(rows){
      if(rows.length<1) throw new Error("Paste or open a CSV first.");
      var headers=rows[0], body=rows.slice(1);
      var totalMissing=0;
      var profile=headers.map(function(h,ci){
        var vals=body.map(function(r){ return r[ci]; });
        var missing=vals.filter(function(v){ return dIsMissing(v); }).length; totalMissing+=missing;
        var present=vals.filter(function(v){ return !dIsMissing(v); });
        var uniq={}; present.forEach(function(v){ uniq[v]=1; });
        var type=dColType(vals);
        var extra="—";
        if(type==="number" && present.length){ var nums=present.map(function(v){ return Number(String(v).replace(/,/g,"")); }).sort(function(a,b){return a-b;}); extra="min "+dFmt(nums[0])+" · max "+dFmt(nums[nums.length-1])+" · mean "+dFmt(nums.reduce(function(a,b){return a+b;},0)/nums.length); }
        else if(present.length){ var freq={}; present.forEach(function(v){ freq[v]=(freq[v]||0)+1; }); var top=Object.keys(freq).sort(function(a,b){return freq[b]-freq[a];}).slice(0,3); extra="top: "+top.map(function(t){ return t+" ("+freq[t]+"×)"; }).join(", "); }
        return [h||("Column "+(ci+1)), type, present.length, missing, Object.keys(uniq).length, extra];
      });
      return {html:dTableHtml(["Column","Type","Values","Missing","Unique","Notes"], profile, 100), stats:kvStats([[body.length,"Data rows"],[headers.length,"Columns"],[totalMissing,"Missing cells"],[headers.length? Math.round(body.reduce(function(a,r){ return a+r.length; },0)/Math.max(1,body.length)*10)/10 : 0,"Avg cells / row"]])};
    }});
};

BUILDERS["csv-validator"]=function(root){
  csvWorkbench(root,{title:"Validate CSV structure", outputLabel:"Validation report", downloadName:"csv-validation.txt", downloadType:"text/plain;charset=utf-8",
    transform:function(rows, api){
      if(!rows.length) throw new Error("Paste or open a CSV first.");
      var headers=rows[0], body=rows.slice(1), issues=[], notes=[];
      notes.push("Delimiter detected: “"+(api.delim()==="\t"?"tab":api.delim())+"” · "+rows.length+" rows parsed (including header).");
      var seenH={}, dupH=[]; headers.forEach(function(h){ if(h==="") issues.push("There is an empty column header."); if(seenH[h]) dupH.push(h); seenH[h]=1; });
      if(dupH.length) issues.push("Duplicate header name(s): "+dupH.join(", ")+".");
      var ragged=[]; body.forEach(function(r,i){ if(r.length!==headers.length) ragged.push("Row "+(i+2)+" has "+r.length+" cells (expected "+headers.length+")"); });
      if(ragged.length) issues.push(ragged.length+" ragged row(s):\n  "+ragged.slice(0,10).join("\n  ")+(ragged.length>10?"\n  …and "+(ragged.length-10)+" more":""));
      var emptyRows=body.filter(function(r){ return r.every(function(c){ return dIsMissing(c); }); }).length;
      if(emptyRows) issues.push(emptyRows+" completely empty row(s).");
      var missCells=0; body.forEach(function(r){ r.forEach(function(c){ if(dIsMissing(c)) missCells++; }); });
      if(missCells) notes.push(missCells+" empty cell(s) across the data — see CSV Missing Values for a map.");
      var dupRows=body.length - new Set(body.map(function(r){ return r.join("\u0001"); })).size;
      if(dupRows) notes.push(dupRows+" exact duplicate row(s) — see CSV Duplicates.");
      var lines=[];
      lines.push(issues.length? "✗ "+issues.length+" structural issue(s) found:" : "✓ Structure looks good — no ragged rows, duplicate or empty headers.");
      issues.forEach(function(x){ lines.push("  ✗ "+x); });
      notes.forEach(function(x){ lines.push("  · "+x); });
      return {text:lines.join("\n"), stats:kvStats([[body.length,"Data rows"],[headers.length,"Columns"],[issues.length,"Issues"],[emptyRows,"Empty rows"]]), msg: issues.length? "Issues found — see the report." : "This CSV passes the structural checks.", msgKind: issues.length? "info":"ok"};
    }});
};

BUILDERS["csv-cleaner"]=function(root){
  csvWorkbench(root,{title:"Clean a CSV", outputLabel:"Cleaned CSV", downloadName:"cleaned.csv",
    controls:function(c,ctx,r){
      ctrlCheck(c,"Trim whitespace in every cell","trim",ctx,r,true);
      ctrlCheck(c,"Remove completely empty rows","empty",ctx,r,true);
      ctrlCheck(c,"Remove duplicate rows","dup",ctx,r,false);
      ctrlCheck(c,"Normalise headers (lowercase snake_case)","headers",ctx,r,false);
      ctrlCheck(c,"Fill missing cells","fillOn",ctx,r,false);
      ctrlText(c,"Fill value","fill",ctx,r,"");
    },
    transform:function(rows, api){
      if(!rows.length) throw new Error("Paste or open a CSV first.");
      var before=rows.length;
      var o=api.ctx.options;
      var out=rows.map(function(r){ return r.slice(); });
      if(o.trim) out=out.map(function(r){ return r.map(function(c){ return String(c==null?"":c).trim(); }); });
      if(o.headers && out.length) out[0]=out[0].map(function(h){ return slugify(String(h).toLowerCase(), "_")||h; });
      if(o.fillOn) out=out.map(function(r,i){ if(i===0) return r; return r.map(function(c){ return dIsMissing(c)? (o.fill||"") : c; }); });
      if(o.empty) out=out.filter(function(r,i){ return i===0 || !r.every(function(c){ return dIsMissing(c); }); });
      var removedDup=0;
      if(o.dup){ var seen={}, kept=[]; out.forEach(function(r,i){ if(i===0){ kept.push(r); return; } var k=r.join("\u0001"); if(seen[k]) removedDup++; else { seen[k]=1; kept.push(r); } }); out=kept; }
      return {text:dEmitCsv(out, api.delim(), "minimal"), stats:kvStats([[before,"Rows in"],[out.length,"Rows out"],[removedDup,"Duplicates removed"]])};
    }});
};

BUILDERS["csv-formatter"]=function(root, preset){
  var api=csvWorkbench(root,{title:"Format CSV — delimiter & quoting", outputLabel:"Formatted CSV", downloadName:"formatted.csv",
    controls:function(c,ctx,r){
      ctrlSelect(c,"Output delimiter",[[",","Comma ,"],[";","Semicolon ;"],["\t","Tab"],["|","Pipe |"],[" ","Space"]],"odelim",ctx,r,",");
      ctrlSelect(c,"Quoting",[["minimal","Minimal — only when needed"],["all","Quote every cell"],["none","No quotes (delimiter inside cells becomes a space)"]],"quoting",ctx,r,"minimal");
      ctrlCheck(c,"Trim cells","trim",ctx,r,false);
    },
    transform:function(rows, api){
      if(!rows.length) throw new Error("Paste or open a CSV first.");
      var out=rows, o=api.ctx.options;
      if(o.trim) out=rows.map(function(r){ return r.map(function(c){ return String(c==null?"":c).trim(); }); });
      return {text:dEmitCsv(out, o.odelim||",", o.quoting||"minimal"), stats:kvStats([[rows.length,"Rows"],[rows[0]?rows[0].length:0,"Columns"]])};
    }});
  /* Presets: {out:"tab"|"semicolon"|"comma"|"pipe"|"space"} sets the output delimiter;
     {in:"tab"} sets the input delimiter to tab (tsv-to-csv alias). */
  if(preset && (preset.out!=null || preset.in!=null)){
    var OUTMAP={tab:"\t", semicolon:";", comma:",", pipe:"|", space:" "};
    var inSel=null, outSel=null;
    var sels=root.querySelectorAll("select");
    for(var i=0;i<sels.length;i++){
      var opts=sels[i].querySelectorAll("option"), hasAuto=false, hasMinimal=false;
      for(var j=0;j<opts.length;j++){ if(opts[j].value==="auto") hasAuto=true; if(opts[j].value==="minimal") hasMinimal=true; }
      if(hasAuto) inSel=sels[i];
      else if(!hasMinimal) outSel=sels[i];
    }
    if(preset.out!=null && OUTMAP[preset.out]!=null && outSel){ outSel.value=OUTMAP[preset.out]; outSel.dispatchEvent(new Event("change")); }
    if(preset.in==="tab" && inSel){ inSel.value="\t"; inSel.dispatchEvent(new Event("change")); }
  }
};

BUILDERS["csv-delimiter-converter"]=function(root){
  csvWorkbench(root,{title:"Convert CSV delimiter", outputLabel:"Converted CSV", downloadName:"converted.csv",
    controls:function(c,ctx,r){ ctrlSelect(c,"Convert to",[[",","Comma ,"],[";","Semicolon ;"],["\t","Tab"],["|","Pipe |"]],"odelim",ctx,r,";"); },
    transform:function(rows, api){
      if(!rows.length) throw new Error("Paste or open a CSV first.");
      return {text:dEmitCsv(rows, api.ctx.options.odelim||";", "minimal"), msg:"Parsed with delimiter “"+(api.delim()==="\t"?"tab":api.delim())+"”, re-emitted with “"+((api.ctx.options.odelim)==="\t"?"tab":api.ctx.options.odelim)+"”. Quoted cells keep their commas and quotes intact."};
    }});
};

BUILDERS["csv-to-tsv"]=function(root){
  csvWorkbench(root,{title:"Convert CSV to TSV (tab-separated)", outputLabel:"TSV output", downloadName:"converted.tsv", downloadType:"text/tab-separated-values;charset=utf-8",
    transform:function(rows){
      if(!rows.length) throw new Error("Paste or open a CSV first.");
      var out=rows.map(function(r){ return r.map(function(c){ return String(c==null?"":c).replace(/\t/g," ").replace(/\n/g," "); }); });
      return {text:dEmitCsv(out,"\t","none"), stats:kvStats([[rows.length,"Rows"]]), msg:"Tabs and newlines inside cells are replaced with spaces — TSV has no quoting."};
    }});
};

BUILDERS["tsv-to-csv"]=function(root){
  csvWorkbench(root,{title:"Convert TSV to CSV", delim:false, fixedDelim:"\t", sample:"name\tteam\tscore\nAda Lovelace\tEngineering\t98\nGrace Hopper\tEngineering\t95\nAlan Turing\tResearch\t99", outputLabel:"CSV output", downloadName:"converted.csv",
    transform:function(rows){
      if(!rows.length) throw new Error("Paste or open a TSV first.");
      return {text:dEmitCsv(rows,",","minimal"), stats:kvStats([[rows.length,"Rows"],[rows[0]?rows[0].length:0,"Columns"]])};
    }});
};

BUILDERS["csv-duplicates"]=function(root){
  csvWorkbench(root,{title:"Find duplicate rows in a CSV", outputLabel:"Duplicate report", downloadName:"duplicates-report.txt", downloadType:"text/plain;charset=utf-8",
    controls:function(c,ctx,r,api){
      ctrlSelect(c,"Compare",[["row","Whole rows"],["col","A single column"]],"mode",ctx,r,"row");
      api.addColumnSelect("Column (for single-column mode)","col",{defIndex:0});
    },
    transform:function(rows, api){
      if(rows.length<2) throw new Error("Need a header row plus at least one data row.");
      var headers=rows[0], body=rows.slice(1);
      var byCol=api.ctx.options.mode==="col";
      var ci=+(api.ctx.options.col||0);
      var groups={};
      body.forEach(function(r,i){ var key=byCol? String(r[ci]==null?"":r[ci]) : r.join(" | "); if(!groups[key]) groups[key]=[]; groups[key].push(i+2); });
      var dups=Object.keys(groups).filter(function(k){ return groups[k].length>1; }).sort(function(a,b){ return groups[b].length-groups[a].length; });
      var lines=[];
      if(!dups.length) lines.push("No duplicates found — every "+(byCol? "value in “"+(headers[ci]||"column")+"”" : "row")+" is unique.");
      dups.slice(0,100).forEach(function(k){ lines.push("×"+groups[k].length+"  "+(byCol? k : k)+"   (rows "+groups[k].join(", ")+")"); });
      if(dups.length>100) lines.push("…and "+(dups.length-100)+" more duplicate groups.");
      var extraRows=dups.reduce(function(a,k){ return a+groups[k].length-1; },0);
      return {text:lines.join("\n"), stats:kvStats([[body.length,"Data rows"],[dups.length,"Duplicate groups"],[extraRows,"Extra copies"]]), msg: dups.length? dups.length+" duplicate group(s) found." : "Clean — no duplicates.", msgKind: dups.length? "info":"ok"};
    }});
};

BUILDERS["csv-missing"]=function(root){
  csvWorkbench(root,{title:"Map missing values in a CSV", outputLabel:"Missing-value report", downloadName:"missing-report.txt", downloadType:"text/plain;charset=utf-8",
    controls:function(c,ctx,r){ ctrlCheck(c,"Also treat NA, null, N/A and - as missing","loose",ctx,r,true); },
    transform:function(rows, api){
      if(rows.length<2) throw new Error("Need a header row plus data rows.");
      var headers=rows[0], body=rows.slice(1), loose=api.ctx.options.loose;
      var lines=["Per column:"];
      var totalMiss=0;
      headers.forEach(function(h,ci){
        var miss=body.filter(function(r){ return dIsMissing(r[ci], loose); }).length; totalMiss+=miss;
        lines.push("  "+(h||("Column "+(ci+1)))+": "+miss+" missing ("+Math.round(miss/body.length*100)+"%)");
      });
      var rowsWith=body.map(function(r,i){ var n=r.filter(function(c){ return dIsMissing(c, loose); }).length; return {row:i+2, n:n}; }).filter(function(x){ return x.n>0; });
      lines.push("");
      lines.push("Rows with missing values: "+rowsWith.length+" of "+body.length);
      rowsWith.slice(0,50).forEach(function(x){ lines.push("  Row "+x.row+": "+x.n+" missing"); });
      if(rowsWith.length>50) lines.push("  …and "+(rowsWith.length-50)+" more rows.");
      return {text:lines.join("\n"), stats:kvStats([[totalMiss,"Missing cells"],[rowsWith.length,"Rows affected"],[body.length,"Data rows"]])};
    }});
};

BUILDERS["csv-split-column"]=function(root){
  csvWorkbench(root,{title:"Split one CSV column into many", outputLabel:"Result CSV", downloadName:"split.csv",
    controls:function(c,ctx,r,api){
      api.addColumnSelect("Column to split","col",{defIndex:0});
      ctrlText(c,"Split on (delimiter)","delim",ctx,r,",");
      ctrlCheck(c,"Trim each new cell","trim",ctx,r,true);
      ctrlCheck(c,"Keep the original column","keep",ctx,r,false);
    },
    transform:function(rows, api){
      if(rows.length<1) throw new Error("Paste or open a CSV first.");
      var ci=+(api.ctx.options.col||0), delim=api.ctx.options.delim!=null && api.ctx.options.delim!==""? api.ctx.options.delim : ",";
      var headers=rows[0], body=rows.slice(1);
      var splitBody=body.map(function(r){ var parts=String(r[ci]==null?"":r[ci]).split(delim); if(api.ctx.options.trim) parts=parts.map(function(x){ return x.trim(); }); return parts; });
      var n=splitBody.reduce(function(a,p){ return Math.max(a,p.length); },1);
      var base=headers[ci]||("column_"+(ci+1));
      var newHeaders=[]; for(var i=0;i<n;i++) newHeaders.push(base+"_"+(i+1));
      var outHeaders=[], outRows=[];
      headers.forEach(function(h,idx){ if(idx===ci){ if(api.ctx.options.keep) outHeaders.push(h); newHeaders.forEach(function(nh){ outHeaders.push(nh); }); } else outHeaders.push(h); });
      body.forEach(function(r,ri){ var row=[]; r.forEach(function(c,idx){ if(idx===ci){ if(api.ctx.options.keep) row.push(c); for(var j=0;j<n;j++) row.push(splitBody[ri][j]!=null? splitBody[ri][j] : ""); } else row.push(c); }); outRows.push(row); });
      return {text:dEmitCsv([outHeaders].concat(outRows), api.delim(), "minimal"), html:dTableHtml(outHeaders, outRows, 50), stats:kvStats([[n,"New columns"],[body.length,"Rows"]])};
    }});
};

BUILDERS["csv-merge-columns"]=function(root){
  csvWorkbench(root,{title:"Merge two CSV columns into one", outputLabel:"Result CSV", downloadName:"merged-columns.csv",
    controls:function(c,ctx,r,api){
      api.addColumnSelect("First column","colA",{defIndex:0});
      api.addColumnSelect("Second column","colB",{defIndex:1});
      ctrlText(c,"Separator between values","sep",ctx,r," ");
      ctrlText(c,"New column name","newName",ctx,r,"merged");
      ctrlCheck(c,"Skip empty parts (no double separators)","skipEmpty",ctx,r,true);
    },
    transform:function(rows, api){
      if(rows.length<1) throw new Error("Paste or open a CSV first.");
      var a=+(api.ctx.options.colA||0), b=+(api.ctx.options.colB||1), sep=api.ctx.options.sep!=null? api.ctx.options.sep : " ";
      var out=rows.map(function(r,i){
        if(i===0) return r.concat([api.ctx.options.newName||"merged"]);
        var parts=[r[a], r[b]].filter(function(v){ return !api.ctx.options.skipEmpty || !dIsMissing(v); }).map(function(v){ return String(v==null?"":v); });
        return r.concat([parts.join(sep)]);
      });
      return {text:dEmitCsv(out, api.delim(), "minimal"), html:dTableHtml(out[0], out.slice(1), 50), stats:kvStats([[out.length-1,"Rows"],[out[0].length,"Columns"]])};
    }});
};

BUILDERS["csv-sort-filter"]=function(root){
  csvWorkbench(root,{title:"Sort & filter CSV rows", outputLabel:"Filtered CSV — table preview below", downloadName:"sorted-filtered.csv",
    controls:function(c,ctx,r,api){
      api.addColumnSelect("Sort by column","sortCol",{defIndex:0});
      ctrlSelect(c,"Direction",[["asc","Ascending"],["desc","Descending"]],"dir",ctx,r,"asc");
      ctrlCheck(c,"Sort numerically when possible","numeric",ctx,r,true);
      ctrlText(c,"Filter — keep rows containing","filter",ctx,r,"");
      api.addColumnSelect("Filter in column (or all)","filterCol",{allowNone:true});
    },
    transform:function(rows, api){
      if(rows.length<1) throw new Error("Paste or open a CSV first.");
      var headers=rows[0], body=rows.slice(1);
      var q=(api.ctx.options.filter||"").toLowerCase(), fc=api.ctx.options.filterCol;
      var filtered=body.filter(function(r){
        if(!q) return true;
        if(fc===""||fc==null) return r.join(" ").toLowerCase().indexOf(q)>-1;
        return String(r[+fc]==null?"":r[+fc]).toLowerCase().indexOf(q)>-1;
      });
      var sc=+(api.ctx.options.sortCol||0), numeric=api.ctx.options.numeric, dir=api.ctx.options.dir==="desc"? -1:1;
      filtered=filtered.slice().sort(function(x,y){
        var a=x[sc]==null?"":x[sc], b=y[sc]==null?"":y[sc];
        var na=Number(String(a).replace(/,/g,"")), nb=Number(String(b).replace(/,/g,""));
        var cmp=(numeric && !isNaN(na) && !isNaN(nb) && a!=="" && b!=="")? na-nb : String(a).localeCompare(String(b), undefined, {numeric:true});
        return cmp*dir;
      });
      var out=[headers].concat(filtered);
      return {text:dEmitCsv(out, api.delim(), "minimal"), html:dTableHtml(headers, filtered, 100), stats:kvStats([[body.length,"Rows in"],[filtered.length,"Rows after filter"]])};
    }});
};

BUILDERS["csv-to-sql"]=function(root, preset){
  var createCb=null;
  var api=csvWorkbench(root,{title:"Convert CSV to SQL", outputLabel:"SQL", downloadName:"insert.sql", downloadType:"text/plain;charset=utf-8",
    controls:function(c,ctx,r){
      ctrlText(c,"Table name","table",ctx,r,"my_table");
      ctrlSelect(c,"Dialect",[["standard","Standard / PostgreSQL"],["mysql","MySQL"],["sqlite","SQLite"]],"dialect",ctx,r,"standard");
      createCb=ctrlCheck(c,"Include CREATE TABLE","create",ctx,r,true);
    },
    transform:function(rows, api){
      if(rows.length<2) throw new Error("Need a header row plus at least one data row.");
      var headers=rows[0], body=rows.slice(1);
      var types=headers.map(function(h,ci){
        var numeric=true, seen=false;
        body.forEach(function(r){ var v=r[ci]; if(dIsMissing(v)) return; seen=true; if(isNaN(Number(String(v).replace(/,/g,"")))) numeric=false; });
        return (seen && numeric)? "number" : "text";
      });
      var values=body.map(function(r){ return headers.map(function(_,ci){ var v=r[ci]; if(dIsMissing(v)) return null; return types[ci]==="number"? Number(String(v).replace(/,/g,"")) : v; }); });
      return {text:dSqlScript(headers, types, values, api.ctx.options.table||"my_table", api.ctx.options.dialect||"standard", api.ctx.options.create!==false), stats:kvStats([[body.length,"Rows"],[headers.length,"Columns"]])};
    }});
  /* Preset: {mode:"insert-only"} (sql-insert-generator alias) — omit the CREATE TABLE statement. */
  if(preset && preset.mode==="insert-only" && createCb){
    createCb.checked=false; api.ctx.options.create=false; api.run();
  }
};

BUILDERS["csv-chart"]=function(root){
  var COLORS=["#1f9bc4","#e7549a","#4d6fff","#5da32c","#e0a81c","#ff6b5e","#7c5cd6","#0e9594","#d97706","#5ec8f2"];
  csvWorkbench(root,{title:"Chart a CSV — bar, line or pie", outputLabel:"Chart data (aggregated)", download:false,
    controls:function(c,ctx,r,api){
      api.addColumnSelect("Label column","labelCol",{defIndex:0});
      api.addColumnSelect("Value column","valueCol",{defIndex:2});
      ctrlSelect(c,"Chart type",[["bar","Bar"],["line","Line"],["pie","Pie"]],"type",ctx,r,"bar");
      ctrlSelect(c,"If a label repeats",[["sum","Add values (sum)"],["avg","Average"],["count","Count rows"],["first","First value"]],"agg",ctx,r,"sum");
      ctrlNum(c,"Max items shown","max",ctx,r,12);
    },
    transform:function(rows, api){
      if(rows.length<2) throw new Error("Need a header row plus data rows.");
      var headers=rows[0], body=rows.slice(1);
      var li=+(api.ctx.options.labelCol||0), vi=+(api.ctx.options.valueCol||0), agg=api.ctx.options.agg||"sum";
      var order=[], sums={}, counts={};
      body.forEach(function(r){
        var label=String(r[li]==null||r[li]===""? "(blank)" : r[li]);
        var raw=r[vi], num=Number(String(raw==null?"":raw).replace(/,/g,""));
        if(order.indexOf(label)===-1){ order.push(label); sums[label]=0; counts[label]=0; }
        counts[label]++;
        if(agg==="count") sums[label]=counts[label];
        else if(agg==="first"){ if(counts[label]===1) sums[label]=isNaN(num)?0:num; }
        else sums[label]+=isNaN(num)?0:num;
        if(agg==="avg") sums[label]=sums[label];
      });
      if(agg==="avg") order.forEach(function(k){ sums[k]=counts[k]? sums[k]/counts[k] : 0; });
      var maxItems=Math.max(2, Math.min(50, api.ctx.options.max||12));
      var items=order.map(function(k){ return {label:k, value:sums[k]}; });
      var sortedDesc=items.slice().sort(function(a,b){ return b.value-a.value; });
      var shown=sortedDesc.slice(0, maxItems);
      if(api.ctx.options.type!=="line") items=shown; else items=items.slice(0, maxItems*2);
      var maxVal=Math.max.apply(null, items.map(function(x){ return x.value; }).concat([0]));
      var minVal=Math.min.apply(null, items.map(function(x){ return x.value; }).concat([0]));
      var type=api.ctx.options.type||"bar", svg="";
      if(type==="bar"){
        var rowH=34, labelW=170, chartW=520, W=labelW+chartW+70, H=items.length*rowH+16;
        svg='<svg viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="Bar chart" style="max-width:760px;background:var(--surface2);border:1px solid var(--line);border-radius:12px">';
        items.forEach(function(it,i){
          var w=maxVal>0? Math.max(2, it.value/maxVal*chartW):2, y=8+i*rowH;
          svg+='<text x="'+(labelW-8)+'" y="'+(y+17)+'" text-anchor="end" font-size="12.5" fill="currentColor">'+esc(it.label.length>24? it.label.slice(0,23)+"…" : it.label)+'</text>';
          svg+='<rect x="'+labelW+'" y="'+y+'" width="'+w+'" height="22" rx="4" fill="'+COLORS[i%COLORS.length]+'"></rect>';
          svg+='<text x="'+(labelW+w+8)+'" y="'+(y+17)+'" font-size="12.5" font-weight="700" fill="currentColor">'+esc(dFmt(it.value))+'</text>';
        });
        svg+="</svg>";
      } else if(type==="line"){
        var W2=720, H2=300, padL=54, padB=44, padT=16, plotW=W2-padL-16, plotH=H2-padT-padB;
        var range=(maxVal-minVal)||1;
        function X(i){ return padL + (items.length<=1? plotW/2 : i*(plotW/(items.length-1))); }
        function Y(v){ return padT+plotH-((v-minVal)/range)*plotH; }
        svg='<svg viewBox="0 0 '+W2+' '+H2+'" width="100%" role="img" aria-label="Line chart" style="max-width:760px;background:var(--surface2);border:1px solid var(--line);border-radius:12px">';
        for(var g=0;g<=4;g++){ var gv=minVal+range*g/4, gy=Y(gv); svg+='<line x1="'+padL+'" y1="'+gy+'" x2="'+(W2-16)+'" y2="'+gy+'" stroke="var(--line2)" stroke-width="1"/><text x="'+(padL-8)+'" y="'+(gy+4)+'" text-anchor="end" font-size="11.5" fill="currentColor">'+esc(dFmt(gv))+'</text>'; }
        var pts=items.map(function(it,i){ return X(i)+","+Y(it.value); }).join(" ");
        svg+='<polyline points="'+pts+'" fill="none" stroke="#1f9bc4" stroke-width="2.5"/>';
        items.forEach(function(it,i){ svg+='<circle cx="'+X(i)+'" cy="'+Y(it.value)+'" r="4" fill="#1f9bc4"/><text x="'+X(i)+'" y="'+(H2-24)+'" text-anchor="middle" font-size="11" fill="currentColor">'+esc(it.label.length>10? it.label.slice(0,9)+"…" : it.label)+'</text><text x="'+X(i)+'" y="'+(Y(it.value)-10)+'" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">'+esc(dFmt(it.value))+'</text>'; });
        svg+="</svg>";
      } else {
        var total=items.reduce(function(a,x){ return a+Math.max(0,x.value); },0);
        var cx=170, cy=170, rad=140, start=-Math.PI/2, slices="";
        if(total>0) items.forEach(function(it,i){
          var frac=Math.max(0,it.value)/total, ang=frac*Math.PI*2, end=start+ang;
          var x1=cx+rad*Math.cos(start), y1=cy+rad*Math.sin(start), x2=cx+rad*Math.cos(end), y2=cy+rad*Math.sin(end);
          var large=ang>Math.PI?1:0;
          if(frac>=0.999) slices+='<circle cx="'+cx+'" cy="'+cy+'" r="'+rad+'" fill="'+COLORS[i%COLORS.length]+'"></circle>';
          else if(frac>0) slices+='<path d="M'+cx+','+cy+' L'+x1.toFixed(1)+','+y1.toFixed(1)+' A'+rad+','+rad+' 0 '+large+' 1 '+x2.toFixed(1)+','+y2.toFixed(1)+' Z" fill="'+COLORS[i%COLORS.length]+'"></path>';
          start=end;
        });
        var legend=items.map(function(it,i){ var pct=total>0? Math.round(Math.max(0,it.value)/total*1000)/10 : 0; return '<div style="display:flex;gap:8px;align-items:center;padding:3px 0"><span style="width:14px;height:14px;border-radius:4px;background:'+COLORS[i%COLORS.length]+';flex:none"></span><span style="flex:1">'+esc(it.label)+'</span><b>'+esc(dFmt(it.value))+' · '+pct+'%</b></div>'; }).join("");
        svg='<div style="display:flex;gap:20px;flex-wrap:wrap;align-items:center"><svg viewBox="0 0 340 340" width="300" role="img" aria-label="Pie chart" style="background:var(--surface2);border:1px solid var(--line);border-radius:12px;flex:none">'+slices+'</svg><div style="flex:1;min-width:220px">'+legend+'</div></div>';
      }
      var dlBtn='<div class="btn-row"><button type="button" class="btn" id="dlChartSvg">Download chart as SVG</button></div>';
      setTimeout(function(){ var b=document.getElementById("dlChartSvg"); if(b) b.addEventListener("click", function(){ var svgEl=b.closest("div").parentElement.querySelector("svg"); if(svgEl) downloadText(new XMLSerializer().serializeToString(svgEl), "csv-chart.svg", "image/svg+xml"); }); }, 30);
      return {text:items.map(function(it){ return it.label+": "+dFmt(it.value); }).join("\n"), html:svg+dlBtn, stats:kvStats([[items.length,"Items charted"],[dFmt(maxVal),"Largest value"],[headers[vi]||"value","Value column"]]), msg:"Aggregated by “"+(headers[li]||"label")+"” using "+agg+(api.ctx.options.type!=="line" && order.length>shown.length? " · showing top "+shown.length+" of "+order.length+" labels.":"")};
    }});
};

BUILDERS["mock-data-generator"]=function(root, preset){
  mockTool(root, null);
  /* Preset: {format:"csv"} (mock-csv alias) preselects CSV as the export format. */
  if(preset && (preset.format==="csv" || preset.format==="json")){
    var sels=root.querySelectorAll("select");
    for(var i=0;i<sels.length;i++){
      var opts=sels[i].querySelectorAll("option"), hasCsv=false, hasJson=false;
      for(var j=0;j<opts.length;j++){ if(opts[j].value==="csv") hasCsv=true; if(opts[j].value==="json") hasJson=true; }
      if(hasCsv && hasJson){
        sels[i].value=preset.format;
        var genBtn=root.querySelector(".btn.primary");
        if(genBtn) genBtn.click();
        break;
      }
    }
  }
};

BUILDERS["mock-csv"]=function(root){ mockTool(root, "csv"); };

BUILDERS["yaml-json"]=function(root){
  var p=panel("Convert between YAML and JSON");
  var dirSel=select([["y2j","YAML → JSON"],["j2y","JSON → YAML"]],"y2j");
  var input=area("Paste YAML or JSON…");
  input.value="name: Ada Lovelace\nrole: Engineer\nskills:\n  - math\n  - code\naddress:\n  city: London\n  postcode: N1\nactive: true\nscore: 98";
  p.appendChild(field("Direction", dirSel));
  p.appendChild(field("Input", input));
  p.appendChild(el("div","hint","Subset parser: block maps and lists, scalars, flow [a, b] and {a: 1} collections, comments. Anchors, multiline strings and multiple documents aren't supported."));
  var out=outBox(); p.appendChild(out);
  var m=msgBox(); p.appendChild(m);
  function run(){
    try{
      if(dirSel.value==="y2j"){
        var val=dParseYaml(input.value);
        out.textContent=JSON.stringify(val, null, 2);
        msg(m,"ok","Parsed YAML → JSON.");
      } else {
        var val2; try{ val2=JSON.parse(input.value); }catch(e){ throw new Error("Input isn't valid JSON: "+e.message); }
        out.textContent=dEmitYaml(val2, 0);
        msg(m,"ok","Converted JSON → YAML.");
      }
    }catch(e){ out.textContent=""; msg(m,"err","Conversion failed: "+(e.message||String(e))); }
  }
  var row=btnRow();
  row.appendChild(btn("Convert", true, run));
  row.appendChild(btn("Swap direction", false, function(){ dirSel.value=dirSel.value==="y2j"? "j2y":"y2j"; if(out.textContent){ input.value=out.textContent; } run(); }));
  row.appendChild(btn("Copy result", false, function(){ if(out.textContent) copyText(out.textContent); }));
  row.appendChild(btn("Download", false, function(){ if(out.textContent) downloadText(out.textContent, dirSel.value==="y2j"? "converted.json":"converted.yaml", "text/plain;charset=utf-8"); }));
  p.appendChild(row); root.appendChild(p);
  dirSel.addEventListener("change", run);
  input.addEventListener("input", run);
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; if(/^\s*[[{]/.test(t)) dirSel.value="j2y"; run(); toast("Loaded “"+f.name+"”"); }); };
  run();
};

BUILDERS["statistics-calculator"]=function(root){
  numTool(root,{title:"Statistics for a list of numbers",
    transform:function(nums){
      var s=dStatsCalc(nums);
      var geo=null, harm=null;
      if(s.min>0){ geo=Math.exp(nums.reduce(function(a,x){ return a+Math.log(x); },0)/s.n); harm=s.n/nums.reduce(function(a,x){ return a+1/x; },0); }
      var lines=[
        "Count:            "+s.n,
        "Sum:              "+dFmt(s.sum),
        "Mean (average):   "+dFmt(s.mean),
        "Median:           "+dFmt(s.median),
        "Mode:             "+(s.modes.length? s.modes.map(dFmt).join(", ") : "none — no value repeats"),
        "Minimum:          "+dFmt(s.min),
        "Maximum:          "+dFmt(s.max),
        "Range:            "+dFmt(s.range),
        "Q1 (25th %ile):   "+dFmt(s.q1),
        "Q3 (75th %ile):   "+dFmt(s.q3),
        "IQR:              "+dFmt(s.q3-s.q1),
        "Variance (pop.):  "+dFmt(s.varPop),
        "Variance (sample):"+(isNaN(s.varSample)? " — (needs 2+ values)" : " "+dFmt(s.varSample)),
        "Std dev (pop.):   "+dFmt(Math.sqrt(s.varPop)),
        "Std dev (sample): "+(isNaN(s.varSample)? "—" : dFmt(Math.sqrt(s.varSample)))
      ];
      if(geo!=null){ lines.push("Geometric mean:   "+dFmt(geo)); lines.push("Harmonic mean:    "+dFmt(harm)); }
      lines.push("");
      lines.push("Sorted: "+s.sorted.map(dFmt).join(", "));
      return {text:lines.join("\n"), stats:kvStats([[dFmt(s.mean),"Mean"],[dFmt(s.median),"Median"],[s.n,"Count"],[dFmt(s.sum),"Sum"]])};
    }});
};

BUILDERS["standard-deviation"]=function(root){
  numTool(root,{title:"Standard deviation — with the working shown",
    transform:function(nums){
      var s=dStatsCalc(nums);
      var sdPop=Math.sqrt(s.varPop), sdSample=isNaN(s.varSample)? NaN : Math.sqrt(s.varSample);
      var lines=["Step 1 — mean: "+dFmt(s.sum)+" ÷ "+s.n+" = "+dFmt(s.mean), "", "Step 2 — deviations:", "value      deviation    squared"];
      nums.slice(0,100).forEach(function(x){ var d=x-s.mean; lines.push(String(dFmt(x)).padEnd(11)+String(dFmt(d)).padEnd(13)+dFmt(d*d)); });
      if(nums.length>100) lines.push("… ("+(nums.length-100)+" more values not shown)");
      lines.push("", "Step 3 — sum of squared deviations: "+dFmt(s.ss));
      lines.push("Step 4 — variance:  population "+dFmt(s.ss)+" ÷ "+s.n+" = "+dFmt(s.varPop)+(isNaN(s.varSample)? "" : "  ·  sample "+dFmt(s.ss)+" ÷ "+(s.n-1)+" = "+dFmt(s.varSample)));
      lines.push("Step 5 — standard deviation:  population σ = "+dFmt(sdPop)+(isNaN(sdSample)? "" : "  ·  sample s = "+dFmt(sdSample)));
      lines.push("", "Use population when your numbers are the whole group; use sample when they're a sample of a bigger group.");
      return {text:lines.join("\n"), stats:kvStats([[dFmt(sdPop),"σ · population"],[isNaN(sdSample)?"—":dFmt(sdSample),"s · sample"],[dFmt(s.varPop),"Variance (pop.)"],[dFmt(s.mean),"Mean"]])};
    }});
};

BUILDERS["percentile-calculator"]=function(root){
  numTool(root,{title:"Percentiles, quartiles & IQR",
    controls:function(c,ctx,r){ ctrlNum(c,"Percentile to calculate (0–100)","p",ctx,r,90); ctrlSelect(c,"Method",[["linear","Linear interpolation (Excel PERCENTILE.INC / numpy default)"],["nearest","Nearest rank"]],"method",ctx,r,"linear"); },
    transform:function(nums, ctx){
      var s=dStatsCalc(nums);
      var p=Math.max(0, Math.min(100, ctx.options.p||90));
      var val=ctx.options.method==="nearest"? dNearestRank(s.sorted, p) : dPercentile(s.sorted, p);
      var lines=["Requested: P"+p+" = "+dFmt(val)+"  ("+(ctx.options.method==="nearest"?"nearest-rank":"linear interpolation")+")", "", "Reference percentiles (linear interpolation):"];
      [0,10,25,50,75,90,95,99,100].forEach(function(pp){ lines.push("  P"+String(pp).padEnd(4)+" "+dFmt(dPercentile(s.sorted, pp))); });
      lines.push("", "Quartiles:  Q1 "+dFmt(s.q1)+"  ·  Q2 (median) "+dFmt(s.median)+"  ·  Q3 "+dFmt(s.q3));
      lines.push("IQR: "+dFmt(s.q3-s.q1)+" — values below "+dFmt(s.q1-1.5*(s.q3-s.q1))+" or above "+dFmt(s.q3+1.5*(s.q3-s.q1))+" count as outliers by the 1.5×IQR rule.");
      return {text:lines.join("\n"), stats:kvStats([[dFmt(val),"P"+p],[dFmt(s.q1),"Q1"],[dFmt(s.median),"Median"],[dFmt(s.q3),"Q3"],[dFmt(s.q3-s.q1),"IQR"]])};
    }});
};
