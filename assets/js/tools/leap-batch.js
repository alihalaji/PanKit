/* Toolnest — Batch Studio — run a whole recipe over many files at once
   Two launch recipes: Photo Pack (resize + compress + watermark + rename,
   zipped) and PDF Pack (merge in order + page numbers + watermark).
   Reuses the image canvas engine (p6Load/p6Canvas), the PDF helpers
   (p7Safe/p7Pos/p7HexColor/P7_POS6), JSZip and pdf-lib — no new library.
   All processing is client-side; nothing is uploaded.
*/
"use strict";


BUILDERS["batch-studio"]=function(root){
  var RECIPES={
    photo:{label:"Photo Pack", accept:"image", hint:"Drop product photos — they are resized, compressed, optionally watermarked, renamed and zipped."},
    pdf:{label:"PDF Pack", accept:"pdf", hint:"Drop PDFs — they are merged in the order below, optionally numbered and watermarked, into one PDF."}
  };
  var active="photo";
  var queues={photo:[], pdf:[]};
  var running=false;

  /* ---------- top panel: recipe switch + drop zone ---------- */
  var p=panel("Batch Studio");
  p.appendChild(el("div","hint","Run a whole recipe over many files at once — resize, compress, watermark and zip, or merge PDFs in one pass. Everything happens on your device; no file is uploaded."));
  var tabRow=btnRow();
  var tabPhoto=btn("Photo Pack", true, function(){ setRecipe("photo"); });
  var tabPdf=btn("PDF Pack", false, function(){ setRecipe("pdf"); });
  tabRow.appendChild(tabPhoto); tabRow.appendChild(tabPdf);
  p.appendChild(tabRow);

  var drop=el("div");
  drop.style.cssText="margin-top:14px;border:2px dashed var(--line2);border-radius:14px;padding:26px 16px;text-align:center;color:var(--ink2);font-size:14.5px;cursor:pointer;background:var(--surface2)";
  drop.textContent="Drop files or a whole folder here — or click to choose";
  p.appendChild(drop);
  var dropHint=el("div","hint","Folders are read where your browser supports it; otherwise pick files with the buttons below.");
  p.appendChild(dropHint);

  var fiPhoto=fileInput("image/*,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif", true);
  var fiPdf=fileInput("application/pdf,.pdf", true);
  var fiFolder=document.createElement("input"); fiFolder.type="file"; fiFolder.setAttribute("webkitdirectory","");
  fiFolder.style.display="none"; fiPhoto.style.display="none"; fiPdf.style.display="none";
  p.appendChild(fiPhoto); p.appendChild(fiPdf); p.appendChild(fiFolder);

  var pickRow=btnRow();
  var pickFilesBtn=btn("Choose files…", false, function(){ (active==="photo"?fiPhoto:fiPdf).click(); });
  var pickFolderBtn=btn("Choose a folder…", false, pickFolder);
  pickRow.appendChild(pickFilesBtn); pickRow.appendChild(pickFolderBtn);
  p.appendChild(pickRow);

  /* ---------- recipe options ---------- */
  var optPhoto=el("div"), optPdf=el("div");

  /* Photo Pack options */
  var phW=numInput(1200), phH=numInput(1200);
  var phFmt=select([["image/jpeg","JPEG — smallest"],["image/webp","WebP — small, modern"],["image/png","PNG — lossless"]],"image/jpeg");
  var phQ=range(10,100,82,1), phQv=el("span","mono","82"); phQv.style.fontWeight="700";
  var phWm=textInput("Watermark text (leave empty for none)","");
  var phWmPos=select([["br","Bottom right"],["bl","Bottom left"],["bc","Bottom centre"],["tc","Top centre"],["center","Centred"]],"br");
  var phPat=textInput("Rename pattern — {n} = number, {name} = original name","product-{n}");
  (function(){
    var g=el("div","grid2"), l=el("div"), r=el("div");
    l.appendChild(field("Max width (px)", phW)); l.appendChild(field("Output format", phFmt));
    var qf=field("Quality — ", phQ); qf.querySelector("label").appendChild(phQv); l.appendChild(qf);
    r.appendChild(field("Max height (px)", phH)); r.appendChild(field("Watermark position", phWmPos));
    r.appendChild(field("Watermark text", phWm, "Drawn on every photo, bottom right by default."));
    g.appendChild(l); g.appendChild(r); optPhoto.appendChild(g);
    optPhoto.appendChild(field("Rename pattern", phPat, "Example: product-{n} makes product-001.jpg, product-002.jpg…"));
    phQ.addEventListener("input", function(){ phQv.textContent=phQ.value; });
  })();

  /* PDF Pack options */
  var pdfName=textInput("Output file name","merged.pdf");
  var pdfNums=document.createElement("input"); pdfNums.type="checkbox"; pdfNums.checked=true;
  var pdfNumsLbl=el("label","ck"); pdfNumsLbl.appendChild(pdfNums); pdfNumsLbl.appendChild(document.createTextNode(" Add page numbers"));
  var pdfFmt=select([["ofN","Page 3 of 12"],["pageN","Page 3"],["n","Just the number — 3"],["slash","3 / 12"]],"ofN");
  var pdfPos=select(P7_POS6,"bc");
  var pdfStart=numInput(1);
  var pdfWm=textInput("Watermark text (leave empty for none)","");
  var pdfWmOp=select([["0.15","Light (15%)"],["0.3","Medium (30%)"],["0.45","Strong (45%)"]],"0.15");
  (function(){
    var g=el("div","grid2"), l=el("div"), r=el("div");
    l.appendChild(field("Output file name", pdfName)); l.appendChild(field("Page-number format", pdfFmt));
    l.appendChild(field("Page-number position", pdfPos));
    r.appendChild(field("First page number", pdfStart)); r.appendChild(field("Watermark text", pdfWm));
    r.appendChild(field("Watermark strength", pdfWmOp));
    g.appendChild(l); g.appendChild(r); optPdf.appendChild(g);
    optPdf.appendChild(pdfNumsLbl);
  })();

  p.appendChild(optPhoto); p.appendChild(optPdf);

  /* ---------- queue ---------- */
  p.appendChild(el("h3","","Queue"));
  var queueHint=el("div","hint","Files are processed in this order. For PDF Pack, use ↑ ↓ to set the merge order.");
  p.appendChild(queueHint);
  var list=el("div","file-list"); p.appendChild(list);
  var emptyNote=el("div","hint","No files yet — drop some above.");
  p.appendChild(emptyNote);

  /* ---------- progress + summary ---------- */
  var barTrack=el("div");
  barTrack.style.cssText="height:10px;border-radius:99px;background:var(--surface2);border:1px solid var(--line);overflow:hidden;margin-top:14px";
  var barFill=el("div");
  barFill.style.cssText="height:100%;width:0%;background:#0071e3;border-radius:99px;transition:width .2s";
  barTrack.appendChild(barFill); p.appendChild(barTrack);
  var barLabel=el("div","hint","Ready."); p.appendChild(barLabel);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var m=msgBox(); p.appendChild(m);

  var runRow=btnRow();
  var runBtn=btn("Run Photo Pack", true, runAll);
  var clearBtn=btn("Clear queue", false, function(){ if(running) return; queues[active]=[]; renderList(); hideMsg(m); stats.hidden=true; setBar(0,"Ready."); });
  runRow.appendChild(runBtn); runRow.appendChild(clearBtn);
  p.appendChild(runRow);
  root.appendChild(p);

  /* ---------- helpers ---------- */
  function isPhotoFile(f){ return /^image\//.test(f.type||"") || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name||""); }
  function isPdfFile(f){ return (f.type||"")==="application/pdf" || /\.pdf$/i.test(f.name||""); }
  function matches(f){ return active==="photo"? isPhotoFile(f) : isPdfFile(f); }

  function setBar(frac, label){
    barFill.style.width=Math.max(0,Math.min(100,Math.round(frac*100)))+"%";
    barLabel.textContent=label||"";
  }

  function statusChip(st){
    var c={queued:["Queued","var(--ink2)"], processing:["Processing…","#0071e3"], done:["Done","var(--ok)"], failed:["Failed","var(--bad)"]}[st]||[st,"var(--ink2)"];
    return '<span style="font-weight:700;color:'+c[1]+';white-space:nowrap">'+c[0]+"</span>";
  }

  function renderList(){
    var q=queues[active];
    list.innerHTML="";
    emptyNote.style.display=q.length?"none":"";
    q.forEach(function(item,i){
      var row=el("div","fl","<span style=\"min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap\">"+(i+1)+". <b>"+esc(item.file.name)+"</b> · "+fmtBytes(item.file.size)+(item.note?" · "+esc(item.note):"")+"</span> "+statusChip(item.status));
      if(active==="pdf"){
        var up=btn("↑", false, function(){ if(i>0 && !running){ var t=q[i-1]; q[i-1]=q[i]; q[i]=t; renderList(); } }); up.classList.add("sm");
        var dn=btn("↓", false, function(){ if(i<q.length-1 && !running){ var t2=q[i+1]; q[i+1]=q[i]; q[i]=t2; renderList(); } }); dn.classList.add("sm");
        up.style.marginLeft="auto"; row.appendChild(up); row.appendChild(dn);
      }
      var rm=document.createElement("button"); rm.type="button"; uiStamp(rm,"Remove");
      rm.addEventListener("click", function(){ if(running) return; q.splice(i,1); renderList(); });
      row.appendChild(rm); list.appendChild(row);
    });
  }

  function addFiles(files){
    var added=0, skipped=0;
    Array.prototype.forEach.call(files||[], function(f){
      if(!matches(f)){ skipped++; return; }
      queues[active].push({file:f, status:"queued", note:""});
      added++;
    });
    if(added) renderList();
    if(skipped) toast(skipped+" file(s) skipped — not "+(active==="photo"?"images":"PDFs")+" for this recipe.");
    else if(added) toast("Added "+added+" file(s) to the "+RECIPES[active].label+" queue.");
  }

  function setRecipe(r){
    if(running) return;
    active=r;
    tabPhoto.className="btn"+(r==="photo"?" primary":"");
    tabPdf.className="btn"+(r==="pdf"?" primary":"");
    optPhoto.style.display=r==="photo"?"":"none";
    optPdf.style.display=r==="pdf"?"":"none";
    drop.textContent=r==="photo"
      ? "Drop photos or a whole folder here — or click to choose"
      : "Drop PDFs or a whole folder here — or click to choose";
    runBtn.textContent=r==="photo"?"Run Photo Pack":"Run PDF Pack";
    renderList();
  }

  /* --- folder intake: File System Access API, then webkit entries, then plain files --- */
  function walkEntry(entry, acc){
    return new Promise(function(res){
      if(entry.isFile){ entry.file(function(f){ acc.push(f); res(); }, function(){ res(); }); }
      else if(entry.isDirectory){
        var reader=entry.createReader();
        (function readAll(){
          reader.readEntries(function(es){
            if(!es.length){ res(); return; }
            Promise.all(es.map(function(e){ return walkEntry(e, acc); })).then(readAll, readAll);
          }, function(){ res(); });
        })();
      } else res();
    });
  }

  async function pickFolder(){
    if(window.showDirectoryPicker){
      try{
        var dir=await window.showDirectoryPicker();
        var files=[];
        async function walk(d){
          for await (var h of d.values()){
            if(h.kind==="file"){ try{ files.push(await h.getFile()); }catch(e){} }
            else if(h.kind==="directory"){ await walk(h); }
          }
        }
        await walk(dir);
        addFiles(files);
        return;
      }catch(e){ if(e && e.name==="AbortError") return; /* fall through to the input */ }
    }
    fiFolder.click();
  }

  drop.addEventListener("click", function(){ (active==="photo"?fiPhoto:fiPdf).click(); });
  ["dragenter","dragover"].forEach(function(ev){ drop.addEventListener(ev, function(e){ e.preventDefault(); drop.style.borderColor="#0071e3"; }); });
  ["dragleave","drop"].forEach(function(ev){ drop.addEventListener(ev, function(e){ e.preventDefault(); drop.style.borderColor=""; }); });
  drop.addEventListener("drop", function(e){
    var items=e.dataTransfer && e.dataTransfer.items, files=[];
    if(items && items.length && items[0].webkitGetAsEntry){
      var entries=[];
      for(var i=0;i<items.length;i++){ var en=items[i].webkitGetAsEntry(); if(en) entries.push(en); }
      if(entries.length){
        Promise.all(entries.map(function(en){ return walkEntry(en, files); })).then(function(){ addFiles(files); });
        return;
      }
    }
    addFiles(e.dataTransfer? e.dataTransfer.files : []);
  });
  fiPhoto.addEventListener("change", function(){ addFiles(fiPhoto.files); fiPhoto.value=""; });
  fiPdf.addEventListener("change", function(){ addFiles(fiPdf.files); fiPdf.value=""; });
  fiFolder.addEventListener("change", function(){ addFiles(fiFolder.files); fiFolder.value=""; });
  window.__acceptDropped=function(f){ addFiles([f]); };

  /* ---------- Photo Pack ---------- */
  function photoOutName(file, i, total, ext){
    var pat=phPat.value.trim()||"product-{n}";
    var padLen=Math.max(3, String(total).length);
    var n=String(i+1); while(n.length<padLen) n="0"+n;
    var base=p7Base(file.name).replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")||"file";
    return pat.split("{n}").join(n).split("{name}").join(base).replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"")+"."+ext;
  }

  async function processPhoto(item, i, total){
    var maxW=Math.max(16, parseInt(phW.value,10)||1200);
    var maxH=Math.max(16, parseInt(phH.value,10)||1200);
    var mime=phFmt.value, ext=mime.split("/")[1].replace("jpeg","jpg");
    var q=Math.max(0.1, Math.min(1, (parseInt(phQ.value,10)||82)/100));
    var img=await p6Load(item.file);
    var W=img.naturalWidth, H=img.naturalHeight;
    var sc=Math.min(1, maxW/W, maxH/H);
    var w=Math.max(1, Math.round(W*sc)), h=Math.max(1, Math.round(H*sc));
    var c=p6Canvas(w,h), x=c.getContext("2d");
    if(mime==="image/jpeg"){ x.fillStyle="#ffffff"; x.fillRect(0,0,w,h); }
    x.drawImage(img,0,0,w,h);
    var wm=phWm.value.trim();
    if(wm){
      var fs=Math.max(14, Math.round(w/28));
      x.font="700 "+fs+"px Inter, system-ui, sans-serif";
      x.textBaseline="bottom";
      var tw=x.measureText(wm).width, pad=Math.max(12, Math.round(w*0.02));
      var pos=phWmPos.value, wx, wy;
      if(pos==="bl"){ x.textAlign="left"; wx=pad; wy=h-pad; }
      else if(pos==="bc"){ x.textAlign="center"; wx=w/2; wy=h-pad; }
      else if(pos==="tc"){ x.textAlign="center"; wx=w/2; wy=pad+fs; }
      else if(pos==="center"){ x.textAlign="center"; wx=w/2; wy=h/2+fs/2; }
      else { x.textAlign="right"; wx=w-pad; wy=h-pad; }
      x.shadowColor="rgba(0,0,0,0.45)"; x.shadowBlur=4; x.shadowOffsetY=1;
      x.fillStyle="rgba(255,255,255,0.85)";
      x.fillText(wm, wx, wy);
      x.shadowColor="transparent"; x.shadowBlur=0; x.shadowOffsetY=0;
    }
    var blob=await new Promise(function(res){ c.toBlob(res, mime, q); });
    if(!blob) throw new Error("Export failed");
    return {blob:blob, name:photoOutName(item.file, i, total, ext), note:w+" × "+h+" · "+fmtBytes(blob.size)};
  }

  async function runPhoto(q){
    /* JSZip is only needed for the single .zip download — if it didn't load
       (offline / CDN blocked), still process every photo and download the
       finished files individually instead of refusing to run at all. */
    var hasZip=typeof window.JSZip!=="undefined";
    var zip=hasZip? new JSZip() : null, done=0, failed=0, outBytes=0;
    var results=[];
    for(var i=0;i<q.length;i++){
      var item=q[i];
      item.status="processing"; item.note=""; renderList();
      setBar(i/q.length, "Processing "+(i+1)+" of "+q.length+" — "+item.file.name);
      try{
        var r=await processPhoto(item, i, q.length);
        results.push(r);
        if(zip) zip.file(r.name, r.blob);
        item.status="done"; item.note=r.note; done++; outBytes+=r.blob.size;
      }catch(e){ item.status="failed"; item.note=e.message||"Failed"; failed++; }
      renderList();
    }
    if(!done) return {done:done, failed:failed, outBytes:0};
    if(!zip){
      setBar(1,"Downloading "+done+" file(s)…");
      results.forEach(function(r){ download(r.blob, r.name); });
      return {done:done, failed:failed, outBytes:outBytes, noZip:true};
    }
    setBar(1,"Zipping "+done+" file(s)…");
    var zb=await zip.generateAsync({type:"blob"});
    download(zb, "photo-pack.zip");
    return {done:done, failed:failed, outBytes:zb.size};
  }

  /* ---------- PDF Pack ---------- */
  async function runPdf(q){
    if(!libGuard("PDFLib","pdf-lib")) return null;
    var out=await PDFLib.PDFDocument.create();
    var fonts={reg:await out.embedFont(PDFLib.StandardFonts.Helvetica), bold:await out.embedFont(PDFLib.StandardFonts.HelveticaBold)};
    var done=0, failed=0, totalPages=0;
    for(var i=0;i<q.length;i++){
      var item=q[i];
      item.status="processing"; item.note=""; renderList();
      setBar(i/q.length, "Merging "+(i+1)+" of "+q.length+" — "+item.file.name);
      try{
        var src=await PDFLib.PDFDocument.load(await readBuf(item.file), {ignoreEncryption:true});
        var pages=await out.copyPages(src, src.getPageIndices());
        pages.forEach(function(pg){ out.addPage(pg); });
        var n=src.getPageCount(); totalPages+=n;
        item.status="done"; item.note=n+" page"+(n===1?"":"s"); done++;
      }catch(e){ item.status="failed"; item.note=e.message||"Failed"; failed++; }
      renderList();
    }
    if(!done) return {done:done, failed:failed, outBytes:0, pages:0};
    var pages2=out.getPages(), total=pages2.length;
    var start=Math.max(1, parseInt(pdfStart.value,10)||1);
    var wmText=p7Safe(pdfWm.value.trim());
    var wmOp=parseFloat(pdfWmOp.value)||0.15;
    pages2.forEach(function(pg, idx){
      var sz=pg.getSize(), W=sz.width, H=sz.height;
      if(pdfNums.checked){
        var num=start+idx, label;
        if(pdfFmt.value==="n") label=""+num;
        else if(pdfFmt.value==="pageN") label="Page "+num;
        else if(pdfFmt.value==="slash") label=num+" / "+(start+total-1);
        else label="Page "+num+" of "+(start+total-1);
        var size=11, tw=fonts.reg.widthOfTextAtSize(label, size);
        var pos=p7Pos(pdfPos.value, W, H, tw, size, 30);
        pg.drawText(label, {x:pos.x, y:pos.y, size:size, font:fonts.reg, color:PDFLib.rgb(0.25,0.23,0.19)});
      }
      if(wmText){
        var wsize=54, wtw=fonts.bold.widthOfTextAtSize(wmText, wsize);
        pg.drawText(wmText, {x:(W-wtw)/2, y:(H-wsize)/2, size:wsize, font:fonts.bold, color:p7HexColor("#C62828", PDFLib.rgb(0.78,0.16,0.16)), opacity:wmOp, rotate:PDFLib.degrees(38)});
      }
    });
    setBar(1,"Saving merged PDF…");
    var bytes=await out.save();
    var name=(pdfName.value.trim()||"merged.pdf").replace(/\.pdf$/i,"")+".pdf";
    download(new Blob([bytes],{type:"application/pdf"}), name);
    return {done:done, failed:failed, outBytes:bytes.length, pages:totalPages};
  }

  /* ---------- run ---------- */
  async function runAll(){
    if(running) return;
    var q=queues[active];
    if(!q.length){ msg(m,"err","Add some "+(active==="photo"?"images":"PDFs")+" to the queue first."); return; }
    if(active==="pdf" && q.length<2){ msg(m,"err","PDF Pack needs at least two PDFs to merge."); return; }
    running=true; runBtn.disabled=true; clearBtn.disabled=true;
    stats.hidden=true; hideMsg(m);
    var t0=Date.now(), res=null;
    try{
      res=active==="photo"? await runPhoto(q) : await runPdf(q);
    }catch(e){ msg(m,"err","Batch failed: "+(e.message||e)); }
    running=false; runBtn.disabled=false; clearBtn.disabled=false;
    setBar(res?1:0, res?"Done.":"");
    renderList();
    if(!res) return;
    var secs=((Date.now()-t0)/1000).toFixed(1);
    var cells=[[res.done,"Files done"],[res.failed,"Failed"],[fmtBytes(res.outBytes),"Output size"],[secs+" s","Time"]];
    if(res.pages) cells.push([res.pages,"Pages merged"]);
    stats.hidden=false;
    stats.innerHTML=kvStats(cells);
    if(res.done && !res.failed) msg(m,"ok",RECIPES[active].label+" finished — "+res.done+" file(s) in "+secs+" s, "+fmtBytes(res.outBytes)+" downloaded. Everything stayed on your device."+(res.noZip?" The ZIP library didn't load, so the files downloaded individually instead of one .zip.":""));
    else if(res.done) msg(m,"info",res.done+" file(s) done, "+res.failed+" failed — see the queue for details.");
    else msg(m,"err","Nothing could be processed — check the files and try again.");
  }

  setRecipe("photo");
};
