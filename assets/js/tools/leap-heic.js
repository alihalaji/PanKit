/* Toolnest — HEIC to JPG/PNG (batch) — leap cycle
   Converts iPhone HEIC/HEIF photos to JPG or PNG, entirely in the browser.
   Uses heic2any (WASM build of libheif), lazy-loaded only on first use —
   never on page load. The library is self-hosted at
   assets/vendor/heic2any.min.js (heic2any 0.0.4, MIT; bundles libheif,
   LGPLv3 — file is unmodified from the npm package), so the tool works
   offline. No uploads, no other network calls.
   Classic script; globals (el, panel, field, select, range, fileInput, btn,
   btnRow, msgBox, msg, hideMsg, toast, download, fmtBytes, esc, libGuard,
   BUILDERS) are shared with the rest of the app.
*/
"use strict";

BUILDERS["heic-to-jpg"]=function(root){
  /* Absolute from the site base (Phase 4 fix): a relative path 404s on
     a direct landing at /Toolnest/tools/heic-to-jpg/. siteBase() lives
     in tools-shared.js, same pattern as pdf.js / Tesseract. */
  var HEIC_LOCAL=(typeof siteBase==="function"?siteBase():"")+"/assets/vendor/heic2any.min.js";
  var heicLoad=null; /* cached Promise<true> — one load, ever */

  function loadScript(src){
    return new Promise(function(resolve, reject){
      var s=document.createElement("script");
      s.src=src; s.async=true;
      s.onload=function(){ resolve(true); };
      s.onerror=function(){ reject(new Error("load failed: "+src)); };
      document.head.appendChild(s);
    });
  }

  function loadHeic2any(){
    if(typeof window.heic2any!=="undefined") return Promise.resolve(true);
    if(heicLoad) return heicLoad;
    /* Self-hosted (works offline); no third-party fallback. */
    heicLoad=loadScript(HEIC_LOCAL).then(function(){
      if(typeof window.heic2any==="undefined") throw new Error("heic2any missing after load");
      return true;
    });
    heicLoad.catch(function(){ heicLoad=null; }); /* allow a retry after a failure */
    return heicLoad;
  }

  /* HEIC/HEIF files start with a 4-byte box size, then "ftyp", then a brand
     such as heic, heix, hevc, hevx, mif1, mif2 or msf1. Extension alone is
     not trusted — a renamed JPG must be caught here, not by the decoder. */
  function isHeic(file, cb){
    var name=(file.name||"").toLowerCase();
    var ext=/\.(heic|heif)$/i.test(name);
    var head=file.slice(0,12);
    head.arrayBuffer().then(function(buf){
      var b=new Uint8Array(buf), ok=false;
      if(buf.byteLength>=12 && b[4]===0x66 && b[5]===0x74 && b[6]===0x79 && b[7]===0x70){
        var brand=String.fromCharCode(b[8],b[9],b[10],b[11]);
        ok=["heic","heix","hevc","hevx","heim","heis","hevm","hevs","mif1","mif2","msf1"].indexOf(brand)>-1;
      }
      cb(ok, ext);
    }).catch(function(){ cb(false, ext); });
  }

  function outName(name, ext, n){
    var base=String(name||"photo").replace(/\.(heic|heif)$/i,"").replace(/[\\/:*?"<>|]/g,"_")||"photo";
    return n? base+"-"+n+"."+ext : base+"."+ext;
  }

  /* ---------- UI ---------- */
  var p=panel("Choose HEIC photos");
  var fi=fileInput(".heic,.heif,image/heic,image/heif", true);
  p.appendChild(field("HEIC / HEIF files — one or many", fi, "Files never leave your device. Conversion runs locally in your browser."));
  var dirFi=document.createElement("input");
  dirFi.type="file"; dirFi.setAttribute("webkitdirectory",""); dirFi.multiple=true;
  p.appendChild(field("…or a whole folder (Chrome / Edge)", dirFi));
  p.appendChild(el("div","hint","Tip: on iPhone, share photos to Files first (choose “Original”) — AirDrop and Mail may already convert them to JPG."));

  var fmt=select([["image/jpeg","JPG — small, works everywhere"],["image/png","PNG — lossless, larger files"]], "image/jpeg");
  p.appendChild(field("Convert to", fmt));
  var q=range(10,100,92); var qv=el("span","mono","92%"); qv.style.fontWeight="700";
  var qField=field("JPEG quality — ", q); qField.querySelector("label").appendChild(qv);
  p.appendChild(qField);
  p.appendChild(el("div","hint","PNG ignores the quality slider — it is always lossless."));

  var overall=el("div"); overall.style.cssText="height:8px;border-radius:99px;background:var(--surface2);overflow:hidden;margin:14px 0 4px;display:none";
  var overallBar=el("div"); overallBar.style.cssText="height:100%;width:0%;background:#0071e3;border-radius:99px;transition:width .2s ease";
  overall.appendChild(overallBar);
  var overallTxt=el("div","hint"); overallTxt.style.marginTop="6px";
  p.appendChild(overall); p.appendChild(overallTxt);

  var list=el("div"); list.style.marginTop="12px"; p.appendChild(list);
  var m=msgBox(); p.appendChild(m);

  var row=btnRow();
  var convertBtn=btn("Convert all", true, convertAll);
  var zipBtn=btn("Download all as .zip", false, downloadZip);
  var clearBtn=btn("Clear", false, clearAll);
  zipBtn.disabled=true;
  row.appendChild(convertBtn); row.appendChild(zipBtn); row.appendChild(clearBtn);
  p.appendChild(row);
  root.appendChild(p);

  /* ---------- State ---------- */
  /* items: {file, heic:bool|null, status:"queued"|"checking"|"converting"|"done"|"skipped"|"failed",
             note, blob, outName, outExt, row, statusEl, dlBtn} */
  var items=[];
  var busy=false;

  function addFiles(fileList){
    var added=0;
    Array.prototype.forEach.call(fileList||[], function(f){
      if(!f || !f.name) return;
      items.push({file:f, heic:null, status:"queued", note:"", blob:null, outName:"", outExt:"", row:null, statusEl:null, dlBtn:null});
      added++;
    });
    if(added) renderList();
    if(added===1) hideMsg(m);
    return added;
  }

  function renderList(){
    list.innerHTML="";
    items.forEach(function(it, idx){
      var r=el("div");
      r.style.cssText="display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line);flex-wrap:wrap";
      var meta=el("div"); meta.style.cssText="flex:1;min-width:180px";
      meta.innerHTML="<div style=\"font-weight:600;font-size:14px;word-break:break-all\">"+esc(it.file.name)+"</div>"+
        "<div style=\"color:var(--ink2);font-size:12.5px\">"+fmtBytes(it.file.size)+"</div>";
      var st=el("span","chip"); st.textContent=statusLabel(it);
      var dl=btn("Download", false, function(){ if(it.blob) download(it.blob, it.outName); });
      dl.style.padding="6px 12px"; dl.style.fontSize="13px";
      dl.disabled=!it.blob;
      r.appendChild(meta); r.appendChild(st); r.appendChild(dl);
      list.appendChild(r);
      it.row=r; it.statusEl=st; it.dlBtn=dl;
    });
    zipBtn.disabled=!items.some(function(it){ return !!it.blob; });
  }

  function statusLabel(it){
    if(it.status==="done") return "Done · "+fmtBytes(it.blob?it.blob.size:0);
    if(it.status==="converting") return "Converting…";
    if(it.status==="checking") return "Checking…";
    if(it.status==="skipped") return "Skipped — not HEIC";
    if(it.status==="failed") return "Failed";
    return "Queued";
  }

  function refreshItem(it){
    if(it.statusEl) it.statusEl.textContent=statusLabel(it);
    if(it.dlBtn) it.dlBtn.disabled=!it.blob;
    zipBtn.disabled=!items.some(function(x){ return !!x.blob; });
  }

  function setProgress(done, total){
    if(!total){ overall.style.display="none"; overallTxt.textContent=""; return; }
    overall.style.display="block";
    overallBar.style.width=Math.round(done/total*100)+"%";
    overallTxt.textContent=done+" of "+total+" converted";
    if(done>=total) overallTxt.textContent=total+" converted — download each file, or all of them as one .zip.";
  }

  function clearAll(){
    if(busy) return;
    items=[]; list.innerHTML=""; setProgress(0,0); hideMsg(m); zipBtn.disabled=true;
    fi.value=""; dirFi.value="";
  }

  /* ---------- Conversion ---------- */
  function convertAll(){
    if(busy) return;
    var todo=items.filter(function(it){ return it.status==="queued" || it.status==="failed"; });
    if(!items.length){ msg(m,"err","Choose one or more .heic / .heif files first."); return; }
    if(!todo.length){ msg(m,"info","Everything is already converted — add more files, or download the results."); return; }
    busy=true; convertBtn.disabled=true; hideMsg(m);
    setProgress(items.filter(function(it){ return it.status==="done"; }).length, items.length);
    var doneCount=items.filter(function(it){ return it.status==="done"; }).length;

    function failAllLib(){
      busy=false; convertBtn.disabled=false;
      msg(m,"err","Couldn’t load the HEIC converter — check your connection and try again. (heic2any)");
    }

    loadHeic2any().then(function(){
      var chain=Promise.resolve();
      todo.forEach(function(it){
        chain=chain.then(function(){ return convertOne(it); }).then(function(){
          if(it.status==="done") doneCount++;
          setProgress(doneCount, items.length);
        });
      });
      return chain;
    }).then(function(){
      busy=false; convertBtn.disabled=false;
      var done=items.filter(function(it){ return it.status==="done"; }).length;
      var skipped=items.filter(function(it){ return it.status==="skipped"; }).length;
      var failed=items.filter(function(it){ return it.status==="failed"; }).length;
      if(done && !skipped && !failed) msg(m,"ok", done+(done===1?" photo":" photos")+" converted — download them below, or all at once as a .zip.");
      else if(done) msg(m,"info", done+" converted · "+skipped+" skipped (not HEIC) · "+failed+" failed.");
      else if(skipped && !failed) msg(m,"info","None of these files are HEIC — try Image Converter for JPG, PNG or WebP files.");
      else msg(m,"err","Conversion failed — the files may be damaged or in an unsupported HEIC variant.");
    }).catch(function(){
      failAllLib();
    });
  }

  function convertOne(it){
    it.status="checking"; refreshItem(it);
    var toType=fmt.value, quality=q.value/100;
    var ext=toType==="image/png"?"png":"jpg";
    return new Promise(function(resolve){
      isHeic(it.file, function(ok){
        if(!ok){
          it.status="skipped";
          it.note="This file is not HEIC — try Image Converter.";
          refreshItem(it);
          if(it.row){
            var warn=el("div","hint"); warn.style.cssText="width:100%;color:var(--ink2)";
            warn.textContent="This file is not HEIC — try Image Converter.";
            it.row.appendChild(warn);
          }
          resolve(); return;
        }
        it.status="converting"; refreshItem(it);
        var opts={blob:it.file, toType:toType};
        if(toType==="image/jpeg") opts.quality=quality;
        var res;
        try{ res=window.heic2any(opts); }
        catch(e){ it.status="failed"; refreshItem(it); resolve(); return; }
        Promise.resolve(res).then(function(out){
          var blobs=Array.isArray(out)? out : [out];
          if(!blobs.length || !blobs[0]) throw new Error("empty result");
          /* Multi-image HEIC: keep the first as the main file, extras as -2, -3… */
          it.blob=blobs[0]; it.outExt=ext; it.outName=outName(it.file.name, ext);
          it.status="done"; refreshItem(it);
          blobs.slice(1).forEach(function(b, i){
            items.push({file:it.file, heic:true, status:"done", note:"", blob:b, outName:outName(it.file.name, ext, i+2), outExt:ext, row:null, statusEl:null, dlBtn:null});
          });
          if(blobs.length>1) renderList();
          resolve();
        }).catch(function(){
          it.status="failed"; refreshItem(it); resolve();
        });
      });
    });
  }

  function downloadZip(){
    var done=items.filter(function(it){ return !!it.blob; });
    if(!done.length){ msg(m,"err","Nothing converted yet — convert the photos first."); return; }
    if(!libGuard("JSZip","JSZip")) return;
    try{
      var zip=new JSZip();
      var used={};
      done.forEach(function(it){
        var name=it.outName, n=1;
        while(used[name]){ name=it.outName.replace(/(\.[^.]+)$/, "-"+(++n)+"$1"); }
        used[name]=1; zip.file(name, it.blob);
      });
      zip.generateAsync({type:"blob"}).then(function(blob){
        download(blob, "heic-converted.zip");
        msg(m,"ok","Zipped "+done.length+(done.length===1?" photo":" photos")+" — "+fmtBytes(blob.size)+".");
      }).catch(function(e){ msg(m,"err","Couldn’t build the .zip: "+(e&&e.message?e.message:String(e))); });
    }catch(e){ msg(m,"err","Couldn’t build the .zip: "+(e&&e.message?e.message:String(e))); }
  }

  /* ---------- Wiring ---------- */
  fi.addEventListener("change", function(){ if(fi.files.length){ addFiles(fi.files); fi.value=""; } });
  dirFi.addEventListener("change", function(){ if(dirFi.files.length){ addFiles(dirFi.files); dirFi.value=""; } });
  fmt.addEventListener("change", function(){ qField.style.opacity=fmt.value==="image/png"?"0.45":"1"; });
  q.addEventListener("input", function(){ qv.textContent=q.value+"%"; });
  window.__acceptDropped=function(f){ if(f) addFiles([f]); };
};
