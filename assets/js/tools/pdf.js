/* PanKit — PDF tools — 58 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


BUILDERS["pdf-merge"]=function(root){
  var p=pdfPanel(root,"Merge PDFs");
  var fi=fileInput("application/pdf,.pdf", true);
  p.appendChild(field("Choose 2 or more PDFs — order below is merge order", fi));
  var list=el("div","file-list"); p.appendChild(list);
  var m=msgBox(); p.appendChild(m);
  var files=[];
  function renderList(){
    list.innerHTML="";
    files.forEach(function(f,i){
      var row=el("div","fl","<span>"+(i+1)+". <b>"+esc(f.name)+"</b> · "+fmtBytes(f.size)+"</span>");
      var up=btn("↑", false, function(){ if(i>0){ var t=files[i-1]; files[i-1]=files[i]; files[i]=t; renderList(); } }); up.classList.add("sm");
      var rm=el("button","","Remove"); rm.type="button"; rm.addEventListener("click", function(){ files.splice(i,1); renderList(); });
      row.appendChild(up); row.appendChild(rm); list.appendChild(row);
    });
  }
  fi.addEventListener("change", function(){ Array.prototype.forEach.call(fi.files, function(f){ files.push(f); }); fi.value=""; renderList(); });
  window.__acceptDropped=function(f){ files.push(f); renderList(); toast("Added “"+f.name+"”"); };
  var row=btnRow();
  row.appendChild(btn("Merge & download", true, async function(){
    if(!libGuard("PDFLib","pdf-lib")) return;
    if(files.length<2){ msg(m,"err","Add at least two PDFs to merge."); return; }
    try{
      msg(m,"info","Merging "+files.length+" PDFs…");
      var out=await PDFLib.PDFDocument.create();
      for(var i=0;i<files.length;i++){
        var src=await PDFLib.PDFDocument.load(await readBuf(files[i]), {ignoreEncryption:true});
        var pages=await out.copyPages(src, src.getPageIndices());
        pages.forEach(function(pg){ out.addPage(pg); });
      }
      var bytes=await out.save();
      download(new Blob([bytes],{type:"application/pdf"}), "merged.pdf");
      msg(m,"ok","Merged "+files.length+" files into "+out.getPageCount()+" pages — "+fmtBytes(bytes.length)+".");
    }catch(e){ msg(m,"err","Couldn’t merge: "+e.message); }
  }));
  p.appendChild(row);
};


BUILDERS["pdf-split"]=function(root){
  var p=pdfPanel(root,"Split a PDF");
  var fi=fileInput("application/pdf,.pdf");
  p.appendChild(field("Choose a PDF", fi));
  var info=el("div","kv"); info.hidden=true; p.appendChild(info);
  var mode=select([["range","Extract a page range → one PDF"],["each","Every page → separate PDFs (ZIP)"],["ranges","Multiple ranges → separate PDFs (ZIP)"]],"range");
  var ranges=textInput("e.g. 1-3, 5, 8-10", "1-3");
  p.appendChild(field("Mode", mode));
  var rf=field("Pages / ranges (for extract & multi-range modes)", ranges, "Pages are 1-based. Example: 1-3, 5, 8-10");
  p.appendChild(rf);
  var m=msgBox(); p.appendChild(m);
  var file=null, pageCount=0;
  async function handle(f){
    if(!libGuard("PDFLib","pdf-lib")) return;
    file=f;
    try{ var doc=await PDFLib.PDFDocument.load(await readBuf(f), {ignoreEncryption:true}); pageCount=doc.getPageCount();
      info.hidden=false; info.innerHTML='<div class="k"><b>'+pageCount+'</b><span>Pages</span></div><div class="k"><b>'+fmtBytes(f.size)+'</b><span>File size</span></div>';
      msg(m,"ok","Loaded “"+f.name+"” — "+pageCount+" pages.");
    }catch(e){ msg(m,"err","Couldn’t read that PDF: "+e.message); file=null; }
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
  function parseRanges(str, max){
    var out=[];
    str.split(",").forEach(function(part){
      part=part.trim(); if(!part) return;
      var mm=part.match(/^(\d+)\s*-\s*(\d+)$/);
      if(mm){ var a=+mm[1], b=+mm[2]; var arr=[]; for(var i=a;i<=b && i<=max;i++) if(i>=1) arr.push(i-1); if(arr.length) out.push(arr); }
      else if(/^\d+$/.test(part)){ var n=+part; if(n>=1 && n<=max) out.push([n-1]); }
    });
    return out;
  }
  var row=btnRow();
  row.appendChild(btn("Split & download", true, async function(){
    if(!file){ msg(m,"err","Choose a PDF first."); return; }
    if(!libGuard("PDFLib","pdf-lib")) return;
    try{
      var src=await PDFLib.PDFDocument.load(await readBuf(file), {ignoreEncryption:true});
      var base=file.name.replace(/\.pdf$/i,"");
      if(mode.value==="range"){
        var groups=parseRanges(ranges.value, pageCount);
        var idx=[]; groups.forEach(function(g){ idx=idx.concat(g); });
        if(!idx.length){ msg(m,"err","Enter a valid range, e.g. 1-3, 5."); return; }
        var out=await PDFLib.PDFDocument.create();
        var pages=await out.copyPages(src, idx); pages.forEach(function(pg){ out.addPage(pg); });
        var bytes=await out.save();
        download(new Blob([bytes],{type:"application/pdf"}), base+"-pages.pdf");
        msg(m,"ok","Extracted "+idx.length+" pages — "+fmtBytes(bytes.length)+".");
      } else {
        if(!libGuard("JSZip","JSZip")) return;
        var zip=new JSZip();
        if(mode.value==="each"){
          for(var i=0;i<pageCount;i++){
            var d=await PDFLib.PDFDocument.create(); var pg=await d.copyPages(src,[i]); d.addPage(pg[0]);
            zip.file(base+"-page-"+(i+1)+".pdf", await d.save());
          }
          var zb=await zip.generateAsync({type:"blob"});
          download(zb, base+"-split.zip"); msg(m,"ok","Split into "+pageCount+" PDFs, zipped — "+fmtBytes(zb.size)+".");
        } else {
          var gs=parseRanges(ranges.value, pageCount);
          if(!gs.length){ msg(m,"err","Enter ranges, e.g. 1-3, 5, 8-10."); return; }
          for(var j=0;j<gs.length;j++){
            var d2=await PDFLib.PDFDocument.create(); var pgs=await d2.copyPages(src, gs[j]); pgs.forEach(function(pg){ d2.addPage(pg); });
            zip.file(base+"-part-"+(j+1)+".pdf", await d2.save());
          }
          var zb2=await zip.generateAsync({type:"blob"});
          download(zb2, base+"-parts.zip"); msg(m,"ok","Created "+gs.length+" PDFs, zipped — "+fmtBytes(zb2.size)+".");
        }
      }
    }catch(e){ msg(m,"err","Split failed: "+e.message); }
  }));
  p.appendChild(row);
};


BUILDERS["pdf-compress"]=function(root){
  var p=pdfPanel(root,"Compress a PDF");
  var fi=fileInput("application/pdf,.pdf");
  p.appendChild(field("Choose a PDF", fi));
  var strip=el("input"); strip.type="checkbox"; strip.checked=true;
  var sl=el("label","ck"); sl.appendChild(strip); sl.appendChild(document.createTextNode(" Strip metadata (title, author, producer)"));
  p.appendChild(sl);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var m=msgBox(); p.appendChild(m);
  var file=null;
  fi.addEventListener("change", function(){ file=fi.files[0]||null; if(file) msg(m,"info","“"+file.name+"” ready — "+fmtBytes(file.size)+"."); });
  window.__acceptDropped=function(f){ file=f; msg(m,"info","“"+f.name+"” ready — "+fmtBytes(f.size)+"."); };
  var row=btnRow();
  row.appendChild(btn("Compress & download", true, async function(){
    if(!libGuard("PDFLib","pdf-lib")) return;
    if(!file){ msg(m,"err","Choose a PDF first."); return; }
    try{
      msg(m,"info","Rebuilding with compressed streams…");
      var src=await PDFLib.PDFDocument.load(await readBuf(file), {ignoreEncryption:true});
      var out=await PDFLib.PDFDocument.create();
      var pages=await out.copyPages(src, src.getPageIndices()); pages.forEach(function(pg){ out.addPage(pg); });
      if(strip.checked){ out.setTitle(""); out.setAuthor(""); out.setProducer("PanKit"); out.setCreator("PanKit"); }
      var bytes=await out.save({useObjectStreams:true});
      stats.hidden=false;
      var saving=Math.round((1-bytes.length/file.size)*100);
      stats.innerHTML='<div class="k"><b>'+fmtBytes(file.size)+'</b><span>Before</span></div><div class="k"><b>'+fmtBytes(bytes.length)+'</b><span>After</span></div><div class="k"><b>'+(saving>0?"−"+saving+"%":"±0%")+'</b><span>Saving</span></div>';
      download(new Blob([bytes],{type:"application/pdf"}), file.name.replace(/\.pdf$/i,"")+"-compressed.pdf");
      msg(m,"ok", saving>0 ? "Compressed and downloaded." : "Downloaded. This PDF was already tightly packed, so stream compression found little to save — image-heavy PDFs shrink most in the full Phase 7 engine.");
    }catch(e){ msg(m,"err","Couldn’t compress: "+e.message); }
  }));
  p.appendChild(row);
};


BUILDERS["pdf-editor"]=function(root){
  var p=pdfPanel(root,"Edit a PDF");
  var fi=fileInput("application/pdf,.pdf");
  p.appendChild(field("Choose a PDF", fi));
  var info=el("div","kv"); info.hidden=true; p.appendChild(info);
  var grid=el("div","grid2"); var l=el("div"), r=el("div");
  var pageSel=select([["1","Page 1"]],"1");
  var txt=textInput("Text to add", "Hello from PanKit");
  var xIn=numInput(50), yIn=numInput(50), sizeIn=numInput(18);
  l.appendChild(field("Add text to page", pageSel));
  l.appendChild(field("Text", txt));
  r.appendChild(field("X — points from left", xIn));
  r.appendChild(field("Y — points from top", yIn));
  r.appendChild(field("Font size", sizeIn));
  grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var m=msgBox(); p.appendChild(m);
  var doc=null, fileName="edited.pdf";
  function refreshPages(){
    if(!doc) return;
    var n=doc.getPageCount();
    pageSel.innerHTML="";
    for(var i=1;i<=n;i++){ var o=document.createElement("option"); o.value=i; o.textContent="Page "+i; pageSel.appendChild(o); }
    info.hidden=false;
    info.innerHTML='<div class="k"><b>'+n+'</b><span>Pages</span></div>';
  }
  async function handle(f){
    if(!libGuard("PDFLib","pdf-lib")) return;
    try{ doc=await PDFLib.PDFDocument.load(await readBuf(f), {ignoreEncryption:true}); fileName=f.name; refreshPages(); msg(m,"ok","Loaded “"+f.name+"”. Make edits, then download."); }
    catch(e){ msg(m,"err","Couldn’t read that PDF: "+e.message); doc=null; }
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
  var row=btnRow();
  row.appendChild(btn("Add text", true, async function(){
    if(!doc){ msg(m,"err","Choose a PDF first."); return; }
    try{
      var font=await doc.embedFont(PDFLib.StandardFonts.Helvetica);
      var page=doc.getPage(parseInt(pageSel.value,10)-1);
      var H=page.getHeight();
      page.drawText(txt.value||" ", {x:Math.max(0,+xIn.value||0), y:Math.max(0, H-(+yIn.value||0)-(+sizeIn.value||18)), size:Math.max(6,+sizeIn.value||18), font:font, color:PDFLib.rgb(0.08,0.07,0.05)});
      msg(m,"ok","Text added to page "+pageSel.value+". Add more, or download.");
    }catch(e){ msg(m,"err","Couldn’t add text: "+e.message); }
  }));
  row.appendChild(btn("Rotate page 90°", false, function(){
    if(!doc){ msg(m,"err","Choose a PDF first."); return; }
    var page=doc.getPage(parseInt(pageSel.value,10)-1);
    page.setRotation(PDFLib.degrees((page.getRotation().angle+90)%360));
    msg(m,"ok","Page "+pageSel.value+" rotated.");
  }));
  row.appendChild(btn("Remove page", false, function(){
    if(!doc){ msg(m,"err","Choose a PDF first."); return; }
    if(doc.getPageCount()<=1){ msg(m,"err","A PDF needs at least one page."); return; }
    doc.removePage(parseInt(pageSel.value,10)-1); refreshPages();
    msg(m,"ok","Page removed. "+doc.getPageCount()+" pages remain.");
  }));
  row.appendChild(btn("Download edited PDF", true, async function(){
    if(!doc){ msg(m,"err","Choose a PDF first."); return; }
    var bytes=await doc.save();
    download(new Blob([bytes],{type:"application/pdf"}), fileName.replace(/\.pdf$/i,"")+"-edited.pdf");
    msg(m,"ok","Downloaded — "+fmtBytes(bytes.length)+".");
  }));
  p.appendChild(row);
};

BUILDERS["pdf-to-text"]=function(root, preset){
  var wantHtml=!!(preset && preset.format==="html");
  var p=panel("Extract text from a PDF");
  var fi=fileInput("application/pdf,.pdf"); p.appendChild(field("Choose a PDF",fi));
  p.appendChild(el("div","hint","Works best on PDFs with a real text layer. Scanned-image PDFs and PDFs with subset-encoded fonts may extract partially — that's a limit of in-browser extraction without a server, and we'll tell you if we find no text."));
  var fmtSel=select([["text","Plain text (.txt)"],["html","HTML — each page becomes a section"]], wantHtml? "html":"text");
  p.appendChild(field("Output format", fmtSel));
  var out=outBox(); out.style.marginTop="12px"; p.appendChild(out);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var m=msgBox(); p.appendChild(m);
  var lastPages=null, lastBase="pdf-text", lastSize=0;
  function plainText(pages){ return pages.join("\n\n").replace(/[ \t]{2,}/g," ").trim(); }
  function buildHtml(pages){
    var bodyHtml=[];
    pages.forEach(function(t, i){
      bodyHtml.push("<section>");
      bodyHtml.push("<h2>Page "+(i+1)+"</h2>");
      var paras=t.split(/\n\s*\n/), blocks=paras.length>1? paras : [t];
      blocks.forEach(function(block){
        var lines=block.split("\n").filter(function(l){ return l.trim(); });
        if(!lines.length) return;
        bodyHtml.push("<p>"+lines.map(function(l){ return esc(l.trim()); }).join("<br>\n")+"</p>");
      });
      bodyHtml.push("</section>");
    });
    var title=p7Safe(lastBase);
    return "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>"+esc(title)+"</title>\n</head>\n<body>\n<h1>"+esc(title)+"</h1>\n"+bodyHtml.join("\n")+"\n</body>\n</html>";
  }
  function renderOut(){
    if(!lastPages) return;
    var text=plainText(lastPages);
    if(text.length<20){ out.textContent=""; return; }
    out.textContent=fmtSel.value==="html"? buildHtml(lastPages) : text;
    stats.hidden=false;
    stats.innerHTML=kvStats([[lastPages.length,"Pages"],[out.textContent.length,"Characters extracted"],[fmtBytes(lastSize),"PDF size"]]);
  }
  fmtSel.addEventListener("change", renderOut);
  var row=btnRow(); row.appendChild(btn("Copy extracted text",false,function(){ if(out.textContent) copyText(out.textContent); })); row.appendChild(btn("Download result",false,function(){
    if(!out.textContent) return;
    if(fmtSel.value==="html") downloadText(out.textContent, lastBase+".html", "text/html;charset=utf-8");
    else downloadText(out.textContent, "pdf-text.txt");
  })); p.appendChild(row); root.appendChild(p);
  async function handle(file){
    try{
      msg(m,"info","Reading “"+file.name+"”…");
      var buf=await file.arrayBuffer();
      var res=await p7TextPages(buf); /* pdf.js — reads the real text layer, never raw bytes */
      lastPages=res.pages; lastBase=p7Base(file.name); lastSize=file.size;
      var text=plainText(res.pages);
      if(text.length<20){ lastPages=null; out.textContent=""; stats.hidden=true; msg(m,"err","No readable text layer found in this PDF. It may be a scanned image or use encoded fonts — try another PDF tool for page work instead."); }
      else { renderOut(); msg(m,"ok","Extracted "+text.length+" characters from “"+file.name+"”."); }
    }catch(e){ msg(m,"err","Could not read that PDF: "+e.message); }
  }
  fi.addEventListener("change",function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
};

BUILDERS["text-to-pdf"]=function(root){ makeTextPdf(root,false); };

BUILDERS["markdown-to-pdf"]=function(root){ makeTextPdf(root,true); };

