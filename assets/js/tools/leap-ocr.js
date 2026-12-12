/* Toolnest — OCR — Image & Scanned PDF to Text (+ Searchable PDF)
   One builder: BUILDERS["ocr-text"].
   Lazy-loads Tesseract.js v5 (WASM) from this site ONLY on first use of
   this tool — nothing is fetched at page load and nothing ever leaves
   the device. The engine, worker, WASM core and language data are all
   self-hosted (assets/vendor/tesseract.min.js, worker.min.js,
   tesseract-core.wasm.js/.wasm; assets/ocr/<lang>.traineddata.gz in the
   _int variant), populated at build time by scripts/fetch-vendor.js.
   The prototype build hosts eng + ara only; the full build hosts all 31
   UI languages, so other language codes fail locally until then.
   PDFs are rendered with the project's lazy pdf.js loader (p6LoadPdfJs /
   p7RenderPage) and searchable PDFs are written with pdf-lib, both already
   used elsewhere in the project. Classic script, globals shared.
*/
"use strict";

BUILDERS["ocr-text"]=function(root){
  /* Local vendor paths (Phase 3, fix 6). siteBase() lives in
     tools-shared.js (loaded before this file); the typeof guard keeps
     the builder from throwing if it is ever loaded standalone. */
  var _base=(typeof siteBase==="function") ? siteBase() : "";
  var TESS_URL=_base+"/assets/vendor/tesseract.min.js";
  var TESS_WORKER=_base+"/assets/vendor/worker.min.js";
  var TESS_CORE=_base+"/assets/vendor/tesseract-core.wasm.js";
  var TESS_LANG=_base+"/assets/ocr"; /* worker fetches <langPath>/<lang>.traineddata.gz */
  var LANGS=[
    ["eng","English"],["ara","Arabic — العربية"],["chi_sim","Chinese (Simplified) — 简体中文"],
    ["chi_tra","Chinese (Traditional) — 繁體中文"],["deu","German — Deutsch"],["fra","French — Français"],
    ["spa","Spanish — Español"],["ita","Italian — Italiano"],["por","Portuguese — Português"],
    ["rus","Russian — Русский"],["ukr","Ukrainian — Українська"],["pol","Polish — Polski"],
    ["ces","Czech — Čeština"],["ell","Greek — Ελληνικά"],["tur","Turkish — Türkçe"],
    ["fas","Persian — فارسی"],["heb","Hebrew — עברית"],["hin","Hindi — हिन्दी"],
    ["ben","Bengali — বাংলা"],["tam","Tamil — தமிழ்"],["urd","Urdu — اردو"],
    ["jpn","Japanese — 日本語"],["kor","Korean — 한국어"],["vie","Vietnamese — Tiếng Việt"],
    ["tha","Thai — ไทย"],["ind","Indonesian — Bahasa Indonesia"],["nld","Dutch — Nederlands"],
    ["swe","Swedish — Svenska"],["nor","Norwegian — Norsk"],["dan","Danish — Dansk"],
    ["fin","Finnish — Suomi"]
  ];
  var MAX_MP_MOBILE=8, MAX_PAGES_MOBILE=20, MAX_IMG_MB=30, MAX_PDF_MB=100;

  var p=panel("Recognise text from an image or a scanned PDF");
  var fi=fileInput("image/*,.pdf,application/pdf");
  p.appendChild(field("Choose an image (PNG, JPG, WebP) or a scanned PDF", fi));
  p.appendChild(el("div","hint","Everything runs on your device — the file is never uploaded. The OCR engine (Tesseract.js) is loaded from this site the first time you use this tool, then cached by your browser."));
  var langSel=select(LANGS,"eng");
  p.appendChild(field("Document language", langSel));
  var customLang=textInput("Optional — another Tesseract code, e.g. lat or eng+fra","");
  p.appendChild(field("Other language code (overrides the list above)", customLang, "Tesseract supports 100+ languages. Type a 3-letter code, or combine two with +, e.g. eng+fra."));
  var searchCb=el("input"); searchCb.type="checkbox"; searchCb.checked=true;
  var searchLabel=el("label","ck"); searchLabel.appendChild(searchCb);
  searchLabel.appendChild(document.createTextNode(" Make a searchable PDF — overlay the recognised text as an invisible layer on the original pages"));
  p.appendChild(searchLabel);
  p.appendChild(el("div","hint","For a plain image, the searchable PDF is a new file with your image plus the invisible text layer. For a PDF, the text layer is added to a copy of your original file."));

  var preview=el("img","preview"); preview.style.maxWidth="100%"; preview.style.display="none";
  p.appendChild(preview);
  var info=el("div","kv"); info.hidden=true; p.appendChild(info);

  /* Progress: thin blue bar + status line (inline styles, no new CSS). */
  var progWrap=el("div"); progWrap.style.marginTop="12px"; progWrap.hidden=true;
  var progTrack=el("div"); progTrack.style.height="8px"; progTrack.style.borderRadius="999px"; progTrack.style.background="var(--surface2)"; progTrack.style.border="1px solid var(--line)"; progTrack.style.overflow="hidden";
  var progFill=el("div"); progFill.style.height="100%"; progFill.style.width="0%"; progFill.style.background="#0071e3"; progFill.style.borderRadius="999px"; progFill.style.transition="width .2s ease";
  progTrack.appendChild(progFill); progWrap.appendChild(progTrack);
  var progText=el("div","hint"); progText.style.marginTop="6px"; progWrap.appendChild(progText);
  p.appendChild(progWrap);

  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Recognised text — you can edit it before copying or downloading"));
  var out=area("Recognised text will appear here…", true);
  p.appendChild(out);
  var m=msgBox(); p.appendChild(m);

  var row=btnRow();
  var runBtn=btn("Extract text", true, function(){ startRun(false); });
  var cancelBtn=btn("Cancel", false, function(){ cancelRun(); }); cancelBtn.disabled=true;
  var confirmBtn=btn("Continue anyway — this may be slow", false, function(){ startRun(true); });
  confirmBtn.style.display="none";
  row.appendChild(runBtn); row.appendChild(cancelBtn); row.appendChild(confirmBtn);
  row.appendChild(btn("Copy text", false, function(){ if(out.value) copyText(out.value); }));
  row.appendChild(btn("Download .txt", false, function(){ if(out.value) downloadText(out.value, baseName()+"-ocr.txt"); }));
  var pdfBtn=btn("Download searchable PDF", false, function(){ makeSearchablePdf(); });
  pdfBtn.disabled=true;
  row.appendChild(pdfBtn);
  p.appendChild(row);
  root.appendChild(p);

  /* ---------- state ---------- */
  var state={kind:null, file:null, img:null, imgUrl:null, buf:null, pdf:null, pages:0,
    results:null /* [{text, words, w, h}] per page, in order */, running:false,
    cancelled:false, confirmed:false, worker:null, workerLang:null, engineState:"idle" /* idle|loading|ready|failed */};
  var enginePromise=null;

  function baseName(){ return p7Base(state.file? state.file.name : "ocr"); }
  function isSmallScreen(){ return window.innerWidth<700 || (window.matchMedia && window.matchMedia("(max-width: 700px)").matches); }
  function setProgress(frac, text){
    progWrap.hidden=false;
    progFill.style.width=Math.max(0, Math.min(100, Math.round(frac*100)))+"%";
    progText.textContent=text||"";
  }
  function setBusy(busy){
    state.running=busy;
    runBtn.disabled=busy; cancelBtn.disabled=!busy; confirmBtn.style.display="none";
  }

  /* ---------- lazy engine load (first use only) ---------- */
  function loadEngine(){
    if(window.Tesseract){ state.engineState="ready"; return Promise.resolve(window.Tesseract); }
    if(enginePromise) return enginePromise;
    state.engineState="loading";
    enginePromise=new Promise(function(res, rej){
      var s=document.createElement("script");
      s.src=TESS_URL;
      var timer=setTimeout(function(){ rej(new Error("load timed out")); }, 45000);
      s.onload=function(){ clearTimeout(timer); if(window.Tesseract){ state.engineState="ready"; res(window.Tesseract); } else rej(new Error("loaded but Tesseract is missing")); };
      s.onerror=function(){ clearTimeout(timer); state.engineState="failed"; rej(new Error("script failed to load")); };
      document.head.appendChild(s);
    });
    enginePromise.catch(function(){ state.engineState="failed"; enginePromise=null; });
    return enginePromise;
  }

  function langCode(){
    var custom=customLang.value.trim().toLowerCase();
    if(custom){
      if(!/^[a-z_]+(\+[a-z_]+)*$/.test(custom)) throw new Error("That language code doesn't look right — use 3-letter codes like lat, or eng+fra to combine two.");
      return custom;
    }
    return langSel.value;
  }

  async function getWorker(lang){
    if(state.worker && state.workerLang===lang) return state.worker;
    if(state.worker){ try{ await state.worker.terminate(); }catch(e){} state.worker=null; }
    var T=window.Tesseract;
    var worker=await T.createWorker(lang, T.OEM.LSTM_ONLY, {
      workerPath: TESS_WORKER,
      corePath: TESS_CORE,
      langPath: TESS_LANG,
      logger:function(lg){
        if(state.cancelled) return;
        var frac=0, label=String(lg.status||"");
        if(lg.status==="recognizing text") frac=lg.progress||0;
        else if(lg.status==="loading language traineddata") frac=(lg.progress||0)*0.2;
        else if(lg.status==="loading tesseract core") frac=(lg.progress||0)*0.1;
        var base=(state.pageIdx||0)/Math.max(1, state.pageTotal||1);
        var span=1/Math.max(1, state.pageTotal||1);
        setProgress(base+span*frac, "Page "+((state.pageIdx||0)+1)+" of "+(state.pageTotal||1)+" — "+label+(lg.status==="recognizing text"? " "+Math.round((lg.progress||0)*100)+"%":""));
      }
    });
    state.worker=worker; state.workerLang=lang;
    return worker;
  }

  /* ---------- file intake ---------- */
  function resetResults(){
    state.results=null; out.value=""; stats.hidden=true; pdfBtn.disabled=true;
    progWrap.hidden=true; progFill.style.width="0%";
  }

  function handle(file){
    if(!file) return;
    if(state.running){ toast("OCR is running — wait for it to finish or cancel it first"); return; }
    resetResults(); state.confirmed=false; hideMsg(m);
    var isPdf=/\.pdf$/i.test(file.name) || file.type==="application/pdf";
    var isImg=/^image\//.test(file.type) || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name);
    if(!isPdf && !isImg){ msg(m,"err","That file isn't an image or a PDF — try a PNG, JPG, WebP or PDF file."); return; }
    if(isImg && file.size>MAX_IMG_MB*1048576){ msg(m,"err","That image is over "+MAX_IMG_MB+" MB — please use a smaller file (or compress it first with Image Compressor)."); return; }
    if(isPdf && file.size>MAX_PDF_MB*1048576){ msg(m,"err","That PDF is over "+MAX_PDF_MB+" MB — please use a smaller file."); return; }
    state.file=file; state.kind=isPdf?"pdf":"image";
    if(isImg){
      loadImageFile(file, function(img, url){
        if(state.imgUrl) URL.revokeObjectURL(state.imgUrl);
        state.img=img; state.imgUrl=url;
        preview.src=url; preview.style.display="block";
        var mp=(img.naturalWidth*img.naturalHeight/1e6);
        info.hidden=false;
        info.innerHTML=kvStats([[img.naturalWidth+" × "+img.naturalHeight,"Image size"],[mp.toFixed(1)+" MP","Pixels"],[fmtBytes(file.size),"File size"]]);
        msg(m,"ok","Loaded “"+file.name+"” — pick a language and press Extract text.");
        warnIfHeavy(mp, 0);
      });
    } else {
      preview.style.display="none";
      msg(m,"info","Reading “"+file.name+"”…");
      file.arrayBuffer().then(function(buf){
        state.buf=buf;
        return p7JsDoc(buf);
      }).then(function(pdf){
        state.pdf=pdf; state.pages=pdf.numPages;
        info.hidden=false;
        info.innerHTML=kvStats([[pdf.numPages,"Pages"],[fmtBytes(file.size),"File size"]]);
        msg(m,"ok","Loaded “"+file.name+"” — "+pdf.numPages+" page"+(pdf.numPages===1?"":"s")+" to recognise.");
        warnIfHeavy(0, pdf.numPages);
      }).catch(function(e){
        msg(m,"err","Could not read that PDF: "+(e&&e.message?e.message:e)+". If it is password-protected, unlock it first.");
      });
    }
  }

  /* Honest mobile caps: warn, don't crash — user confirms to proceed. */
  function warnIfHeavy(mp, pages){
    if(!isSmallScreen()) return;
    if(mp>MAX_MP_MOBILE){
      msg(m,"info","This image is "+mp.toFixed(1)+" MP — over the "+MAX_MP_MOBILE+" MP we recommend on a phone. OCR will still run, but it may be slow and use a lot of memory. Press “Continue anyway” on Extract text, or use a smaller image.");
      return;
    }
    if(pages>MAX_PAGES_MOBILE){
      msg(m,"info","This PDF has "+pages+" pages — over the "+MAX_PAGES_MOBILE+" pages we recommend on a phone. OCR will still run page by page, but it may take a while. Press “Continue anyway” on Extract text, or split the PDF first.");
    }
  }
  function heavyBlocked(){
    if(!isSmallScreen() || state.confirmed) return false;
    if(state.kind==="image" && state.img && (state.img.naturalWidth*state.img.naturalHeight/1e6)>MAX_MP_MOBILE) return true;
    if(state.kind==="pdf" && state.pages>MAX_PAGES_MOBILE) return true;
    return false;
  }

  /* ---------- pre-scale: letters ~30px tall, cap the long side ---------- */
  function prepCanvas(srcCanvas, srcW, srcH){
    var longSide=Math.max(srcW, srcH), shortSide=Math.min(srcW, srcH), scale=1;
    if(longSide>3000) scale=3000/longSide;
    else if(shortSide<1000) scale=Math.min(2, 3000/longSide); /* upscale small scans so letters grow towards ~30px tall */
    var w=Math.max(1, Math.round(srcW*scale)), h=Math.max(1, Math.round(srcH*scale));
    var cv=p6Canvas(w, h), ctx=cv.getContext("2d");
    ctx.fillStyle="#ffffff"; ctx.fillRect(0,0,w,h);
    try{ ctx.filter="grayscale(100%) contrast(1.08)"; }catch(e){}
    ctx.drawImage(srcCanvas, 0, 0, w, h);
    try{ ctx.filter="none"; }catch(e){}
    return cv;
  }
  function imageToCanvas(img){
    var cv=p6Canvas(img.naturalWidth, img.naturalHeight);
    cv.getContext("2d").drawImage(img, 0, 0);
    return cv;
  }

  /* ---------- run ---------- */
  function cancelRun(){
    state.cancelled=true;
    if(state.worker){ var w=state.worker; state.worker=null; state.workerLang=null; w.terminate().catch(function(){}); }
    setBusy(false); progWrap.hidden=true;
    msg(m,"info","OCR cancelled.");
  }

  async function startRun(confirmed){
    if(state.running) return;
    if(!state.file){ msg(m,"err","Choose an image or a scanned PDF first."); return; }
    if(!confirmed && heavyBlocked()){
      confirmBtn.style.display="";
      msg(m,"info","This file is above the size we recommend on a phone — press “Continue anyway” if you still want to run it, or use a smaller file.");
      return;
    }
    state.confirmed=!!confirmed || state.confirmed;
    var lang;
    try{ lang=langCode(); }catch(e){ msg(m,"err",e.message); return; }
    state.cancelled=false; setBusy(true); resetResults();
    hideMsg(m);
    try{
      setProgress(0.02, "Loading the OCR engine…");
      await loadEngine();
      if(state.cancelled) return;
      setProgress(0.05, "Preparing the "+(lang.indexOf("+")>-1?"languages":"language")+" “"+lang+"”…");
      var worker=await getWorker(lang);
      if(state.cancelled) return;
      var pages=[];
      if(state.kind==="image"){
        state.pageTotal=1; state.pageIdx=0;
        var cv=prepCanvas(imageToCanvas(state.img), state.img.naturalWidth, state.img.naturalHeight);
        var res=await worker.recognize(cv);
        if(state.cancelled) return;
        pages.push({text:res.data.text||"", words:res.data.words||[], conf:res.data.confidence||0, w:cv.width, h:cv.height});
      } else {
        state.pageTotal=state.pages;
        for(var i=1;i<=state.pages;i++){
          if(state.cancelled) return;
          state.pageIdx=i-1;
          setProgress((i-1)/state.pages, "Rendering page "+i+" of "+state.pages+"…");
          var pg=await state.pdf.getPage(i), vp=pg.getViewport({scale:1});
          var scale=Math.min(2.5, 3000/Math.max(vp.width, vp.height));
          var rendered=await p7RenderPage(state.pdf, i, scale);
          if(state.cancelled) return;
          var pcv=prepCanvas(rendered, rendered.width, rendered.height);
          var r2=await worker.recognize(pcv);
          if(state.cancelled) return;
          pages.push({text:r2.data.text||"", words:r2.data.words||[], conf:r2.data.confidence||0, w:pcv.width, h:pcv.height});
        }
      }
      state.results=pages;
      var full=pages.map(function(pg, idx){
        var t=(pg.text||"").trim();
        return pages.length>1? ("— Page "+(idx+1)+" —\n"+t) : t;
      }).join("\n\n");
      out.value=full;
      var words=full.trim()? full.trim().split(/\s+/).length : 0;
      var avgConf=pages.length? Math.round(pages.reduce(function(a,pg){ return a+(pg.conf||0); },0)/pages.length) : 0;
      stats.hidden=false;
      stats.innerHTML=kvStats([
        [pages.length, pages.length===1?"Page":"Pages"],
        [words,"Words"],[full.length,"Characters"],
        [avgConf? avgConf+"%":"—","Confidence"]
      ]);
      progWrap.hidden=true;
      setBusy(false);
      if(!full.trim()){
        msg(m,"info","No text was recognised — the image may be blank, too blurry, or in a different language than “"+lang+"”. Try the right language, or a sharper scan.");
      } else {
        pdfBtn.disabled=false;
        msg(m,"ok","Recognised "+words+" words"+(pages.length>1?" across "+pages.length+" pages":"")+" (confidence "+(avgConf||"—")+"%). The text above is editable — fix anything, then copy, download, or make a searchable PDF.");
      }
    }catch(e){
      setBusy(false); progWrap.hidden=true;
      if(state.cancelled) return;
      var em=String((e&&e.message)||e||"");
      if(state.engineState==="failed" || /load|network|fetch|failed to fetch|script failed/i.test(em)){
        msg(m,"err","OCR engine could not be loaded — check your connection and try again.");
      } else if(/language|traineddata|loadLanguage/i.test(em)){
        msg(m,"err","Could not load the “"+lang+"” language data — it may not be hosted on this site yet (only the interface languages are), or the code may not be a valid Tesseract language (e.g. eng, ara, fra).");
      } else {
        msg(m,"err","OCR failed: "+em);
      }
    }
  }

  /* ---------- searchable PDF (invisible text layer via pdf-lib) ---------- */
  async function makeSearchablePdf(){
    if(!state.results || !state.results.length){ msg(m,"err","Extract text first."); return; }
    if(!libGuard("PDFLib","pdf-lib")) return;
    msg(m,"info","Building your searchable PDF…");
    try{
      var doc, pageW, pageH, i, pg;
      var helv=null;
      if(state.kind==="pdf"){
        doc=await PDFLib.PDFDocument.load(state.buf.slice(0), {ignoreEncryption:true});
        helv=await doc.embedFont(PDFLib.StandardFonts.Helvetica);
        for(i=0;i<state.results.length;i++){
          pg=doc.getPage(i);
          var size=pg.getSize(); pageW=size.width; pageH=size.height;
          overlayWords(pg, state.results[i], pageW, pageH, helv);
        }
      } else {
        doc=await PDFLib.PDFDocument.create();
        helv=await doc.embedFont(PDFLib.StandardFonts.Helvetica);
        var imgBytes=await state.file.arrayBuffer();
        var embedded;
        if(/\.png$/i.test(state.file.name) || state.file.type==="image/png") embedded=await doc.embedPng(imgBytes);
        else embedded=await doc.embedJpg(imgBytes);
        var iw=embedded.width, ih=embedded.height, sc=Math.min(1, 1000/Math.max(iw, ih));
        var pw=Math.round(iw*sc), ph=Math.round(ih*sc);
        pg=doc.addPage([pw, ph]);
        pg.drawImage(embedded, {x:0, y:0, width:pw, height:ph});
        overlayWords(pg, state.results[0], pw, ph, helv);
      }
      var bytes=await doc.save();
      download(new Blob([bytes],{type:"application/pdf"}), baseName()+"-searchable.pdf");
      msg(m,"ok","Searchable PDF downloaded — "+fmtBytes(bytes.length)+". The text layer is invisible, so the pages look unchanged, but you can now search and copy text from them.");
    }catch(e){
      msg(m,"err","Searchable PDF failed: "+(e&&e.message?e.message:e));
    }
    /* Words are placed at their recognised positions; opacity 0 keeps the
       page looking identical while the text stays searchable/selectable.
       Each recognised line is drawn as ONE text string, in reading order
       (top-to-bottom lines). Drawing word-by-word made text extractors
       split the page into phantom columns and scramble the reading order;
       a single string per line extracts correctly everywhere (verified
       with pdftotext -raw, -layout and plain modes). The string is sized
       to the line height and shrunk if needed so it spans roughly the
       visible line, keeping selection highlights close to the words. */
    function overlayWords(page, result, wPt, hPt, fontObj){
      var sx=wPt/result.w, sy=hPt/result.h;
      var words=(result.words||[]).filter(function(wd){ return (wd.text||"").trim() && wd.bbox; });
      if(!words.length) return;
      function med(arr){ var a=arr.slice().sort(function(x,y){ return x-y; }); return a[Math.floor(a.length/2)]||0; }
      var medH=med(words.map(function(wd){ return Math.max(1, wd.bbox.y1-wd.bbox.y0); }));
      var sorted=words.slice().sort(function(a,b){
        var ay=(a.bbox.y0+a.bbox.y1)/2, by=(b.bbox.y0+b.bbox.y1)/2;
        return (ay-by) || (a.bbox.x0-b.bbox.x0);
      });
      var lines=[], cur=null;
      sorted.forEach(function(wd){
        var cy=(wd.bbox.y0+wd.bbox.y1)/2;
        if(!cur || Math.abs(cy-cur.cy)>Math.max(6, medH*0.5)){ cur={cy:cy, words:[wd]}; lines.push(cur); }
        else { cur.words.push(wd); cur.cy=(cur.cy*(cur.words.length-1)+cy)/cur.words.length; }
      });
      lines.forEach(function(ln){
        ln.words.sort(function(a,b){ return a.bbox.x0-b.bbox.x0; });
        var h=med(ln.words.map(function(wd){ return Math.max(1, wd.bbox.y1-wd.bbox.y0); }));
        var size=Math.max(4, Math.min(72, h*sy));
        var y1=Math.max.apply(null, ln.words.map(function(wd){ return wd.bbox.y1; }));
        var baseline=hPt-(y1-0.22*h)*sy; /* bbox bottom sits below the baseline by ~a descender */
        var text=ln.words.map(function(wd){ return wd.text.trim(); }).join(" ");
        var x0=Math.max(0, ln.words[0].bbox.x0*sx);
        var span=(ln.words[ln.words.length-1].bbox.x1-ln.words[0].bbox.x0)*sx;
        try{
          var tw=fontObj.widthOfTextAtSize(text, size);
          if(tw>span && tw>0) size=Math.max(4, size*span/tw);
        }catch(e2){}
        try{
          page.drawText(text, {x:x0, y:baseline, size:size, font:fontObj, opacity:0});
        }catch(e3){ /* skip a line that won't draw rather than failing the file */ }
      });
    }
  }

  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
  /* Free the worker when the user leaves the tool (same pattern as other
     builders' interval cleanup). */
  var chk=setInterval(function(){
    if(!document.body.contains(root)){
      clearInterval(chk);
      if(state.worker){ state.worker.terminate().catch(function(){}); state.worker=null; }
    }
  }, 1000);
};