BUILDERS["html-to-pdf"]=function(root){
  var p=panel("HTML → PDF");
  var input=area("Paste HTML…"); input.value="<h1>Quarterly report</h1>\n<p>Revenue grew <b>12%</b> this quarter, driven by the new onboarding flow.</p>\n<h2>Highlights</h2>\n<ul><li>Launched the Developer suite</li><li>220 tools now live</li><li>No uploads, ever</li></ul>\n<p>Full details at <a href='https://example.com'>example.com</a>.</p>";
  p.appendChild(field("HTML", input));
  p.appendChild(el("div","hint","The PDF keeps the document's structure — headings, paragraphs, lists and links become clean PDF text via pdf-lib. Pixel-perfect CSS layout isn't reproduced; for that, print the preview from a browser."));
  p.appendChild(el("h3","","Rendered preview"));
  var frame=document.createElement("iframe"); frame.className="preview"; frame.style.width="100%"; frame.style.height="240px"; frame.style.border="1px solid var(--line)"; frame.style.borderRadius="12px"; frame.style.background="#fff"; frame.setAttribute("sandbox","");
  p.appendChild(frame);
  var m=msgBox();
  var row=btnRow();
  row.appendChild(btn("Create PDF & download", true, async function(){
    if(!libGuard("PDFLib","pdf-lib")) return;
    try{
      var md=htmlToMd(input.value);
      var doc=await PDFLib.PDFDocument.create(); var font=await doc.embedFont(PDFLib.StandardFonts.Helvetica); var bold=await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
      var W=612,H=792,M=54; var page=doc.addPage([W,H]); var y=H-M; var pageNo=1;
      function newPage(){ page.drawText("Page "+pageNo,{x:W/2-22,y:28,size:9,font:font,color:PDFLib.rgb(0.55,0.52,0.45)}); page=doc.addPage([W,H]); pageNo++; y=H-M; }
      function ensure(space){ if(y-space<M) newPage(); }
      function drawLine(txt,size,fnt,indent){ ensure(size+6); page.drawText(txt,{x:M+(indent||0),y:y-size,size:size,font:fnt,color:PDFLib.rgb(0.1,0.09,0.07)}); y-=(size+7); }
      md.split("\n").forEach(function(line){
        var hm=line.match(/^(#{1,6})\s+(.*)$/);
        if(hm){ var lvl=hm[1].length; y-=4; wrapLines(hm[2].replace(/[*_`]/g,""), lvl===1?52:62).forEach(function(wl){ drawLine(wl, lvl===1?18:lvl===2?15:13, bold, 0); }); y-=2; return; }
        if(/^\s*[-*+]\s+/.test(line)){ wrapLines(line.replace(/^\s*[-*+]\s+/,""),84).forEach(function(wl,i){ drawLine((i===0?"•  ":"   ")+wl,11,font,12); }); return; }
        var clean=line.replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1").replace(/`([^`]+)`/g,"$1").replace(/\[([^\]]+)\]\(([^)]+)\)/g,"$1 — $2");
        if(!clean.trim()){ y-=7; ensure(10); return; }
        wrapLines(clean,92).forEach(function(wl){ drawLine(wl,11,font,0); });
      });
      page.drawText("Page "+pageNo,{x:W/2-22,y:28,size:9,font:font,color:PDFLib.rgb(0.55,0.52,0.45)});
      var bytes=await doc.save(); download(new Blob([bytes],{type:"application/pdf"}), "html-document.pdf");
      msg(m,"ok","Created "+pageNo+"-page PDF — "+fmtBytes(bytes.length)+".");
    }catch(e){ msg(m,"err","PDF failed: "+e.message); }
  }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function preview(){ frame.srcdoc=input.value; }
  input.addEventListener("input", preview); preview();
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; preview(); toast("Loaded “"+f.name+"”"); }); };
};

/* ---------- page surgery ---------- */
BUILDERS["pdf-extract"]=function(root){
  var ranges;
  p7Pdf(root,{ title:"Extract pages into a new PDF",
    controls:function(c){ ranges=textInput("e.g. 1-3, 5, 8", "1-3"); c.appendChild(field("Pages to extract (in this order)", ranges, "Pages are 1-based. The new PDF keeps exactly these pages, in the order listed.")); },
    runLabel:"Extract & download",
    run:async function(S,R){
      var idx=p7Ranges(ranges.value, S.docs[0].getPageCount());
      if(!idx.length){ msg(R.m,"err","Enter at least one valid page, e.g. 1-3, 5."); return; }
      var out=await p7CopyOut(await p7Fresh(S), idx);
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-extract.pdf", R.m, "Extracted "+idx.length+" page(s)");
    }});
};

BUILDERS["pdf-delete-pages"]=function(root){
  var ranges, invert;
  p7Pdf(root,{ title:"Delete pages from a PDF",
    controls:function(c){
      ranges=textInput("e.g. 2, 4-6", "");
      c.appendChild(field("Pages to delete", ranges));
      invert=p7Check(c, "Invert — keep only the listed pages, delete the rest", false);
    },
    runLabel:"Delete & download",
    run:async function(S,R){
      var n=S.docs[0].getPageCount(), listed=p7Ranges(ranges.value, n);
      if(!listed.length){ msg(R.m,"err","List at least one page to delete."); return; }
      var keep=[];
      for(var i=0;i<n;i++){ var isListed=listed.indexOf(i)>-1; if(invert.checked? isListed : !isListed) keep.push(i); }
      if(!keep.length){ msg(R.m,"err","That would delete every page — a PDF needs at least one."); return; }
      var out=await p7CopyOut(await p7Fresh(S), keep);
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-trimmed.pdf", R.m, "Kept "+keep.length+" of "+n+" pages");
    }});
};

BUILDERS["pdf-rotate"]=function(root){
  var angle, scope, ranges;
  p7Pdf(root,{ title:"Rotate PDF pages",
    controls:function(c){
      var g=el("div","grid2"), l=el("div"), r=el("div");
      angle=select([["90","90° clockwise"],["180","180°"],["270","90° counter-clockwise"]],"90");
      scope=select([["all","All pages"],["odd","Odd pages"],["even","Even pages"],["custom","Pages I list →"]],"all");
      ranges=textInput("e.g. 1, 3-4", "");
      l.appendChild(field("Rotate by", angle)); l.appendChild(field("Which pages", scope));
      r.appendChild(field("Custom pages (for “Pages I list”)", ranges));
      g.appendChild(l); g.appendChild(r); c.appendChild(g);
    },
    runLabel:"Rotate & download",
    run:async function(S,R){
      var doc=await p7Fresh(S), n=doc.getPageCount(), targets=[];
      if(scope.value==="all") for(var i=0;i<n;i++) targets.push(i);
      else if(scope.value==="odd") for(var j=0;j<n;j+=2) targets.push(j);
      else if(scope.value==="even") for(var k=1;k<n;k+=2) targets.push(k);
      else targets=p7Ranges(ranges.value, n);
      if(!targets.length){ msg(R.m,"err","No pages selected to rotate."); return; }
      var add=parseInt(angle.value,10);
      targets.forEach(function(i){ var pg=doc.getPage(i); pg.setRotation(PDFLib.degrees((pg.getRotation().angle+add)%360)); });
      await p7SaveDoc(doc, p7Base(S.files[0].name)+"-rotated.pdf", R.m, "Rotated "+targets.length+" page(s) by "+add+"°");
    }});
};

BUILDERS["pdf-reverse"]=function(root){
  p7Pdf(root,{ title:"Reverse the page order", hint:"The last page becomes the first. Useful for PDFs scanned back-to-front.",
    runLabel:"Reverse & download",
    run:async function(S,R){
      var n=S.docs[0].getPageCount(), idx=[];
      for(var i=n-1;i>=0;i--) idx.push(i);
      var out=await p7CopyOut(await p7Fresh(S), idx);
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-reversed.pdf", R.m, "Reversed "+n+" pages");
    }});
};

BUILDERS["pdf-duplicate"]=function(root){
  var mode, count, pageSel;
  p7Pdf(root,{ title:"Duplicate PDF pages",
    controls:function(c){
      var g=el("div","grid2"), l=el("div"), r=el("div");
      mode=select([["each","Repeat every page in place (1,1,2,2,3,3…)"],["append","Append a full copy of the document"],["page","Append copies of one page"]],"each");
      count=numInput(2);
      pageSel=select([["1","Page 1"]],"1");
      l.appendChild(field("Mode", mode)); l.appendChild(field("Copies / repeats", count));
      r.appendChild(field("Page (for “one page” mode)", pageSel));
      g.appendChild(l); g.appendChild(r); c.appendChild(g);
    },
    onLoad:function(S,R){ p7PageSelect(pageSel, S.docs[0].getPageCount(), 1); },
    runLabel:"Duplicate & download",
    run:async function(S,R){
      var n=S.docs[0].getPageCount(), times=Math.max(1, Math.min(50, parseInt(count.value,10)||1)), idx=[], i, j;
      if(mode.value==="each"){ for(i=0;i<n;i++) for(j=0;j<times;j++) idx.push(i); }
      else if(mode.value==="append"){ for(j=0;j<=times;j++) for(i=0;i<n;i++) idx.push(i); }
      else { for(i=0;i<n;i++) idx.push(i); var pg=parseInt(pageSel.value,10)-1; for(j=0;j<times;j++) idx.push(pg); }
      if(idx.length>2000){ msg(R.m,"err","That would make "+idx.length+" pages — try fewer copies."); return; }
      var out=await p7CopyOut(await p7Fresh(S), idx);
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-duplicated.pdf", R.m, "Built a "+idx.length+"-page PDF");
    }});
};

BUILDERS["pdf-extract-odd-even"]=function(root){
  var which;
  p7Pdf(root,{ title:"Extract odd or even pages", hint:"Made for single-sided scanners: scan the fronts, flip the stack, scan the backs — then use Interleave PDFs to weave them together.",
    controls:function(c){ which=select([["odd","Odd pages (1, 3, 5…)"],["even","Even pages (2, 4, 6…)"]],"odd"); c.appendChild(field("Extract", which)); },
    runLabel:"Extract & download",
    run:async function(S,R){
      var n=S.docs[0].getPageCount(), idx=[];
      for(var i=0;i<n;i++) if((i%2===0)===(which.value==="odd")) idx.push(i);
      var out=await p7CopyOut(await p7Fresh(S), idx);
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-"+which.value+".pdf", R.m, "Extracted "+idx.length+" "+which.value+" pages");
    }});
};

BUILDERS["pdf-reorder"]=function(root){
  var listEl, order=[];
  var R=p7Pdf(root,{ title:"Reorder PDF pages", hint:"Use the arrows to arrange the pages, then download.",
    controls:function(c){ listEl=el("div","file-list"); c.appendChild(listEl); },
    onLoad:function(S){ order=S.docs[0].getPageIndices(); render(); },
    runLabel:"Save new order",
    run:async function(S,R){
      var out=await p7CopyOut(await p7Fresh(S), order);
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-reordered.pdf", R.m, "Saved "+order.length+" pages in the new order");
    }});
  function render(){
    listEl.innerHTML="";
    order.forEach(function(pg, i){
      var doc=R.S.docs[0]; if(!doc) return;
      var sz=doc.getPage(pg).getSize();
      var row=el("div","fl","<span>"+(i+1)+". <b>Page "+(pg+1)+"</b> · "+Math.round(sz.width)+" × "+Math.round(sz.height)+" pt</span>");
      var up=btn("↑", false, function(){ if(i>0){ var t=order[i-1]; order[i-1]=order[i]; order[i]=t; render(); } }); up.classList.add("sm");
      var dn=btn("↓", false, function(){ if(i<order.length-1){ var t=order[i+1]; order[i+1]=order[i]; order[i]=t; render(); } }); dn.classList.add("sm");
      row.appendChild(up); row.appendChild(dn); listEl.appendChild(row);
    });
  }
};

BUILDERS["pdf-studio"]=function(root, preset){
  var action=(preset && typeof preset.action==="string")? preset.action : null;
  if(["organize","extract","delete","rotate","reverse","duplicate","odd-even"].indexOf(action)===-1) action=null;
  /* p7Pdf never invokes cfg.controls, so the workbench UI is built directly
     on R.ctrl after the shell returns. */
  var listEl, thumbGrid, metaT, metaA, rangeIn, filterSel, viewSel, rotateBtn;
  var work=null, thumbsToken=0;
  var R=p7Pdf(root,{ title:"PDF Studio — the all-in-one workbench",
    hint:"Rearrange, rotate and delete pages, add a blank page, and set the document title and author — then download.",
    onLoad:async function(S,R){
      work=await p7Fresh(S);
      metaT.value=work.getTitle()||""; metaA.value=work.getAuthor()||"";
      if(action==="reverse") await applyReverse();
      else if(action==="duplicate") await applyDuplicate();
      else render();
      if(action==="extract"){ try{ rangeIn.focus(); }catch(e){} msg(R.m,"info","Enter the pages to extract, then press “Extract range”."); }
      else if(action==="delete"){ try{ rangeIn.focus(); }catch(e){} msg(R.m,"info","Enter the pages to delete, then press “Delete range”."); }
      else if(action==="rotate"){ try{ rotateBtn.focus(); }catch(e){} msg(R.m,"info","Bulk rotate is set to all pages — press “Rotate 90° (in scope)” to rotate them."); }
      else if(action==="odd-even"){ msg(R.m,"info","Bulk-action scope is set to odd pages — use “Rotate 90° (in scope)” or a range action."); }
    },
    runLabel:"Download finished PDF",
    run:async function(S,R){
      if(!work){ msg(R.m,"err","Choose a PDF first."); return; }
      if(metaT.value.trim()) work.setTitle(metaT.value.trim());
      if(metaA.value.trim()) work.setAuthor(metaA.value.trim());
      await p7SaveDoc(work, p7Base(S.files[0].name)+"-studio.pdf", R.m, "Downloaded your "+work.getPageCount()+"-page PDF");
      work=await p7Fresh(S); render();
    }});
  var g=el("div","grid2"), l=el("div"), r=el("div");
  metaT=textInput("Document title", ""); metaA=textInput("Author", "");
  l.appendChild(field("Title metadata", metaT)); r.appendChild(field("Author metadata", metaA));
  g.appendChild(l); g.appendChild(r); R.ctrl.appendChild(g);
  var g2=el("div","grid2"), l2=el("div"), r2=el("div");
  viewSel=select([["list","List view"],["thumbs","Thumbnail view"]],"list");
  filterSel=select([["all","All pages"],["odd","Odd pages only"],["even","Even pages only"]], action==="odd-even"? "odd" : "all");
  l2.appendChild(field("View", viewSel)); r2.appendChild(field("Bulk-action scope (odd / even)", filterSel));
  g2.appendChild(l2); g2.appendChild(r2); R.ctrl.appendChild(g2);
  viewSel.addEventListener("change", render);
  rangeIn=textInput("e.g. 1-3, 5", "");
  R.ctrl.appendChild(field("Page range — for the extract / delete / rotate-range buttons below", rangeIn, "Pages are 1-based. Leave empty to use the bulk-action scope instead."));
  listEl=el("div","file-list"); R.ctrl.appendChild(listEl);
  thumbGrid=el("div"); thumbGrid.style.cssText="display:none;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:6px";
  R.ctrl.appendChild(thumbGrid);
  var br=btnRow();
  br.appendChild(btn("Add blank page at end", false, function(){
    if(!work){ msg(R.m,"err","Choose a PDF first."); return; }
    var last=work.getPage(work.getPageCount()-1), sz=last.getSize();
    work.addPage([sz.width, sz.height]); render();
    msg(R.m,"ok","Blank page added — "+work.getPageCount()+" pages.");
  }));
  br.appendChild(btn("Extract range", false, async function(){ await applyRange("extract"); }));
  br.appendChild(btn("Delete range", false, async function(){ await applyRange("delete"); }));
  br.appendChild(btn("Rotate range 90°", false, async function(){ await applyRange("rotate"); }));
  rotateBtn=btn("Rotate 90° (in scope)", false, async function(){ await applyScopeRotate(); });
  br.appendChild(rotateBtn);
  br.appendChild(btn("Duplicate every page", false, async function(){ await applyDuplicate(); }));
  br.appendChild(btn("Reverse order", false, async function(){ await applyReverse(); }));
  R.ctrl.appendChild(br);
  function render(){
    if(!work) return;
    if(viewSel.value==="thumbs"){ listEl.style.display="none"; thumbGrid.style.display="grid"; renderThumbs(); return; }
    thumbGrid.style.display="none"; listEl.style.display="";
    listEl.innerHTML="";
    var pages=work.getPages();
    pages.forEach(function(pg, i){
      var sz=pg.getSize();
      var row=el("div","fl","<span>"+(i+1)+". <b>Page "+(i+1)+"</b> · "+Math.round(sz.width)+" × "+Math.round(sz.height)+" pt · "+pg.getRotation().angle+"°</span>");
      var up=btn("↑", false, async function(){ if(i>0){ await move(i, i-1); } }); up.classList.add("sm");
      var dn=btn("↓", false, async function(){ if(i<pages.length-1){ await move(i, i+1); } }); dn.classList.add("sm");
      var rot=btn("Rotate 90°", false, function(){ pg.setRotation(PDFLib.degrees((pg.getRotation().angle+90)%360)); render(); }); rot.classList.add("sm");
      var rm=document.createElement("button"); rm.type="button"; rm.textContent="Delete";
      rm.addEventListener("click", function(){ if(work.getPageCount()<=1){ msg(R.m,"err","A PDF needs at least one page."); return; } work.removePage(i); render(); });
      row.appendChild(up); row.appendChild(dn); row.appendChild(rot); row.appendChild(rm);
      listEl.appendChild(row);
    });
  }
  async function renderThumbs(){
    if(!work) return;
    var token=++thumbsToken;
    thumbGrid.innerHTML="";
    msg(R.m,"info","Rendering thumbnails…");
    try{
      var bytes=await work.save();
      var pdf=await p7JsDoc(bytes), n=pdf.numPages;
      for(var i=0;i<n;i++){
        if(token!==thumbsToken) return;
        var cv=await p7RenderPage(pdf, i+1, 0.35);
        if(token!==thumbsToken) return;
        (function(idx, dataUrl){
          var cell=el("div"); cell.style.cssText="border:1px solid var(--line);border-radius:12px;padding:8px;background:var(--surface2)";
          cell.innerHTML="<b style='font-size:13px'>Page "+(idx+1)+"</b>";
          var im=el("img","preview"); im.src=dataUrl; im.alt="Page "+(idx+1)+" thumbnail"; im.style.width="100%"; cell.appendChild(im);
          var br2=el("div"); br2.style.cssText="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px";
          function mini(label, fn){ var b=btn(label, false, fn); b.classList.add("sm"); b.style.padding="0 9px"; br2.appendChild(b); }
          mini("←", function(){ if(idx>0) move(idx, idx-1); });
          mini("→", function(){ if(idx<work.getPageCount()-1) move(idx, idx+1); });
          mini("Rotate", function(){ var pg=work.getPage(idx); pg.setRotation(PDFLib.degrees((pg.getRotation().angle+90)%360)); render(); });
          mini("Delete", function(){ if(work.getPageCount()<=1){ msg(R.m,"err","A PDF needs at least one page."); return; } work.removePage(idx); render(); });
          cell.appendChild(br2); thumbGrid.appendChild(cell);
        })(i, cv.toDataURL("image/png"));
      }
      if(token===thumbsToken) msg(R.m,"ok", n+" pages ready.");
    }catch(e){ if(token===thumbsToken) msg(R.m,"err",e.message); }
  }
  async function move(from, to){
    var order=work.getPageIndices(), t=order[from]; order[from]=order[to]; order[to]=t;
    var out=await p7CopyOut(work, order); work=out; render();
  }
  async function applyRange(kind){
    if(!work){ msg(R.m,"err","Choose a PDF first."); return; }
    var n=work.getPageCount(), idx=p7Ranges(rangeIn.value, n);
    if(!idx.length){ msg(R.m,"err","Enter a page range first, e.g. 1-3, 5."); return; }
    if(kind==="extract"){
      work=await p7CopyOut(work, idx);
      msg(R.m,"ok","Extracted "+idx.length+" page(s). Download the finished PDF when you're done.");
    } else if(kind==="delete"){
      var keep=[]; for(var i=0;i<n;i++) if(idx.indexOf(i)===-1) keep.push(i);
      if(!keep.length){ msg(R.m,"err","That would delete every page — a PDF needs at least one."); return; }
      work=await p7CopyOut(work, keep);
      msg(R.m,"ok","Deleted "+idx.length+" page(s) — "+keep.length+" remain.");
    } else {
      idx.forEach(function(i){ var pg=work.getPage(i); pg.setRotation(PDFLib.degrees((pg.getRotation().angle+90)%360)); });
      msg(R.m,"ok","Rotated "+idx.length+" page(s) by 90°.");
    }
    render();
  }
  async function applyScopeRotate(){
    if(!work){ msg(R.m,"err","Choose a PDF first."); return; }
    var n=work.getPageCount(), targets=[];
    for(var i=0;i<n;i++){
      if(filterSel.value==="all") targets.push(i);
      else if(filterSel.value==="odd" && i%2===0) targets.push(i);
      else if(filterSel.value==="even" && i%2===1) targets.push(i);
    }
    if(!targets.length){ msg(R.m,"err","No pages match that scope."); return; }
    targets.forEach(function(i){ var pg=work.getPage(i); pg.setRotation(PDFLib.degrees((pg.getRotation().angle+90)%360)); });
    render();
    msg(R.m,"ok","Rotated "+targets.length+" page(s) by 90° ("+filterSel.value+").");
  }
  async function applyDuplicate(){
    if(!work){ msg(R.m,"err","Choose a PDF first."); return; }
    var n=work.getPageCount(), idx=[], i;
    for(i=0;i<n;i++){ idx.push(i); idx.push(i); }
    if(idx.length>2000){ msg(R.m,"err","That would make "+idx.length+" pages — too many."); return; }
    work=await p7CopyOut(work, idx);
    render();
    msg(R.m,"ok","Duplicated every page in place — "+idx.length+" pages.");
  }
  async function applyReverse(){
    if(!work){ msg(R.m,"err","Choose a PDF first."); return; }
    var n=work.getPageCount(), idx=[];
    for(var i=n-1;i>=0;i--) idx.push(i);
    work=await p7CopyOut(work, idx);
    render();
    msg(R.m,"ok","Reversed the page order — "+n+" pages.");
  }
};

BUILDERS["pdf-organizer"]=function(root){
  var grid, state=[];
  var R=p7Pdf(root,{ title:"PDF Organizer — visual page arranging",
    hint:"Every page as a thumbnail. Move pages, rotate them or drop them, then build the organised PDF.",
    out:false,
    controls:function(c){
      grid=el("div"); grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:6px";
      c.appendChild(grid);
    },
    onLoad:async function(S,R){
      state=S.docs[0].getPageIndices().map(function(i){ return {idx:i, rot:0, del:false}; });
      grid.innerHTML=""; msg(R.m,"info","Rendering thumbnails…");
      try{
        var pdf=await p7JsDoc(S.bufs[0]);
        for(var i=0;i<state.length;i++){
          var cv=await p7RenderPage(pdf, state[i].idx+1, 0.35);
          state[i].thumb=cv.toDataURL("image/png");
        }
        msg(R.m,"ok",state.length+" pages ready to organise.");
      }catch(e){ msg(R.m,"err",e.message); }
      render();
    },
    runLabel:"Build organised PDF",
    run:async function(S,R){
      var keep=state.filter(function(s){ return !s.del; });
      if(!keep.length){ msg(R.m,"err","Every page is marked for removal — keep at least one."); return; }
      var src=await p7Fresh(S);
      var out=await p7CopyOut(src, keep.map(function(s){ return s.idx; }));
      keep.forEach(function(s, i){ if(s.rot){ var pg=out.getPage(i); pg.setRotation(PDFLib.degrees((pg.getRotation().angle+s.rot)%360)); } });
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-organised.pdf", R.m, "Built a "+keep.length+"-page PDF");
    }});
  function render(){
    grid.innerHTML="";
    state.forEach(function(s, i){
      var cell=el("div"); cell.style.cssText="border:1px solid var(--line);border-radius:12px;padding:8px;background:var(--surface2)"+(s.del?";opacity:.38":"");
      cell.innerHTML="<b style='font-size:13px'>Page "+(s.idx+1)+"</b>"+(s.rot?" <span style='font-size:12px;color:var(--ink2)'>· +"+s.rot+"°</span>":"");
      if(s.thumb){ var im=el("img","preview"); im.src=s.thumb; im.alt="Page "+(s.idx+1)+" thumbnail"; im.style.width="100%"; cell.appendChild(im); }
      var br=el("div"); br.style.cssText="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px";
      function mini(label, fn){ var b=btn(label, false, fn); b.classList.add("sm"); b.style.padding="0 9px"; br.appendChild(b); }
      mini("←", function(){ if(i>0){ var t=state[i-1]; state[i-1]=state[i]; state[i]=t; render(); } });
      mini("→", function(){ if(i<state.length-1){ var t=state[i+1]; state[i+1]=state[i]; state[i]=t; render(); } });
      mini("Rotate", function(){ s.rot=(s.rot+90)%360; render(); });
      mini(s.del?"Keep":"Drop", function(){ s.del=!s.del; render(); });
      cell.appendChild(br); grid.appendChild(cell);
    });
  }
};

BUILDERS["pdf-interleave"]=function(root){
  var p=panel("Interleave two PDFs");
  var fiA=fileInput("application/pdf,.pdf"), fiB=fileInput("application/pdf,.pdf");
  p.appendChild(field("PDF A — e.g. the front sides", fiA));
  p.appendChild(field("PDF B — e.g. the back sides", fiB));
  var revB=p7Check(p, "Reverse PDF B (back sides scanned in reverse order)", false);
  var m=msgBox(); p.appendChild(m);
  var fa=null, fb=null;
  fiA.addEventListener("change", function(){ fa=fiA.files[0]||null; if(fa) msg(m,"info","A: “"+fa.name+"” ready."); });
  fiB.addEventListener("change", function(){ fb=fiB.files[0]||null; if(fb) msg(m,"info","B: “"+fb.name+"” ready."); });
  window.__acceptDropped=function(f){ if(!fa){ fa=f; msg(m,"info","A: “"+f.name+"” ready — now choose B."); } else { fb=f; msg(m,"info","B: “"+f.name+"” ready."); } };
  var row=btnRow();
  row.appendChild(btn("Interleave & download", true, async function(){
    if(!libGuard("PDFLib","pdf-lib")) return;
    if(!fa || !fb){ msg(m,"err","Choose both PDFs first."); return; }
    try{
      var a=await PDFLib.PDFDocument.load(await readBuf(fa), {ignoreEncryption:true});
      var b=await PDFLib.PDFDocument.load(await readBuf(fb), {ignoreEncryption:true});
      var na=a.getPageCount(), nb=b.getPageCount(), out=await PDFLib.PDFDocument.create(), total=0;
      var bIdx=b.getPageIndices(); if(revB.checked) bIdx.reverse();
      for(var i=0;i<Math.max(na,nb);i++){
        if(i<na){ var pa=await out.copyPages(a,[i]); out.addPage(pa[0]); total++; }
        if(i<nb){ var pb=await out.copyPages(b,[bIdx[i]]); out.addPage(pb[0]); total++; }
      }
      await p7SaveDoc(out, "interleaved.pdf", m, "Wove "+na+" + "+nb+" pages into "+total);
    }catch(e){ msg(m,"err","Interleave failed: "+e.message); }
  }));
  p.appendChild(row); root.appendChild(p);
};

BUILDERS["pdf-delete-blank"]=function(root){
  p7Pdf(root,{ title:"Delete blank pages", noLib:false,
    hint:"A page counts as blank when it has no text and its rendered pixels are (nearly) all white. Vector-only artwork can look blank to this test — check the report before sharing.",
    runLabel:"Find & remove blank pages",
    run:async function(S,R){
      msg(R.m,"info","Scanning pages…");
      var pdf=await p7JsDoc(S.bufs[0]), blank=[], n=pdf.numPages;
      for(var i=1;i<=n;i++){
        msg(R.m,"info","Scanning page "+i+" of "+n+"…");
        var pg=await pdf.getPage(i), tc=await pg.getTextContent();
        var hasText=tc.items.some(function(it){ return it.str.trim().length>0; });
        if(hasText) continue;
        var cv=await p7RenderPage(pdf, i, 0.3), ctx=cv.getContext("2d");
        var d=ctx.getImageData(0,0,cv.width,cv.height).data, nonWhite=0, totalPx=cv.width*cv.height;
        for(var j=0;j<d.length;j+=16){ if(d[j]<235 || d[j+1]<235 || d[j+2]<235) nonWhite++; }
        if(nonWhite < totalPx/4*0.002) blank.push(i-1);
      }
      if(!blank.length){ msg(R.m,"ok","No blank pages found — nothing to remove."); uiSetText(R.out, "Scanned "+n+" pages: none were blank."); return; }
      if(blank.length===n){ msg(R.m,"err","Every page looks blank — refusing to delete them all."); return; }
      var keep=[]; for(var k=0;k<n;k++) if(blank.indexOf(k)===-1) keep.push(k);
      var out=await p7CopyOut(await p7Fresh(S), keep);
      uiSetText(R.out, "Removed blank page(s): "+blank.map(function(x){ return x+1; }).join(", ")+"\nKept "+keep.length+" of "+n+" pages.");
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-no-blanks.pdf", R.m, "Removed "+blank.length+" blank page(s)");
    }});
};


/* ================= PHASE 7: stamps, metadata, geometry ================= */
BUILDERS["pdf-watermark"]=function(root){
  var txt, sizeIn, opSel, colIn, styleSel;
  p7Pdf(root,{ title:"Watermark a PDF",
    controls:function(c){
      var g=el("div","grid2"), l=el("div"), r=el("div");
      txt=textInput("Watermark text", "DRAFT");
      sizeIn=numInput(54);
      styleSel=select([["diagonal","Diagonal across the page"],["center","Centred"],["tiled","Tiled — repeated over the page"]],"diagonal");
      opSel=select([["0.18","Light (18%)"],["0.3","Medium (30%)"],["0.45","Strong (45%)"],["0.65","Heavy (65%)"]],"0.18");
      colIn=textInput("#RRGGBB", "#C62828");
      l.appendChild(field("Text", txt)); l.appendChild(field("Style", styleSel)); l.appendChild(field("Colour (hex)", colIn));
      r.appendChild(field("Font size (pt)", sizeIn)); r.appendChild(field("Opacity", opSel));
      g.appendChild(l); g.appendChild(r); c.appendChild(g);
    },
    runLabel:"Watermark & download",
    run:async function(S,R){
      var text=p7Safe(txt.value.trim()||"DRAFT"), size=Math.max(10, parseInt(sizeIn.value,10)||54), op=parseFloat(opSel.value), col=p7HexColor(colIn.value, PDFLib.rgb(0.78,0.16,0.16));
      await p7Stamp(S, R, "-watermarked", function(pg, i, n, fonts){
        var sz=pg.getSize(), W=sz.width, H=sz.height, tw=fonts.bold.widthOfTextAtSize(text, size);
        if(styleSel.value==="center"){ pg.drawText(text, {x:(W-tw)/2, y:(H-size)/2, size:size, font:fonts.bold, color:col, opacity:op}); }
        else if(styleSel.value==="tiled"){
          var stepX=tw+70, stepY=size*3.2;
          for(var y=-size;y<H+size;y+=stepY) for(var x=-20;x<W+20;x+=stepX)
            pg.drawText(text, {x:x, y:y, size:size, font:fonts.bold, color:col, opacity:op, rotate:PDFLib.degrees(30)});
        }
        else pg.drawText(text, {x:(W-tw)/2, y:(H-size)/2, size:size, font:fonts.bold, color:col, opacity:op, rotate:PDFLib.degrees(38)});
      });
    }});
};

BUILDERS["pdf-page-numbers"]=function(root){
  var fmtSel, posSel, sizeIn, startIn, skipFirst;
  p7Pdf(root,{ title:"Add page numbers",
    controls:function(c){
      var g=el("div","grid2"), l=el("div"), r=el("div");
      fmtSel=select([["n","Just the number — 3"],["pageN","Page 3"],["ofN","Page 3 of 12"],["slash","3 / 12"],["dash","– 3 –"]],"ofN");
      posSel=select(P7_POS6, "bc");
      sizeIn=numInput(11); startIn=numInput(1);
      l.appendChild(field("Format", fmtSel)); l.appendChild(field("Position", posSel));
      r.appendChild(field("Font size (pt)", sizeIn)); r.appendChild(field("First page shows number", startIn));
      g.appendChild(l); g.appendChild(r); c.appendChild(g);
      skipFirst=p7Check(c, "Skip the first page (cover page)", false);
    },
    runLabel:"Number pages & download",
    run:async function(S,R){
      var size=Math.max(6, parseInt(sizeIn.value,10)||11), start=parseInt(startIn.value,10)||1;
      await p7Stamp(S, R, "-numbered", function(pg, i, n, fonts){
        if(skipFirst.checked && i===0) return;
        var num=start+i, label;
        if(fmtSel.value==="n") label=""+num;
        else if(fmtSel.value==="pageN") label="Page "+num;
        else if(fmtSel.value==="ofN") label="Page "+num+" of "+(start+n-1);
        else if(fmtSel.value==="slash") label=num+" / "+(start+n-1);
        else label="– "+num+" –";
        var sz=pg.getSize(), tw=fonts.reg.widthOfTextAtSize(label, size), pos=p7Pos(posSel.value, sz.width, sz.height, tw, size, 30);
        pg.drawText(label, {x:pos.x, y:pos.y, size:size, font:fonts.reg, color:PDFLib.rgb(0.25,0.23,0.19)});
      });
    }});
};

BUILDERS["pdf-header-footer"]=function(root){
  var headIn, footIn, headPos, footPos, sizeIn;
  p7Pdf(root,{ title:"Add a header & footer to every page",
    hint:"Placeholders: {page} = page number, {total} = page count, {date} = today. Leave a box empty to skip it.",
    controls:function(c){
      headIn=textInput("Header text", ""); footIn=textInput("Footer text", "Page {page} of {total}");
      var g=el("div","grid2"), l=el("div"), r=el("div");
      headPos=select([["l","Left"],["c","Centre"],["r","Right"]],"c");
      footPos=select([["l","Left"],["c","Centre"],["r","Right"]],"c");
      sizeIn=numInput(10);
      l.appendChild(field("Header text", headIn)); l.appendChild(field("Header alignment", headPos));
      r.appendChild(field("Footer text", footIn)); r.appendChild(field("Footer alignment", footPos));
      g.appendChild(l); g.appendChild(r); c.appendChild(g);
      c.appendChild(field("Font size (pt)", sizeIn));
    },
    runLabel:"Stamp & download",
    run:async function(S,R){
      var size=Math.max(6, parseInt(sizeIn.value,10)||10), today=new Date().toISOString().slice(0,10);
      function fill(t, i, n){ return p7Safe(t.replace(/\{page\}/g, i+1).replace(/\{total\}/g, n).replace(/\{date\}/g, today)); }
      function xFor(align, W, tw){ return align==="l"? 36 : align==="r"? W-36-tw : (W-tw)/2; }
      await p7Stamp(S, R, "-header-footer", function(pg, i, n, fonts){
        var sz=pg.getSize();
        if(headIn.value.trim()){ var ht=fill(headIn.value, i, n), tw=fonts.reg.widthOfTextAtSize(ht, size); pg.drawText(ht, {x:xFor(headPos.value, sz.width, tw), y:sz.height-30-size, size:size, font:fonts.reg, color:PDFLib.rgb(0.3,0.28,0.24)}); }
        if(footIn.value.trim()){ var ft=fill(footIn.value, i, n), tw2=fonts.reg.widthOfTextAtSize(ft, size); pg.drawText(ft, {x:xFor(footPos.value, sz.width, tw2), y:26, size:size, font:fonts.reg, color:PDFLib.rgb(0.3,0.28,0.24)}); }
      });
    }});
};

BUILDERS["pdf-add-date"]=function(root){
  var dateIn, fmtSel, posSel, sizeIn, scopeSel;
  p7Pdf(root,{ title:"Stamp a date on a PDF",
    controls:function(c){
      dateIn=document.createElement("input"); dateIn.type="date"; dateIn.className="ti"; dateIn.value=new Date().toISOString().slice(0,10);
      var g=el("div","grid2"), l=el("div"), r=el("div");
      fmtSel=select([["iso","2026-12-05 (ISO)"],["uk","05/12/2026 (day/month/year)"],["us","12/05/2026 (month/day/year)"],["long","5 December 2026"]],"uk");
      posSel=select(P7_POS6, "tr");
      sizeIn=numInput(12);
      scopeSel=select([["all","Every page"],["first","First page only"],["last","Last page only"]],"all");
      l.appendChild(field("Date", dateIn)); l.appendChild(field("Format", fmtSel)); l.appendChild(field("Position", posSel));
      r.appendChild(field("Font size (pt)", sizeIn)); r.appendChild(field("Pages", scopeSel));
      g.appendChild(l); g.appendChild(r); c.appendChild(g);
    },
    runLabel:"Stamp date & download",
    run:async function(S,R){
      var d=dateIn.value? new Date(dateIn.value+"T12:00:00") : new Date();
      var MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
      var dd=String(d.getDate()).padStart(2,"0"), mm=String(d.getMonth()+1).padStart(2,"0"), yy=d.getFullYear(), label;
      if(fmtSel.value==="iso") label=yy+"-"+mm+"-"+dd;
      else if(fmtSel.value==="uk") label=dd+"/"+mm+"/"+yy;
      else if(fmtSel.value==="us") label=mm+"/"+dd+"/"+yy;
      else label=d.getDate()+" "+MONTHS[d.getMonth()]+" "+yy;
      var size=Math.max(6, parseInt(sizeIn.value,10)||12);
      await p7Stamp(S, R, "-dated", function(pg, i, n, fonts){
        if(scopeSel.value==="first" && i!==0) return;
        if(scopeSel.value==="last" && i!==n-1) return;
        var sz=pg.getSize(), tw=fonts.bold.widthOfTextAtSize(label, size), pos=p7Pos(posSel.value, sz.width, sz.height, tw, size, 30);
        pg.drawText(label, {x:pos.x, y:pos.y, size:size, font:fonts.bold, color:PDFLib.rgb(0.15,0.14,0.12)});
      });
    }});
};

BUILDERS["pdf-bates"]=function(root){
  var preIn, sufIn, startIn, digIn, posSel, sizeIn;
  p7Pdf(root,{ title:"Bates numbering",
    hint:"The sequential stamp used on legal exhibits: a prefix, a zero-padded running number and an optional suffix, advancing one per page.",
    controls:function(c){
      var g=el("div","grid2"), l=el("div"), r=el("div");
      preIn=textInput("Prefix", "EXH-"); sufIn=textInput("Suffix (optional)", "");
      startIn=numInput(1); digIn=numInput(6);
      posSel=select(P7_POS6, "br"); sizeIn=numInput(11);
      l.appendChild(field("Prefix", preIn)); l.appendChild(field("Suffix", sufIn)); l.appendChild(field("Position", posSel));
      r.appendChild(field("Start number", startIn)); r.appendChild(field("Digits (zero-padded)", digIn)); r.appendChild(field("Font size (pt)", sizeIn));
      g.appendChild(l); g.appendChild(r); c.appendChild(g);
    },
    runLabel:"Apply Bates stamps",
    run:async function(S,R){
      var start=parseInt(startIn.value,10)||0, dig=Math.max(1, Math.min(12, parseInt(digIn.value,10)||6)), size=Math.max(6, parseInt(sizeIn.value,10)||11);
      await p7Stamp(S, R, "-bates", function(pg, i, n, fonts){
        var label=p7Safe(preIn.value)+String(start+i).padStart(dig,"0")+p7Safe(sufIn.value);
        var sz=pg.getSize(), tw=fonts.mono.widthOfTextAtSize(label, size), pos=p7Pos(posSel.value, sz.width, sz.height, tw, size, 28);
        pg.drawText(label, {x:pos.x, y:pos.y, size:size, font:fonts.mono, color:PDFLib.rgb(0.1,0.1,0.1)});
      });
    }});
};

BUILDERS["pdf-stamp"]=function(root, preset){
  var stampType=(preset && typeof preset.stamp==="string")? preset.stamp : null;
  if(["watermark","pagenumbers","headerfooter","date","bates"].indexOf(stampType)===-1) stampType=null;
  /* p7Pdf never invokes cfg.controls, so the stamp controls are built
     directly on R.ctrl after the shell returns. */
  var typeSel, txt, sizeIn, opSel, colIn, styleSel;
  var fmtSel, posSel, pnSize, startIn, skipFirst;
  var headIn, footIn, headPos, footPos, hfSize;
  var dateIn, dFmtSel, dPosSel, dSize, scopeSel;
  var preIn, sufIn, bStart, digIn, bPosSel, bSize;
  var groups={};
  var R=p7Pdf(root,{ title:"Stamp a PDF",
    hint:"One tool for every stamp: custom text, page numbers, headers & footers, dates and Bates numbers. Pick a stamp type, tune it, and download.",
    runLabel:"Stamp & download",
    run:async function(S,R){
      var t=typeSel.value;
      if(t==="watermark"){
        var text=p7Safe(txt.value.trim()||"DRAFT"), size=Math.max(10, parseInt(sizeIn.value,10)||54), op=parseFloat(opSel.value), col=p7HexColor(colIn.value, PDFLib.rgb(0.78,0.16,0.16));
        await p7Stamp(S, R, "-watermarked", function(pg, i, n, fonts){
          var sz=pg.getSize(), W=sz.width, H=sz.height, tw=fonts.bold.widthOfTextAtSize(text, size);
          if(styleSel.value==="center"){ pg.drawText(text, {x:(W-tw)/2, y:(H-size)/2, size:size, font:fonts.bold, color:col, opacity:op}); }
          else if(styleSel.value==="tiled"){
            var stepX=tw+70, stepY=size*3.2;
            for(var yy=-size;yy<H+size;yy+=stepY) for(var xx=-20;xx<W+20;xx+=stepX)
              pg.drawText(text, {x:xx, y:yy, size:size, font:fonts.bold, color:col, opacity:op, rotate:PDFLib.degrees(30)});
          }
          else pg.drawText(text, {x:(W-tw)/2, y:(H-size)/2, size:size, font:fonts.bold, color:col, opacity:op, rotate:PDFLib.degrees(38)});
        });
      } else if(t==="pagenumbers"){
        var size2=Math.max(6, parseInt(pnSize.value,10)||11), start=parseInt(startIn.value,10)||1;
        await p7Stamp(S, R, "-numbered", function(pg, i, n, fonts){
          if(skipFirst.checked && i===0) return;
          var num=start+i, label;
          if(fmtSel.value==="n") label=""+num;
          else if(fmtSel.value==="pageN") label="Page "+num;
          else if(fmtSel.value==="ofN") label="Page "+num+" of "+(start+n-1);
          else if(fmtSel.value==="slash") label=num+" / "+(start+n-1);
          else label="– "+num+" –";
          var sz=pg.getSize(), tw=fonts.reg.widthOfTextAtSize(label, size2), pos=p7Pos(posSel.value, sz.width, sz.height, tw, size2, 30);
          pg.drawText(label, {x:pos.x, y:pos.y, size:size2, font:fonts.reg, color:PDFLib.rgb(0.25,0.23,0.19)});
        });
      } else if(t==="headerfooter"){
        var size3=Math.max(6, parseInt(hfSize.value,10)||10), today=new Date().toISOString().slice(0,10);
        function fill(s, i, n){ return p7Safe(s.replace(/\{page\}/g, i+1).replace(/\{total\}/g, n).replace(/\{date\}/g, today)); }
        function xFor(align, W, tw){ return align==="l"? 36 : align==="r"? W-36-tw : (W-tw)/2; }
        await p7Stamp(S, R, "-header-footer", function(pg, i, n, fonts){
          var sz=pg.getSize();
          if(headIn.value.trim()){ var ht=fill(headIn.value, i, n), tw=fonts.reg.widthOfTextAtSize(ht, size3); pg.drawText(ht, {x:xFor(headPos.value, sz.width, tw), y:sz.height-30-size3, size:size3, font:fonts.reg, color:PDFLib.rgb(0.3,0.28,0.24)}); }
          if(footIn.value.trim()){ var ft=fill(footIn.value, i, n), tw2=fonts.reg.widthOfTextAtSize(ft, size3); pg.drawText(ft, {x:xFor(footPos.value, sz.width, tw2), y:26, size:size3, font:fonts.reg, color:PDFLib.rgb(0.3,0.28,0.24)}); }
        });
      } else if(t==="date"){
        var d=dateIn.value? new Date(dateIn.value+"T12:00:00") : new Date();
        var MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
        var dd=String(d.getDate()).padStart(2,"0"), mm=String(d.getMonth()+1).padStart(2,"0"), yy=d.getFullYear(), dlabel;
        if(dFmtSel.value==="iso") dlabel=yy+"-"+mm+"-"+dd;
        else if(dFmtSel.value==="uk") dlabel=dd+"/"+mm+"/"+yy;
        else if(dFmtSel.value==="us") dlabel=mm+"/"+dd+"/"+yy;
        else dlabel=d.getDate()+" "+MONTHS[d.getMonth()]+" "+yy;
        var size4=Math.max(6, parseInt(dSize.value,10)||12);
        await p7Stamp(S, R, "-dated", function(pg, i, n, fonts){
          if(scopeSel.value==="first" && i!==0) return;
          if(scopeSel.value==="last" && i!==n-1) return;
          var sz=pg.getSize(), tw=fonts.bold.widthOfTextAtSize(dlabel, size4), pos=p7Pos(dPosSel.value, sz.width, sz.height, tw, size4, 30);
          pg.drawText(dlabel, {x:pos.x, y:pos.y, size:size4, font:fonts.bold, color:PDFLib.rgb(0.15,0.14,0.12)});
        });
      } else {
        var bStartN=parseInt(bStart.value,10)||0, dig=Math.max(1, Math.min(12, parseInt(digIn.value,10)||6)), size5=Math.max(6, parseInt(bSize.value,10)||11);
        await p7Stamp(S, R, "-bates", function(pg, i, n, fonts){
          var blabel=p7Safe(preIn.value)+String(bStartN+i).padStart(dig,"0")+p7Safe(sufIn.value);
          var sz=pg.getSize(), tw=fonts.mono.widthOfTextAtSize(blabel, size5), pos=p7Pos(bPosSel.value, sz.width, sz.height, tw, size5, 28);
          pg.drawText(blabel, {x:pos.x, y:pos.y, size:size5, font:fonts.mono, color:PDFLib.rgb(0.1,0.1,0.1)});
        });
      }
    }});
  typeSel=select([["watermark","Custom text (watermark)"],["pagenumbers","Page numbers"],["headerfooter","Header + footer"],["date","Date stamp"],["bates","Bates numbers"]], stampType||"watermark");
  R.ctrl.appendChild(field("Stamp type", typeSel, "Header/footer placeholders: {page} = page number, {total} = page count, {date} = today."));
  function showType(){ var t=typeSel.value; Object.keys(groups).forEach(function(k){ groups[k].style.display=(k===t)?"":"none"; }); }
  typeSel.addEventListener("change", showType);
  var g, gg, a, b;
  g=el("div"); groups.watermark=g;
  gg=el("div","grid2"); a=el("div"); b=el("div");
  txt=textInput("Watermark text", "DRAFT");
  sizeIn=numInput(54);
  styleSel=select([["diagonal","Diagonal across the page"],["center","Centred"],["tiled","Tiled — repeated over the page"]],"diagonal");
  opSel=select([["0.18","Light (18%)"],["0.3","Medium (30%)"],["0.45","Strong (45%)"],["0.65","Heavy (65%)"]],"0.18");
  colIn=textInput("#RRGGBB", "#C62828");
  a.appendChild(field("Text", txt)); a.appendChild(field("Style", styleSel)); a.appendChild(field("Colour (hex)", colIn));
  b.appendChild(field("Font size (pt)", sizeIn)); b.appendChild(field("Opacity", opSel));
  gg.appendChild(a); gg.appendChild(b); g.appendChild(gg); R.ctrl.appendChild(g);
  g=el("div"); groups.pagenumbers=g;
  gg=el("div","grid2"); a=el("div"); b=el("div");
  fmtSel=select([["n","Just the number — 3"],["pageN","Page 3"],["ofN","Page 3 of 12"],["slash","3 / 12"],["dash","– 3 –"]],"ofN");
  posSel=select(P7_POS6, "bc");
  pnSize=numInput(11); startIn=numInput(1);
  a.appendChild(field("Format", fmtSel)); a.appendChild(field("Position", posSel));
  b.appendChild(field("Font size (pt)", pnSize)); b.appendChild(field("First page shows number", startIn));
  gg.appendChild(a); gg.appendChild(b); g.appendChild(gg);
  skipFirst=p7Check(g, "Skip the first page (cover page)", false);
  R.ctrl.appendChild(g);
  g=el("div"); groups.headerfooter=g;
  gg=el("div","grid2"); a=el("div"); b=el("div");
  headIn=textInput("Header text", ""); footIn=textInput("Footer text", "Page {page} of {total}");
  headPos=select([["l","Left"],["c","Centre"],["r","Right"]],"c");
  footPos=select([["l","Left"],["c","Centre"],["r","Right"]],"c");
  hfSize=numInput(10);
  a.appendChild(field("Header text", headIn)); a.appendChild(field("Header alignment", headPos));
  b.appendChild(field("Footer text", footIn)); b.appendChild(field("Footer alignment", footPos));
  gg.appendChild(a); gg.appendChild(b); g.appendChild(gg);
  g.appendChild(field("Font size (pt)", hfSize));
  R.ctrl.appendChild(g);
  g=el("div"); groups.date=g;
  gg=el("div","grid2"); a=el("div"); b=el("div");
  dateIn=document.createElement("input"); dateIn.type="date"; dateIn.className="ti"; dateIn.value=new Date().toISOString().slice(0,10);
  dFmtSel=select([["iso","2026-12-05 (ISO)"],["uk","05/12/2026 (day/month/year)"],["us","12/05/2026 (month/day/year)"],["long","5 December 2026"]],"uk");
  dPosSel=select(P7_POS6, "tr");
  dSize=numInput(12);
  scopeSel=select([["all","Every page"],["first","First page only"],["last","Last page only"]],"all");
  a.appendChild(field("Date", dateIn)); a.appendChild(field("Format", dFmtSel)); a.appendChild(field("Position", dPosSel));
  b.appendChild(field("Font size (pt)", dSize)); b.appendChild(field("Pages", scopeSel));
  gg.appendChild(a); gg.appendChild(b); g.appendChild(gg); R.ctrl.appendChild(g);
  g=el("div"); groups.bates=g;
  gg=el("div","grid2"); a=el("div"); b=el("div");
  preIn=textInput("Prefix", "EXH-"); sufIn=textInput("Suffix (optional)", "");
  bStart=numInput(1); digIn=numInput(6);
  bPosSel=select(P7_POS6, "br"); bSize=numInput(11);
  a.appendChild(field("Prefix", preIn)); a.appendChild(field("Suffix", sufIn)); a.appendChild(field("Position", bPosSel));
  b.appendChild(field("Start number", bStart)); b.appendChild(field("Digits (zero-padded)", digIn)); b.appendChild(field("Font size (pt)", bSize));
  gg.appendChild(a); gg.appendChild(b); g.appendChild(gg); R.ctrl.appendChild(g);
  showType();
};

BUILDERS["pdf-annotate"]=function(root){
  var pageSel, typeSel, txtIn, xIn, yIn, wIn, hIn, colIn;
  p7Pdf(root,{ title:"Annotate a PDF page",
    hint:"Positions are in points (72 pt = 1 inch), measured from the top-left of the page. Add one mark at a time — the tool reloads your file for each new mark, so download when you're done, then re-open the result to add more.",
    controls:function(c){
      var g=el("div","grid2"), l=el("div"), r=el("div");
      pageSel=select([["1","Page 1"]],"1");
      typeSel=select([["text","Text note"],["highlight","Highlight box (translucent)"],["box","Outline box"],["line","Horizontal line"]],"text");
      txtIn=textInput("Note text", "Reviewed ✓".replace(" ✓",""));
      colIn=textInput("#RRGGBB", "#FFD84D");
      xIn=numInput(50); yIn=numInput(50); wIn=numInput(220); hIn=numInput(26);
      l.appendChild(field("Page", pageSel)); l.appendChild(field("Mark type", typeSel)); l.appendChild(field("Text (for text notes)", txtIn)); l.appendChild(field("Colour (hex)", colIn));
      r.appendChild(field("X — points from left", xIn)); r.appendChild(field("Y — points from top", yIn)); r.appendChild(field("Width (pt)", wIn)); r.appendChild(field("Height (pt, box/highlight)", hIn));
      g.appendChild(l); g.appendChild(r); c.appendChild(g);
    },
    onLoad:function(S){ p7PageSelect(pageSel, S.docs[0].getPageCount(), 1); },
    runLabel:"Add mark & download",
    run:async function(S,R){
      var doc=await p7Fresh(S), pg=doc.getPage(parseInt(pageSel.value,10)-1), sz=pg.getSize(), H=sz.height;
      var x=Math.max(0, +xIn.value||0), yTop=Math.max(0, +yIn.value||0), w=Math.max(4, +wIn.value||100), h=Math.max(4, +hIn.value||20);
      var col=p7HexColor(colIn.value, PDFLib.rgb(1,0.85,0.3));
      if(typeSel.value==="text"){
        var font=await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
        pg.drawText(p7Safe(txtIn.value||"Note"), {x:x, y:H-yTop-14, size:13, font:font, color:PDFLib.rgb(0.1,0.1,0.1)});
      } else if(typeSel.value==="highlight"){
        pg.drawRectangle({x:x, y:H-yTop-h, width:w, height:h, color:col, opacity:0.38});
      } else if(typeSel.value==="box"){
        pg.drawRectangle({x:x, y:H-yTop-h, width:w, height:h, borderColor:col, borderWidth:2.2});
      } else {
        pg.drawLine({start:{x:x, y:H-yTop}, end:{x:x+w, y:H-yTop}, thickness:2.2, color:col});
      }
      await p7SaveDoc(doc, p7Base(S.files[0].name)+"-annotated.pdf", R.m, "Mark added to page "+pageSel.value);
    }});
};

BUILDERS["pdf-sign"]=function(root){
  var modeSel, nameIn, pageSel, posSel, widthIn, canvas, ctx, drawing=false, hasDrawn=false;
  var R=p7Pdf(root,{ title:"Sign a PDF",
    hint:"Draw with mouse or touch, or type your name. The signature is placed as an image — it looks like a signature but is not a cryptographic digital signature.",
    controls:function(c){
      modeSel=select([["draw","Draw my signature"],["type","Type my name"]],"draw");
      c.appendChild(field("How to sign", modeSel));
      canvas=el("canvas","preview"); canvas.width=460; canvas.height=170; canvas.style.cssText="width:100%;max-width:460px;background:#fff;cursor:crosshair;touch-action:none";
      c.appendChild(field("Draw here", canvas));
      var br=btnRow(); br.appendChild(btn("Clear drawing", false, function(){ ctx.clearRect(0,0,canvas.width,canvas.height); hasDrawn=false; })); c.appendChild(br);
      nameIn=textInput("Your name", ""); nameIn.value="Alex Morgan";
      c.appendChild(field("Name (for “Type my name”)", nameIn));
      var g=el("div","grid2"), l=el("div"), r=el("div");
      pageSel=select([["1","Page 1"]],"1"); posSel=select(P7_POS6, "br"); widthIn=numInput(180);
      l.appendChild(field("Page", pageSel)); l.appendChild(field("Position", posSel));
      r.appendChild(field("Signature width (pt)", widthIn));
      g.appendChild(l); g.appendChild(r); c.appendChild(g);
      ctx=canvas.getContext("2d"); ctx.lineWidth=2.6; ctx.lineCap="round"; ctx.strokeStyle="#14213d";
      function posOf(e){ var r=canvas.getBoundingClientRect(); var cx=(e.touches? e.touches[0].clientX : e.clientX), cy=(e.touches? e.touches[0].clientY : e.clientY); return {x:(cx-r.left)*canvas.width/r.width, y:(cy-r.top)*canvas.height/r.height}; }
      function start(e){ drawing=true; var pt=posOf(e); ctx.beginPath(); ctx.moveTo(pt.x, pt.y); e.preventDefault(); }
      function move(e){ if(!drawing) return; var pt=posOf(e); ctx.lineTo(pt.x, pt.y); ctx.stroke(); hasDrawn=true; e.preventDefault(); }
      function end(){ drawing=false; }
      canvas.addEventListener("mousedown", start); canvas.addEventListener("mousemove", move); window.addEventListener("mouseup", end);
      canvas.addEventListener("touchstart", start, {passive:false}); canvas.addEventListener("touchmove", move, {passive:false}); canvas.addEventListener("touchend", end);
    },
    onLoad:function(S){ p7PageSelect(pageSel, S.docs[0].getPageCount(), S.docs[0].getPageCount()); },
    runLabel:"Place signature & download",
    run:async function(S,R){
      var src;
      if(modeSel.value==="draw"){
        if(!hasDrawn){ msg(R.m,"err","Draw your signature first — or switch to “Type my name”."); return; }
        src=canvas;
      } else {
        if(!nameIn.value.trim()){ msg(R.m,"err","Type your name first."); return; }
        src=p6Canvas(640, 200); var x=src.getContext("2d");
        x.font="italic 84px 'Segoe Script','Brush Script MT',cursive"; x.fillStyle="#14213d"; x.textBaseline="middle";
        x.fillText(nameIn.value.trim(), 18, 104);
      }
      var blob=await new Promise(function(res){ src.toBlob(res, "image/png"); });
      var doc=await p7Fresh(S);
      var img=await doc.embedPng(await blob.arrayBuffer());
      var pg=doc.getPage(parseInt(pageSel.value,10)-1), sz=pg.getSize();
      var w=Math.max(40, Math.min(sz.width-40, +widthIn.value||180)), h=w*img.height/img.width;
      var pos=p7Pos(posSel.value, sz.width, sz.height, w, h, 42);
      pg.drawImage(img, {x:pos.x, y:posSel.value==="center"? pos.y : (posSel.value.charAt(0)==="t"? sz.height-42-h : pos.y), width:w, height:h});
      await p7SaveDoc(doc, p7Base(S.files[0].name)+"-signed.pdf", R.m, "Signature placed on page "+pageSel.value);
    }});
};

BUILDERS["pdf-inspector"]=function(root){
  p7Pdf(root,{ title:"Inspect a PDF", runLabel:"Re-inspect",
    onLoad:function(S,R){ report(S,R); },
    run:async function(S,R){ report(S,R); },
    infoCells:function(S){
      var raw=new TextDecoder("iso-8859-1").decode(S.bufs[0].slice(0, 1024));
      var vm=raw.match(/%PDF-(\d\.\d)/);
      return [[vm? "PDF "+vm[1] : "—","Format version"]];
    }});
  function report(S,R){
    var doc=S.docs[0]; if(!doc) return;
    var raw=new TextDecoder("iso-8859-1").decode(S.bufs[0]);
    var lines=["File: "+S.files[0].name+" ("+fmtBytes(S.files[0].size)+")", "Pages: "+doc.getPageCount(), "Encrypted / restricted: "+(/\/Encrypt\b/.test(raw)? "yes — an /Encrypt dictionary is present":"no"), ""];
    p7MetaLines(doc).forEach(function(pr){ lines.push(pr[0]+": "+pr[1]); });
    lines.push("");
    var pages=doc.getPages(), first=pages[0].getSize(), last=pages[pages.length-1].getSize();
    lines.push("First page: "+Math.round(first.width)+" × "+Math.round(first.height)+" pt");
    lines.push("Last page:  "+Math.round(last.width)+" × "+Math.round(last.height)+" pt");
    try{ var f=doc.getForm().getFields(); lines.push("Form fields: "+f.length); }catch(e){ lines.push("Form fields: —"); }
    R.out.textContent=lines.join("\n");
  }
};

BUILDERS["pdf-remove-metadata"]=function(root){
  p7Pdf(root,{ title:"Remove PDF metadata",
    hint:"Clears the title, author, subject, keywords, creator and producer fields. The page content is untouched.",
    onLoad:function(S,R){
      R.out.textContent="Current metadata:\n"+p7MetaLines(S.docs[0]).map(function(pr){ return "  "+pr[0]+": "+pr[1]; }).join("\n");
    },
    runLabel:"Strip metadata & download",
    run:async function(S,R){
      var doc=await p7Fresh(S);
      doc.setTitle(""); doc.setAuthor(""); doc.setSubject(""); doc.setKeywords([]); doc.setCreator(""); doc.setProducer("");
      var bytes=await p7SaveDoc(doc, p7Base(S.files[0].name)+"-clean.pdf", R.m, "Metadata stripped and downloaded");
      var check=await PDFLib.PDFDocument.load(bytes.slice(0), {ignoreEncryption:true});
      R.out.textContent="Metadata after stripping (read back from the downloaded file):\n"+p7MetaLines(check).map(function(pr){ return "  "+pr[0]+": "+pr[1]; }).join("\n");
    }});
};

BUILDERS["pdf-page-counter"]=function(root){
  p7Pdf(root,{ title:"Count pages in PDFs", multiple:true, fileLabel:"Choose one or more PDFs",
    onLoad:function(S,R){
      R.out.textContent=S.files.map(function(f, i){ return f.name+" — "+(S.docs[i]? S.docs[i].getPageCount()+" pages" : "unreadable"); }).join("\n");
    },
    runLabel:"Recount",
    run:async function(S,R){
      var total=0; S.docs.forEach(function(d){ if(d) total+=d.getPageCount(); });
      uiSetText(R.out, S.files.map(function(f, i){ return f.name+" — "+(S.docs[i]? S.docs[i].getPageCount()+" pages" : "unreadable"); }).join("\n")+"\n\nTotal: "+total+" pages across "+S.files.length+" file(s).");
      msg(R.m,"ok", total+" pages in total.");
    }});
};

BUILDERS["pdf-page-dimensions"]=function(root){
  p7Pdf(root,{ title:"PDF page dimensions", runLabel:"Measure again",
    onLoad:function(S,R){ report(S,R); },
    run:async function(S,R){ report(S,R); }});
  function nameFor(wmm, hmm){
    var sizes=[["A3",297,420],["A4",210,297],["A5",148,210],["A6",105,148],["Letter",216,279],["Legal",216,356],["Tabloid",279,432],["Executive",184,267]];
    for(var i=0;i<sizes.length;i++){ var s=sizes[i];
      if((Math.abs(wmm-s[1])<3 && Math.abs(hmm-s[2])<3)) return s[0];
      if((Math.abs(wmm-s[2])<3 && Math.abs(hmm-s[1])<3)) return s[0]+" landscape";
    }
    return "Custom";
  }
  function report(S,R){
    var lines=["Page | Points | Millimetres | Inches | Orientation | Nearest size"];
    S.docs[0].getPages().forEach(function(pg, i){
      var sz=pg.getSize(), wmm=sz.width*25.4/72, hmm=sz.height*25.4/72;
      lines.push((i+1)+" | "+Math.round(sz.width)+" × "+Math.round(sz.height)+" pt | "+Math.round(wmm)+" × "+Math.round(hmm)+" mm | "+(sz.width/72).toFixed(2)+" × "+(sz.height/72).toFixed(2)+" in | "+(sz.width>sz.height?"Landscape":"Portrait")+" | "+nameFor(wmm, hmm));
    });
    R.out.textContent=lines.join("\n");
  }
};

BUILDERS["pdf-size-analyzer"]=function(root){
  p7Pdf(root,{ title:"Analyse where a PDF's size goes",
    hint:"Each page is saved on its own to weigh it. Pages sharing images or fonts are counted in every page they appear on, so the per-page numbers add up to more than the file — the ranking is what matters.",
    runLabel:"Analyse page sizes",
    run:async function(S,R){
      var src=await p7Fresh(S), n=src.getPageCount(), rows=[];
      for(var i=0;i<n;i++){
        msg(R.m,"info","Weighing page "+(i+1)+" of "+n+"…");
        var single=await p7CopyOut(src, [i]); var b=await single.save();
        rows.push([i+1, b.length]);
      }
      rows.sort(function(a,b){ return b[1]-a[1]; });
      var lines=["Heaviest pages first (standalone size):"];
      rows.forEach(function(r){ lines.push("  Page "+r[0]+": "+fmtBytes(r[1])); });
      lines.push("", "Whole file: "+fmtBytes(S.files[0].size)+" · "+n+" pages · average "+fmtBytes(Math.round(S.files[0].size/n))+" per page.");
      R.out.textContent=lines.join("\n");
      msg(R.m,"ok","Page "+rows[0][0]+" is the heaviest at "+fmtBytes(rows[0][1])+" standalone.");
    }});
};

BUILDERS["pdf-structure"]=function(root, preset){
  var focus=(preset && typeof preset.focus==="string")? preset.focus : null;
  if(["version","dimensions"].indexOf(focus)===-1) focus=null;
  var target;
  var R=p7Pdf(root,{ title:"PDF structure", runLabel:"Re-scan",
    onLoad:function(S,R){ report(S,R); },
    run:async function(S,R){ report(S,R); },
    extra:[{label:"Re-stamp version & download", fn:async function(S,R){
      var doc=await p7Fresh(S), bytes=await doc.save(), v=target.value;
      bytes[5]=v.charCodeAt(0); bytes[6]=46; bytes[7]=v.charCodeAt(2);
      download(new Blob([bytes],{type:"application/pdf"}), p7Base(S.files[0].name)+"-pdf"+v+".pdf");
      msg(R.m,"ok","Downloaded with a PDF "+v+" header — "+fmtBytes(bytes.length)+".");
    }}]});
  /* Re-stamp target select, built directly on R.ctrl (p7Pdf never invokes cfg.controls). */
  target=select([["1.4","PDF 1.4 (Acrobat 5)"],["1.5","PDF 1.5 (Acrobat 6)"],["1.6","PDF 1.6 (Acrobat 7)"],["1.7","PDF 1.7 (Acrobat 8+)"],["2.0","PDF 2.0 (2017)"]],"1.4");
  R.ctrl.appendChild(field("Re-stamp the header version as (current version is in the report below)", target));
  function report(S,R){
    var doc=S.docs[0];
    var head=new TextDecoder("iso-8859-1").decode(S.bufs[0].slice(0, 1024));
    var vm=head.match(/%PDF-(\d\.\d)/);
    var lines=["File: "+S.files[0].name+" ("+fmtBytes(S.files[0].size)+")", "PDF version: "+(vm? "PDF "+vm[1] : "not found in the first bytes"), "File size: "+fmtBytes(S.files[0].size), "Pages: "+doc.getPageCount(), ""];
    lines.push("Per-page size & rotation:");
    doc.getPages().forEach(function(pg, i){ var sz=pg.getSize(); lines.push("  Page "+(i+1)+": "+Math.round(sz.width)+" × "+Math.round(sz.height)+" pt, rotated "+pg.getRotation().angle+"°"); });
    lines.push("");
    try{
      var fields=doc.getForm().getFields();
      lines.push("Form fields: "+fields.length);
      fields.slice(0, 40).forEach(function(f){ lines.push("  · "+f.getName()+" ("+(f.constructor&&f.constructor.name? f.constructor.name.replace(/^PDF/,"") : "field")+")"); });
    }catch(e){ lines.push("Form fields: could not be read"); }
    lines.push("");
    p7MetaLines(doc).forEach(function(pr){ lines.push(pr[0]+": "+pr[1]); });
    var raw=new TextDecoder("iso-8859-1").decode(S.bufs[0]);
    lines.push("", "Embedded file attachments present: "+(/\/EmbeddedFile/.test(raw)? "yes — open PDF Attachments to download them":"no"), "Encryption dictionary present: "+(/\/Encrypt\b/.test(raw)? "yes":"no"));
    R.out.textContent=lines.join("\n");
    if(focus){ try{ R.out.scrollIntoView({block:"nearest"}); }catch(e){} }
  }
};

BUILDERS["pdf-flatten"]=function(root){
  p7Pdf(root,{ title:"Flatten PDF form fields",
    hint:"Filled form values become part of the page itself, so they can't be edited or lost by a viewer that ignores forms.",
    runLabel:"Flatten & download",
    run:async function(S,R){
      var doc=await p7Fresh(S), count=0;
      try{ count=doc.getForm().getFields().length; }catch(e){}
      if(!count){ msg(R.m,"info","This PDF has no form fields — downloading a re-saved copy anyway."); }
      else { try{ doc.getForm().flatten(); }catch(e){ msg(R.m,"err","Flattening failed: "+e.message); return; } }
      await p7SaveDoc(doc, p7Base(S.files[0].name)+"-flattened.pdf", R.m, count? "Flattened "+count+" form field(s)" : "Re-saved copy downloaded");
    }});
};

BUILDERS["pdf-unlock"]=function(root){
  p7Pdf(root,{ title:"Unlock a PDF (remove restrictions)",
    hint:"Works on PDFs whose only lock is a permissions / owner password — the common “can't print or copy” case. The pages are copied into a fresh, unrestricted document. A PDF with a real open password can't be opened by any browser tool without that password.",
    onLoad:function(S,R){
      var raw=new TextDecoder("iso-8859-1").decode(S.bufs[0]);
      R.out.textContent=/\/Encrypt\b/.test(raw)? "This file carries an /Encrypt dictionary (restrictions present)." : "No /Encrypt dictionary found — this PDF doesn't appear to be restricted.";
    },
    runLabel:"Unlock & download",
    run:async function(S,R){
      var src=await p7Fresh(S);
      var out=await p7CopyOut(src, src.getPageIndices());
      out.setTitle(src.getTitle()||""); out.setAuthor(src.getAuthor()||"");
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-unlocked.pdf", R.m, "Unlocked copy downloaded — "+out.getPageCount()+" pages, no restrictions");
    }});
};

BUILDERS["pdf-version"]=function(root){
  var target;
  p7Pdf(root,{ title:"PDF version",
    hint:"Re-stamping rewrites the version in the file header. It doesn't remove features a newer version introduced, so an old reader may still struggle — but many “version too new” rejections are just the header check.",
    controls:function(c){
      target=select([["1.4","PDF 1.4 (Acrobat 5)"],["1.5","PDF 1.5 (Acrobat 6)"],["1.6","PDF 1.6 (Acrobat 7)"],["1.7","PDF 1.7 (Acrobat 8+)"],["2.0","PDF 2.0 (2017)"]],"1.4");
      c.appendChild(field("Re-stamp as", target));
    },
    onLoad:function(S,R){
      var head=new TextDecoder("iso-8859-1").decode(S.bufs[0].slice(0, 1024));
      var vm=head.match(/%PDF-(\d\.\d)/);
      R.out.textContent="Current header version: "+(vm? "PDF "+vm[1] : "not found in the first bytes");
    },
    runLabel:"Re-stamp & download",
    run:async function(S,R){
      var doc=await p7Fresh(S), bytes=await doc.save(), v=target.value;
      bytes[5]=v.charCodeAt(0); bytes[6]=46; bytes[7]=v.charCodeAt(2);
      download(new Blob([bytes],{type:"application/pdf"}), p7Base(S.files[0].name)+"-pdf"+v+".pdf");
      msg(R.m,"ok","Downloaded with a PDF "+v+" header — "+fmtBytes(bytes.length)+".");
    }});
};

/* ---------- page geometry ---------- */
BUILDERS["pdf-crop"]=function(root){
  var lIn, rIn, tIn, bIn, unitSel;
  p7Pdf(root,{ title:"Crop PDF pages (trim margins)",
    controls:function(c){
      unitSel=select([["pt","Points (72 = 1 inch)"],["mm","Millimetres"]],"mm");
      var g=el("div","grid2"), a=el("div"), b=el("div");
      lIn=numInput(10); rIn=numInput(10); tIn=numInput(10); bIn=numInput(10);
      a.appendChild(field("Trim from left", lIn)); a.appendChild(field("Trim from right", rIn));
      b.appendChild(field("Trim from top", tIn)); b.appendChild(field("Trim from bottom", bIn));
      g.appendChild(a); g.appendChild(b); c.appendChild(g);
      c.appendChild(field("Units", unitSel));
      var br=btnRow();
      [["No trim",0],["Slim — 5 mm",5],["Standard — 10 mm",10],["Wide — 20 mm",20]].forEach(function(pr){
        br.appendChild(btn(pr[0], false, function(){ unitSel.value="mm"; lIn.value=rIn.value=tIn.value=bIn.value=pr[1]; }));
      });
      c.appendChild(br);
    },
    runLabel:"Crop & download",
    run:async function(S,R){
      var f=unitSel.value==="mm"? 72/25.4 : 1;
      var L=(+lIn.value||0)*f, Rt=(+rIn.value||0)*f, T=(+tIn.value||0)*f, B=(+bIn.value||0)*f;
      var doc=await p7Fresh(S);
      doc.getPages().forEach(function(pg){
        var sz=pg.getSize(), w=sz.width-L-Rt, h=sz.height-T-B;
        if(w<20 || h<20) throw new Error("That trim leaves a page under 20 pt — reduce the trim.");
        pg.setMediaBox(L, B, w, h); pg.setCropBox(L, B, w, h);
      });
      await p7SaveDoc(doc, p7Base(S.files[0].name)+"-cropped.pdf", R.m, "Cropped all pages");
    }});
};

BUILDERS["pdf-resize"]=function(root){
  var targetSel, cwIn, chIn;
  var SIZES={"a4p":[595.28,841.89],"a4l":[841.89,595.28],"letterp":[612,792],"letterl":[792,612],"a5p":[419.53,595.28],"a5l":[595.28,419.53]};
  p7Pdf(root,{ title:"Resize PDF pages",
    hint:"Every page is re-drawn onto the new size, scaled to fit with white margins — content is never stretched or cut.",
    controls:function(c){
      targetSel=select([["a4p","A4 portrait"],["a4l","A4 landscape"],["letterp","US Letter portrait"],["letterl","US Letter landscape"],["a5p","A5 portrait"],["a5l","A5 landscape"],["custom","Custom (mm below)"]],"a4p");
      var g=el("div","grid2"), a=el("div"), b=el("div");
      cwIn=numInput(210); chIn=numInput(297);
      a.appendChild(field("Page size", targetSel)); b.appendChild(field("Custom width (mm)", cwIn)); b.appendChild(field("Custom height (mm)", chIn));
      g.appendChild(a); g.appendChild(b); c.appendChild(g);
    },
    runLabel:"Resize & download",
    run:async function(S,R){
      var dims=targetSel.value==="custom"? [(+cwIn.value||210)*72/25.4, (+chIn.value||297)*72/25.4] : SIZES[targetSel.value];
      var src=await p7Fresh(S), out=await PDFLib.PDFDocument.create();
      var pages=src.getPages();
      for(var i=0;i<pages.length;i++){
        var emb=await out.embedPage(pages[i]), sz=pages[i].getSize();
        var sc=Math.min(dims[0]/sz.width, dims[1]/sz.height), w=sz.width*sc, h=sz.height*sc;
        var pg=out.addPage(dims);
        pg.drawPage(emb, {x:(dims[0]-w)/2, y:(dims[1]-h)/2, width:w, height:h});
      }
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-resized.pdf", R.m, "Resized "+pages.length+" pages");
    }});
};

BUILDERS["pdf-margins"]=function(root){
  var mIn, unitSel;
  p7Pdf(root,{ title:"Add margins to a PDF",
    hint:"Every page grows by the margin on all four sides — room for binding, hole-punching or annotations. The original content keeps its exact size.",
    controls:function(c){
      var g=el("div","grid2"), a=el("div"), b=el("div");
      mIn=numInput(18); unitSel=select([["mm","Millimetres"],["pt","Points"],["in","Inches"]],"mm");
      a.appendChild(field("Margin on each side", mIn)); b.appendChild(field("Units", unitSel));
      g.appendChild(a); g.appendChild(b); c.appendChild(g);
    },
    runLabel:"Add margins & download",
    run:async function(S,R){
      var f=unitSel.value==="mm"? 72/25.4 : unitSel.value==="in"? 72 : 1, mg=(+mIn.value||0)*f;
      if(mg<=0){ msg(R.m,"err","Enter a margin bigger than zero."); return; }
      var src=await p7Fresh(S), out=await PDFLib.PDFDocument.create(), pages=src.getPages();
      for(var i=0;i<pages.length;i++){
        var emb=await out.embedPage(pages[i]), sz=pages[i].getSize();
        var pg=out.addPage([sz.width+mg*2, sz.height+mg*2]);
        pg.drawPage(emb, {x:mg, y:mg, width:sz.width, height:sz.height});
      }
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-margins.pdf", R.m, "Added margins to "+pages.length+" pages");
    }});
};

BUILDERS["pdf-page-size"]=function(root, preset){
  var mode=(preset && typeof preset.mode==="string")? preset.mode : null;
  if(["crop","resize","margins"].indexOf(mode)===-1) mode=null;
  /* p7Pdf never invokes cfg.controls, so the mode controls are built
     directly on R.ctrl after the shell returns. */
  var modeSel, lIn, rIn, tIn, bIn, cropUnit;
  var targetSel, cwIn, chIn;
  var mIn, mUnit;
  var groups={};
  var SIZES={"a4p":[595.28,841.89],"a4l":[841.89,595.28],"letterp":[612,792],"letterl":[792,612],"a5p":[419.53,595.28],"a5l":[595.28,419.53]};
  var R=p7Pdf(root,{ title:"PDF page size — crop, resize or add margins",
    hint:"Crop trims every page's margins; Resize re-draws pages onto a standard size, scaled to fit; Margins grows every page so there's room to bind or annotate.",
    runLabel:"Apply & download",
    run:async function(S,R){
      var m=modeSel.value;
      if(m==="crop"){
        var f=cropUnit.value==="mm"? 72/25.4 : 1;
        var L=(+lIn.value||0)*f, Rt=(+rIn.value||0)*f, T=(+tIn.value||0)*f, B=(+bIn.value||0)*f;
        var doc=await p7Fresh(S);
        doc.getPages().forEach(function(pg){
          var sz=pg.getSize(), w=sz.width-L-Rt, h=sz.height-T-B;
          if(w<20 || h<20) throw new Error("That trim leaves a page under 20 pt — reduce the trim.");
          pg.setMediaBox(L, B, w, h); pg.setCropBox(L, B, w, h);
        });
        await p7SaveDoc(doc, p7Base(S.files[0].name)+"-cropped.pdf", R.m, "Cropped all pages");
      } else if(m==="resize"){
        var dims=targetSel.value==="custom"? [(+cwIn.value||210)*72/25.4, (+chIn.value||297)*72/25.4] : SIZES[targetSel.value];
        var src=await p7Fresh(S), out=await PDFLib.PDFDocument.create();
        var pages=src.getPages();
        for(var i=0;i<pages.length;i++){
          var emb=await out.embedPage(pages[i]), sz=pages[i].getSize();
          var sc=Math.min(dims[0]/sz.width, dims[1]/sz.height), w=sz.width*sc, h=sz.height*sc;
          var pg=out.addPage(dims);
          pg.drawPage(emb, {x:(dims[0]-w)/2, y:(dims[1]-h)/2, width:w, height:h});
        }
        await p7SaveDoc(out, p7Base(S.files[0].name)+"-resized.pdf", R.m, "Resized "+pages.length+" pages");
      } else {
        var f2=mUnit.value==="mm"? 72/25.4 : mUnit.value==="in"? 72 : 1, mg=(+mIn.value||0)*f2;
        if(mg<=0){ msg(R.m,"err","Enter a margin bigger than zero."); return; }
        var src2=await p7Fresh(S), out2=await PDFLib.PDFDocument.create(), pages2=src2.getPages();
        for(var j=0;j<pages2.length;j++){
          var emb2=await out2.embedPage(pages2[j]), sz2=pages2[j].getSize();
          var pg2=out2.addPage([sz2.width+mg*2, sz2.height+mg*2]);
          pg2.drawPage(emb2, {x:mg, y:mg, width:sz2.width, height:sz2.height});
        }
        await p7SaveDoc(out2, p7Base(S.files[0].name)+"-margins.pdf", R.m, "Added margins to "+pages2.length+" pages");
      }
    }});
  modeSel=select([["crop","Crop — trim margins"],["resize","Resize — standard or custom size"],["margins","Margins — grow pages"]], mode||"crop");
  R.ctrl.appendChild(field("Mode", modeSel));
  function showMode(){ var m=modeSel.value; Object.keys(groups).forEach(function(k){ groups[k].style.display=(k===m)?"":"none"; }); }
  modeSel.addEventListener("change", showMode);
  var g, gg, a, b;
  g=el("div"); groups.crop=g;
  cropUnit=select([["pt","Points (72 = 1 inch)"],["mm","Millimetres"]],"mm");
  gg=el("div","grid2"); a=el("div"); b=el("div");
  lIn=numInput(10); rIn=numInput(10); tIn=numInput(10); bIn=numInput(10);
  a.appendChild(field("Trim from left", lIn)); a.appendChild(field("Trim from right", rIn));
  b.appendChild(field("Trim from top", tIn)); b.appendChild(field("Trim from bottom", bIn));
  gg.appendChild(a); gg.appendChild(b); g.appendChild(gg);
  g.appendChild(field("Units", cropUnit));
  var br=btnRow();
  [["No trim",0],["Slim — 5 mm",5],["Standard — 10 mm",10],["Wide — 20 mm",20]].forEach(function(pr){
    br.appendChild(btn(pr[0], false, function(){ cropUnit.value="mm"; lIn.value=rIn.value=tIn.value=bIn.value=pr[1]; }));
  });
  g.appendChild(br); R.ctrl.appendChild(g);
  g=el("div"); groups.resize=g;
  targetSel=select([["a4p","A4 portrait"],["a4l","A4 landscape"],["letterp","US Letter portrait"],["letterl","US Letter landscape"],["a5p","A5 portrait"],["a5l","A5 landscape"],["custom","Custom (mm below)"]],"a4p");
  gg=el("div","grid2"); a=el("div"); b=el("div");
  cwIn=numInput(210); chIn=numInput(297);
  a.appendChild(field("Page size", targetSel)); b.appendChild(field("Custom width (mm)", cwIn)); b.appendChild(field("Custom height (mm)", chIn));
  gg.appendChild(a); gg.appendChild(b); g.appendChild(gg);
  g.appendChild(el("div","hint","Every page is re-drawn onto the new size, scaled to fit with white margins — content is never stretched or cut."));
  R.ctrl.appendChild(g);
  g=el("div"); groups.margins=g;
  gg=el("div","grid2"); a=el("div"); b=el("div");
  mIn=numInput(18); mUnit=select([["mm","Millimetres"],["pt","Points"],["in","Inches"]],"mm");
  a.appendChild(field("Margin on each side", mIn)); b.appendChild(field("Units", mUnit));
  gg.appendChild(a); gg.appendChild(b); g.appendChild(gg);
  g.appendChild(el("div","hint","Every page grows by the margin on all four sides — room for binding, hole-punching or annotations. The original content keeps its exact size."));
  R.ctrl.appendChild(g);
  showMode();
};

BUILDERS["pdf-n-up"]=function(root){
  var layoutSel, sheetSel, orientSel, borderCb;
  var GRIDS={"2":[2,1],"4":[2,2],"9":[3,3],"16":[4,4]};
  p7Pdf(root,{ title:"PDF N-up — several pages per sheet",
    controls:function(c){
      var g=el("div","grid2"), a=el("div"), b=el("div");
      layoutSel=select([["2","2 pages per sheet"],["4","4 pages per sheet"],["9","9 pages per sheet"],["16","16 pages per sheet"]],"4");
      sheetSel=select([["a4","A4"],["letter","US Letter"]],"a4");
      orientSel=select([["auto","Auto"],["portrait","Portrait"],["landscape","Landscape"]],"auto");
      a.appendChild(field("Layout", layoutSel)); a.appendChild(field("Sheet", sheetSel));
      b.appendChild(field("Orientation", orientSel));
      g.appendChild(a); g.appendChild(b); c.appendChild(g);
      borderCb=p7Check(c, "Draw a hairline border around each page", true);
    },
    runLabel:"Build N-up PDF",
    run:async function(S,R){
      var grid=GRIDS[layoutSel.value], cols=grid[0], rows=grid[1];
      var sheet=sheetSel.value==="a4"? [595.28,841.89] : [612,792];
      var orient=orientSel.value; if(orient==="auto") orient=(layoutSel.value==="2")? "landscape":"portrait";
      if(orient==="landscape") sheet=[sheet[1], sheet[0]];
      var src=await p7Fresh(S), out=await PDFLib.PDFDocument.create(), pages=src.getPages();
      var GUT=18, cellW=(sheet[0]-GUT*(cols+1))/cols, cellH=(sheet[1]-GUT*(rows+1))/rows, sheetPg=null;
      for(var i=0;i<pages.length;i++){
        var slot=i%(cols*rows);
        if(slot===0) sheetPg=out.addPage(sheet);
        var cx=slot%cols, cy=Math.floor(slot/cols), emb=await out.embedPage(pages[i]), sz=pages[i].getSize();
        var sc=Math.min(cellW/sz.width, cellH/sz.height), w=sz.width*sc, h=sz.height*sc;
        var x0=GUT+cx*(cellW+GUT), yTop=sheet[1]-GUT-cy*(cellH+GUT);
        var dx=x0+(cellW-w)/2, dy=yTop-h-(cellH-h)/2;
        sheetPg.drawPage(emb, {x:dx, y:dy, width:w, height:h});
        if(borderCb.checked) sheetPg.drawRectangle({x:x0, y:yTop-cellH, width:cellW, height:cellH, borderColor:PDFLib.rgb(0.75,0.72,0.66), borderWidth:0.5});
      }
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-"+layoutSel.value+"up.pdf", R.m, pages.length+" pages imposed onto "+out.getPageCount()+" sheet(s)");
    }});
};

BUILDERS["pdf-booklet"]=function(root){
  var sheetSel;
  p7Pdf(root,{ title:"Make a printable booklet",
    hint:"Pages are imposed two-per-sheet in folding order. Print the result double-sided (flip on the SHORT edge), stack the sheets, fold the whole stack in half — the pages land in order.",
    controls:function(c){ sheetSel=select([["a4","A4 sheets"],["letter","US Letter sheets"]],"a4"); c.appendChild(field("Sheet size", sheetSel)); },
    runLabel:"Build booklet PDF",
    run:async function(S,R){
      var src=await p7Fresh(S), pages=src.getPages(), N=pages.length, M=Math.ceil(N/4)*4;
      var sheet=sheetSel.value==="a4"? [841.89,595.28] : [792,612];
      var out=await PDFLib.PDFDocument.create();
      var order=[];
      for(var s=0;s<M/4;s++){ order.push([M-1-2*s, 2*s]); order.push([2*s+1, M-2-2*s]); }
      for(var k=0;k<order.length;k++){
        var pg=out.addPage(sheet), halfW=sheet[0]/2;
        for(var side=0; side<2; side++){
          var idx=order[k][side]; if(idx>=N) continue;
          var emb=await out.embedPage(pages[idx]), sz=pages[idx].getSize();
          var sc=Math.min((halfW-24)/sz.width, (sheet[1]-24)/sz.height), w=sz.width*sc, h=sz.height*sc;
          pg.drawPage(emb, {x:side*halfW+(halfW-w)/2, y:(sheet[1]-h)/2, width:w, height:h});
        }
      }
      await p7SaveDoc(out, p7Base(S.files[0].name)+"-booklet.pdf", R.m, "Imposed "+N+" pages ("+M+" with padding blanks) onto "+order.length+" sheet sides — print double-sided, flip on short edge, then fold");
    }});
};


/* ================= PHASE 7: pdf.js-driven tools, converters, protection ================= */
BUILDERS["pdf-viewer"]=function(root){
  var p=panel("Read a PDF");
  var fi=fileInput("application/pdf,.pdf"); p.appendChild(field("Choose a PDF", fi));
  var scaleSel=select([["1","100%"],["1.5","150%"],["2","200%"],["0.75","75%"]],"1.5");
  p.appendChild(field("Zoom", scaleSel));
  var stage=el("div"); stage.style.cssText="display:grid;gap:16px;justify-items:center;margin-top:8px"; p.appendChild(stage);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var buf=null, pdfDoc=null;
  async function renderAll(){
    if(!pdfDoc) return;
    stage.innerHTML="";
    var scale=parseFloat(scaleSel.value);
    for(var i=1;i<=pdfDoc.numPages;i++){
      var wrap=el("div"); wrap.style.cssText="max-width:100%";
      wrap.appendChild(el("div","hint","Page "+i+" of "+pdfDoc.numPages));
      var cv=await p7RenderPage(pdfDoc, i, scale);
      cv.className="preview"; cv.style.maxWidth="100%"; cv.style.height="auto";
      wrap.appendChild(cv); stage.appendChild(wrap);
      if(i===1) msg(m,"ok","Rendering "+pdfDoc.numPages+" page(s)…");
    }
    msg(m,"ok","Showing all "+pdfDoc.numPages+" page(s) — rendered locally, nothing uploaded.");
  }
  async function handle(f){
    try{
      buf=await f.arrayBuffer();
      pdfDoc=await p7JsDoc(buf);
      await renderAll();
    }catch(e){ msg(m,"err",e.message); }
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  scaleSel.addEventListener("change", renderAll);
  window.__acceptDropped=function(f){ handle(f); };
};

BUILDERS["pdf-presentation"]=function(root){
  var p=panel("Present a PDF");
  var fi=fileInput("application/pdf,.pdf"); p.appendChild(field("Choose a PDF", fi));
  var stage=el("div"); stage.style.cssText="background:#14110d;border-radius:14px;min-height:320px;display:grid;place-items:center;padding:18px;margin-top:6px";
  var holder=el("div"); holder.style.cssText="max-width:100%"; stage.appendChild(holder);
  holder.innerHTML="<span style='color:#c9c0ab;font-size:14px'>Choose a PDF and your first slide appears here.</span>";
  p.appendChild(stage);
  var nav=el("div"); nav.style.cssText="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap";
  var prevB=btn("← Previous", false, function(){ go(cur-1); });
  var nextB=btn("Next →", true, function(){ go(cur+1); });
  var counter=el("span","mono",""); counter.style.fontWeight="700";
  nav.appendChild(prevB); nav.appendChild(nextB); nav.appendChild(counter);
  nav.appendChild(el("span","hint","Tip: click the stage, then use ← → arrow keys."));
  p.appendChild(nav);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var pdfDoc=null, cur=1;
  async function go(n){
    if(!pdfDoc) return;
    cur=Math.max(1, Math.min(pdfDoc.numPages, n));
    var avail=Math.max(280, stage.clientWidth-60);
    var pg=await pdfDoc.getPage(cur), vp0=pg.getViewport({scale:1});
    var scale=Math.min(avail/vp0.width, 1000/vp0.height);
    var cv=await p7RenderPage(pdfDoc, cur, Math.max(0.4, scale));
    cv.className="preview"; cv.style.maxWidth="100%"; cv.style.height="auto";
    holder.innerHTML=""; holder.appendChild(cv);
    uiSetText(counter, "Slide "+cur+" / "+pdfDoc.numPages);
  }
  stage.addEventListener("click", function(){ stage.focus && stage.focus(); });
  stage.tabIndex=0;
  stage.addEventListener("keydown", function(e){ if(e.key==="ArrowRight") go(cur+1); if(e.key==="ArrowLeft") go(cur-1); });
  async function handle(f){
    try{ pdfDoc=await p7JsDoc(await f.arrayBuffer()); cur=1; await go(1); msg(m,"ok","Presenting “"+f.name+"” — "+pdfDoc.numPages+" slides."); }
    catch(e){ msg(m,"err",e.message); }
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
};

BUILDERS["pdf-screenshot"]=function(root){
  var pageIn, scaleSel;
  p7Pdf(root,{ title:"Screenshot one PDF page", noLib:true, out:false,
    controls:function(c){
      var g=el("div","grid2"), a=el("div"), b=el("div");
      pageIn=numInput(1); scaleSel=select([["1","1×"],["2","2× — crisp"],["3","3× — print"],["4","4× — maximum"]],"2");
      a.appendChild(field("Page number", pageIn)); b.appendChild(field("Render scale", scaleSel));
      g.appendChild(a); g.appendChild(b); c.appendChild(g);
    },
    runLabel:"Render & download PNG",
    run:async function(S,R){
      var pdf=await p7JsDoc(S.bufs[0]);
      var n=Math.max(1, Math.min(pdf.numPages, parseInt(pageIn.value,10)||1));
      var cv=await p7RenderPage(pdf, n, parseFloat(scaleSel.value));
      cv.className="preview"; cv.style.maxWidth="100%"; cv.style.height="auto";
      R.prev.innerHTML=""; R.prev.appendChild(cv);
      var blob=await new Promise(function(res){ cv.toBlob(res, "image/png"); });
      download(blob, p7Base(S.files[0].name)+"-page-"+n+".png");
      msg(R.m,"ok","Page "+n+" of "+pdf.numPages+" downloaded as a "+cv.width+" × "+cv.height+" PNG.");
    }});
};

BUILDERS["pdf-to-jpg"]=function(root){ p7ImgTool(root, "image/jpeg", "jpg", "JPG"); };

BUILDERS["pdf-to-png"]=function(root){ p7ImgTool(root, "image/png", "png", "PNG"); };

BUILDERS["pdf-to-webp"]=function(root){ p7ImgTool(root, "image/webp", "webp", "WebP"); };

BUILDERS["pdf-word-counter"]=function(root){
  p7Pdf(root,{ title:"Count words in a PDF", noLib:true,
    hint:"Counts the PDF's text layer. Scanned pages with no text layer count as zero words.",
    runLabel:"Count words",
    run:async function(S,R){
      var res=await p7TextPages(S.bufs[0]), totalWords=0, totalChars=0, lines=[];
      res.pages.forEach(function(t, i){
        var w=t.trim()? t.trim().split(/\s+/).length : 0;
        totalWords+=w; totalChars+=t.length;
        lines.push("Page "+(i+1)+": "+w+" words");
      });
      lines.push("", "Total: "+totalWords+" words · "+totalChars+" characters · "+res.pages.length+" pages", "Reading time at 200 wpm: "+Math.max(1, Math.round(totalWords/200))+" min · Speaking at 150 wpm: "+Math.max(1, Math.round(totalWords/150))+" min");
      R.out.textContent=lines.join("\n");
      msg(R.m,"ok", totalWords+" words in “"+S.files[0].name+"”.");
    }});
};

BUILDERS["pdf-to-html"]=function(root){
  var titleIn;
  var R=p7Pdf(root,{ title:"Convert a PDF's text to HTML", noLib:true,
    hint:"Built from the text layer: each page becomes a section, lines become paragraphs. Layout, columns and images can't survive this conversion — for a visual copy use PDF to PNG.",
    controls:function(c){ titleIn=textInput("Document title", "Converted document"); c.appendChild(field("HTML page title", titleIn)); },
    runLabel:"Convert",
    extra:[{label:"Copy HTML", fn:function(S,R){ if(R.out.textContent) copyText(R.out.textContent, "HTML copied"); }},
           {label:"Download .html", fn:function(S,R){ if(R.out.textContent) downloadText(R.out.textContent, p7Base(S.files[0].name)+".html", "text/html;charset=utf-8"); }}],
    run:async function(S,R){
      var res=await p7TextPages(S.bufs[0]);
      var title=p7Safe(titleIn.value||"Converted document");
      var bodyHtml=[], preview=[];
      res.pages.forEach(function(t, i){
        bodyHtml.push("<section>");
        bodyHtml.push("<h2>Page "+(i+1)+"</h2>");
        preview.push("<h3>Page "+(i+1)+"</h3>");
        var paras=t.split(/\n\s*\n/), blocks=paras.length>1? paras : [t];
        blocks.forEach(function(block){
          var lines=block.split("\n").filter(function(l){ return l.trim(); });
          if(!lines.length) return;
          bodyHtml.push("<p>"+lines.map(function(l){ return esc(l.trim()); }).join("<br>\n")+"</p>");
          preview.push("<p>"+lines.map(function(l){ return esc(l.trim()); }).join("<br>")+"</p>");
        });
        bodyHtml.push("</section>");
      });
      var html="<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>"+esc(title)+"</title>\n</head>\n<body>\n<h1>"+esc(title)+"</h1>\n"+bodyHtml.join("\n")+"\n</body>\n</html>";
      R.out.textContent=html;
      var pv=el("div","md-preview"); pv.innerHTML=preview.join("")||"<p>(No text layer found.)</p>";
      R.prev.innerHTML=""; R.prev.appendChild(el("h3","","Preview")); R.prev.appendChild(pv);
      msg(R.m,"ok","Converted "+res.pages.length+" pages to HTML — copy it or download the file.");
    }});
};

BUILDERS["pdf-fonts"]=function(root){
  p7Pdf(root,{ title:"List the fonts a PDF uses", noLib:true,
    runLabel:"List fonts",
    run:async function(S,R){
      var pdf=await p7JsDoc(S.bufs[0]), OPS=window.pdfjsLib.OPS, found={};
      for(var i=1;i<=pdf.numPages;i++){
        msg(R.m,"info","Reading page "+i+" of "+pdf.numPages+"…");
        var pg=await pdf.getPage(i), ops=await pg.getOperatorList(), ids={};
        for(var j=0;j<ops.fnArray.length;j++) if(ops.fnArray[j]===OPS.setFont) ids[ops.argsArray[j][0]]=true;
        var keys=Object.keys(ids);
        for(var k=0;k<keys.length;k++){
          var name=await new Promise(function(res){
            var done=false;
            try{ pg.commonObjs.get(keys[k], function(o){ if(!done){ done=true; res(o && o.name? o.name : keys[k]); } }); }catch(e){ res(keys[k]); }
            setTimeout(function(){ if(!done){ done=true; res(keys[k]); } }, 1200);
          });
          var clean=String(name).replace(/^[A-Z]{6}\+/, "");
          found[clean]=found[clean]||[]; if(found[clean].indexOf(i)===-1) found[clean].push(i);
        }
      }
      var names=Object.keys(found).sort();
      if(!names.length){ R.out.textContent="No fonts could be resolved — this PDF may draw its text as paths, or embed fonts in a way pdf.js doesn't name."; msg(R.m,"info","No named fonts found."); return; }
      R.out.textContent=names.map(function(n){ return n+" — page(s) "+found[n].join(", "); }).join("\n");
      msg(R.m,"ok", names.length+" font(s) found.");
    }});
};

BUILDERS["pdf-attachments"]=function(root){
  var atts=null;
  var R=p7Pdf(root,{ title:"Files embedded in a PDF", noLib:true, out:false,
    hint:"PDFs can carry embedded files (spreadsheets, source files, ZUGFeRD invoices…). Download any of them here.",
    runLabel:"List attachments",
    extra:[{label:"Download all (ZIP)", fn:async function(S,R){
      if(!atts || !Object.keys(atts).length){ msg(R.m,"err","List the attachments first."); return; }
      if(!libGuard("JSZip","JSZip")) return;
      var zip=new JSZip();
      Object.keys(atts).forEach(function(k){ zip.file(atts[k].filename||k, atts[k].content); });
      var zb=await zip.generateAsync({type:"blob"});
      download(zb, p7Base(S.files[0].name)+"-attachments.zip");
      msg(R.m,"ok","Zipped "+Object.keys(atts).length+" attachment(s).");
    }}],
    run:async function(S,R){
      var pdf=await p7JsDoc(S.bufs[0]);
      atts=await pdf.getAttachments();
      R.prev.innerHTML="";
      if(!atts || !Object.keys(atts).length){ msg(R.m,"info","This PDF has no embedded file attachments."); return; }
      var list=el("div","file-list");
      Object.keys(atts).forEach(function(k){
        var a=atts[k], name=a.filename||k;
        var row=el("div","fl","<span><b>"+esc(name)+"</b> · "+fmtBytes(a.content? a.content.length : 0)+"</span>");
        var b=document.createElement("button"); b.type="button"; b.textContent="Download"; b.style.cssText="color:var(--ink);font-weight:700";
        b.addEventListener("click", function(){ download(new Blob([a.content]), name); });
        row.appendChild(b); list.appendChild(row);
      });
      R.prev.appendChild(list);
      msg(R.m,"ok", Object.keys(atts).length+" attachment(s) found.");
    }});
};

BUILDERS["pdf-color-space"]=function(root){
  p7Pdf(root,{ title:"PDF colour spaces", noLib:true,
    hint:"Reads the colour operators and images on each page. Print shops care: a PDF headed for press usually wants CMYK, screens want RGB.",
    runLabel:"Analyse colour",
    run:async function(S,R){
      var pdf=await p7JsDoc(S.bufs[0]), OPS=window.pdfjsLib.OPS, spaces={}, imgKinds={}, lines=[];
      for(var i=1;i<=pdf.numPages;i++){
        var pg=await pdf.getPage(i), ops=await pg.getOperatorList(), pageSpaces={};
        for(var j=0;j<ops.fnArray.length;j++){
          var fn=ops.fnArray[j];
          if(fn===OPS.setStrokeColorSpace || fn===OPS.setFillColorSpace){
            var nm=String(ops.argsArray[j][0]); pageSpaces[nm]=true; spaces[nm]=true;
          }
          if(fn===OPS.paintImageXObject || fn===OPS.paintInlineImageXObject) imgKinds["image"]=true;
        }
        var ks=Object.keys(pageSpaces);
        if(ks.length) lines.push("Page "+i+": "+ks.join(", "));
      }
      var summary=["Colour spaces set on pages: "+(Object.keys(spaces).length? Object.keys(spaces).join(", ") : "none recorded (content may use default RGB)"), "Embedded images present: "+(imgKinds["image"]? "yes":"no"), ""];
      summary.push("Verdict: "+(/CMYK/.test(Object.keys(spaces).join(" "))? "CMYK colour is used — print-oriented." : "No CMYK operators found — this reads as a screen/RGB document."));
      R.out.textContent=summary.concat(lines).join("\n");
      msg(R.m,"ok","Analysed "+pdf.numPages+" page(s).");
    }});
};

BUILDERS["pdf-compare"]=function(root){
  var p=panel("Compare two PDFs");
  var fiA=fileInput("application/pdf,.pdf"), fiB=fileInput("application/pdf,.pdf");
  p.appendChild(field("First PDF (A)", fiA));
  p.appendChild(field("Second PDF (B)", fiB));
  var out=outBox(); out.style.marginTop="12px"; p.appendChild(out);
  var prev=el("div"); p.appendChild(prev);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var fa=null, fb=null, pagesA=null, pagesB=null;
  fiA.addEventListener("change", function(){ fa=fiA.files[0]||null; });
  fiB.addEventListener("change", function(){ fb=fiB.files[0]||null; });
  window.__acceptDropped=function(f){ if(!fa){ fa=f; msg(m,"info","Set as PDF A — now choose B."); } else { fb=f; msg(m,"info","Set as PDF B."); } };
  function lineDiff(aLines, bLines){
    var n=aLines.length, mm=bLines.length, dp=[];
    for(var i=0;i<=n;i++) dp.push(new Array(mm+1).fill(0));
    for(i=n-1;i>=0;i--) for(var j=mm-1;j>=0;j--) dp[i][j]=aLines[i]===bLines[j]? dp[i+1][j+1]+1 : Math.max(dp[i+1][j], dp[i][j+1]);
    var res=[]; i=0; var j2=0;
    while(i<n && j2<mm){ if(aLines[i]===bLines[j2]){ res.push({t:" ", v:aLines[i]}); i++; j2++; } else if(dp[i+1][j2]>=dp[i][j2+1]){ res.push({t:"-", v:aLines[i]}); i++; } else { res.push({t:"+", v:bLines[j2]}); j2++; } }
    while(i<n) res.push({t:"-", v:aLines[i++]});
    while(j2<mm) res.push({t:"+", v:bLines[j2++]});
    return res;
  }
  var row=btnRow();
  row.appendChild(btn("Compare", true, async function(){
    if(!fa || !fb){ msg(m,"err","Choose both PDFs first."); return; }
    try{
      msg(m,"info","Extracting text from both PDFs…");
      var ra=await p7TextPages(await fa.arrayBuffer()), rb=await p7TextPages(await fb.arrayBuffer());
      pagesA=ra.pages; pagesB=rb.pages;
      var n=Math.max(pagesA.length, pagesB.length), lines=["Pages: A has "+pagesA.length+", B has "+pagesB.length, ""], diffPages=[];
      for(var i=0;i<n;i++){
        var a=pagesA[i], b=pagesB[i];
        if(a===undefined) lines.push("Page "+(i+1)+": only in B");
        else if(b===undefined) lines.push("Page "+(i+1)+": only in A");
        else if(a===b) lines.push("Page "+(i+1)+": identical text");
        else { lines.push("Page "+(i+1)+": TEXT DIFFERS"); diffPages.push(i); }
      }
      out.textContent=lines.join("\n");
      prev.innerHTML="";
      if(diffPages.length){
        var sel=select(diffPages.map(function(i){ return [String(i), "Page "+(i+1)]; }), String(diffPages[0]));
        prev.appendChild(field("See the text diff for", sel));
        var dv=el("div","out"); dv.style.maxHeight="480px"; prev.appendChild(dv);
        function showDiff(){
          var i=parseInt(sel.value,10);
          var res=lineDiff((pagesA[i]||"").split("\n"), (pagesB[i]||"").split("\n"));
          dv.innerHTML=res.slice(0, 400).map(function(x){ var cls=x.t==="+"? "diff-line diff-add" : x.t==="-"? "diff-line diff-del" : "diff-line"; return '<div class="'+cls+'">'+esc(x.t)+" "+esc(x.v)+"</div>"; }).join("")+(res.length>400? '<div class="diff-line">… diff truncated at 400 lines</div>':"");
        }
        sel.addEventListener("change", showDiff); showDiff();
        msg(m,"ok","Compared: "+diffPages.length+" page(s) differ in text.");
      } else if(pagesA.length===pagesB.length) msg(m,"ok","The text of both PDFs is identical, page for page. (Images and layout aren't compared.)");
      else msg(m,"ok","Compared — page counts differ.");
    }catch(e){ msg(m,"err","Compare failed: "+e.message); }
  }));
  p.appendChild(row);
};

BUILDERS["pdf-redact"]=function(root){
  var termIn, modeSel, caseCb;
  p7Pdf(root,{ title:"Redact a PDF",
    hint:"“Safe rasterise” rebuilds every page as an image with the black boxes baked in — the hidden text is genuinely gone, and the text layer is lost. “Cover only” is faster and keeps text selectable, but the covered words remain in the file underneath — never share a cover-only redaction.",
    controls:function(c){
      termIn=textInput("Word or phrase to black out", "");
      var g=el("div","grid2"), a=el("div"), b=el("div");
      modeSel=select([["raster","Safe — rasterise pages (text destroyed)"],["cover","Cover only — boxes over live text"]],"raster");
      a.appendChild(field("Text to redact", termIn)); a.appendChild(field("Mode", modeSel));
      b.appendChild(field("Matching", select([["i","Case-insensitive"]],"i")));
      caseCb=p7Check(b, "Match case exactly", false);
      g.appendChild(a); g.appendChild(b); c.appendChild(g);
    },
    runLabel:"Redact & download",
    run:async function(S,R){
      var term=termIn.value.trim();
      if(!term){ msg(R.m,"err","Enter the word or phrase to black out."); return; }
      var pdf=await p7JsDoc(S.bufs[0]), needle=caseCb.checked? term : term.toLowerCase();
      var perPage=[];
      for(var i=1;i<=pdf.numPages;i++){
        var pg=await pdf.getPage(i), tc=await pg.getTextContent(), vp=pg.getViewport({scale:1}), rects=[];
        tc.items.forEach(function(it){
          var hay=caseCb.checked? it.str : it.str.toLowerCase();
          if(hay && hay.indexOf(needle)>-1){
            var tx=window.pdfjsLib.Util.transform(vp.transform, it.transform);
            var fs=Math.hypot(tx[2], tx[3])||12;
            rects.push({x:tx[4]-2, yTop:tx[5]-fs*1.05, w:Math.max(10, it.width||fs*it.str.length*0.55)+4, h:fs*1.3, pageH:vp.height});
          }
        });
        perPage.push(rects);
      }
      var total=perPage.reduce(function(a,r){ return a+r.length; }, 0);
      if(!total){ msg(R.m,"info","“"+term+"” wasn't found in the text layer. Scanned-image PDFs have no text layer — use Image Redact on a rendered page instead."); return; }
      var src=await p7Fresh(S);
      if(modeSel.value==="cover"){
        perPage.forEach(function(rects, i){
          var pg=src.getPage(i);
          rects.forEach(function(r){ pg.drawRectangle({x:r.x, y:r.pageH-r.yTop-r.h, width:r.w, height:r.h, color:PDFLib.rgb(0,0,0)}); });
        });
        src.setTitle(""); src.setAuthor(""); src.setSubject(""); src.setKeywords([]);
        await p7SaveDoc(src, p7Base(S.files[0].name)+"-redacted.pdf", R.m, "Covered "+total+" occurrence(s) — remember: cover-only redactions keep the text underneath");
      } else {
        msg(R.m,"info","Rasterising "+pdf.numPages+" page(s) at 2×…");
        var out=await PDFLib.PDFDocument.create();
        for(var j=0;j<pdf.numPages;j++){
          var cv=await p7RenderPage(pdf, j+1, 2), ctx=cv.getContext("2d");
          perPage[j].forEach(function(r){
            ctx.fillStyle="#000";
            ctx.fillRect(r.x*2, r.yTop*2, r.w*2, r.h*2);
          });
          var blob=await new Promise(function(res){ cv.toBlob(res, "image/jpeg", 0.9); });
          var img=await out.embedJpg(await blob.arrayBuffer());
          var size=src.getPage(j).getSize();
          var pg2=out.addPage([size.width, size.height]);
          pg2.drawImage(img, {x:0, y:0, width:size.width, height:size.height});
        }
        await p7SaveDoc(out, p7Base(S.files[0].name)+"-redacted.pdf", R.m, "Redacted "+total+" occurrence(s) — pages rasterised, hidden text destroyed");
      }
    }});
};

BUILDERS["docx-to-pdf"]=function(root){
  p7Pdf(root,{ title:"Convert a Word document to PDF", accept:".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document", noLib:true,
    fileLabel:"Choose a .docx file",
    hint:"Headings, bold, italic and bullet lists carry over. Images, tables and text boxes are simplified to plain flow — the conversion happens entirely in your browser.",
    runLabel:"Convert to PDF",
    run:async function(S,R){
      if(!libGuard("JSZip","JSZip")) return;
      if(!libGuard("PDFLib","pdf-lib")) return;
      var zip=await JSZip.loadAsync(S.bufs[0].slice(0));
      var xml=await p7ZipText(zip, "word/document.xml");
      if(!xml) throw new Error("That file has no word/document.xml — is it really a .docx?");
      var doc=new DOMParser().parseFromString(xml, "text/xml");
      var paras=doc.getElementsByTagName("w:p"), blocks=[];
      for(var i=0;i<paras.length;i++){
        var p=paras[i], style="", pStyle=p.getElementsByTagName("w:pStyle")[0];
        if(pStyle) style=pStyle.getAttribute("w:val")||"";
        var isList=p.getElementsByTagName("w:numPr").length>0;
        var runs=p.getElementsByTagName("w:r"), text="", bold=false, italic=false;
        for(var j=0;j<runs.length;j++){
          var r=runs[j], ts=r.getElementsByTagName("w:t"), rt="";
          for(var k=0;k<ts.length;k++) rt+=ts[k].textContent;
          if(!rt) continue;
          if(r.getElementsByTagName("w:b").length && !r.getElementsByTagName("w:bCs").length) bold=true;
          if(r.getElementsByTagName("w:i").length) italic=true;
          text+=rt;
        }
        if(!text.trim() && !/^Heading|^Title/.test(style)){ blocks.push({text:"", size:6}); continue; }
        if(/^Title/.test(style)) blocks.push({text:text, size:22, bold:true, spaceAfter:10});
        else if(/^Heading1/.test(style)) blocks.push({text:text, size:17, bold:true, spaceBefore:10, spaceAfter:4});
        else if(/^Heading2/.test(style)) blocks.push({text:text, size:14, bold:true, spaceBefore:8, spaceAfter:3});
        else if(/^Heading/.test(style)) blocks.push({text:text, size:12.5, bold:true, spaceBefore:6, spaceAfter:3});
        else blocks.push({text:text, size:11, bold:bold, italic:italic, bullet:isList, spaceAfter:3});
      }
      if(!blocks.length) throw new Error("No readable paragraphs found in that document.");
      var out=await p7Typeset(blocks, [612, 792]);
      await p7SaveDoc(out, p7Base(S.files[0].name)+".pdf", R.m, "Converted "+blocks.length+" paragraph(s) to a "+out.getPageCount()+"-page PDF");
    }});
};

BUILDERS["pptx-to-pdf"]=function(root){
  p7Pdf(root,{ title:"Convert PowerPoint slides to PDF", accept:".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation", noLib:true,
    fileLabel:"Choose a .pptx file",
    hint:"One PDF page per slide with the slide's text laid out — title first, then bullets. Graphics, charts and animations don't carry over; this is a text rendition for reading and printing.",
    runLabel:"Convert to PDF",
    run:async function(S,R){
      if(!libGuard("JSZip","JSZip")) return;
      if(!libGuard("PDFLib","pdf-lib")) return;
      var zip=await JSZip.loadAsync(S.bufs[0].slice(0));
      var names=Object.keys(zip.files).filter(function(n){ return /^ppt\/slides\/slide\d+\.xml$/.test(n); })
        .sort(function(a,b){ return parseInt(a.match(/(\d+)\.xml$/)[1],10)-parseInt(b.match(/(\d+)\.xml$/)[1],10); });
      if(!names.length) throw new Error("No slides found — is that really a .pptx?");
      var doc=await PDFLib.PDFDocument.create();
      var fonts={ reg:await doc.embedFont(PDFLib.StandardFonts.Helvetica), bold:await doc.embedFont(PDFLib.StandardFonts.HelveticaBold) };
      var W=960, H=540, M=54;
      for(var s=0;s<names.length;s++){
        var xml=await p7ZipText(zip, names[s]);
        var xdoc=new DOMParser().parseFromString(xml, "text/xml");
        var paras=xdoc.getElementsByTagName("a:p"), lines=[];
        for(var i=0;i<paras.length;i++){
          var ts=paras[i].getElementsByTagName("a:t"), t="";
          for(var j=0;j<ts.length;j++) t+=ts[j].textContent;
          if(t.trim()) lines.push(t.trim());
        }
        var page=doc.addPage([W,H]), y=H-M;
        lines.forEach(function(line, li){
          var size=li===0? 27 : 16, font=li===0? fonts.bold : fonts.reg;
          var words=p7Safe(line).split(/\s+/).filter(Boolean), wrapped=[], cur="";
          words.forEach(function(w){ var test=cur? cur+" "+w : w; if(font.widthOfTextAtSize(test, size)>W-M*2 && cur){ wrapped.push(cur); cur=w; } else cur=test; });
          if(cur) wrapped.push(cur);
          wrapped.forEach(function(wl){
            if(y<70) return;
            page.drawText((li>0 && wl===wrapped[0]? "•  ":"")+wl, {x:M+(li>0?10:0), y:y-size, size:size, font:font, color:PDFLib.rgb(0.1,0.09,0.07)});
            y-=(size+8);
          });
          y-=li===0? 14 : 5;
        });
        page.drawText("Slide "+(s+1)+" of "+names.length, {x:W-170, y:26, size:10, font:fonts.reg, color:PDFLib.rgb(0.55,0.52,0.45)});
      }
      await p7SaveDoc(doc, p7Base(S.files[0].name)+".pdf", R.m, "Converted "+names.length+" slide(s) to PDF");
    }});
};

BUILDERS["pdf-protect"]=function(root){
  var fi, pw, pw2;
  var R=p7Pdf(root,{ title:"Password-protect a PDF",
    hint:"Browsers can't write natively encrypted PDFs, so this wraps your PDF in a strongly encrypted .enc file (AES-256-GCM, password-derived key). Anyone with the password restores the exact PDF with PanKit's Decrypt File — and without it, the file is unreadable noise.",
    out:false,
    controls:function(c){
      pw=el("input","ti"); pw.type="password"; pw.autocomplete="new-password";
      pw2=el("input","ti"); pw2.type="password"; pw2.autocomplete="new-password";
      var g=el("div","grid2"), a=el("div"), b=el("div");
      a.appendChild(field("Password", pw)); b.appendChild(field("Repeat password", pw2));
      g.appendChild(a); g.appendChild(b); c.appendChild(g);
    },
    runLabel:"Encrypt & download .enc",
    run:async function(S,R){
      if(!pw.value) { msg(R.m,"err","Enter a password."); return; }
      if(pw.value!==pw2.value){ msg(R.m,"err","The passwords don't match."); return; }
      if(pw.value.length<6){ msg(R.m,"err","Use at least 6 characters — longer is stronger."); return; }
      var enc=await p7EncryptBytes(new Uint8Array(S.bufs[0]), S.files[0].name, "application/pdf", pw.value, null);
      download(new Blob([enc]), S.files[0].name+".enc");
      msg(R.m,"ok","Protected: “"+S.files[0].name+".enc” downloaded ("+fmtBytes(enc.length)+"). Restore it any time with Decrypt File.");
    }});
};

BUILDERS["pdf-restrict"]=function(root){
  var pw, allowPrint, allowCopy, allowEdit;
  p7Pdf(root,{ title:"Restrict a PDF",
    hint:"Native PDF permission flags are only advice to readers — most tools ignore them. This tool instead encrypts the PDF into a .enc file that records your choices; PanKit's Decrypt File shows them to whoever opens it with the password, so the restriction travels with the file.",
    out:false,
    controls:function(c){
      pw=el("input","ti"); pw.type="password"; pw.autocomplete="new-password";
      c.appendChild(field("Password for the encrypted file", pw));
      allowPrint=p7Check(c, "Allow printing", true);
      allowCopy=p7Check(c, "Allow copying text", false);
      allowEdit=p7Check(c, "Allow editing / modifying", false);
    },
    runLabel:"Restrict & download .enc",
    run:async function(S,R){
      if(!pw.value || pw.value.length<6){ msg(R.m,"err","Enter a password of at least 6 characters."); return; }
      var perms={print:allowPrint.checked, copy:allowCopy.checked, edit:allowEdit.checked};
      var enc=await p7EncryptBytes(new Uint8Array(S.bufs[0]), S.files[0].name, "application/pdf", pw.value, perms);
      download(new Blob([enc]), S.files[0].name+".enc");
      msg(R.m,"ok","Restricted copy downloaded: printing "+(perms.print?"allowed":"off")+", copying "+(perms.copy?"allowed":"off")+", editing "+(perms.edit?"allowed":"off")+".");
    }});
};

BUILDERS["pdf-change-password"]=function(root){
  var p=p7PwPanel(root, "Change the password on a protected PDF", "Works on .enc files created by Protect PDF / Restrict PDF. The old password decrypts, the new one re-encrypts — the PDF inside never changes.");
  var fi=fileInput(".enc"); p.appendChild(field("Choose the .enc file", fi));
  var oldPw=el("input","ti"); oldPw.type="password"; oldPw.autocomplete="current-password";
  var newPw=el("input","ti"); newPw.type="password"; newPw.autocomplete="new-password";
  var g=el("div","grid2"), a=el("div"), b=el("div");
  a.appendChild(field("Current password", oldPw)); b.appendChild(field("New password", newPw));
  g.appendChild(a); g.appendChild(b); p.appendChild(g);
  var m=msgBox(); p.appendChild(m);
  var file=null;
  fi.addEventListener("change", function(){ file=fi.files[0]||null; });
  window.__acceptDropped=function(f){ file=f; msg(m,"info","“"+f.name+"” ready."); };
  var row=btnRow();
  row.appendChild(btn("Change password & download", true, async function(){
    if(!file){ msg(m,"err","Choose the .enc file first."); return; }
    if(!oldPw.value || !newPw.value || newPw.value.length<6){ msg(m,"err","Enter the current password and a new one of at least 6 characters."); return; }
    try{
      var bytes=new Uint8Array(await file.arrayBuffer());
      var dec=await p7DecryptBytes(bytes, oldPw.value);
      if(!/\.pdf$/i.test(dec.header.name||"")) msg(m,"info","Note: the file inside isn't a PDF — re-encrypting it anyway.");
      var enc=await p7EncryptBytes(dec.data, dec.header.name, dec.header.type||"application/octet-stream", newPw.value, dec.header.perms||null);
      download(new Blob([enc]), (dec.header.name||"file")+".enc");
      msg(m,"ok","Password changed — the new .enc is downloaded. The old password no longer opens it.");
    }catch(e){ msg(m,"err",e.message); }
  }));
  p.appendChild(row);
};


