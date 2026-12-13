/* PanKit — Images tools — 99 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";

/* ---- Alias presets ----
   Alias routes (e.g. #/tool/jpg-to-png) resolve to a surviving tool and pass a
   preset object as the builder's 2nd argument (also mirrored on
   window.__toolPreset). p6Preset normalises it; unknown keys are ignored and
   every builder falls back to its default UI. */
function p6Preset(preset){
  var p=(preset&&typeof preset==="object")?preset:(window.__toolPreset||null);
  return (p&&typeof p==="object")?p:null;
}
function p6PresetPick(preset, key, allowed){
  var p=p6Preset(preset); if(!p) return null;
  var v=p[key]; if(typeof v!=="string") return null;
  if(allowed && allowed.indexOf(v)<0) return null;
  return v;
}
/* Scroll a section into view and briefly outline it (alias presets that
   focus a section, e.g. {section:"print"} or {mode:"flip"}). */
function p6Flash(node){
  if(!node || !node.scrollIntoView) return;
  node.scrollIntoView({behavior:"smooth", block:"start"});
  node.style.outline="2px solid #0071e3"; node.style.outlineOffset="4px"; node.style.borderRadius="12px";
  setTimeout(function(){ node.style.outline=""; node.style.outlineOffset=""; }, 2600);
}


/* ---- Photo Editor ---- */
BUILDERS["photo-editor"]=function(root){
  var shell=imageToolShell(root,{label:"Choose a photo to edit"});
  var p=panel("Adjust");
  var b=range(0,200,100), c=range(0,200,100), s=range(0,200,100), hDeg=range(0,360,0);
  var preset=select([["none","No filter"],["grayscale(100%)","Grayscale"],["sepia(80%)","Sepia"],["invert(100%)","Invert"],["blur(2px)","Soft blur"]],"none");
  var rot=0, flipX=1, flipY=1;
  function valRow(label, input, unit){ var v=el("span","mono",""); v.style.fontWeight="700"; var wrap=el("div"); wrap.appendChild(input); var f=field(label+" — ", wrap); f.querySelector("label").appendChild(v); input.addEventListener("input", function(){ v.textContent=input.value+(unit||""); render(); }); v.textContent=input.value+(unit||""); return f; }
  p.appendChild(valRow("Brightness", b, "%")); p.appendChild(valRow("Contrast", c, "%")); p.appendChild(valRow("Saturation", s, "%")); p.appendChild(valRow("Hue rotate", hDeg, "°"));
  p.appendChild(field("Filter preset", preset));
  var row=btnRow();
  row.appendChild(btn("Rotate 90°", false, function(){ rot=(rot+90)%360; render(); }));
  row.appendChild(btn("Flip horizontal", false, function(){ flipX*=-1; render(); }));
  row.appendChild(btn("Flip vertical", false, function(){ flipY*=-1; render(); }));
  row.appendChild(btn("Reset", false, function(){ b.value=c.value=s.value=100; hDeg.value=0; preset.value="none"; rot=0; flipX=flipY=1; [b,c,s,hDeg].forEach(function(i){ i.dispatchEvent(new Event("input")); }); render(); }));
  p.appendChild(row);
  var m=msgBox(); p.appendChild(m);
  var dl=btn("Download edited image (PNG)", true, function(){
    if(!shell.state.img){ msg(m,"err","Choose a photo first."); return; }
    shell.canvas.toBlob(function(blob){ download(blob, "photo-edited.png"); msg(m,"ok","Downloaded — edited entirely on your device."); }, "image/png");
  });
  var row2=btnRow(); row2.appendChild(dl); p.appendChild(row2);
  root.appendChild(p);
  preset.addEventListener("change", render);
  function render(){
    var img=shell.state.img; if(!img) return;
    var swap=rot%180!==0, W=swap?img.naturalHeight:img.naturalWidth, H=swap?img.naturalWidth:img.naturalHeight;
    shell.canvas.width=W; shell.canvas.height=H;
    var ctx=shell.canvas.getContext("2d");
    ctx.save(); ctx.translate(W/2,H/2); ctx.rotate(rot*Math.PI/180); ctx.scale(flipX,flipY);
    ctx.filter="brightness("+b.value+"%) contrast("+c.value+"%) saturate("+s.value+"%) hue-rotate("+hDeg.value+"deg)"+(preset.value!=="none"?" "+preset.value:"");
    ctx.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);
    ctx.restore();
  }
  /* Re-render when a new image loads into the shell */
  var check=setInterval(function(){ if(shell.state.img && shell.canvas.width!==shell.state.img.naturalWidth && rot===0){ render(); } if(!document.body.contains(root)){ clearInterval(check); } }, 400);
};


/* ---- Image Compressor ---- */
BUILDERS["image-compress"]=function(root, preset){
  /* Preset {mode:"optimize"} (image-optimizer alias) needs no UI change —
     the max-dimension + format options below are the point; accept & ignore. */
  p6Preset(preset);
  var shell=imageToolShell(root,{label:"Choose an image to compress"});
  var p=panel("Compression");
  var fmt=select([["image/jpeg","JPEG — smallest for photos"],["image/webp","WebP — modern, smaller"],["image/png","PNG — lossless"]],"image/jpeg");
  var q=range(10,100,80);
  var qv=el("span","mono","80%"); qv.style.fontWeight="700";
  var f1=field("Quality — ", q); f1.querySelector("label").appendChild(qv);
  var maxd=range(0,4000,0,50);
  var mdv=el("span","mono","Original size"); mdv.style.fontWeight="700";
  var f2=field("Max dimension (longest side, 0 = original) — ", maxd); f2.querySelector("label").appendChild(mdv);
  p.appendChild(field("Output format", fmt)); p.appendChild(f1); p.appendChild(f2);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Compress & download", true, function(){
    if(!shell.state.img){ msg(m,"err","Choose an image first."); return; }
    render(function(blob){ if(blob) download(blob, "compressed."+fmt.value.split("/")[1].replace("jpeg","jpg")); });
  }));
  p.appendChild(row); root.appendChild(p);
  function render(cb){
    var img=shell.state.img; if(!img) return;
    var md=parseInt(maxd.value,10)||0, sc=1;
    if(md>0 && Math.max(img.naturalWidth,img.naturalHeight)>md) sc=md/Math.max(img.naturalWidth,img.naturalHeight);
    shell.canvas.width=Math.max(1,Math.round(img.naturalWidth*sc)); shell.canvas.height=Math.max(1,Math.round(img.naturalHeight*sc));
    var ctx=shell.canvas.getContext("2d");
    if(fmt.value==="image/jpeg"){ ctx.fillStyle="#ffffff"; ctx.fillRect(0,0,shell.canvas.width,shell.canvas.height); }
    drawCover(ctx, img, shell.canvas.width, shell.canvas.height);
    shell.canvas.toBlob(function(blob){
      if(!blob){ msg(m,"err","Compression failed for this image."); return; }
      stats.hidden=false;
      var saving=shell.state.file? Math.max(0, Math.round((1-blob.size/shell.state.file.size)*100)) : 0;
      stats.innerHTML='<div class="k"><b>'+fmtBytes(shell.state.file?shell.state.file.size:0)+'</b><span>Before</span></div><div class="k"><b>'+fmtBytes(blob.size)+'</b><span>After</span></div><div class="k"><b>'+(shell.state.file&&blob.size<shell.state.file.size? "−"+saving+"%" : "±0%")+'</b><span>Saving</span></div>';
      if(cb) cb(blob);
    }, fmt.value, q.value/100);
  }
  q.addEventListener("input", function(){ qv.textContent=q.value+"%"; render(); });
  fmt.addEventListener("change", render);
  maxd.addEventListener("input", function(){ mdv.textContent=(parseInt(maxd.value,10)||0)===0?"Original size":maxd.value+" px"; render(); });
  var chk=setInterval(function(){ if(shell.state.img && stats.hidden){ render(); } if(!document.body.contains(root)) clearInterval(chk); }, 400);
};


/* ---- Image Converter ---- */
BUILDERS["image-convert"]=function(root, preset){
  /* Presets {from:"jpg"|"png"|"webp"|"avif"|"bmp"|"gif", to:"jpg"|"png"|"webp"}.
     The "from" is normally read from the dropped file — the select below is
     an expected-format hint that warns on mismatch. */
  var from=p6PresetPick(preset,"from",["jpg","png","webp","avif","bmp","gif"]);
  var to=p6PresetPick(preset,"to",["jpg","png","webp"]);
  var toMime={jpg:"image/jpeg", png:"image/png", webp:"image/webp"};
  var shell=imageToolShell(root,{label:"Choose an image to convert"});
  var p=panel("Convert to");
  var fromSel=select([["auto","Auto — read from the file you drop"],["jpg","JPG"],["png","PNG"],["webp","WebP"],["avif","AVIF"],["bmp","BMP"],["gif","GIF"]], from||"auto");
  var fmt=select([["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WebP"]], to?toMime[to]:"image/png");
  var q=range(10,100,92); var qv=el("span","mono","92%"); qv.style.fontWeight="700";
  var f1=field("Quality (JPEG / WebP) — ", q); f1.querySelector("label").appendChild(qv);
  p.appendChild(field("Source format (expected)", fromSel));
  p.appendChild(el("div","hint","The source format is normally read from the file itself — this setting only labels the conversion and warns you if the dropped file doesn't match it."));
  p.appendChild(field("Target format", fmt)); p.appendChild(f1);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Convert & download", true, function(){
    var img=shell.state.img; if(!img){ msg(m,"err","Choose an image first."); return; }
    shell.canvas.width=img.naturalWidth; shell.canvas.height=img.naturalHeight;
    var ctx=shell.canvas.getContext("2d");
    if(fmt.value==="image/jpeg"){ ctx.fillStyle="#ffffff"; ctx.fillRect(0,0,shell.canvas.width,shell.canvas.height); }
    drawCover(ctx, img, shell.canvas.width, shell.canvas.height);
    shell.canvas.toBlob(function(blob){ if(blob){ download(blob, "converted."+fmt.value.split("/")[1].replace("jpeg","jpg")); msg(m,"ok","Converted to "+fmt.value.split("/")[1].toUpperCase()+" — "+fmtBytes(blob.size)+"."); } }, fmt.value, q.value/100);
  }));
  p.appendChild(row); root.appendChild(p);
  q.addEventListener("input", function(){ qv.textContent=q.value+"%"; });
  var warned=false;
  fromSel.addEventListener("change", function(){ warned=false; });
  var chk=setInterval(function(){
    if(!document.body.contains(root)){ clearInterval(chk); return; }
    if(!shell.state.img || fromSel.value==="auto" || warned) return;
    var f=shell.state.file, mimeMap={jpg:"image/jpeg",png:"image/png",webp:"image/webp",avif:"image/avif",bmp:"image/bmp",gif:"image/gif"};
    var actual=f&&f.type?f.type:"";
    if(actual && actual!==mimeMap[fromSel.value]){ warned=true; msg(m,"info","Heads up: that file looks like "+actual.replace("image/","").toUpperCase()+", not "+fromSel.value.toUpperCase()+" — converting it anyway."); }
  }, 500);
};


/* ---- Image Resize ---- */
BUILDERS["image-resize"]=function(root, preset){
  /* Preset {preset:"social"} (social-image-resizer alias) opens on the
     platform presets — Instagram square by default. */
  var social=p6PresetPick(preset,"preset",["social"])==="social";
  var shell=imageToolShell(root,{label:"Choose an image to resize"});
  var p=panel("New size");
  var PLATFORMS=[["1920x1080","YouTube thumbnail / landscape — 1920 × 1080"],["1080x1080","Instagram square — 1080 × 1080"],["1080x1350","Instagram portrait — 1080 × 1350"],["1080x1920","Story / Reel — 1080 × 1920"],["1200x630","Open Graph / link preview — 1200 × 630"],["1500x500","X header — 1500 × 500"],["820x312","Facebook cover — 820 × 312"],["512x512","App icon — 512 × 512"]];
  var platSel=select([["","Custom size — use the width / height below"]].concat(PLATFORMS.map(function(pl){ return [pl[0], pl[1]]; })), social?"1080x1080":"");
  p.appendChild(field("Platform preset", platSel));
  platSel.addEventListener("change", function(){ if(!platSel.value) return; var d=platSel.value.split("x"); wIn.value=d[0]; hIn.value=d[1]; });
  var wIn=numInput(), hIn=numInput();
  var lock=el("input"); lock.type="checkbox"; lock.checked=true;
  var lockLabel=el("label","ck"); lockLabel.appendChild(lock); lockLabel.appendChild(document.createTextNode(" Lock aspect ratio"));
  var fmt=select([["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WebP"]],"image/png");
  var grid=el("div","grid2");
  var left=el("div"), right=el("div");
  left.appendChild(field("Width (px)", wIn)); right.appendChild(field("Height (px)", hIn));
  grid.appendChild(left); grid.appendChild(right); p.appendChild(grid);
  p.appendChild(lockLabel);
  var pctRow=btnRow();
  [25,50,75,150,200].forEach(function(pc){ pctRow.appendChild(btn(pc+"%", false, function(){ var img=shell.state.img; if(!img){ toast("Choose an image first"); return; } wIn.value=Math.round(img.naturalWidth*pc/100); hIn.value=Math.round(img.naturalHeight*pc/100); preview(); })); });
  p.appendChild(pctRow);
  p.appendChild(field("Output format", fmt));
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Resize & download", true, function(){
    var img=shell.state.img; if(!img){ msg(m,"err","Choose an image first."); return; }
    var W=parseInt(wIn.value,10), H=parseInt(hIn.value,10);
    if(!W||!H){ msg(m,"err","Enter a width and height."); return; }
    shell.canvas.width=W; shell.canvas.height=H;
    var ctx=shell.canvas.getContext("2d");
    if(fmt.value==="image/jpeg"){ ctx.fillStyle="#fff"; ctx.fillRect(0,0,W,H); }
    drawCover(ctx, img, W, H);
    shell.canvas.toBlob(function(blob){ if(blob){ download(blob,"resized-"+W+"x"+H+"."+fmt.value.split("/")[1].replace("jpeg","jpg")); msg(m,"ok","Resized to "+W+" × "+H+" — "+fmtBytes(blob.size)+"."); } }, fmt.value, 0.92);
  }));
  row.appendChild(btn("Download all platform sizes (ZIP)", false, async function(){
    var img=shell.state.img; if(!img){ msg(m,"err","Choose an image first."); return; }
    if(!libGuard("JSZip","JSZip")) return;
    try{
      msg(m,"info","Exporting "+PLATFORMS.length+" platform sizes…");
      var zip=new JSZip();
      for(var i=0;i<PLATFORMS.length;i++){
        var d=PLATFORMS[i][0].split("x"), W=parseInt(d[0],10), H=parseInt(d[1],10);
        var cv=p6Canvas(W,H), x=cv.getContext("2d");
        if(fmt.value==="image/jpeg"){ x.fillStyle="#fff"; x.fillRect(0,0,W,H); }
        drawCover(x, img, W, H);
        var blob=await new Promise(function(res){ cv.toBlob(res, fmt.value, 0.92); });
        if(blob) zip.file("resized-"+PLATFORMS[i][0]+"."+fmt.value.split("/")[1].replace("jpeg","jpg"), blob);
      }
      var zb=await zip.generateAsync({type:"blob"});
      download(zb, "platform-sizes.zip");
      msg(m,"ok",PLATFORMS.length+" platform sizes zipped ("+fmtBytes(zb.size)+") in "+fmt.value.split("/")[1].toUpperCase()+".");
    }catch(e){ msg(m,"err","Multi-export failed: "+e.message); }
  }));
  p.appendChild(el("div","hint","Multi-export covers every platform preset above, each fitted to its size."));
  p.appendChild(row); root.appendChild(p);
  function preview(){ /* canvas preview handled on download; keep inputs in sync */ }
  wIn.addEventListener("input", function(){ var img=shell.state.img; if(img && lock.checked && wIn.value) hIn.value=Math.round(img.naturalHeight*wIn.value/img.naturalWidth); });
  hIn.addEventListener("input", function(){ var img=shell.state.img; if(img && lock.checked && hIn.value) wIn.value=Math.round(img.naturalWidth*hIn.value/img.naturalHeight); });
  var chk=setInterval(function(){ var img=shell.state.img; if(img && !wIn.value){ if(social && platSel.value){ var d=platSel.value.split("x"); wIn.value=d[0]; hIn.value=d[1]; } else { wIn.value=img.naturalWidth; hIn.value=img.naturalHeight; } } if(!document.body.contains(root)) clearInterval(chk); }, 400);
};


/* ---- Image Crop ---- */
BUILDERS["image-crop"]=function(root){
  var shell=imageToolShell(root,{label:"Choose an image to crop"});
  var p=panel("Crop region (% of image)");
  var aspect=select([["free","Free"],["1","1 : 1 square"],["1.333","4 : 3"],["1.778","16 : 9"],["0.8","4 : 5 portrait"],["0.5625","9 : 16 story"]],"free");
  var xR=range(0,90,10), yR=range(0,90,10), wR=range(10,100,80), hR=range(10,100,80);
  function rField(label, input){ var v=el("span","mono",""); v.style.fontWeight="700"; var f=field(label+" — ", input); f.querySelector("label").appendChild(v); function upd(){ v.textContent=input.value+"%"; applyAspect(); drawPreview(); } input.addEventListener("input", upd); v.textContent=input.value+"%"; return f; }
  p.appendChild(field("Aspect preset", aspect));
  var grid=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(rField("Left (X)", xR)); l.appendChild(rField("Width", wR));
  r.appendChild(rField("Top (Y)", yR)); r.appendChild(rField("Height", hR));
  grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var outC=el("canvas","preview"); outC.style.display="none"; p.appendChild(outC);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Crop & download (PNG)", true, function(){
    var img=shell.state.img; if(!img){ msg(m,"err","Choose an image first."); return; }
    drawPreview();
    outC.toBlob(function(blob){ if(blob) download(blob,"cropped.png"); }, "image/png");
  }));
  p.appendChild(row); root.appendChild(p);
  function applyAspect(){
    if(aspect.value==="free" || !shell.state.img) return;
    var ratio=parseFloat(aspect.value), img=shell.state.img;
    var wPct=parseInt(wR.value,10);
    var hPx=wPct/100*img.naturalWidth/ratio;
    hR.value=Math.max(5, Math.min(100, Math.round(hPx/img.naturalHeight*100)));
  }
  aspect.addEventListener("change", function(){ applyAspect(); drawPreview(); });
  function region(){
    var img=shell.state.img;
    var sx=parseInt(xR.value,10)/100*img.naturalWidth, sy=parseInt(yR.value,10)/100*img.naturalHeight;
    var sw=parseInt(wR.value,10)/100*img.naturalWidth, sh=parseInt(hR.value,10)/100*img.naturalHeight;
    sw=Math.min(sw, img.naturalWidth-sx); sh=Math.min(sh, img.naturalHeight-sy);
    return {sx:sx, sy:sy, sw:Math.max(1,sw), sh:Math.max(1,sh)};
  }
  function drawPreview(){
    var img=shell.state.img; if(!img) return;
    var g=region();
    outC.width=g.sw; outC.height=g.sh; outC.style.display="block";
    outC.getContext("2d").drawImage(img, g.sx, g.sy, g.sw, g.sh, 0, 0, g.sw, g.sh);
    /* also show region on main canvas */
    shell.canvas.width=img.naturalWidth; shell.canvas.height=img.naturalHeight;
    var ctx=shell.canvas.getContext("2d");
    ctx.drawImage(img,0,0);
    ctx.fillStyle="rgba(10,10,10,.45)"; ctx.fillRect(0,0,img.naturalWidth,img.naturalHeight);
    ctx.drawImage(img, g.sx, g.sy, g.sw, g.sh, g.sx, g.sy, g.sw, g.sh);
    ctx.strokeStyle="#ffd84d"; ctx.lineWidth=Math.max(3, img.naturalWidth/200); ctx.strokeRect(g.sx,g.sy,g.sw,g.sh);
  }
  var chk=setInterval(function(){ if(shell.state.img && outC.style.display==="none") drawPreview(); if(!document.body.contains(root)) clearInterval(chk); }, 400);
};


/* ================= PHASE 2 (cont.): file-based text tools ================= */
BUILDERS["image-to-ascii"]=function(root){
  var shell=imageToolShell(root,{label:"Choose an image to turn into ASCII art"});
  var p=panel("ASCII settings");
  var cols=range(20,160,90); var colsV=el("span","mono","90"); colsV.style.fontWeight="700";
  var f=field("Width in characters — ",cols); f.querySelector("label").appendChild(colsV); p.appendChild(f);
  var rampSel=select([["detailed","Detailed — $ @ B % 8 & …"],["simple","Simple — @ # * + = - ."],["blocks","Blocks — █ ▓ ▒ ░"]],"detailed");
  p.appendChild(field("Character set",rampSel));
  var invertCb=el("input"); invertCb.type="checkbox"; var il=el("label","ck"); il.appendChild(invertCb); il.appendChild(document.createTextNode(" Invert (for dark backgrounds)")); p.appendChild(il);
  var pre=el("pre","ascii"); pre.textContent="Choose an image above and your ASCII art appears here."; p.appendChild(pre);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Copy ASCII art",false,function(){ if(pre.textContent) copyText(pre.textContent,"ASCII art copied"); }));
  row.appendChild(btn("Download .txt",false,function(){ if(pre.textContent) downloadText(pre.textContent,"ascii-art.txt"); }));
  p.appendChild(row); root.appendChild(p);
  var ramps={detailed:"$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. ", simple:"@#*+=:-. ", blocks:"█▓▒░ "};
  function render(){
    var img=shell.state.img; if(!img) return;
    var W=parseInt(cols.value,10); var H=Math.max(1,Math.round(W*(img.naturalHeight/img.naturalWidth)*0.5));
    var c=document.createElement("canvas"); c.width=W; c.height=H; var ctx=c.getContext("2d"); ctx.drawImage(img,0,0,W,H);
    var data; try{ data=ctx.getImageData(0,0,W,H).data; }catch(e){ msg(m,"err","Could not read pixels from that image."); return; }
    var ramp=ramps[rampSel.value]; var lines=[];
    for(var y=0;y<H;y++){ var line=""; for(var x=0;x<W;x++){ var idx=(y*W+x)*4; var gray=0.299*data[idx]+0.587*data[idx+1]+0.114*data[idx+2]; if(invertCb.checked) gray=255-gray; var ci=Math.min(ramp.length-1, Math.floor(gray/256*ramp.length)); line+=ramp.charAt(ci); } lines.push(line); }
    pre.textContent=lines.join("\n"); hideMsg(m);
  }
  cols.addEventListener("input",function(){ colsV.textContent=cols.value; render(); });
  rampSel.addEventListener("change",render); invertCb.addEventListener("change",render);
  var chk=setInterval(function(){ if(shell.state.img && pre.textContent.indexOf("Choose an image")>-1) render(); if(!document.body.contains(root)) clearInterval(chk); },500);
};

BUILDERS["favicon-generator"]=function(root, preset){
  /* Preset {mode:"text"} (text-favicon alias) selects the emoji / text mark. */
  var favMode=p6PresetPick(preset,"mode",["text","letter"])||"letter";
  var p=panel("Favicon from a letter or emoji mark");
  var modeSel=select([["letter","Letter mark — 1–2 letters"],["text","Emoji / text mark — an emoji or 1–2 characters"]], favMode);
  p.appendChild(field("Mark type", modeSel));
  var mc=vMarkControls(p, {text: favMode==="text"?"😀":"T", bg:"#4f46e5", bg2:"#06b6d4", fg:"#ffffff"});
  var modeHint=el("div","hint", favMode==="text"?"Emoji render in colour on most platforms — the mark below is drawn exactly as typed.":"A 1–2 letter mark on a gradient tile.");
  p.appendChild(modeHint);
  modeSel.addEventListener("change", function(){
    var letterInp=mc.inputs[0], lab=letterInp.parentNode.querySelector("label");
    if(modeSel.value==="text"){ letterInp.placeholder="Emoji or 1–2 characters"; if(lab) lab.textContent="Emoji / text"; if(letterInp.value==="T") letterInp.value="😀"; modeHint.textContent="Emoji render in colour on most platforms — the mark below is drawn exactly as typed."; }
    else { letterInp.placeholder="1–2 characters"; if(lab) lab.textContent="Letter(s)"; if(letterInp.value==="😀") letterInp.value="T"; modeHint.textContent="A 1–2 letter mark on a gradient tile."; }
    render();
  });
  var canvas=el("canvas","preview"); canvas.width=256; canvas.height=256; canvas.style.width="128px"; canvas.style.height="128px"; p.appendChild(canvas);
  var previews=el("div"); previews.style.display="flex"; previews.style.gap="14px"; previews.style.alignItems="flex-end"; previews.style.marginTop="10px"; p.appendChild(previews);
  var m=msgBox();
  var row=btnRow(); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  var SIZES=[16,32,48,64,128,180,192,512];
  function pngBlob(size){ return new Promise(function(res){ vRenderMarkCanvas(size, mc.get()).toBlob(res,"image/png"); }); }
  function buildIco(){
    return Promise.all([16,32,48].map(pngBlob)).then(function(blobs){
      return Promise.all(blobs.map(function(b){ return b.arrayBuffer(); })).then(function(bufs){
        var count=bufs.length, headLen=6+16*count, total=headLen+bufs.reduce(function(a,b){ return a+b.byteLength; },0);
        var out=new Uint8Array(total), dv=new DataView(out.buffer), off=headLen;
        dv.setUint16(0,0,true); dv.setUint16(2,1,true); dv.setUint16(4,count,true);
        bufs.forEach(function(b,i){ var e=6+16*i, size=[16,32,48][i]; out[e]=size; out[e+1]=size; out[e+2]=0; out[e+3]=0; dv.setUint16(e+4,1,true); dv.setUint16(e+6,32,true); dv.setUint32(e+8,b.byteLength,true); dv.setUint32(e+12,off,true); out.set(new Uint8Array(b), off); off+=b.byteLength; });
        return new Blob([out], {type:"image/x-icon"});
      });
    });
  }
  function render(){
    var opts=mc.get();
    vDrawMark(canvas.getContext("2d"), 256, opts);
    previews.innerHTML="";
    [48,32,16].forEach(function(s){ var img=document.createElement("img"); img.src=vRenderMarkCanvas(64, opts).toDataURL("image/png"); img.width=s; img.height=s; img.alt="Favicon preview at "+s+"px"; img.style.imageRendering=s<=16? "auto":"auto"; var wrap=el("div"); wrap.appendChild(img); wrap.appendChild(el("div","hint",s+"px")); previews.appendChild(wrap); });
    row.innerHTML="";
    SIZES.forEach(function(s){ row.appendChild(btn("PNG "+s+"×"+s, false, function(){ pngBlob(s).then(function(b){ download(b, "favicon-"+s+"x"+s+".png"); }); })); });
    row.appendChild(btn("favicon.ico", true, function(){ buildIco().then(function(b){ download(b, "favicon.ico"); msg(m,"ok","favicon.ico built with 16, 32 and 48px PNG entries."); }); }));
    row.appendChild(btn("apple-touch-icon 180", false, function(){ pngBlob(180).then(function(b){ download(b, "apple-touch-icon.png"); }); }));
  }
  mc.inputs.forEach(function(x){ x.addEventListener("input", render); x.addEventListener("change", render); });
  render();
};

BUILDERS["app-icon-generator"]=function(root){
  var p=panel("App icon in every size");
  var mc=vMarkControls(p, {text:"A", bg:"#111827", bg2:"#4b5563", fg:"#ffffff"});
  var canvas=el("canvas","preview"); canvas.width=256; canvas.height=256; canvas.style.width="128px"; canvas.style.height="128px"; p.appendChild(canvas);
  var list=el("div"); list.style.marginTop="12px"; p.appendChild(list);
  var m=msgBox();
  var row=btnRow();
  row.appendChild(btn("Download all as ZIP", true, function(){
    if(!libGuard("JSZip","JSZip")) return;
    var zip=new JSZip(); var opts=mc.get();
    var jobs=APP_ICON_SIZES.map(function(s){ return new Promise(function(res){ vRenderMarkCanvas(s[0], opts).toBlob(function(b){ zip.file("icon-"+s[0]+"x"+s[0]+".png", b); res(); },"image/png"); }); });
    Promise.all(jobs).then(function(){ return zip.generateAsync({type:"blob"}); }).then(function(b){ download(b,"app-icons.zip"); msg(m,"ok","ZIP with "+APP_ICON_SIZES.length+" icons downloaded."); });
  }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  var APP_ICON_SIZES=[[1024,"App Store"],[180,"iPhone @3x"],[167,"iPad Pro"],[152,"iPad @2x"],[120,"iPhone @2x"],[87,"iPhone Spotlight @3x"],[80,"Spotlight @2x"],[58,"Settings @2x"],[48,"Android mdpi"],[72,"Android hdpi"],[96,"Android xhdpi"],[144,"Android xxhdpi"],[192,"Android xxxhdpi"]];
  function render(){
    var opts=mc.get(); vDrawMark(canvas.getContext("2d"), 256, opts);
    list.innerHTML="";
    APP_ICON_SIZES.forEach(function(s){
      var r=el("div"); r.style.display="flex"; r.style.justifyContent="space-between"; r.style.alignItems="center"; r.style.padding="7px 2px"; r.style.borderBottom="1px solid var(--line)";
      r.appendChild(el("span","","<b>"+s[0]+"×"+s[0]+"</b> · "+esc(s[1])));
      r.appendChild(btn("Download", false, function(){ vRenderMarkCanvas(s[0], opts).toBlob(function(b){ download(b,"icon-"+s[0]+"x"+s[0]+".png"); },"image/png"); }));
      list.appendChild(r);
    });
  }
  mc.inputs.forEach(function(x){ x.addEventListener("input", render); x.addEventListener("change", render); });
  render();
};

BUILDERS["placeholder-image"]=function(root){
  var p=panel("Placeholder image");
  var w=numInput(800), h=numInput(450);
  var bg=document.createElement("input"); bg.type="color"; bg.value="#d7dee8";
  var fg=document.createElement("input"); fg.type="color"; fg.value="#5b6b7f";
  var label=textInput("Label (blank = dimensions)","");
  [ ["Width (px)",w],["Height (px)",h] ].forEach(function(f){ p.appendChild(field(f[0], f[1])); });
  [["Background",bg],["Text",fg]].forEach(function(f){ var wr=el("div","field"); wr.appendChild(el("label","",esc(f[0]))); f[1].style.width="100%"; f[1].style.height="40px"; wr.appendChild(f[1]); p.appendChild(wr); });
  p.appendChild(field("Label", label));
  var canvas=el("canvas","preview"); canvas.style.maxWidth="100%"; p.appendChild(canvas);
  var m=msgBox();
  var row=btnRow();
  row.appendChild(btn("Download PNG", true, function(){ canvas.toBlob(function(b){ download(b,"placeholder-"+canvas.width+"x"+canvas.height+".png"); },"image/png"); }));
  row.appendChild(btn("Copy data URL", false, function(){ copyText(canvas.toDataURL("image/png"), "Data URL copied"); }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function render(){
    var W=Math.max(1,Math.min(4000, parseInt(w.value,10)||800)), H=Math.max(1,Math.min(4000, parseInt(h.value,10)||450));
    canvas.width=W; canvas.height=H;
    var ctx=canvas.getContext("2d");
    ctx.fillStyle=bg.value; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle=fg.value; ctx.globalAlpha=0.35; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(W,H); ctx.moveTo(W,0); ctx.lineTo(0,H); ctx.stroke(); ctx.globalAlpha=1;
    ctx.fillStyle=fg.value; ctx.textAlign="center"; ctx.textBaseline="middle";
    var text=label.value||(W+" × "+H);
    ctx.font="600 "+Math.max(12, Math.min(W,H)*0.09)+"px system-ui, sans-serif";
    ctx.fillText(text, W/2, H/2);
  }
  [w,h,bg,fg,label].forEach(function(x){ x.addEventListener("input", render); x.addEventListener("change", render); }); render();
};

BUILDERS["image-to-base64"]=function(root){
  var p=panel("Image → Base64 data URL");
  var fi=fileInput("image/*");
  p.appendChild(field("Choose an image", fi));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Data URL")); var out=outBox(); p.appendChild(out);
  p.appendChild(el("h3","","Snippets")); var snip=outBox(); p.appendChild(snip);
  var img=el("img","preview"); img.style.maxWidth="100%"; img.hidden=true; p.appendChild(img);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var full="";
  function handle(f){
    if(!f) return;
    var rd=new FileReader();
    rd.onload=function(){
      full=String(rd.result);
      stats.hidden=false;
      stats.innerHTML=kvStats([[fmtBytes(f.size),"Original file"],[fmtBytes(full.length),"Base64 size"],["+"+Math.round(100*(full.length-f.size)/Math.max(1,f.size))+"%","Overhead"]]);
      out.textContent=full.length>120000? full.slice(0,120000)+"\n… (truncated for display — Copy gets the full string)" : full;
      snip.textContent='<img src="'+full.slice(0,60)+'…">\n\nbackground-image: url("'+full.slice(0,60)+'…");';
      img.src=full; img.hidden=false;
      msg(m,"ok","Converted “"+f.name+"”.");
    };
    rd.readAsDataURL(f);
  }
  var row=btnRow(); row.appendChild(btn("Copy full data URL", true, function(){ if(full) copyText(full, "Full data URL copied"); })); p.appendChild(row);
  fi.addEventListener("change", function(){ handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
};

BUILDERS["sprite-sheet-generator"]=function(root){
  var p=panel("Combine images into a sprite sheet");
  var fi=fileInput("image/*", true);
  var colsSel=select([["0","Auto (square-ish)"],["1","1"],["2","2"],["3","3"],["4","4"],["6","6"],["8","8"]],"0");
  var pad=numInput(0);
  p.appendChild(field("Choose images (multiple)", fi)); p.appendChild(field("Columns", colsSel)); p.appendChild(field("Padding between sprites (px)", pad));
  var canvas=el("canvas","preview"); canvas.style.maxWidth="100%"; canvas.style.display="none"; p.appendChild(canvas);
  p.appendChild(el("h3","","CSS positions")); var out=outBox(); p.appendChild(out);
  var m=msgBox();
  var row=btnRow(); row.appendChild(btn("Download sprite sheet PNG", true, function(){ if(canvas.width) canvas.toBlob(function(b){ download(b,"sprite-sheet.png"); },"image/png"); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  var files=[];
  function rebuild(){
    if(!files.length){ out.textContent="Choose two or more images to begin."; return; }
    var imgs=[], loaded=0;
    files.forEach(function(f, idx){
      loadImageFile(f, function(img){
        imgs[idx]=img; loaded++;
        if(loaded===files.length){
          var cellW=Math.max.apply(null, imgs.map(function(i){ return i.naturalWidth; })), cellH=Math.max.apply(null, imgs.map(function(i){ return i.naturalHeight; }));
          var C=parseInt(colsSel.value,10)||Math.ceil(Math.sqrt(imgs.length));
          var R=Math.ceil(imgs.length/C), P=parseInt(pad.value,10)||0;
          canvas.width=C*cellW+P*(C+1); canvas.height=R*cellH+P*(R+1);
          var ctx=canvas.getContext("2d"); ctx.clearRect(0,0,canvas.width,canvas.height);
          canvas.style.display="block";
          var css=["/* Sprite sheet: "+canvas.width+"×"+canvas.height+" · cell "+cellW+"×"+cellH+" · use with background-image: url(sprite-sheet.png) */"];
          imgs.forEach(function(img, i){
            var cx=P+(i%C)*(cellW+P), cy=P+Math.floor(i/C)*(cellH+P);
            ctx.drawImage(img, cx+(cellW-img.naturalWidth)/2, cy+(cellH-img.naturalHeight)/2);
            css.push(".sprite-"+(i+1)+" { width: "+img.naturalWidth+"px; height: "+img.naturalHeight+"px; background-position: -"+Math.round(cx+(cellW-img.naturalWidth)/2)+"px -"+Math.round(cy+(cellH-img.naturalHeight)/2)+"px; } /* "+files[i].name+" */");
          });
          out.textContent=css.join("\n");
          msg(m,"ok",imgs.length+" sprites combined.");
        }
      });
    });
  }
  fi.addEventListener("change", function(){ files=Array.prototype.slice.call(fi.files); rebuild(); });
  colsSel.addEventListener("change", rebuild); pad.addEventListener("input", rebuild);
  window.__acceptDropped=function(f){ files=[f]; rebuild(); };
  out.textContent="Choose two or more images to begin.";
};

BUILDERS["jpg-to-png"]=function(root){ p6Convert(root,"JPG","image/png","png"); };

BUILDERS["png-to-jpg"]=function(root){ p6Convert(root,"PNG","image/jpeg","jpg"); };

BUILDERS["jpg-to-webp"]=function(root){ p6Convert(root,"JPG","image/webp","webp",{note:"WebP typically lands 25–35% smaller than JPEG at the same quality."}); };

BUILDERS["png-to-webp"]=function(root){ p6Convert(root,"PNG","image/webp","webp",{note:"Transparency is preserved in WebP."}); };

BUILDERS["webp-to-jpg"]=function(root){ p6Convert(root,"WebP","image/jpeg","jpg"); };

BUILDERS["webp-to-png"]=function(root){ p6Convert(root,"WebP","image/png","png"); };

BUILDERS["avif-to-jpg"]=function(root){ p6Convert(root,"AVIF","image/jpeg","jpg",{label:"Choose an AVIF image (.avif)", note:"Decoding happens with your browser's built-in AVIF support — if the preview stays blank, this browser can't read AVIF yet."}); };

BUILDERS["avif-to-png"]=function(root){ p6Convert(root,"AVIF","image/png","png",{label:"Choose an AVIF image (.avif)", note:"Decoding happens with your browser's built-in AVIF support — if the preview stays blank, this browser can't read AVIF yet."}); };

BUILDERS["bmp-to-png"]=function(root){ p6Convert(root,"BMP","image/png","png",{label:"Choose a BMP image (.bmp)"}); };

BUILDERS["gif-to-png"]=function(root){ p6Convert(root,"GIF","image/png","png",{note:"Exports the GIF's first frame as a lossless PNG."}); };


/* ---------- Simple filter family ---------- */
BUILDERS["grayscale-image"]=function(root){ fxTool(root,{title:"Grayscale", outName:"grayscale", controls:function(p,s,d){ fxSlider(p,"Colour remaining",0,100,0,1,"%",s,"keep",d); fxSelect(p,"Luminance mix",[["bt709","Modern (BT.709)"],["bt601","Classic (BT.601)"],["avg","Simple average"],["light","Lightness"]],"mode",s,"mode",d); }, draw:function(c,img,s){ p6Apply(c,img,function(r,g,b){ var y; if(s.mode==="bt601") y=0.299*r+0.587*g+0.114*b; else if(s.mode==="avg") y=(r+g+b)/3; else if(s.mode==="light") y=(Math.max(r,g,b)+Math.min(r,g,b))/2; else y=p6Lum(r,g,b); var k=(s.keep||0)/100; return [y+(r-y)*k, y+(g-y)*k, y+(b-y)*k]; }); }}); };

BUILDERS["sepia-filter"]=function(root){ fxTool(root,{title:"Sepia toning", outName:"sepia", controls:function(p,s,d){ fxSlider(p,"Sepia strength",0,100,90,1,"%",s,"amt",d); }, draw:function(c,img,s){ var k=(s.amt==null?90:s.amt)/100; p6Apply(c,img,function(r,g,b){ var sr=Math.min(255, r*0.393+g*0.769+b*0.189), sg=Math.min(255, r*0.349+g*0.686+b*0.168), sb=Math.min(255, r*0.272+g*0.534+b*0.131); return [r+(sr-r)*k, g+(sg-g)*k, b+(sb-b)*k]; }); }}); };

BUILDERS["invert-image"]=function(root){ fxTool(root,{title:"Invert colours", outName:"inverted", controls:function(p,s,d){ fxCheck(p,"Also invert the alpha channel",false,s,"alpha",d); }, draw:function(c,img,s){ p6Apply(c,img,function(r,g,b,a){ return [255-r,255-g,255-b, s.alpha?255-a:a]; }); }}); };

BUILDERS["posterize-image"]=function(root){ fxTool(root,{title:"Posterize", outName:"posterized", controls:function(p,s,d){ fxSlider(p,"Levels per channel",2,16,4,1,"",s,"lv",d); }, draw:function(c,img,s){ var lv=s.lv||4; p6Apply(c,img,function(r,g,b){ function q(v){ return Math.round(Math.round(v/255*(lv-1))/(lv-1)*255); } return [q(r),q(g),q(b)]; }); }}); };

BUILDERS["threshold-image"]=function(root){ fxTool(root,{title:"Threshold", outName:"threshold", controls:function(p,s,d){ fxSlider(p,"Threshold",0,255,128,1,"",s,"t",d); fxCheck(p,"Invert (white on black)",false,s,"inv",d); }, draw:function(c,img,s){ var t=s.t==null?128:s.t; p6Apply(c,img,function(r,g,b){ var v=p6Lum(r,g,b)>=t?255:0; if(s.inv) v=255-v; return [v,v,v]; }); }}); };

BUILDERS["solarize-image"]=function(root){ fxTool(root,{title:"Solarize (Sabattier effect)", outName:"solarized", controls:function(p,s,d){ fxSlider(p,"Threshold",0,255,128,1,"",s,"t",d); }, draw:function(c,img,s){ var t=s.t==null?128:s.t; p6Apply(c,img,function(r,g,b){ function f(v){ return v>t?255-v:v; } return [f(r),f(g),f(b)]; }); }}); };

BUILDERS["gamma-correction"]=function(root){ fxTool(root,{title:"Gamma correction", outName:"gamma", controls:function(p,s,d){ fxSlider(p,"Gamma",20,300,100,1,"%",s,"g",d); p.appendChild(el("div","hint","100% = no change. Below 100% brightens shadows; above darkens. The readout is gamma ×100.")); }, draw:function(c,img,s){ var gm=(s.g||100)/100, lut=[]; for(var i=0;i<256;i++) lut[i]=Math.round(255*Math.pow(i/255, 1/gm)); p6Apply(c,img,function(r,g,b){ return [lut[r],lut[g],lut[b]]; }); }}); };

BUILDERS["hue-shift"]=function(root){ fxTool(root,{title:"Hue shift", outName:"hue-shifted", format:"image/png", controls:function(p,s,d){ fxSlider(p,"Hue rotation",0,360,60,1,"°",s,"deg",d); fxSlider(p,"Saturation",0,200,100,1,"%",s,"sat",d); }, draw:function(c,img,s){ p6Filter(c,img,"hue-rotate("+(s.deg||0)+"deg) saturate("+((s.sat==null?100:s.sat)/100)+")"); }}); };

BUILDERS["blur-image"]=function(root){ fxTool(root,{title:"Blur", outName:"blurred", controls:function(p,s,d){ fxSlider(p,"Blur radius",0,40,8,1,"px",s,"r",d); }, draw:function(c,img,s){ p6Filter(c,img,"blur("+(s.r||0)+"px)"); }}); };

BUILDERS["emboss-image"]=function(root){ fxTool(root,{title:"Emboss", outName:"embossed", draw:function(c,img){ p6Conv(c,img,[-2,-1,0,-1,1,1,0,1,2],1,128); }}); };

BUILDERS["sharpen-image"]=function(root){ fxTool(root,{title:"Sharpen", outName:"sharpened", controls:function(p,s,d){ fxSlider(p,"Amount",0,100,60,1,"%",s,"amt",d); }, draw:function(c,img,s){ var a=(s.amt==null?60:s.amt)/100; p6Conv(c,img,[0,-a,0,-a,1+4*a,-a,0,-a,0],1,0); }}); };

BUILDERS["edge-detection"]=function(root){ fxTool(root,{title:"Edge detection (Sobel)", outName:"edges", controls:function(p,s,d){ fxSlider(p,"Strength",20,300,120,5,"%",s,"amt",d); fxCheck(p,"White lines on black (uncheck for black on white)",true,s,"onBlack",d); }, draw:function(c,img,s){
  var src=p6Src(img,2000), W=src.width, H=src.height, sx=src.getContext("2d"), sd=sx.getImageData(0,0,W,H).data;
  var gray=new Float32Array(W*H); for(var i=0;i<W*H;i++) gray[i]=p6Lum(sd[i*4],sd[i*4+1],sd[i*4+2]);
  c.width=W; c.height=H; var x=c.getContext("2d"), out=x.createImageData(W,H), od=out.data, k=(s.amt==null?120:s.amt)/100;
  for(var yy=1;yy<H-1;yy++) for(var xx=1;xx<W-1;xx++){
    var gx=-gray[(yy-1)*W+xx-1]-2*gray[yy*W+xx-1]-gray[(yy+1)*W+xx-1]+gray[(yy-1)*W+xx+1]+2*gray[yy*W+xx+1]+gray[(yy+1)*W+xx+1];
    var gy=-gray[(yy-1)*W+xx-1]-2*gray[(yy-1)*W+xx]-gray[(yy-1)*W+xx+1]+gray[(yy+1)*W+xx-1]+2*gray[(yy+1)*W+xx]+gray[(yy+1)*W+xx+1];
    var v=Math.min(255, Math.sqrt(gx*gx+gy*gy)*k); if(!s.onBlack) v=255-v;
    var o=(yy*W+xx)*4; od[o]=od[o+1]=od[o+2]=v; od[o+3]=255;
  }
  x.putImageData(out,0,0);
}}); };

BUILDERS["photo-to-sketch"]=function(root){ fxTool(root,{title:"Photo to pencil sketch", outName:"sketch", controls:function(p,s,d){ fxSlider(p,"Line softness (blur)",2,40,12,1,"px",s,"blur",d); }, draw:function(c,img,s){
  var W=img.naturalWidth, H=img.naturalHeight, sc=Math.min(1, 2200/Math.max(W,H)); W=Math.round(W*sc); H=Math.round(H*sc);
  var g=p6Canvas(W,H), gx=g.getContext("2d"); gx.filter="grayscale(100%)"; gx.drawImage(img,0,0,W,H); gx.filter="none";
  var inv=p6Canvas(W,H), ix=inv.getContext("2d"); ix.filter="invert(100%) blur("+(s.blur||12)+"px)"; ix.drawImage(g,0,0); ix.filter="none";
  var gd=gx.getImageData(0,0,W,H).data, id2=ix.getImageData(0,0,W,H).data;
  c.width=W; c.height=H; var x=c.getContext("2d"), out=x.createImageData(W,H), od=out.data;
  for(var i=0;i<gd.length;i+=4){ var base=gd[i], blend=id2[i]; var v=blend>=255?255:Math.min(255, Math.round(base*255/Math.max(1,255-blend))); od[i]=od[i+1]=od[i+2]=v; od[i+3]=255; }
  x.putImageData(out,0,0);
}}); };

BUILDERS["duotone-generator"]=function(root){ fxTool(root,{title:"Duotone", outName:"duotone", controls:function(p,s,d){ fxColor(p,"Shadow colour","#1b2a6b",s,"dark",d); fxColor(p,"Highlight colour","#ffd84d",s,"light",d); fxSlider(p,"Contrast",50,180,100,1,"%",s,"con",d); }, draw:function(c,img,s){ var dk=p6Rgb(s.dark||"#1b2a6b"), lt=p6Rgb(s.light||"#ffd84d"), con=(s.con||100)/100; p6Apply(c,img,function(r,g,b){ var t=p6Lum(r,g,b)/255; t=Math.max(0,Math.min(1,(t-0.5)*con+0.5)); return [dk[0]+(lt[0]-dk[0])*t, dk[1]+(lt[1]-dk[1])*t, dk[2]+(lt[2]-dk[2])*t]; }); }}); };

BUILDERS["colorize-image"]=function(root){ fxTool(root,{title:"Colourize (gradient map)", outName:"colorized", note:"This is a gradient-map colour grade — pick the colours shadows, midtones and highlights take on. It grades any photo; on black & white photos it gives a hand-tinted look.", controls:function(p,s,d){ fxColor(p,"Shadows","#20305e",s,"dark",d); fxColor(p,"Midtones","#c96f2e",s,"mid",d); fxColor(p,"Highlights","#ffe9b0",s,"light",d); }, draw:function(c,img,s){ var dk=p6Rgb(s.dark||"#20305e"), md=p6Rgb(s.mid||"#c96f2e"), lt=p6Rgb(s.light||"#ffe9b0"); p6Apply(c,img,function(r,g,b){ var t=p6Lum(r,g,b)/255, a,b2,k; if(t<0.5){ a=dk; b2=md; k=t*2; } else { a=md; b2=lt; k=(t-0.5)*2; } return [a[0]+(b2[0]-a[0])*k, a[1]+(b2[1]-a[1])*k, a[2]+(b2[2]-a[2])*k]; }); }}); };

BUILDERS["vignette-effect"]=function(root){ fxTool(root,{title:"Vignette", outName:"vignette", controls:function(p,s,d){ fxSlider(p,"Strength",0,100,55,1,"%",s,"amt",d); fxSlider(p,"Softness (size)",20,100,62,1,"%",s,"size",d); fxSelect(p,"Tone",[["dark","Dark edges"],["light","Light edges (fade)"]],"dark",s,"tone",d); }, draw:function(c,img,s){ var x=p6Pixels(c,img); var W=c.width,H=c.height, rad=Math.sqrt(W*W+H*H)/2, inner=rad*((s.size==null?62:s.size)/100), amt=(s.amt==null?55:s.amt)/100; var gr=x.createRadialGradient(W/2,H/2,inner*0.55, W/2,H/2, rad); var col=s.tone==="light"?"255,250,235":"0,0,0"; gr.addColorStop(0,"rgba("+col+",0)"); gr.addColorStop(1,"rgba("+col+","+amt+")"); x.fillStyle=gr; x.fillRect(0,0,W,H); }}); };

BUILDERS["film-grain"]=function(root){ fxTool(root,{title:"Film grain", outName:"film-grain", controls:function(p,s,d){ fxSlider(p,"Grain amount",0,100,38,1,"%",s,"amt",d); fxCheck(p,"Warm fade (lifted blacks, gentle sepia)",true,s,"fade",d); fxCheck(p,"Add vignette",true,s,"vig",d); }, draw:function(c,img,s){ var amt=(s.amt==null?38:s.amt)/100*46; p6Apply(c,img,function(r,g,b){ var n=(Math.random()-0.5)*2*amt; if(s.fade){ r=r*0.94+16; g=g*0.92+12; b=b*0.86+6; } return [r+n,g+n,b+n]; }); if(s.vig){ var x=c.getContext("2d"), W=c.width,H=c.height, rad=Math.sqrt(W*W+H*H)/2; var gr=x.createRadialGradient(W/2,H/2,rad*0.45,W/2,H/2,rad); gr.addColorStop(0,"rgba(0,0,0,0)"); gr.addColorStop(1,"rgba(0,0,0,0.32)"); x.fillStyle=gr; x.fillRect(0,0,W,H); } }}); };

BUILDERS["halftone-generator"]=function(root){ fxTool(root,{title:"Halftone", outName:"halftone", controls:function(p,s,d){ fxSlider(p,"Dot spacing",4,28,10,1,"px",s,"cell",d); fxSelect(p,"Style",[["mono","Black dots on white"],["color","Colour dots on white"],["inv","White dots on black"]],"mono",s,"style",d); }, draw:function(c,img,s){
  var cell=s.cell||10, src=p6Src(img,1600), W=src.width, H=src.height, sx=src.getContext("2d"), sd=sx.getImageData(0,0,W,H).data;
  c.width=W; c.height=H; var x=c.getContext("2d"); x.fillStyle=s.style==="inv"?"#000":"#fff"; x.fillRect(0,0,W,H);
  for(var yy=cell/2; yy<H; yy+=cell) for(var xx=cell/2; xx<W; xx+=cell){
    var idx=(((yy|0)*W)+(xx|0))*4, r=sd[idx], g=sd[idx+1], b=sd[idx+2], dark=1-p6Lum(r,g,b)/255;
    var rad=dark*cell*0.62; if(rad<0.3) continue;
    x.fillStyle=s.style==="color"?p6Hex(r,g,b):(s.style==="inv"?"#fff":"#111");
    x.beginPath(); x.arc(xx,yy,rad,0,6.2832); x.fill();
  }
}}); };

BUILDERS["pixel-art-maker"]=function(root){ fxTool(root,{title:"Pixel art maker", outName:"pixel-art", controls:function(p,s,d){ fxSlider(p,"Pixel size",4,64,14,1,"px",s,"px",d); fxSelect(p,"Palette limit",[["0","Full colour"],["32","32 colours"],["16","16 colours"],["8","8 colours"],["4","4 colours"]],"16",s,"pal",d); }, draw:function(c,img,s){
  var px=s.px||14, small=p6Canvas(Math.max(1,Math.round(img.naturalWidth/px)), Math.max(1,Math.round(img.naturalHeight/px)));
  var sx=small.getContext("2d"); sx.drawImage(img,0,0,small.width,small.height);
  var lv=parseInt(s.pal||"0",10);
  if(lv>0){ var id=sx.getImageData(0,0,small.width,small.height), dd=id.data, steps=Math.max(2,Math.round(Math.cbrt(lv))); for(var i=0;i<dd.length;i+=4){ for(var ch=0;ch<3;ch++){ dd[i+ch]=Math.round(Math.round(dd[i+ch]/255*(steps-1))/(steps-1)*255); } } sx.putImageData(id,0,0); }
  c.width=small.width*px; c.height=small.height*px; var x=c.getContext("2d"); x.imageSmoothingEnabled=false; x.drawImage(small,0,0,c.width,c.height);
}}); };


/* ---------- Transforms & frames ---------- */
BUILDERS["image-rotate"]=function(root){ fxTool(root,{title:"Rotate", outName:"rotated", controls:function(p,s,d){
  fxSlider(p,"Angle",-180,180,0,1,"°",s,"deg",d);
  var row=btnRow(); [0,90,180,270].forEach(function(a){ row.appendChild(btn(a+"°", false, function(){ s.deg=a===270?-90:a; drawSync(); })); }); p.appendChild(row);
  function drawSync(){ /* sliders reflect state */ var inp=p.querySelector('input[type="range"]'); if(inp){ inp.value=s.deg; inp.dispatchEvent(new Event("input")); } else d(); }
  fxCheck(p,"Flip horizontally",false,s,"fh",d); fxCheck(p,"Flip vertically",false,s,"fv",d);
 }, draw:function(c,img,s){
  var deg=(s.deg||0)*Math.PI/180, W=img.naturalWidth, H=img.naturalHeight;
  var cos=Math.abs(Math.cos(deg)), sin=Math.abs(Math.sin(deg));
  c.width=Math.round(W*cos+H*sin); c.height=Math.round(W*sin+H*cos);
  var x=c.getContext("2d"); x.translate(c.width/2,c.height/2); x.rotate(deg); x.scale(s.fh?-1:1, s.fv?-1:1); x.drawImage(img,-W/2,-H/2);
 }}); };

BUILDERS["image-flip"]=function(root){ fxTool(root,{title:"Flip / mirror", outName:"flipped", controls:function(p,s,d){ fxSelect(p,"Direction",[["h","Horizontal (mirror left–right)"],["v","Vertical (flip top–bottom)"],["both","Both"]],"h",s,"dir",d); }, draw:function(c,img,s){ c.width=img.naturalWidth; c.height=img.naturalHeight; var x=c.getContext("2d"); x.translate(s.dir==="h"||s.dir==="both"?c.width:0, s.dir==="v"||s.dir==="both"?c.height:0); x.scale(s.dir==="h"||s.dir==="both"?-1:1, s.dir==="v"||s.dir==="both"?-1:1); x.drawImage(img,0,0); }}); };

BUILDERS["image-transform"]=function(root, preset){
  /* Presets {mode:"rotate"} (image-rotate alias) and {mode:"flip"}
     (image-flip alias) scroll to and highlight that section; the
     arbitrary-angle slider below is the image-rotate feature. */
  var tMode=p6PresetPick(preset,"mode",["rotate","flip"]);
  fxTool(root,{title:"Transform — resize, rotate, flip", outName:"transformed", controls:function(p,s,d){
  fxSlider(p,"Scale",10,200,100,1,"%",s,"scale",d);
  var rotBox=el("div"); p.appendChild(rotBox);
  fxSelect(rotBox,"Rotate",[["0","None"],["90","90° clockwise"],["180","180°"],["270","90° counter-clockwise"]],"0",s,"rot",d);
  fxSlider(rotBox,"Arbitrary angle",-180,180,0,1,"°",s,"deg",d);
  var flipBox=el("div"); p.appendChild(flipBox);
  fxCheck(flipBox,"Flip horizontally",false,s,"fh",d); fxCheck(flipBox,"Flip vertically",false,s,"fv",d);
  if(tMode==="rotate") p6Flash(rotBox);
  else if(tMode==="flip") p6Flash(flipBox);
 }, draw:function(c,img,s){
  var rot=parseInt(s.rot||"0",10), deg=((rot+(s.deg||0))%360+360)%360, rad=deg*Math.PI/180, sc=(s.scale||100)/100;
  var W=Math.round(img.naturalWidth*sc), H=Math.round(img.naturalHeight*sc);
  var cos=Math.abs(Math.cos(rad)), sin=Math.abs(Math.sin(rad));
  c.width=Math.round(W*cos+H*sin); c.height=Math.round(W*sin+H*cos);
  var x=c.getContext("2d"); x.translate(c.width/2,c.height/2); x.rotate(rad); x.scale(s.fh?-1:1,s.fv?-1:1); x.drawImage(img,-W/2,-H/2,W,H);
 }}); };

BUILDERS["image-border"]=function(root){ fxTool(root,{title:"Border / frame", outName:"bordered", controls:function(p,s,d){
  fxSlider(p,"Border width",1,200,40,1,"px",s,"w",d); fxColor(p,"Border colour","#1b1712",s,"col",d);
  fxSlider(p,"Corner radius",0,120,0,1,"px",s,"rad",d); fxCheck(p,"Double frame (inner line in the border colour)",false,s,"dbl",d);
 }, draw:function(c,img,s){
  var bw=s.w||40, rad=Math.min(s.rad||0, bw+Math.min(img.naturalWidth,img.naturalHeight)/2);
  c.width=img.naturalWidth+bw*2; c.height=img.naturalHeight+bw*2;
  var x=c.getContext("2d"); x.fillStyle=s.col||"#1b1712"; x.fillRect(0,0,c.width,c.height);
  x.save(); x.beginPath();
  if(x.roundRect) x.roundRect(bw,bw,img.naturalWidth,img.naturalHeight,Math.max(0,rad-bw)); else x.rect(bw,bw,img.naturalWidth,img.naturalHeight);
  x.clip(); x.drawImage(img,bw,bw); x.restore();
  if(s.dbl){ x.strokeStyle=s.col||"#1b1712"; x.lineWidth=3; x.strokeRect(bw/2,bw/2,c.width-bw,c.height-bw); x.strokeStyle="rgba(255,255,255,.65)"; x.lineWidth=2; x.strokeRect(bw+6,bw+6,img.naturalWidth-12,img.naturalHeight-12); }
 }}); };

BUILDERS["rounded-corners"]=function(root){ fxTool(root,{title:"Rounded corners", outName:"rounded", controls:function(p,s,d){
  fxSlider(p,"Corner radius",0,50,18,1,"% of short side",s,"rad",d);
  fxSelect(p,"Background",[["transparent","Transparent (PNG)"],["white","White"],["black","Black"],["custom","Custom colour"]],"transparent",s,"bgm",d);
  fxColor(p,"Custom background","#ffd84d",s,"bgc",d);
 }, draw:function(c,img,s){
  c.width=img.naturalWidth; c.height=img.naturalHeight; var x=c.getContext("2d");
  if(s.bgm && s.bgm!=="transparent"){ x.fillStyle=s.bgm==="custom"?(s.bgc||"#ffd84d"):s.bgm; x.fillRect(0,0,c.width,c.height); }
  var r=Math.min(c.width,c.height)*((s.rad==null?18:s.rad)/100);
  x.save(); x.beginPath(); if(x.roundRect) x.roundRect(0,0,c.width,c.height,r); else x.rect(0,0,c.width,c.height); x.clip(); x.drawImage(img,0,0); x.restore();
 }}); };

BUILDERS["circle-crop"]=function(root){ fxTool(root,{title:"Circle / ellipse crop", outName:"circle-crop", controls:function(p,s,d){
  fxSelect(p,"Shape",[["circle","Circle (centre, largest fit)"],["ellipse","Ellipse (full image)"],["circle-c","Circle — custom centre"]],"circle",s,"shape",d);
  fxSlider(p,"Centre X (custom circle)",0,100,50,1,"%",s,"cx",d); fxSlider(p,"Centre Y (custom circle)",0,100,50,1,"%",s,"cy",d);
 }, draw:function(c,img,s){
  var W=img.naturalWidth, H=img.naturalHeight;
  if(s.shape==="ellipse"){ c.width=W; c.height=H; var x=c.getContext("2d"); x.save(); x.beginPath(); x.ellipse(W/2,H/2,W/2,H/2,0,0,6.2832); x.clip(); x.drawImage(img,0,0); x.restore(); return; }
  var cx=(s.shape==="circle-c"?(s.cx==null?50:s.cx):50)/100*W, cy=(s.shape==="circle-c"?(s.cy==null?50:s.cy):50)/100*H;
  var r=Math.min(cx, W-cx, cy, H-cy); if(s.shape==="circle") r=Math.min(W,H)/2;
  var d2=Math.max(2,Math.round(r*2)); c.width=d2; c.height=d2; var x2=c.getContext("2d");
  x2.save(); x2.beginPath(); x2.arc(r,r,r,0,6.2832); x2.clip(); x2.drawImage(img, r-cx, r-cy); x2.restore();
 }}); };

BUILDERS["screenshot-studio"]=function(root){ fxTool(root,{title:"Screenshot studio", outName:"screenshot-studio", controls:function(p,s,d){
  fxSlider(p,"Padding",0,240,90,2,"px",s,"pad",d);
  fxSelect(p,"Backdrop",[["sunset","Sunset gradient"],["ocean","Ocean gradient"],["grape","Plum gradient"],["mint","Mint gradient"],["ink","Near-black"],["paper","Warm paper"],["custom","Custom solid"]],"sunset",s,"bg",d);
  fxColor(p,"Custom backdrop","#4d6fff",s,"bgc",d);
  fxSlider(p,"Corner radius",0,48,18,1,"px",s,"rad",d);
  fxSlider(p,"Shadow softness",0,80,36,2,"px",s,"shadow",d);
 }, draw:function(c,img,s){
  var pad=s.pad==null?90:s.pad, W=img.naturalWidth+pad*2, H=img.naturalHeight+pad*2;
  c.width=W; c.height=H; var x=c.getContext("2d");
  var presets={sunset:["#ff9a5e","#ff5e7a"],ocean:["#2e7bd6","#43d6c5"],grape:["#5b3df0","#b04df0"],mint:["#7fe0a8","#3db6d6"],ink:["#232323","#101010"],paper:["#f3ead8","#e6d9bd"]};
  if(s.bg==="custom"){ x.fillStyle=s.bgc||"#4d6fff"; x.fillRect(0,0,W,H); }
  else { var pr=presets[s.bg||"sunset"], gr=x.createLinearGradient(0,0,W,H); gr.addColorStop(0,pr[0]); gr.addColorStop(1,pr[1]); x.fillStyle=gr; x.fillRect(0,0,W,H); }
  var rad=s.rad==null?18:s.rad, sh=s.shadow==null?36:s.shadow;
  x.save(); x.shadowColor="rgba(0,0,0,.38)"; x.shadowBlur=sh; x.shadowOffsetY=sh/2;
  x.beginPath(); if(x.roundRect) x.roundRect(pad,pad,img.naturalWidth,img.naturalHeight,rad); else x.rect(pad,pad,img.naturalWidth,img.naturalHeight);
  x.fillStyle="#fff"; x.fill(); x.restore();
  x.save(); x.beginPath(); if(x.roundRect) x.roundRect(pad,pad,img.naturalWidth,img.naturalHeight,rad); else x.rect(pad,pad,img.naturalWidth,img.naturalHeight); x.clip(); x.drawImage(img,pad,pad); x.restore();
 }}); };

BUILDERS["image-filters"]=function(root){ fxTool(root,{title:"Filter presets", outName:"filtered", controls:function(p,s,d){
  fxSelect(p,"Preset", P6_FILTERS.map(function(f){ return [f[0],f[1]]; }), "vivid", s, "preset", d);
  fxSlider(p,"Intensity",0,100,100,1,"%",s,"amt",d);
  p.appendChild(el("div","hint","Intensity blends the preset with the original image."));
 }, draw:function(c,img,s){
  var f=P6_FILTERS.filter(function(x){ return x[0]===s.preset; })[0]||P6_FILTERS[0];
  p6Filter(c,img,f[2]);
  var amt=(s.amt==null?100:s.amt)/100;
  if(amt<1){ var x=c.getContext("2d"); x.globalAlpha=1-amt; x.drawImage(img,0,0); x.globalAlpha=1; }
 }}); };

BUILDERS["image-effects"]=function(root, preset){
  /* Preset {effect:"grayscale"|"sepia"|"invert"|"duotone"|"posterize"|
     "threshold"|"emboss"|"edge"|"sketch"|"halftone"|"pixelart"|"colorize"|
     "vignette"|"grain"|"blur"|"sharpen"|"gamma"|"hue"|"solarize"} selects
     that effect on load. "Adjust" (the original sliders) is the default.
     Effect configs are copied verbatim from the single-effect builders
     (grayscale-image, sepia-filter, …) — those builders stay untouched, so
     the configs live here a second time; keep them in sync when editing. */
  var startFx=p6PresetPick(preset,"effect",["grayscale","sepia","invert","duotone","posterize","threshold","emboss","edge","sketch","halftone","pixelart","colorize","vignette","grain","blur","sharpen","gamma","hue","solarize"])||"adjust";
  var FX=[
   {id:"grayscale", name:"Grayscale", controls:function(p,s,d){ fxSlider(p,"Colour remaining",0,100,0,1,"%",s,"keep",d); fxSelect(p,"Luminance mix",[["bt709","Modern (BT.709)"],["bt601","Classic (BT.601)"],["avg","Simple average"],["light","Lightness"]],"mode",s,"mode",d); }, draw:function(c,img,s){ p6Apply(c,img,function(r,g,b){ var y; if(s.mode==="bt601") y=0.299*r+0.587*g+0.114*b; else if(s.mode==="avg") y=(r+g+b)/3; else if(s.mode==="light") y=(Math.max(r,g,b)+Math.min(r,g,b))/2; else y=p6Lum(r,g,b); var k=(s.keep||0)/100; return [y+(r-y)*k, y+(g-y)*k, y+(b-y)*k]; }); }},
   {id:"sepia", name:"Sepia", controls:function(p,s,d){ fxSlider(p,"Sepia strength",0,100,90,1,"%",s,"amt",d); }, draw:function(c,img,s){ var k=(s.amt==null?90:s.amt)/100; p6Apply(c,img,function(r,g,b){ var sr=Math.min(255, r*0.393+g*0.769+b*0.189), sg=Math.min(255, r*0.349+g*0.686+b*0.168), sb=Math.min(255, r*0.272+g*0.534+b*0.131); return [r+(sr-r)*k, g+(sg-g)*k, b+(sb-b)*k]; }); }},
   {id:"invert", name:"Invert", controls:function(p,s,d){ fxCheck(p,"Also invert the alpha channel",false,s,"alpha",d); }, draw:function(c,img,s){ p6Apply(c,img,function(r,g,b,a){ return [255-r,255-g,255-b, s.alpha?255-a:a]; }); }},
   {id:"duotone", name:"Duotone", controls:function(p,s,d){ fxColor(p,"Shadow colour","#1b2a6b",s,"dark",d); fxColor(p,"Highlight colour","#ffd84d",s,"light",d); fxSlider(p,"Contrast",50,180,100,1,"%",s,"con",d); }, draw:function(c,img,s){ var dk=p6Rgb(s.dark||"#1b2a6b"), lt=p6Rgb(s.light||"#ffd84d"), con=(s.con||100)/100; p6Apply(c,img,function(r,g,b){ var t=p6Lum(r,g,b)/255; t=Math.max(0,Math.min(1,(t-0.5)*con+0.5)); return [dk[0]+(lt[0]-dk[0])*t, dk[1]+(lt[1]-dk[1])*t, dk[2]+(lt[2]-dk[2])*t]; }); }},
   {id:"posterize", name:"Posterize", controls:function(p,s,d){ fxSlider(p,"Levels per channel",2,16,4,1,"",s,"lv",d); }, draw:function(c,img,s){ var lv=s.lv||4; p6Apply(c,img,function(r,g,b){ function q(v){ return Math.round(Math.round(v/255*(lv-1))/(lv-1)*255); } return [q(r),q(g),q(b)]; }); }},
   {id:"threshold", name:"Threshold", controls:function(p,s,d){ fxSlider(p,"Threshold",0,255,128,1,"",s,"t",d); fxCheck(p,"Invert (white on black)",false,s,"inv",d); }, draw:function(c,img,s){ var t=s.t==null?128:s.t; p6Apply(c,img,function(r,g,b){ var v=p6Lum(r,g,b)>=t?255:0; if(s.inv) v=255-v; return [v,v,v]; }); }},
   {id:"emboss", name:"Emboss", draw:function(c,img){ p6Conv(c,img,[-2,-1,0,-1,1,1,0,1,2],1,128); }},
   {id:"edge", name:"Edge Detection", controls:function(p,s,d){ fxSlider(p,"Strength",20,300,120,5,"%",s,"amt",d); fxCheck(p,"White lines on black (uncheck for black on white)",true,s,"onBlack",d); }, draw:function(c,img,s){
    var src=p6Src(img,2000), W=src.width, H=src.height, sx=src.getContext("2d"), sd=sx.getImageData(0,0,W,H).data;
    var gray=new Float32Array(W*H); for(var i=0;i<W*H;i++) gray[i]=p6Lum(sd[i*4],sd[i*4+1],sd[i*4+2]);
    c.width=W; c.height=H; var x=c.getContext("2d"), out=x.createImageData(W,H), od=out.data, k=(s.amt==null?120:s.amt)/100;
    for(var yy=1;yy<H-1;yy++) for(var xx=1;xx<W-1;xx++){
      var gx=-gray[(yy-1)*W+xx-1]-2*gray[yy*W+xx-1]-gray[(yy+1)*W+xx-1]+gray[(yy-1)*W+xx+1]+2*gray[yy*W+xx+1]+gray[(yy+1)*W+xx+1];
      var gy=-gray[(yy-1)*W+xx-1]-2*gray[(yy-1)*W+xx]-gray[(yy-1)*W+xx+1]+gray[(yy+1)*W+xx-1]+2*gray[(yy+1)*W+xx]+gray[(yy+1)*W+xx+1];
      var v=Math.min(255, Math.sqrt(gx*gx+gy*gy)*k); if(!s.onBlack) v=255-v;
      var o=(yy*W+xx)*4; od[o]=od[o+1]=od[o+2]=v; od[o+3]=255;
    }
    x.putImageData(out,0,0);
   }},
   {id:"sketch", name:"Sketch", controls:function(p,s,d){ fxSlider(p,"Line softness (blur)",2,40,12,1,"px",s,"blur",d); }, draw:function(c,img,s){
    var W=img.naturalWidth, H=img.naturalHeight, sc=Math.min(1, 2200/Math.max(W,H)); W=Math.round(W*sc); H=Math.round(H*sc);
    var g=p6Canvas(W,H), gx=g.getContext("2d"); gx.filter="grayscale(100%)"; gx.drawImage(img,0,0,W,H); gx.filter="none";
    var inv=p6Canvas(W,H), ix=inv.getContext("2d"); ix.filter="invert(100%) blur("+(s.blur||12)+"px)"; ix.drawImage(g,0,0); ix.filter="none";
    var gd=gx.getImageData(0,0,W,H).data, id2=ix.getImageData(0,0,W,H).data;
    c.width=W; c.height=H; var x=c.getContext("2d"), out=x.createImageData(W,H), od=out.data;
    for(var i=0;i<gd.length;i+=4){ var base=gd[i], blend=id2[i]; var v=blend>=255?255:Math.min(255, Math.round(base*255/Math.max(1,255-blend))); od[i]=od[i+1]=od[i+2]=v; od[i+3]=255; }
    x.putImageData(out,0,0);
   }},
   {id:"halftone", name:"Halftone", controls:function(p,s,d){ fxSlider(p,"Dot spacing",4,28,10,1,"px",s,"cell",d); fxSelect(p,"Style",[["mono","Black dots on white"],["color","Colour dots on white"],["inv","White dots on black"]],"mono",s,"style",d); }, draw:function(c,img,s){
    var cell=s.cell||10, src=p6Src(img,1600), W=src.width, H=src.height, sx=src.getContext("2d"), sd=sx.getImageData(0,0,W,H).data;
    c.width=W; c.height=H; var x=c.getContext("2d"); x.fillStyle=s.style==="inv"?"#000":"#fff"; x.fillRect(0,0,W,H);
    for(var yy=cell/2; yy<H; yy+=cell) for(var xx=cell/2; xx<W; xx+=cell){
      var idx=(((yy|0)*W)+(xx|0))*4, r=sd[idx], g=sd[idx+1], b=sd[idx+2], dark=1-p6Lum(r,g,b)/255;
      var rad=dark*cell*0.62; if(rad<0.3) continue;
      x.fillStyle=s.style==="color"?p6Hex(r,g,b):(s.style==="inv"?"#fff":"#111");
      x.beginPath(); x.arc(xx,yy,rad,0,6.2832); x.fill();
    }
   }},
   {id:"pixelart", name:"Pixel Art", controls:function(p,s,d){ fxSlider(p,"Pixel size",4,64,14,1,"px",s,"px",d); fxSelect(p,"Palette limit",[["0","Full colour"],["32","32 colours"],["16","16 colours"],["8","8 colours"],["4","4 colours"]],"16",s,"pal",d); }, draw:function(c,img,s){
    var px=s.px||14, small=p6Canvas(Math.max(1,Math.round(img.naturalWidth/px)), Math.max(1,Math.round(img.naturalHeight/px)));
    var sx=small.getContext("2d"); sx.drawImage(img,0,0,small.width,small.height);
    var lv=parseInt(s.pal||"0",10);
    if(lv>0){ var id=sx.getImageData(0,0,small.width,small.height), dd=id.data, steps=Math.max(2,Math.round(Math.cbrt(lv))); for(var i=0;i<dd.length;i+=4){ for(var ch=0;ch<3;ch++){ dd[i+ch]=Math.round(Math.round(dd[i+ch]/255*(steps-1))/(steps-1)*255); } } sx.putImageData(id,0,0); }
    c.width=small.width*px; c.height=small.height*px; var x=c.getContext("2d"); x.imageSmoothingEnabled=false; x.drawImage(small,0,0,c.width,c.height);
   }},
   {id:"colorize", name:"Colorize", controls:function(p,s,d){ fxColor(p,"Shadows","#20305e",s,"dark",d); fxColor(p,"Midtones","#c96f2e",s,"mid",d); fxColor(p,"Highlights","#ffe9b0",s,"light",d); }, draw:function(c,img,s){ var dk=p6Rgb(s.dark||"#20305e"), md=p6Rgb(s.mid||"#c96f2e"), lt=p6Rgb(s.light||"#ffe9b0"); p6Apply(c,img,function(r,g,b){ var t=p6Lum(r,g,b)/255, a,b2,k; if(t<0.5){ a=dk; b2=md; k=t*2; } else { a=md; b2=lt; k=(t-0.5)*2; } return [a[0]+(b2[0]-a[0])*k, a[1]+(b2[1]-a[1])*k, a[2]+(b2[2]-a[2])*k]; }); }},
   {id:"vignette", name:"Vignette", controls:function(p,s,d){ fxSlider(p,"Strength",0,100,55,1,"%",s,"amt",d); fxSlider(p,"Softness (size)",20,100,62,1,"%",s,"size",d); fxSelect(p,"Tone",[["dark","Dark edges"],["light","Light edges (fade)"]],"dark",s,"tone",d); }, draw:function(c,img,s){ var x=p6Pixels(c,img); var W=c.width,H=c.height, rad=Math.sqrt(W*W+H*H)/2, inner=rad*((s.size==null?62:s.size)/100), amt=(s.amt==null?55:s.amt)/100; var gr=x.createRadialGradient(W/2,H/2,inner*0.55, W/2,H/2, rad); var col=s.tone==="light"?"255,250,235":"0,0,0"; gr.addColorStop(0,"rgba("+col+",0)"); gr.addColorStop(1,"rgba("+col+","+amt+")"); x.fillStyle=gr; x.fillRect(0,0,W,H); }},
   {id:"grain", name:"Film Grain", controls:function(p,s,d){ fxSlider(p,"Grain amount",0,100,38,1,"%",s,"amt",d); fxCheck(p,"Warm fade (lifted blacks, gentle sepia)",true,s,"fade",d); fxCheck(p,"Add vignette",true,s,"vig",d); }, draw:function(c,img,s){ var amt=(s.amt==null?38:s.amt)/100*46; p6Apply(c,img,function(r,g,b){ var n=(Math.random()-0.5)*2*amt; if(s.fade){ r=r*0.94+16; g=g*0.92+12; b=b*0.86+6; } return [r+n,g+n,b+n]; }); if(s.vig){ var x=c.getContext("2d"), W=c.width,H=c.height, rad=Math.sqrt(W*W+H*H)/2; var gr=x.createRadialGradient(W/2,H/2,rad*0.45,W/2,H/2,rad); gr.addColorStop(0,"rgba(0,0,0,0)"); gr.addColorStop(1,"rgba(0,0,0,0.32)"); x.fillStyle=gr; x.fillRect(0,0,W,H); } }},
   {id:"blur", name:"Blur", controls:function(p,s,d){ fxSlider(p,"Blur radius",0,40,8,1,"px",s,"r",d); }, draw:function(c,img,s){ p6Filter(c,img,"blur("+(s.r||0)+"px)"); }},
   {id:"sharpen", name:"Sharpen", controls:function(p,s,d){ fxSlider(p,"Amount",0,100,60,1,"%",s,"amt",d); }, draw:function(c,img,s){ var a=(s.amt==null?60:s.amt)/100; p6Conv(c,img,[0,-a,0,-a,1+4*a,-a,0,-a,0],1,0); }},
   {id:"gamma", name:"Gamma", controls:function(p,s,d){ fxSlider(p,"Gamma",20,300,100,1,"%",s,"g",d); p.appendChild(el("div","hint","100% = no change. Below 100% brightens shadows; above darkens. The readout is gamma ×100.")); }, draw:function(c,img,s){ var gm=(s.g||100)/100, lut=[]; for(var i=0;i<256;i++) lut[i]=Math.round(255*Math.pow(i/255, 1/gm)); p6Apply(c,img,function(r,g,b){ return [lut[r],lut[g],lut[b]]; }); }},
   {id:"hue", name:"Hue Shift", controls:function(p,s,d){ fxSlider(p,"Hue rotation",0,360,60,1,"°",s,"deg",d); fxSlider(p,"Saturation",0,200,100,1,"%",s,"sat",d); }, draw:function(c,img,s){ p6Filter(c,img,"hue-rotate("+(s.deg||0)+"deg) saturate("+((s.sat==null?100:s.sat)/100)+")"); }},
   {id:"solarize", name:"Solarize", controls:function(p,s,d){ fxSlider(p,"Threshold",0,255,128,1,"",s,"t",d); }, draw:function(c,img,s){ var t=s.t==null?128:s.t; p6Apply(c,img,function(r,g,b){ function f(v){ return v>t?255-v:v; } return [f(r),f(g),f(b)]; }); }}
  ];
  var FX_BY_ID={}; FX.forEach(function(f){ FX_BY_ID[f.id]=f; });
  var fxState={};
  fxTool(root,{title:"Effects studio", outName:"effects", controls:function(p,s,d){
    s.effect=startFx;
    var adjBox=el("div"), fxBox=el("div");
    var pick=select([["adjust","Adjust — brightness, contrast & tone"]].concat(FX.map(function(f){ return [f.id, f.name]; })), startFx);
    p.appendChild(field("Effect", pick));
    fxSlider(adjBox,"Brightness",40,180,100,1,"%",s,"br",d); fxSlider(adjBox,"Contrast",40,180,100,1,"%",s,"ct",d); fxSlider(adjBox,"Saturation",0,220,100,1,"%",s,"st",d);
    fxSlider(adjBox,"Temperature (cool ↔ warm)",-60,60,0,1,"",s,"temp",d); fxSlider(adjBox,"Fade (lifted blacks)",0,60,0,1,"%",s,"fade",d);
    fxSlider(adjBox,"Grain",0,80,0,1,"%",s,"grain",d); fxSlider(adjBox,"Vignette",0,90,0,1,"%",s,"vig",d);
    p.appendChild(adjBox); p.appendChild(fxBox);
    function showEffect(id){
      s.effect=id;
      adjBox.style.display=id==="adjust"?"":"none";
      fxBox.style.display=id==="adjust"?"none":"";
      if(id!=="adjust"){ fxBox.innerHTML=""; var fx=FX_BY_ID[id]; if(fx&&fx.controls) fx.controls(fxBox, fxState, d); }
      d();
    }
    pick.addEventListener("change", function(){ showEffect(pick.value); });
    showEffect(startFx);
   }, draw:function(c,img,s){
    if((s.effect||"adjust")==="adjust"){
      p6Filter(c,img,"brightness("+((s.br||100)/100)+") contrast("+((s.ct||100)/100)+") saturate("+((s.st||100)/100)+") sepia("+Math.max(0,(s.temp||0))/160+") hue-rotate("+Math.min(0,(s.temp||0))/4+"deg)");
      var x=c.getContext("2d"), W=c.width, H=c.height;
      if((s.fade||0)>0){ x.fillStyle="rgba(128,128,128,"+((s.fade)/220)+")"; x.globalCompositeOperation="overlay"; x.fillRect(0,0,W,H); x.globalCompositeOperation="source-over"; x.fillStyle="rgba(0,0,0,"+((s.fade)/300)+")"; x.fillRect(0,0,W,H); }
      if((s.grain||0)>0){ var id=x.getImageData(0,0,W,H), dd=id.data, amt=s.grain/100*40; for(var i=0;i<dd.length;i+=4){ var n=(Math.random()-0.5)*2*amt; dd[i]+=n; dd[i+1]+=n; dd[i+2]+=n; } x.putImageData(id,0,0); }
      if((s.vig||0)>0){ var rad=Math.sqrt(W*W+H*H)/2, gr=x.createRadialGradient(W/2,H/2,rad*0.42,W/2,H/2,rad); gr.addColorStop(0,"rgba(0,0,0,0)"); gr.addColorStop(1,"rgba(0,0,0,"+(s.vig/130)+")"); x.fillStyle=gr; x.fillRect(0,0,W,H); }
      return;
    }
    var fx=FX_BY_ID[s.effect]; if(fx) fx.draw(c,img,fxState);
   }});
 };

BUILDERS["image-color-blindness"]=function(root){ fxTool(root,{title:"Colour blindness simulation", outName:"colour-blindness-sim", controls:function(p,s,d){ fxSelect(p,"Vision type", Object.keys(P6_CB).map(function(k){ return [k,P6_CB_NAMES[k]]; }), "deuteranopia", s, "type", d); p.appendChild(el("div","hint","Simulations use the standard Machado / Brettel-style transform matrices — a guide for design checks, not a medical model.")); }, draw:function(c,img,s){ p6CbApply(c,img,s.type||"deuteranopia"); }}); };

BUILDERS["color-blindness-simulator"]=function(root){
  var p=panel("Colour blindness simulator — all eight types");
  var fi=fileInput("image/*"); p.appendChild(field("Choose an image", fi));
  var grid=el("div"); grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin-top:14px"; p.appendChild(grid);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function render(img){
    grid.innerHTML="";
    var orig=el("div"); orig.innerHTML="<b>Original</b>"; var oc=p6Src(img,480); oc.className="preview"; oc.style.width="100%"; orig.appendChild(oc); grid.appendChild(orig);
    Object.keys(P6_CB).forEach(function(k){
      var cell=el("div"); cell.innerHTML="<b>"+esc(P6_CB_NAMES[k])+"</b>";
      var cv=document.createElement("canvas"); cv.className="preview"; cv.style.width="100%"; p6CbApply(cv, img, k, 480);
      cell.appendChild(cv);
      var dl=btn("Download PNG", false, function(){ p6CbApply(cv, img, k, 0); p6Download(cv, "sim-"+k+".png", "image/png", 0.92, m); }); dl.classList.add("sm"); cell.appendChild(dl);
      grid.appendChild(cell);
    });
    msg(m,"ok","Rendered all eight simulations. Downloads re-render at full resolution.");
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) p6Load(fi.files[0]).then(render, function(e){ msg(m,"err",e.message); }); });
  window.__acceptDropped=function(f){ p6Load(f).then(render, function(e){ msg(m,"err",e.message); }); };
};


/* ---------- Batch tools ---------- */
BUILDERS["batch-resize"]=function(root){ p6Batch(root,{title:"Batch resize", suffix:"resized", outName:"batch-resized", controls:function(p,s){ fxSelect(p,"Resize mode",[["width","To width (px)"],["height","To height (px)"],["pct","To percentage"]],"width",s,"mode",function(){}); fxSlider(p,"Target width / %",10,4000,800,10,"",s,"val",function(){}); fxSelect(p,"Format",[["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WebP"]],"image/png",s,"fmt",function(){}); }, mime:function(s){ return s.fmt||"image/png"; }, draw:function(img,s){ var W,H; if(s.mode==="height"){ H=s.val||800; W=Math.round(img.naturalWidth*H/img.naturalHeight); } else if(s.mode==="pct"){ W=Math.round(img.naturalWidth*(s.val||100)/100); H=Math.round(img.naturalHeight*(s.val||100)/100); } else { W=s.val||800; H=Math.round(img.naturalHeight*W/img.naturalWidth); } var c=p6Canvas(W,H), x=c.getContext("2d"); if((s.fmt||"")==="image/jpeg"){ x.fillStyle="#fff"; x.fillRect(0,0,W,H); } x.drawImage(img,0,0,W,H); return c; }}); };

BUILDERS["batch-convert"]=function(root){ p6Batch(root,{title:"Batch convert", suffix:"converted", outName:"batch-converted", controls:function(p,s){ fxSelect(p,"Convert all to",[["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WebP"]],"image/webp",s,"fmt",function(){}); fxSlider(p,"Quality (JPEG / WebP)",10,100,88,1,"%",s,"q",function(){}); }, mime:function(s){ return s.fmt||"image/webp"; }, quality:0.9, draw:function(img,s){ var c=p6Canvas(img.naturalWidth,img.naturalHeight), x=c.getContext("2d"); if((s.fmt||"")==="image/jpeg"){ x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); } x.drawImage(img,0,0); return c; }}); };

BUILDERS["batch-compress"]=function(root){ p6Batch(root,{title:"Batch compress", suffix:"compressed", outName:"batch-compressed", controls:function(p,s){ fxSlider(p,"Quality",5,100,72,1,"%",s,"q",function(){}); fxSelect(p,"Format",[["image/jpeg","JPEG (photos)"],["image/webp","WebP (smallest)"]],"image/jpeg",s,"fmt",function(){}); fxSlider(p,"Max dimension (0 = original)",0,4000,0,50,"px",s,"maxd",function(){}); }, mime:function(s){ return s.fmt||"image/jpeg"; }, draw:function(img,s){ var sc=1, md=s.maxd||0; if(md && Math.max(img.naturalWidth,img.naturalHeight)>md) sc=md/Math.max(img.naturalWidth,img.naturalHeight); var c=p6Canvas(img.naturalWidth*sc,img.naturalHeight*sc), x=c.getContext("2d"); if((s.fmt||"")==="image/jpeg"){ x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); } x.drawImage(img,0,0,c.width,c.height); return c; }}); };

BUILDERS["batch-images"]=function(root, preset){
  /* Preset {mode:"resize"|"convert"|"compress"} preselects the step
     (batch-resize / batch-convert / batch-compress aliases). Default step is
     "compress" — the pipeline's original behaviour (max width + quality). */
  var step0=p6PresetPick(preset,"mode",["resize","convert","compress"])||"compress";
  p6Batch(root,{title:"Batch pipeline — resize + convert + compress", suffix:"web", outName:"batch-images", controls:function(p,s){
    var stepSel=fxSelect(p,"Step",[["resize","Resize"],["convert","Convert format"],["compress","Compress (resize + quality)"]],step0,s,"step",function(){});
    var resizeBox=el("div"); p.appendChild(resizeBox);
    fxSelect(resizeBox,"Resize mode",[["width","To width (px)"],["height","To height (px)"],["pct","To percentage"]],"width",s,"rmode",function(){});
    fxSlider(resizeBox,"Target width / %",10,4000,800,10,"",s,"rval",function(){});
    var compBox=el("div"); p.appendChild(compBox);
    fxSlider(compBox,"Max width (0 = original)",0,4000,1600,50,"px",s,"maxw",function(){});
    fxSelect(p,"Format",[["image/webp","WebP"],["image/jpeg","JPEG"],["image/png","PNG"]],"image/webp",s,"fmt",function(){});
    fxSlider(p,"Quality",10,100,82,1,"%",s,"q",function(){});
    function showStep(){
      resizeBox.style.display=s.step==="resize"?"":"none";
      compBox.style.display=s.step==="compress"?"":"none";
    }
    stepSel.addEventListener("change", showStep);
    showStep();
  }, mime:function(s){ return s.fmt||"image/webp"; }, draw:function(img,s){
    var W=img.naturalWidth, H=img.naturalHeight;
    if(s.step==="resize"){
      if(s.rmode==="height"){ H=s.rval||800; W=Math.round(img.naturalWidth*H/img.naturalHeight); }
      else if(s.rmode==="pct"){ W=Math.round(img.naturalWidth*(s.rval||100)/100); H=Math.round(img.naturalHeight*(s.rval||100)/100); }
      else { W=s.rval||800; H=Math.round(img.naturalHeight*W/img.naturalWidth); }
    } else if(s.step==="compress"){
      var sc=1; if((s.maxw||0)>0 && img.naturalWidth>s.maxw) sc=s.maxw/img.naturalWidth;
      W=Math.round(img.naturalWidth*sc); H=Math.round(img.naturalHeight*sc);
    }
    var c=p6Canvas(W,H), x=c.getContext("2d");
    if((s.fmt||"")==="image/jpeg"){ x.fillStyle="#fff"; x.fillRect(0,0,W,H); }
    x.drawImage(img,0,0,W,H); return c;
  }});
};

BUILDERS["batch-rotate"]=function(root){ p6Batch(root,{title:"Batch rotate / flip", suffix:"rotated", outName:"batch-rotated", controls:function(p,s){ fxSelect(p,"Apply to every image",[["90","Rotate 90° clockwise"],["180","Rotate 180°"],["270","Rotate 90° counter-clockwise"],["fh","Flip horizontal"],["fv","Flip vertical"]],"90",s,"op",function(){}); fxSelect(p,"Format",[["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WebP"]],"image/png",s,"fmt",function(){}); }, mime:function(s){ return s.fmt||"image/png"; }, draw:function(img,s){ var W=img.naturalWidth,H=img.naturalHeight, swap=s.op==="90"||s.op==="270"; var c=p6Canvas(swap?H:W, swap?W:H), x=c.getContext("2d"); if((s.fmt||"")==="image/jpeg"){ x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); } x.translate(c.width/2,c.height/2); if(s.op==="90") x.rotate(Math.PI/2); else if(s.op==="180") x.rotate(Math.PI); else if(s.op==="270") x.rotate(-Math.PI/2); else if(s.op==="fh") x.scale(-1,1); else if(s.op==="fv") x.scale(1,-1); x.drawImage(img,-W/2,-H/2); return c; }}); };

BUILDERS["batch-crop"]=function(root){ p6Batch(root,{title:"Batch crop", suffix:"cropped", outName:"batch-cropped", controls:function(p,s){ fxSelect(p,"Crop style",[["rel","Relative crop (same % on every image)"],["square","Centre square"]],"rel",s,"style",function(){}); fxSlider(p,"Crop from each side",0,40,10,1,"%",s,"inset",function(){}); fxSelect(p,"Format",[["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WebP"]],"image/png",s,"fmt",function(){}); }, mime:function(s){ return s.fmt||"image/png"; }, draw:function(img,s){ var W=img.naturalWidth,H=img.naturalHeight,sx,sy,sw,sh; if(s.style==="square"){ var m=Math.min(W,H); sx=(W-m)/2; sy=(H-m)/2; sw=sh=m; } else { var k=(s.inset||0)/100; sx=W*k; sy=H*k; sw=W*(1-2*k); sh=H*(1-2*k); } var c=p6Canvas(sw,sh), x=c.getContext("2d"); if((s.fmt||"")==="image/jpeg"){ x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); } x.drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height); return c; }}); };

BUILDERS["image-optimizer"]=function(root){ fxTool(root,{title:"Optimizer", outName:"optimized", format:"image/webp", controls:function(p,s,d){
  fxSlider(p,"Max dimension",200,4000,1920,20,"px",s,"maxd",d);
  fxSlider(p,"Quality",10,100,82,1,"%",s,"q",d);
  p.appendChild(el("div","hint","Format is the Download format below — WebP usually wins on size, JPEG on compatibility, PNG is lossless."));
  var stats=el("div","kv"); stats.hidden=true; stats.id="optStats"; p.appendChild(stats);
 }, draw:function(c,img,s){
  var sc=1, md=s.maxd||1920; if(Math.max(img.naturalWidth,img.naturalHeight)>md) sc=md/Math.max(img.naturalWidth,img.naturalHeight);
  c.width=Math.round(img.naturalWidth*sc); c.height=Math.round(img.naturalHeight*sc);
  var x=c.getContext("2d"); if((s.__fmt||"")==="image/jpeg"){ x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); }
  x.drawImage(img,0,0,c.width,c.height);
  var st=document.getElementById("optStats");
  if(st){ var mime=s.__fmt||"image/webp"; c.toBlob(function(b){ if(!b) return; st.hidden=false; st.innerHTML='<div class="k"><b>'+c.width+" × "+c.height+'</b><span>Optimised dimensions</span></div><div class="k"><b>'+fmtBytes(b.size)+'</b><span>Optimised size ('+mime.split("/")[1].toUpperCase()+')</span></div>'; }, mime, (s.q||82)/100); }
 }, quality:function(state){ return state.q? state.q/100 : 0.92; } }); };

BUILDERS["image-combine"]=function(root, preset){
  /* Preset {layout:"vertical"|"horizontal"} (screenshot-stitch aliases). */
  var layout=p6PresetPick(preset,"layout",["vertical","horizontal"]);
  p6Multi(root,{title:"Combine images", outName:"combined", controls:function(p,s,d){ fxSelect(p,"Layout",[["h","Side by side"],["v","Stacked vertically"]], layout==="vertical"?"v":layout==="horizontal"?"h":"h",s,"layout",d); fxSlider(p,"Gap",0,120,16,2,"px",s,"gap",d); fxColor(p,"Background","#ffffff",s,"bg",d); fxSelect(p,"Match sizes by",[["height","Same height (side by side) / same width (stacked)"],["none","Original sizes"]],"height",s,"match",d); }, draw:function(c,imgs,s){
  var gap=s.gap==null?16:s.gap, horiz=s.layout!=="v", n=imgs.length, dims=imgs.map(function(im){ return {w:im.naturalWidth,h:im.naturalHeight}; });
  if(s.match!=="none"){ if(horiz){ var H=Math.min.apply(null, dims.map(function(d){return d.h;})); dims=dims.map(function(d){ return {w:Math.round(d.w*H/d.h), h:H}; }); } else { var W=Math.min.apply(null, dims.map(function(d){return d.w;})); dims=dims.map(function(d){ return {w:W, h:Math.round(d.h*W/d.w)}; }); } }
  var TW=horiz? dims.reduce(function(a,d){return a+d.w;},0)+gap*(n-1) : Math.max.apply(null,dims.map(function(d){return d.w;}));
  var TH=horiz? Math.max.apply(null,dims.map(function(d){return d.h;})) : dims.reduce(function(a,d){return a+d.h;},0)+gap*(n-1);
  c.width=TW; c.height=TH; var x=c.getContext("2d"); x.fillStyle=s.bg||"#ffffff"; x.fillRect(0,0,TW,TH);
  var pos=0; imgs.forEach(function(im,i){ if(horiz){ x.drawImage(im,pos,0,dims[i].w,dims[i].h); pos+=dims[i].w+gap; } else { x.drawImage(im,0,pos,dims[i].w,dims[i].h); pos+=dims[i].h+gap; } });
 }}); };

BUILDERS["screenshot-stitch-vertical"]=function(root){ p6Multi(root,{title:"Stitch screenshots — vertical", outName:"stitched-vertical", label:"Choose screenshots in top-to-bottom order", controls:function(p,s,d){ fxSelect(p,"Widths",[["match","Scale all to the widest screenshot"],["orig","Keep original widths, centre"]],"match",s,"mode",d); fxSlider(p,"Gap",0,60,0,2,"px",s,"gap",d); fxColor(p,"Background","#ffffff",s,"bg",d); }, draw:function(c,imgs,s){
  var gap=s.gap||0, W=Math.max.apply(null, imgs.map(function(im){return im.naturalWidth;}));
  var dims=imgs.map(function(im){ if(s.mode==="match"){ var h=Math.round(im.naturalHeight*W/im.naturalWidth); return {w:W,h:h}; } return {w:im.naturalWidth,h:im.naturalHeight}; });
  c.width=W; c.height=dims.reduce(function(a,d){return a+d.h;},0)+gap*(imgs.length-1);
  var x=c.getContext("2d"); x.fillStyle=s.bg||"#fff"; x.fillRect(0,0,c.width,c.height);
  var y=0; imgs.forEach(function(im,i){ x.drawImage(im,(W-dims[i].w)/2,y,dims[i].w,dims[i].h); y+=dims[i].h+gap; });
 }}); };

BUILDERS["screenshot-stitch-horizontal"]=function(root){ p6Multi(root,{title:"Stitch screenshots — horizontal", outName:"stitched-horizontal", label:"Choose screenshots in left-to-right order", controls:function(p,s,d){ fxSelect(p,"Heights",[["match","Scale all to the tallest screenshot"],["orig","Keep original heights, centre"]],"match",s,"mode",d); fxSlider(p,"Gap",0,60,0,2,"px",s,"gap",d); fxColor(p,"Background","#ffffff",s,"bg",d); }, draw:function(c,imgs,s){
  var gap=s.gap||0, H=Math.max.apply(null, imgs.map(function(im){return im.naturalHeight;}));
  var dims=imgs.map(function(im){ if(s.mode==="match"){ var w=Math.round(im.naturalWidth*H/im.naturalHeight); return {w:w,h:H}; } return {w:im.naturalWidth,h:im.naturalHeight}; });
  c.width=dims.reduce(function(a,d){return a+d.w;},0)+gap*(imgs.length-1); c.height=H;
  var x=c.getContext("2d"); x.fillStyle=s.bg||"#fff"; x.fillRect(0,0,c.width,c.height);
  var xx=0; imgs.forEach(function(im,i){ x.drawImage(im,xx,(H-dims[i].h)/2,dims[i].w,dims[i].h); xx+=dims[i].w+gap; });
 }}); };

BUILDERS["contact-sheet"]=function(root){ p6Multi(root,{title:"Contact sheet", outName:"contact-sheet", label:"Choose the photos for the sheet", controls:function(p,s,d){ fxSlider(p,"Columns",1,8,4,1,"",s,"cols",d); fxSlider(p,"Cell width",80,480,260,10,"px",s,"cell",d); fxCheck(p,"Print filenames under each photo",true,s,"labels",d); fxColor(p,"Sheet background","#141414",s,"bg",d); }, draw:function(c,imgs,s){
  var cols=s.cols||4, cw=s.cell||260, rows=Math.ceil(imgs.length/cols), labelH=s.labels?26:0, gap=10;
  var ch=Math.round(cw*0.72);
  c.width=cols*cw+gap*(cols+1); c.height=rows*(ch+labelH)+gap*(rows+1);
  var x=c.getContext("2d"); x.fillStyle=s.bg||"#141414"; x.fillRect(0,0,c.width,c.height);
  imgs.forEach(function(im,i){
    var cx=gap+(i%cols)*(cw+gap), cy=gap+Math.floor(i/cols)*(ch+labelH+gap);
    var sc=Math.max(cw/im.naturalWidth, ch/im.naturalHeight), w=im.naturalWidth*sc, h=im.naturalHeight*sc;
    x.save(); x.beginPath(); x.rect(cx,cy,cw,ch); x.clip(); x.drawImage(im, cx+(cw-w)/2, cy+(ch-h)/2, w, h); x.restore();
    if(s.labels){ x.fillStyle="#fff"; x.font="600 13px ui-monospace,monospace"; x.textAlign="center"; var nm=im.__name||("Photo "+(i+1)); x.fillText(nm.length>34?nm.slice(0,33)+"…":nm, cx+cw/2, cy+ch+18); }
  });
 }}); };

BUILDERS["image-split"]=function(root){
  var built=fxTool(root,{title:"Split into a grid", outName:"grid-preview", format:false, actionLabel:"Download grid preview", controls:function(p,s,d){ fxSlider(p,"Columns",1,8,3,1,"",s,"cols",d); fxSlider(p,"Rows",1,8,3,1,"",s,"rows",d); p.appendChild(el("div","hint","Tiles download as a ZIP of PNGs, named by row and column — ideal for Instagram grid posts (use 3 columns).")); }, draw:function(c,img,s){ var x=p6Pixels(c,img); var cols=s.cols||3, rows=s.rows||3; x.strokeStyle="#ffd84d"; x.lineWidth=Math.max(2, c.width/220); for(var i=1;i<cols;i++){ x.beginPath(); x.moveTo(c.width*i/cols,0); x.lineTo(c.width*i/cols,c.height); x.stroke(); } for(var j=1;j<rows;j++){ x.beginPath(); x.moveTo(0,c.height*j/rows); x.lineTo(c.width,c.height*j/rows); x.stroke(); } }, extra:function(row, state, getShell, draw, m){
    /* the primary button downloads the grid preview; this one exports the tiles */
    row.appendChild(btn("Download tiles as ZIP", true, async function(){
      var shell=getShell(); if(!shell.state.img){ msg(m,"err","Choose an image first."); return; }
      if(!libGuard("JSZip","JSZip")) return;
      var img=shell.state.img, cols=state.cols||3, rows=state.rows||3, tw=img.naturalWidth/cols, th=img.naturalHeight/rows, zip=new JSZip();
      for(var r=0;r<rows;r++) for(var col=0;col<cols;col++){ var tc=p6Canvas(tw,th); tc.getContext("2d").drawImage(img, col*tw, r*th, tw, th, 0,0,tw,th); var b=await new Promise(function(res){ tc.toBlob(res,"image/png"); }); zip.file("tile-r"+(r+1)+"c"+(col+1)+".png", b); }
      var zb=await zip.generateAsync({type:"blob"}); download(zb,"image-tiles.zip"); msg(m,"ok",(cols*rows)+" tiles zipped ("+fmtBytes(zb.size)+").");
    }));
  }});
};


/* ---------- Text on images, redact, pixelate ---------- */
BUILDERS["image-watermark"]=function(root){ fxTool(root,{title:"Watermark", outName:"watermarked", controls:function(p,s,d){
  fxText(p,"Watermark text","© My Studio",s,"text",d); fxSlider(p,"Size",10,240,64,2,"px",s,"size",d);
  fxSlider(p,"Opacity",5,100,45,1,"%",s,"op",d); fxColor(p,"Colour","#ffffff",s,"col",d);
  fxSelect(p,"Placement",[["tile","Tiled across the image"],["br","Bottom right"],["bl","Bottom left"],["tr","Top right"],["tl","Top left"],["center","Centre"]],"tile",s,"pos",d);
  fxSlider(p,"Tile angle",-45,45,-24,1,"°",s,"ang",d);
 }, draw:function(c,img,s){
  var x=p6Pixels(c,img); var txt=s.text||"©", size=s.size||64;
  x.font="700 "+size+"px Sora, sans-serif"; x.fillStyle=s.col||"#fff"; x.globalAlpha=(s.op==null?45:s.op)/100;
  var w=x.measureText(txt).width;
  if(s.pos==="tile"){ x.save(); x.translate(c.width/2,c.height/2); x.rotate((s.ang==null?-24:s.ang)*Math.PI/180); var stepX=w+size*1.6, stepY=size*3.2; for(var yy=-c.height; yy<c.height; yy+=stepY) for(var xx=-c.width; xx<c.width; xx+=stepX) x.fillText(txt, xx, yy); x.restore(); }
  else if(s.pos==="center"){ x.textAlign="center"; x.fillText(txt, c.width/2, c.height/2); }
  else { var pad=size*0.5, xx=(s.pos==="bl"||s.pos==="tl")?pad:c.width-w-pad, yy=(s.pos==="tl"||s.pos==="tr")?pad+size:c.height-pad; x.fillText(txt, xx, yy); }
  x.globalAlpha=1;
 }}); };

BUILDERS["add-text-to-image"]=function(root, preset){
  /* Preset {preset:"meme"} (meme-generator alias) switches to the Meme style:
     top + bottom Impact-style text with a black outline. */
  var meme0=p6PresetPick(preset,"preset",["meme"])==="meme";
  fxTool(root,{title:"Add text", outName:"text-on-image", controls:function(p,s,d){
  var styleSel=fxSelect(p,"Text style",[["single","Single caption"],["meme","Meme — top + bottom Impact text"]], meme0?"meme":"single", s,"style",d);
  fxSlider(p,"Font size",12,300,72,2,"px",s,"size",d);
  var memeBox=el("div"); p.appendChild(memeBox);
  fxText(memeBox,"Top text","WHEN THE TOOL",s,"top",d); fxText(memeBox,"Bottom text","JUST WORKS",s,"bottom",d);
  var singleBox=el("div"); p.appendChild(singleBox);
  fxText(singleBox,"Your text","Hello!",s,"text",d);
  fxColor(singleBox,"Text colour","#ffffff",s,"col",d); fxColor(singleBox,"Outline colour","#1b1712",s,"stroke",d);
  fxSlider(singleBox,"Outline width",0,20,4,1,"px",s,"sw",d); fxSlider(singleBox,"Opacity",10,100,100,1,"%",s,"op",d);
  fxSelect(singleBox,"Position",[["center","Centre"],["top","Top centre"],["bottom","Bottom centre"],["tl","Top left"],["br","Bottom right"]],"center",s,"pos",d);
  fxSelect(singleBox,"Font",[["Sora, sans-serif","Sora (bold sans)"],["Georgia, serif","Georgia (serif)"],["'IBM Plex Mono', monospace","Mono"],["cursive","Cursive"]],"Sora, sans-serif",s,"font",d);
  function showStyle(){
    var isMeme=s.style==="meme";
    memeBox.style.display=isMeme?"":"none";
    singleBox.style.display=isMeme?"none":"";
  }
  styleSel.addEventListener("change", showStyle);
  showStyle();
 }, draw:function(c,img,s){
  var x=p6Pixels(c,img);
  if(s.style==="meme"){
    var msize=s.size||Math.max(28, c.width/11);
    x.font="900 "+msize+"px Impact, 'Arial Black', sans-serif"; x.textAlign="center"; x.lineJoin="round";
    function line(txt, yy){ if(!txt) return; var t=String(txt).toUpperCase(); x.lineWidth=msize/7; x.strokeStyle="#000"; x.strokeText(t, c.width/2, yy); x.fillStyle="#fff"; x.fillText(t, c.width/2, yy); }
    line(s.top, msize*1.08); line(s.bottom, c.height-msize*0.28);
    return;
  }
  var size=s.size||72, txt=s.text||"";
  x.font="700 "+size+"px "+(s.font||"Sora, sans-serif"); x.globalAlpha=(s.op==null?100:s.op)/100;
  var w=x.measureText(txt).width, pad=size*0.45, xx, yy;
  if(s.pos==="top"){ xx=(c.width-w)/2; yy=pad+size*0.8; } else if(s.pos==="bottom"){ xx=(c.width-w)/2; yy=c.height-pad; }
  else if(s.pos==="tl"){ xx=pad; yy=pad+size*0.8; } else if(s.pos==="br"){ xx=c.width-w-pad; yy=c.height-pad; }
  else { xx=(c.width-w)/2; yy=c.height/2+size*0.35; }
  if((s.sw||0)>0){ x.lineWidth=s.sw; x.strokeStyle=s.stroke||"#1b1712"; x.lineJoin="round"; x.strokeText(txt,xx,yy); }
  x.fillStyle=s.col||"#fff"; x.fillText(txt,xx,yy); x.globalAlpha=1;
 }}); };

BUILDERS["meme-generator"]=function(root){ fxTool(root,{title:"Meme generator", outName:"meme", controls:function(p,s,d){
  fxText(p,"Top text","WHEN THE TOOL",s,"top",d); fxText(p,"Bottom text","JUST WORKS",s,"bottom",d);
  fxSlider(p,"Text size",20,220,84,2,"px",s,"size",d);
 }, draw:function(c,img,s){
  var x=p6Pixels(c,img); var size=s.size||Math.max(28, c.width/11);
  x.font="900 "+size+"px Impact, 'Arial Black', sans-serif"; x.textAlign="center"; x.lineJoin="round";
  function line(txt, yy){ if(!txt) return; var t=String(txt).toUpperCase(); x.lineWidth=size/7; x.strokeStyle="#000"; x.strokeText(t, c.width/2, yy); x.fillStyle="#fff"; x.fillText(t, c.width/2, yy); }
  line(s.top, size*1.08); line(s.bottom, c.height-size*0.28);
 }}); };

BUILDERS["add-caption"]=function(root){ fxTool(root,{title:"Caption bar", outName:"captioned", controls:function(p,s,d){
  fxText(p,"Caption","A day well spent.",s,"text",d);
  fxSelect(p,"Bar position",[["bottom","Below the image"],["top","Above the image"],["overlay","Overlay at the bottom"]],"bottom",s,"pos",d);
  fxSelect(p,"Bar style",[["paper","Warm paper, dark text"],["ink","Near-black, light text"],["brand","Yellow, dark text"]],"paper",s,"style",d);
  fxSlider(p,"Text size",14,96,34,1,"px",s,"size",d);
 }, draw:function(c,img,s){
  var size=s.size||34, padY=size*0.9, styles={paper:["#f6f0dd","#1b1712"],ink:["#1b1712","#f3eee1"],brand:["#ffd84d","#1b1712"]}, st=styles[s.style||"paper"];
  var lines=String(s.text||"").split("\n"), barH=lines.length*size*1.3+padY;
  if(s.pos==="overlay"){ c.width=img.naturalWidth; c.height=img.naturalHeight; var x=c.getContext("2d"); x.drawImage(img,0,0); x.fillStyle=st[0]; x.globalAlpha=0.92; x.fillRect(0,c.height-barH,c.width,barH); x.globalAlpha=1; x.fillStyle=st[1]; x.font="600 "+size+"px Sora, sans-serif"; x.textAlign="center"; lines.forEach(function(ln,i){ x.fillText(ln, c.width/2, c.height-barH+padY*0.72+i*size*1.3); }); return; }
  c.width=img.naturalWidth; c.height=img.naturalHeight+barH; var x2=c.getContext("2d");
  x2.fillStyle=st[0]; x2.fillRect(0,0,c.width,c.height);
  var iy=s.pos==="top"?barH:0; x2.drawImage(img,0,iy);
  x2.fillStyle=st[1]; x2.font="600 "+size+"px Sora, sans-serif"; x2.textAlign="center";
  var ty=s.pos==="top"?padY*0.72:(img.naturalHeight+padY*0.72);
  lines.forEach(function(ln,i){ x2.fillText(ln, c.width/2, ty+i*size*1.3); });
 }}); };

BUILDERS["image-pixelate"]=function(root){ fxTool(root,{title:"Pixelate", outName:"pixelated", controls:function(p,s,d){
  fxSlider(p,"Pixel size",4,120,28,1,"px",s,"px",d);
  fxSelect(p,"Area",[["all","Whole image"],["region","One region (sliders below)"]],"all",s,"area",d);
  fxSlider(p,"Region left",0,90,30,1,"%",s,"rx",d); fxSlider(p,"Region top",0,90,30,1,"%",s,"ry",d);
  fxSlider(p,"Region width",5,100,40,1,"%",s,"rw",d); fxSlider(p,"Region height",5,100,30,1,"%",s,"rh",d);
 }, draw:function(c,img,s){
  var px=s.px||28;
  function pixelate(x, dx, dy, w, h){
    var sw=Math.max(1,Math.round(w/px)), sh=Math.max(1,Math.round(h/px));
    var small=p6Canvas(sw,sh), sx2=small.getContext("2d");
    sx2.drawImage(img, dx, dy, w, h, 0, 0, sw, sh);
    x.imageSmoothingEnabled=false; x.drawImage(small, 0,0,sw,sh, dx, dy, w, h); x.imageSmoothingEnabled=true;
  }
  var x=p6Pixels(c,img);
  if(s.area==="region"){ var rx=(s.rx||0)/100*c.width, ry=(s.ry||0)/100*c.height, rw=(s.rw||40)/100*c.width, rh=(s.rh||30)/100*c.height; rw=Math.min(rw, c.width-rx); rh=Math.min(rh, c.height-ry); pixelate(x, rx, ry, rw, rh); x.strokeStyle="#ffd84d"; x.lineWidth=2; x.strokeRect(rx,ry,rw,rh); }
  else pixelate(x, 0, 0, c.width, c.height);
 }}); };

BUILDERS["image-redact"]=function(root){
  var shell, boxes=[], drag=null;
  shell=imageToolShell(root,{label:"Choose an image to redact", onImage:function(){ draw(); }});
  var p=panel("Redact — drag on the image to draw a box");
  p.appendChild(el("div","hint","Drag directly on the preview above to cover a face, plate or address. Boxes are solid black — nothing underneath survives in the export."));
  var styleSel=select([["black","Solid black"],["pixel","Pixelated"]],"black"); p.appendChild(field("Cover style", styleSel));
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Undo last box", false, function(){ boxes.pop(); draw(); }));
  row.appendChild(btn("Clear boxes", false, function(){ boxes=[]; draw(); }));
  row.appendChild(btn("Download redacted PNG", true, function(){ if(!shell.state.img){ msg(m,"err","Choose an image first."); return; } draw(); p6Download(shell.canvas, "redacted.png", "image/png", 0.92, m); }));
  p.appendChild(row); root.appendChild(p);
  function draw(){
    var img=shell.state.img; if(!img) return;
    var x=p6Pixels(shell.canvas, img);
    boxes.forEach(function(b){
      if(b.style==="pixel"){ var px=14, sw=Math.max(1,Math.round(b.w/px)), sh=Math.max(1,Math.round(b.h/px)); var small=p6Canvas(sw,sh); small.getContext("2d").drawImage(img, b.x, b.y, b.w, b.h, 0,0,sw,sh); x.imageSmoothingEnabled=false; x.drawImage(small,0,0,sw,sh,b.x,b.y,b.w,b.h); x.imageSmoothingEnabled=true; }
      else { x.fillStyle="#000"; x.fillRect(b.x,b.y,b.w,b.h); }
    });
    if(drag){ x.strokeStyle="#ffd84d"; x.lineWidth=3; x.strokeRect(drag.x,drag.y,drag.w,drag.h); }
  }
  function toNatural(e){ var r=shell.canvas.getBoundingClientRect(); return { x:(e.clientX-r.left)*shell.canvas.width/r.width, y:(e.clientY-r.top)*shell.canvas.height/r.height }; }
  shell.canvas.addEventListener("pointerdown", function(e){ if(!shell.state.img) return; var pt=toNatural(e); drag={x:pt.x,y:pt.y,w:0,h:0,sx:pt.x,sy:pt.y}; shell.canvas.setPointerCapture(e.pointerId); });
  shell.canvas.addEventListener("pointermove", function(e){ if(!drag) return; var pt=toNatural(e); drag.x=Math.min(drag.sx,pt.x); drag.y=Math.min(drag.sy,pt.y); drag.w=Math.abs(pt.x-drag.sx); drag.h=Math.abs(pt.y-drag.sy); draw(); });
  shell.canvas.addEventListener("pointerup", function(){ if(drag && drag.w>4 && drag.h>4){ boxes.push({x:drag.x,y:drag.y,w:drag.w,h:drag.h,style:styleSel.value}); } drag=null; draw(); });
  styleSel.addEventListener("change", draw);
};

BUILDERS["browser-mockup"]=function(root){ p6FrameTool(root,{title:"Browser mockup", outName:"browser-mockup", controls:function(p,s,d){ fxText(p,"Address bar URL","yourapp.com",s,"url",d); fxSelect(p,"Theme",[["light","Light"],["dark","Dark"]],"light",s,"theme",d); }, draw:function(c,img,s){
  var bar=Math.max(38, Math.round(img.naturalWidth*0.055)), W=img.naturalWidth, H=img.naturalHeight+bar, rad=Math.round(bar*0.28);
  c.width=W; c.height=H; var x=c.getContext("2d");
  x.fillStyle=s.theme==="dark"?"#26221c":"#e9e4d8"; x.beginPath(); if(x.roundRect) x.roundRect(0,0,W,H,rad); else x.rect(0,0,W,H); x.fill();
  ["#ff5f57","#febc2e","#28c840"].forEach(function(col,i){ x.fillStyle=col; x.beginPath(); x.arc(bar*0.45+i*bar*0.52, bar/2, bar*0.16, 0, 6.2832); x.fill(); });
  var pillX=bar*2.2, pillW=W-pillX-bar*0.4;
  x.fillStyle=s.theme==="dark"?"#171410":"#fffdf8"; x.beginPath(); if(x.roundRect) x.roundRect(pillX, bar*0.18, pillW, bar*0.64, bar*0.3); else x.rect(pillX, bar*0.18, pillW, bar*0.64); x.fill();
  x.fillStyle=s.theme==="dark"?"#c9c0ab":"#57503f"; x.font="500 "+Math.round(bar*0.34)+"px ui-sans-system, sans-serif"; x.textAlign="center"; x.fillText(s.url||"yourapp.com", pillX+pillW/2, bar*0.63);
  x.drawImage(img,0,bar);
 }}); };

BUILDERS["macos-window-frame"]=function(root){ p6FrameTool(root,{title:"macOS window frame", outName:"macos-window", controls:function(p,s,d){ fxText(p,"Window title","Untitled — App",s,"ttl",d); }, draw:function(c,img,s){
  var bar=Math.max(36, Math.round(img.naturalWidth*0.05)), W=img.naturalWidth, H=img.naturalHeight+bar, rad=Math.round(bar*0.3);
  c.width=W; c.height=H; var x=c.getContext("2d");
  x.fillStyle="#ececec"; x.beginPath(); if(x.roundRect) x.roundRect(0,0,W,H,rad); else x.rect(0,0,W,H); x.fill();
  ["#ff5f57","#febc2e","#28c840"].forEach(function(col,i){ x.fillStyle=col; x.beginPath(); x.arc(bar*0.5+i*bar*0.55, bar/2, bar*0.17, 0, 6.2832); x.fill(); x.strokeStyle="rgba(0,0,0,.12)"; x.lineWidth=1; x.stroke(); });
  x.fillStyle="#4a4a4a"; x.font="500 "+Math.round(bar*0.36)+"px ui-sans-system, sans-serif"; x.textAlign="center"; x.fillText(s.ttl||"", W/2, bar*0.64);
  x.drawImage(img,0,bar);
 }}); };

BUILDERS["windows-window-frame"]=function(root){ p6FrameTool(root,{title:"Windows window frame", outName:"windows-window", controls:function(p,s,d){ fxText(p,"Window title","App — Document",s,"ttl",d); }, draw:function(c,img,s){
  var bar=Math.max(34, Math.round(img.naturalWidth*0.048)), W=img.naturalWidth, H=img.naturalHeight+bar;
  c.width=W; c.height=H; var x=c.getContext("2d");
  x.fillStyle="#f3f3f3"; x.fillRect(0,0,W,bar); x.drawImage(img,0,bar);
  x.strokeStyle="#d8d8d8"; x.strokeRect(0.5,0.5,W-1,H-1);
  x.fillStyle="#1b1b1b"; x.font="400 "+Math.round(bar*0.36)+"px 'Segoe UI', ui-sans-system, sans-serif"; x.fillText(s.ttl||"", bar*0.4, bar*0.64);
  x.strokeStyle="#1b1b1b"; x.lineWidth=Math.max(1.4, bar*0.045); var bw=bar*1.15, y=bar/2;
  function glyph(cx, kind){ x.beginPath(); if(kind==="min"){ x.moveTo(cx-6,y+4); x.lineTo(cx+6,y+4); } else if(kind==="max"){ x.rect(cx-6,y-6,12,12); } else { x.moveTo(cx-6,y-6); x.lineTo(cx+6,y+6); x.moveTo(cx+6,y-6); x.lineTo(cx-6,y+6); } x.stroke(); }
  glyph(W-bw*2.5, "min"); glyph(W-bw*1.5, "max");
  x.fillStyle="#e81123"; x.fillRect(W-bw, 0, bw, bar); x.strokeStyle="#fff"; glyph(W-bw/2, "close");
 }}); };

BUILDERS["phone-mockup"]=function(root){ p6FrameTool(root,{title:"Phone mockup", outName:"phone-mockup", controls:function(p,s,d){ fxColor(p,"Backdrop","#f6f2e9",s,"bg",d); fxSelect(p,"Frame colour",[["#17150f","Black"],["#e8e4da","Silver"],["#3a4a6b","Midnight blue"]],"#17150f",s,"frame",d); }, draw:function(c,img,s){
  var pad=Math.round(img.naturalHeight*0.06), bezel=Math.round(img.naturalWidth*0.045);
  var W=img.naturalWidth+ (pad+bezel)*2, H=img.naturalHeight+(pad+bezel)*2;
  c.width=W; c.height=H; var x=c.getContext("2d");
  x.fillStyle=s.bg||"#f6f2e9"; x.fillRect(0,0,W,H);
  var fx=pad, fy=pad, fw=W-pad*2, fh=H-pad*2, rad=Math.round(fw*0.11);
  x.fillStyle=s.frame||"#17150f"; x.beginPath(); if(x.roundRect) x.roundRect(fx,fy,fw,fh,rad); else x.rect(fx,fy,fw,fh); x.fill();
  var ix=fx+bezel, iy=fy+bezel, iw=fw-bezel*2, ih=fh-bezel*2, irad=Math.round(iw*0.09);
  x.save(); x.beginPath(); if(x.roundRect) x.roundRect(ix,iy,iw,ih,irad); else x.rect(ix,iy,iw,ih); x.clip();
  var sc=Math.max(iw/img.naturalWidth, ih/img.naturalHeight), dw=img.naturalWidth*sc, dh=img.naturalHeight*sc;
  x.drawImage(img, ix+(iw-dw)/2, iy+(ih-dh)/2, dw, dh); x.restore();
  var nw=iw*0.42, nh=Math.round(ih*0.028);
  x.fillStyle=s.frame||"#17150f"; x.beginPath(); if(x.roundRect) x.roundRect(ix+(iw-nw)/2, iy+ih*0.012, nw, nh, nh/2); else x.rect(ix+(iw-nw)/2, iy+ih*0.012, nw, nh); x.fill();
 }}); };

BUILDERS["laptop-mockup"]=function(root){ p6FrameTool(root,{title:"Laptop mockup", outName:"laptop-mockup", controls:function(p,s,d){ fxColor(p,"Backdrop","#efe9db",s,"bg",d); }, draw:function(c,img,s){
  var bezel=Math.round(img.naturalWidth*0.028), padX=Math.round(img.naturalWidth*0.1), topPad=Math.round(img.naturalHeight*0.1);
  var sw=img.naturalWidth+bezel*2, sh=img.naturalHeight+bezel*2, baseH=Math.round(sh*0.075);
  c.width=sw+padX*2; c.height=topPad+sh+baseH+Math.round(baseH*0.5);
  var x=c.getContext("2d"); x.fillStyle=s.bg||"#efe9db"; x.fillRect(0,0,c.width,c.height);
  var fx=padX, fy=topPad;
  x.fillStyle="#17150f"; x.beginPath(); if(x.roundRect) x.roundRect(fx,fy,sw,sh,Math.round(sw*0.02)); else x.rect(fx,fy,sw,sh); x.fill();
  x.drawImage(img, fx+bezel, fy+bezel);
  var bx=fx-sw*0.06, bw=sw*1.12, by=fy+sh;
  var grd=x.createLinearGradient(0,by,0,by+baseH); grd.addColorStop(0,"#c9c4bb"); grd.addColorStop(1,"#9d978c");
  x.fillStyle=grd; x.beginPath();
  x.moveTo(bx,by); x.lineTo(bx+bw,by); x.lineTo(bx+bw*0.985,by+baseH); x.lineTo(bx+bw*0.015,by+baseH); x.closePath(); x.fill();
  x.fillStyle="rgba(0,0,0,.18)"; var nw=bw*0.24; x.beginPath(); if(x.roundRect) x.roundRect(bx+(bw-nw)/2, by, nw, baseH*0.32, 4); else x.rect(bx+(bw-nw)/2, by, nw, baseH*0.32); x.fill();
 }}); };

BUILDERS["screenshot-mockup"]=function(root, preset){
  /* Preset {frame:"browser"|"macos"|"windows"|"phone"|"laptop"} selects the
     frame (browser-mockup / macos-window-frame / windows-window-frame /
     phone-mockup / laptop-mockup aliases). Frame drawing is copied verbatim
     from those builders — they stay untouched. */
  var frame0=p6PresetPick(preset,"frame",["browser","macos","windows","phone","laptop"])||"browser";
  p6FrameTool(root,{title:"Screenshot mockup", outName:"screenshot-mockup", controls:function(p,s,d){
    var frameSel=fxSelect(p,"Frame",[["browser","Browser"],["macos","macOS window"],["windows","Windows window"],["phone","Phone"],["laptop","Laptop"]], frame0, s,"frame",d);
    var browserBox=el("div"), macBox=el("div"), winBox=el("div"), phoneBox=el("div"), laptopBox=el("div");
    fxText(browserBox,"Address bar URL","yourapp.com",s,"url",d); fxSelect(browserBox,"Theme",[["light","Light"],["dark","Dark"]],"light",s,"theme",d);
    fxText(macBox,"Window title","Untitled — App",s,"ttlMac",d);
    fxText(winBox,"Window title","App — Document",s,"ttlWin",d);
    fxColor(phoneBox,"Backdrop","#f6f2e9",s,"bgPhone",d); fxSelect(phoneBox,"Frame colour",[["#17150f","Black"],["#e8e4da","Silver"],["#3a4a6b","Midnight blue"]],"#17150f",s,"frameCol",d);
    fxColor(laptopBox,"Backdrop","#efe9db",s,"bgLaptop",d);
    p.appendChild(browserBox); p.appendChild(macBox); p.appendChild(winBox); p.appendChild(phoneBox); p.appendChild(laptopBox);
    function showFrame(){
      browserBox.style.display=s.frame==="browser"?"":"none";
      macBox.style.display=s.frame==="macos"?"":"none";
      winBox.style.display=s.frame==="windows"?"":"none";
      phoneBox.style.display=s.frame==="phone"?"":"none";
      laptopBox.style.display=s.frame==="laptop"?"":"none";
    }
    frameSel.addEventListener("change", function(){ showFrame(); d(); });
    showFrame();
  }, draw:function(c,img,s){
    if(s.frame==="macos"){
      var bar=Math.max(36, Math.round(img.naturalWidth*0.05)), W=img.naturalWidth, H=img.naturalHeight+bar, rad=Math.round(bar*0.3);
      c.width=W; c.height=H; var x=c.getContext("2d");
      x.fillStyle="#ececec"; x.beginPath(); if(x.roundRect) x.roundRect(0,0,W,H,rad); else x.rect(0,0,W,H); x.fill();
      ["#ff5f57","#febc2e","#28c840"].forEach(function(col,i){ x.fillStyle=col; x.beginPath(); x.arc(bar*0.5+i*bar*0.55, bar/2, bar*0.17, 0, 6.2832); x.fill(); x.strokeStyle="rgba(0,0,0,.12)"; x.lineWidth=1; x.stroke(); });
      x.fillStyle="#4a4a4a"; x.font="500 "+Math.round(bar*0.36)+"px ui-sans-system, sans-serif"; x.textAlign="center"; x.fillText(s.ttlMac||"", W/2, bar*0.64);
      x.drawImage(img,0,bar);
    } else if(s.frame==="windows"){
      var bar2=Math.max(34, Math.round(img.naturalWidth*0.048)), W2=img.naturalWidth, H2=img.naturalHeight+bar2;
      c.width=W2; c.height=H2; var x2=c.getContext("2d");
      x2.fillStyle="#f3f3f3"; x2.fillRect(0,0,W2,bar2); x2.drawImage(img,0,bar2);
      x2.strokeStyle="#d8d8d8"; x2.strokeRect(0.5,0.5,W2-1,H2-1);
      x2.fillStyle="#1b1b1b"; x2.font="400 "+Math.round(bar2*0.36)+"px 'Segoe UI', ui-sans-system, sans-serif"; x2.fillText(s.ttlWin||"", bar2*0.4, bar2*0.64);
      x2.strokeStyle="#1b1b1b"; x2.lineWidth=Math.max(1.4, bar2*0.045); var bw=bar2*1.15, y=bar2/2;
      function glyph(cx, kind){ x2.beginPath(); if(kind==="min"){ x2.moveTo(cx-6,y+4); x2.lineTo(cx+6,y+4); } else if(kind==="max"){ x2.rect(cx-6,y-6,12,12); } else { x2.moveTo(cx-6,y-6); x2.lineTo(cx+6,y+6); x2.moveTo(cx+6,y-6); x2.lineTo(cx-6,y+6); } x2.stroke(); }
      glyph(W2-bw*2.5, "min"); glyph(W2-bw*1.5, "max");
      x2.fillStyle="#e81123"; x2.fillRect(W2-bw, 0, bw, bar2); x2.strokeStyle="#fff"; glyph(W2-bw/2, "close");
    } else if(s.frame==="phone"){
      var pad=Math.round(img.naturalHeight*0.06), bezel=Math.round(img.naturalWidth*0.045);
      var W3=img.naturalWidth+ (pad+bezel)*2, H3=img.naturalHeight+(pad+bezel)*2;
      c.width=W3; c.height=H3; var x3=c.getContext("2d");
      x3.fillStyle=s.bgPhone||"#f6f2e9"; x3.fillRect(0,0,W3,H3);
      var fx=pad, fy=pad, fw=W3-pad*2, fh=H3-pad*2, rad3=Math.round(fw*0.11);
      x3.fillStyle=s.frameCol||"#17150f"; x3.beginPath(); if(x3.roundRect) x3.roundRect(fx,fy,fw,fh,rad3); else x3.rect(fx,fy,fw,fh); x3.fill();
      var ix=fx+bezel, iy=fy+bezel, iw=fw-bezel*2, ih=fh-bezel*2, irad=Math.round(iw*0.09);
      x3.save(); x3.beginPath(); if(x3.roundRect) x3.roundRect(ix,iy,iw,ih,irad); else x3.rect(ix,iy,iw,ih); x3.clip();
      var sc=Math.max(iw/img.naturalWidth, ih/img.naturalHeight), dw=img.naturalWidth*sc, dh=img.naturalHeight*sc;
      x3.drawImage(img, ix+(iw-dw)/2, iy+(ih-dh)/2, dw, dh); x3.restore();
      var nw3=iw*0.42, nh=Math.round(ih*0.028);
      x3.fillStyle=s.frameCol||"#17150f"; x3.beginPath(); if(x3.roundRect) x3.roundRect(ix+(iw-nw3)/2, iy+ih*0.012, nw3, nh, nh/2); else x3.rect(ix+(iw-nw3)/2, iy+ih*0.012, nw3, nh); x3.fill();
    } else if(s.frame==="laptop"){
      var bezel2=Math.round(img.naturalWidth*0.028), padX=Math.round(img.naturalWidth*0.1), topPad=Math.round(img.naturalHeight*0.1);
      var sw=img.naturalWidth+bezel2*2, sh=img.naturalHeight+bezel2*2, baseH=Math.round(sh*0.075);
      c.width=sw+padX*2; c.height=topPad+sh+baseH+Math.round(baseH*0.5);
      var x4=c.getContext("2d"); x4.fillStyle=s.bgLaptop||"#efe9db"; x4.fillRect(0,0,c.width,c.height);
      var fx2=padX, fy2=topPad;
      x4.fillStyle="#17150f"; x4.beginPath(); if(x4.roundRect) x4.roundRect(fx2,fy2,sw,sh,Math.round(sw*0.02)); else x4.rect(fx2,fy2,sw,sh); x4.fill();
      x4.drawImage(img, fx2+bezel2, fy2+bezel2);
      var bx=fx2-sw*0.06, bw2=sw*1.12, by=fy2+sh;
      var grd=x4.createLinearGradient(0,by,0,by+baseH); grd.addColorStop(0,"#c9c4bb"); grd.addColorStop(1,"#9d978c");
      x4.fillStyle=grd; x4.beginPath();
      x4.moveTo(bx,by); x4.lineTo(bx+bw2,by); x4.lineTo(bx+bw2*0.985,by+baseH); x4.lineTo(bx+bw2*0.015,by+baseH); x4.closePath(); x4.fill();
      x4.fillStyle="rgba(0,0,0,.18)"; var nw4=bw2*0.24; x4.beginPath(); if(x4.roundRect) x4.roundRect(bx+(bw2-nw4)/2, by, nw4, baseH*0.32, 4); else x4.rect(bx+(bw2-nw4)/2, by, nw4, baseH*0.32); x4.fill();
    } else {
      var bar3=Math.max(38, Math.round(img.naturalWidth*0.055)), W4=img.naturalWidth, H4=img.naturalHeight+bar3, rad4=Math.round(bar3*0.28);
      c.width=W4; c.height=H4; var x5=c.getContext("2d");
      x5.fillStyle=s.theme==="dark"?"#26221c":"#e9e4d8"; x5.beginPath(); if(x5.roundRect) x5.roundRect(0,0,W4,H4,rad4); else x5.rect(0,0,W4,H4); x5.fill();
      ["#ff5f57","#febc2e","#28c840"].forEach(function(col,i){ x5.fillStyle=col; x5.beginPath(); x5.arc(bar3*0.45+i*bar3*0.52, bar3/2, bar3*0.16, 0, 6.2832); x5.fill(); });
      var pillX=bar3*2.2, pillW=W4-pillX-bar3*0.4;
      x5.fillStyle=s.theme==="dark"?"#171410":"#fffdf8"; x5.beginPath(); if(x5.roundRect) x5.roundRect(pillX, bar3*0.18, pillW, bar3*0.64, bar3*0.3); else x5.rect(pillX, bar3*0.18, pillW, bar3*0.64); x5.fill();
      x5.fillStyle=s.theme==="dark"?"#c9c0ab":"#57503f"; x5.font="500 "+Math.round(bar3*0.34)+"px ui-sans-system, sans-serif"; x5.textAlign="center"; x5.fillText(s.url||"yourapp.com", pillX+pillW/2, bar3*0.63);
      x5.drawImage(img,0,bar3);
    }
  }});
};

BUILDERS["image-metadata"]=function(root, preset){
  /* Preset {section:"print"|"exif"} scrolls to and highlights that section
     once a file has been read (the sections only exist after a file loads). */
  var section=p6PresetPick(preset,"section",["print","exif"]);
  var p=panel("Image metadata");
  var fi=fileInput("image/*"); p.appendChild(field("Choose an image", fi));
  var prev=el("img","preview"); prev.style.display="none"; prev.alt="Selected image preview"; p.appendChild(prev);
  var kv=el("div","kv"); kv.hidden=true; p.appendChild(kv);
  var printHead=el("h3","","Print sizes"); printHead.hidden=true; p.appendChild(printHead);
  var printKv=el("div","kv"); printKv.hidden=true; p.appendChild(printKv);
  var exifHead=el("h3","","EXIF & embedded data"); exifHead.hidden=true; p.appendChild(exifHead);
  var out=outBox(); out.hidden=true; p.appendChild(out);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  async function handle(file){
    try{
      var img=await p6Load(file);
      prev.src=URL.createObjectURL(file); prev.style.display="block";
      var buf=await file.arrayBuffer();
      kv.hidden=false;
      kv.innerHTML=kvStats([[img.naturalWidth+" × "+img.naturalHeight,"Dimensions"],[fmtBytes(file.size),"File size"],[file.type||"unknown","Browser-reported type"],[(Math.round(img.naturalWidth*img.naturalHeight/100000)/10)+" MP","Megapixels"]]);
      function printAt(dpi){ return (Math.round(img.naturalWidth/dpi*100)/100)+" × "+(Math.round(img.naturalHeight/dpi*100)/100)+" in · "+(Math.round(img.naturalWidth/dpi*2.54*10)/10)+" × "+(Math.round(img.naturalHeight/dpi*2.54*10)/10)+" cm"; }
      printHead.hidden=false; printKv.hidden=false;
      printKv.innerHTML=kvStats([[printAt(300),"Print size @ 300 DPI"],[printAt(150),"Print size @ 150 DPI"]]);
      exifHead.hidden=false;
      var lines=[];
      var ex=p6Exif(buf);
      if(ex){
        var names={0x010F:"Camera make",0x0110:"Camera model",0x0112:"Orientation",0x0131:"Software",0x0132:"Date modified",0x013B:"Artist",0x829A:"Exposure time (s)",0x829D:"F-number",0x8822:"Exposure program",0x8827:"ISO speed",0x9003:"Date taken",0x920A:"Focal length (mm)",0x9209:"Flash",0xA002:"EXIF image width",0xA003:"EXIF image height",0xA434:"Lens model"};
        lines.push("— EXIF —");
        Object.keys(names).forEach(function(k){ var v=ex[k]; if(v!=null && v!=="") lines.push(names[k]+": "+(Array.isArray(v)?v.join(", "):v)); });
        if(ex.__gps && ex.__gps[2] && ex.__gps[4]){
          function dec(a, ref){ var d=(a[0]||0)+(a[1]||0)/60+(a[2]||0)/3600; return (ref==="S"||ref==="W")? -d : d; }
          var lat=dec(ex.__gps[2], ex.__gps[1]), lon=dec(ex.__gps[4], ex.__gps[3]);
          lines.push("GPS: "+lat.toFixed(6)+", "+lon.toFixed(6)+"  (maps: https://maps.google.com/?q="+lat+","+lon+")");
        }
        if(lines.length===1) lines.push("EXIF block present, but no common tags found.");
      } else if(/jpe?g/i.test(file.type) || /\.jpe?g$/i.test(file.name)){ lines.push("No EXIF block found in this JPEG — it was likely exported or stripped already."); }
      var chunks=p6PngChunks(buf);
      if(chunks){ lines.push("", "— PNG chunks —"); chunks.forEach(function(ch){ lines.push(ch); }); }
      if(/gif/i.test(file.type)){ var dv=new DataView(buf); lines.push("", "GIF logical screen: "+dv.getUint16(6,true)+" × "+dv.getUint16(8,true)); }
      out.hidden=false; out.textContent=lines.length? lines.join("\n") : "No embedded metadata blocks found. Basic facts are above.";
      msg(m,"ok","Read locally — nothing was uploaded.");
      if(section==="print") p6Flash(printHead);
      else if(section==="exif") p6Flash(exifHead);
    }catch(e){ msg(m,"err",e.message); }
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
};

BUILDERS["remove-metadata"]=function(root, preset){
  /* Preset {mode:"byte"} (exif-remover alias) selects byte-level cleaning.
     Re-encode mode redraws through canvas (drops every embedded block, may
     change pixels/quality); byte mode strips the metadata segments from the
     file itself and leaves every pixel byte-for-byte identical. */
  var mode0=p6PresetPick(preset,"mode",["byte","reencode"])||"reencode";
  var shell=imageToolShell(root,{label:"Choose an image to strip metadata from", onImage:function(){ renderPreview(); }});
  var p=panel("Remove metadata");
  var modeSel=select([["reencode","Re-encode — redraw through canvas, drops every embedded block"],["byte","Byte-level — strip JPEG / PNG metadata segments, pixels untouched"]], mode0);
  p.appendChild(field("Cleaning mode", modeSel));
  var reNote=el("div","hint","Re-encoding through canvas drops EXIF, GPS, XMP and every other embedded block — only pixels survive. The preview above is exactly what gets saved.");
  var byteNote=el("div","hint","Byte-level cleaning removes the EXIF / XMP / comment segments from the file itself and leaves every pixel byte-for-byte identical. Works on JPEG and PNG — other formats fall back to re-encoding.");
  p.appendChild(reNote); p.appendChild(byteNote);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  var dlRe=btn("Download metadata-free image", true, function(){
    if(!shell.state.img){ msg(m,"err","Choose an image first."); return; }
    renderPreview();
    var mime=shell.state.file && /png/i.test(shell.state.file.type)?"image/png":"image/jpeg";
    shell.canvas.toBlob(function(blob){ if(!blob){ msg(m,"err","Couldn't re-encode that image."); return; } download(blob, "no-metadata."+(mime==="image/png"?"png":"jpg")); msg(m,"ok","Downloaded — re-encoded with no metadata ("+fmtBytes(blob.size)+")."); }, mime, 0.92);
  });
  var dlByte=btn("Download byte-cleaned file", true, function(){
    if(!shell.state.file){ msg(m,"err","Choose an image first."); return; }
    cleanBytes(shell.state.file).then(function(res){
      if(res.fallback){ msg(m,"info",res.fallback); return; }
      download(res.blob, shell.state.file.name.replace(/\.[^.]+$/,"")+"-clean"+res.ext);
      stats.hidden=false;
      stats.innerHTML=kvStats([[fmtBytes(shell.state.file.size),"Before"],[fmtBytes(res.blob.size),"After"],[fmtBytes(shell.state.file.size-res.blob.size),"Metadata removed"]]);
      msg(m,"ok","Byte-cleaned — pixels untouched, "+fmtBytes(shell.state.file.size-res.blob.size)+" of metadata removed.");
    }).catch(function(e){ msg(m,"err","Byte cleaning failed: "+e.message); });
  });
  row.appendChild(dlRe); row.appendChild(dlByte); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function showMode(){
    var byte=modeSel.value==="byte";
    reNote.style.display=byte?"none":""; byteNote.style.display=byte?"":"none";
    dlRe.style.display=byte?"none":""; dlByte.style.display=byte?"":"none";
    stats.hidden=true;
  }
  modeSel.addEventListener("change", showMode); showMode();
  function renderPreview(){ var img=shell.state.img; if(!img) return; p6Pixels(shell.canvas, img); }
  /* JPEG: walk the marker segments, dropping APPn (except APP0/JFIF and
     APP14/Adobe) and COM blocks; the scan data after SOS is copied verbatim,
     so pixels are untouched. Returns null if the structure is unexpected. */
  function stripJpeg(u8){
    if(u8.length<4 || u8[0]!==0xFF || u8[1]!==0xD8) return null;
    var out=[0xFF,0xD8], i=2;
    while(i+4<=u8.length){
      if(u8[i]!==0xFF) return null;
      var marker=u8[i+1];
      if(marker===0xD9){ out.push(0xFF,0xD9); i+=2; break; }
      if(marker===0xDA){ for(;i<u8.length;i++) out.push(u8[i]); break; }
      if(marker===0x01 || (marker>=0xD0 && marker<=0xD7)){ out.push(0xFF,marker); i+=2; continue; }
      var len=(u8[i+2]<<8)|u8[i+3];
      if(len<2 || i+2+len>u8.length) return null;
      var isMeta=(marker>=0xE0 && marker<=0xEF && marker!==0xE0 && marker!==0xEE) || marker===0xFE;
      if(!isMeta){ for(var j=0;j<2+len;j++) out.push(u8[i+j]); }
      i+=2+len;
    }
    return new Uint8Array(out);
  }
  /* PNG: drop the metadata ancillary chunks (tEXt / iTXt / zTXt / eXIf /
     tIME); critical chunks and image data pass through untouched. */
  function stripPng(u8){
    var SIG=[0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A], s;
    if(u8.length<8) return null;
    for(s=0;s<8;s++) if(u8[s]!==SIG[s]) return null;
    var out=Array.prototype.slice.call(u8,0,8), pos=8, STRIP={tEXt:1,iTXt:1,zTXt:1,eXIf:1,tIME:1};
    while(pos+12<=u8.length){
      var len=(u8[pos]<<24)|(u8[pos+1]<<16)|(u8[pos+2]<<8)|u8[pos+3];
      var type=String.fromCharCode(u8[pos+4],u8[pos+5],u8[pos+6],u8[pos+7]);
      if(len<0 || pos+12+len>u8.length) return null;
      if(!STRIP[type]){ for(var k=0;k<12+len;k++) out.push(u8[pos+k]); }
      pos+=12+len;
      if(type==="IEND") break;
    }
    return new Uint8Array(out);
  }
  async function cleanBytes(file){
    var buf=await file.arrayBuffer(), u8=new Uint8Array(buf), cleaned=stripJpeg(u8);
    if(cleaned) return {blob:new Blob([cleaned],{type:"image/jpeg"}), ext:".jpg"};
    cleaned=stripPng(u8);
    if(cleaned) return {blob:new Blob([cleaned],{type:"image/png"}), ext:".png"};
    return {fallback:"Byte-level cleaning supports JPEG and PNG — this file ("+(file.type||"unknown type")+") can't be cleaned without re-encoding, so use Re-encode mode instead."};
  }
};

BUILDERS["image-dimensions"]=function(root){
  var kvEl;
  var shell=imageToolShell(root,{label:"Choose an image", onImage:function(state){
    var img=state.img, W=img.naturalWidth, H=img.naturalHeight;
    function gcd(a,b){ return b? gcd(b, a%b) : a; }
    var g=gcd(W,H)||1;
    function printAt(dpi){ return (Math.round(W/dpi*100)/100)+" × "+(Math.round(H/dpi*100)/100)+" in · "+(Math.round(W/dpi*2.54*10)/10)+" × "+(Math.round(H/dpi*2.54*10)/10)+" cm"; }
    if(kvEl){ kvEl.hidden=false; kvEl.innerHTML=kvStats([[W+" × "+H,"Pixels"],[(W/g)+":"+(H/g),"Aspect ratio"],[(Math.round(W*H/100000)/10)+" MP","Megapixels"],[W>H?"Landscape":W<H?"Portrait":"Square","Orientation"],[printAt(300),"Print size @ 300 DPI"],[printAt(150),"Print size @ 150 DPI"],[fmtBytes(state.file.size),"File size"],[(Math.round(state.file.size/(W*H)*100)/100)+" B/px","Bytes per pixel"]]); }
  }});
  var p=panel("Dimensions & print sizes"); kvEl=el("div","kv"); kvEl.hidden=true; p.appendChild(kvEl); root.appendChild(p);
};

BUILDERS["image-viewer"]=function(root){
  var p=panel("Image viewer");
  var fi=fileInput("image/*"); p.appendChild(field("Choose an image", fi));
  var stage=el("div"); stage.style.cssText="overflow:auto;max-height:70vh;border:1px solid var(--line);border-radius:12px;background:repeating-conic-gradient(var(--surface2) 0% 25%,var(--surface) 0% 50%) 0 0/22px 22px;display:none";
  var im=el("img"); im.alt="Viewed image"; im.style.cssText="display:block;transform-origin:0 0";
  stage.appendChild(im); p.appendChild(stage);
  var zoom=range(10,400,100), zv=el("span","mono","100%"); zv.style.fontWeight="700";
  var zf=field("Zoom — ", zoom); zf.querySelector("label").appendChild(zv); zf.style.display="none"; p.appendChild(zf);
  var row=btnRow();
  var fitBtn=btn("Fit to view", false, function(){ if(!im.naturalWidth) return; var zw=stage.clientWidth/im.naturalWidth*100, zh=(window.innerHeight*0.68)/im.naturalHeight*100; setZoom(Math.min(zw,zh,100)); });
  var actBtn=btn("Actual size (100%)", false, function(){ setZoom(100); });
  row.appendChild(fitBtn); row.appendChild(actBtn); row.style.display="none"; p.appendChild(row);
  var kv=el("div","kv"); kv.hidden=true; p.appendChild(kv);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function setZoom(z){ zoom.value=z; zv.textContent=Math.round(z)+"%"; im.style.width=(im.naturalWidth*z/100)+"px"; }
  zoom.addEventListener("input", function(){ setZoom(parseFloat(zoom.value)); });
  function handle(file){ p6Load(file).then(function(img){ im.onload=function(){ stage.style.display="block"; zf.style.display=""; row.style.display=""; kv.hidden=false; kv.innerHTML=kvStats([[img.naturalWidth+" × "+img.naturalHeight,"Dimensions"],[fmtBytes(file.size),"File size"],[file.type||"—","Type"]]); fitBtn.click(); }; im.src=URL.createObjectURL(file); }, function(e){ msg(m,"err",e.message); }); }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
};

BUILDERS["image-palette"]=function(root){
  var shell, state={n:6};
  shell=imageToolShell(root,{label:"Choose an image", onImage:function(){ render(); }});
  var p=panel("Palette"); var wrap=el("div"); p.appendChild(wrap);
  var nIn=range(3,10,6), nv=el("span","mono","6"); nv.style.fontWeight="700";
  var f=field("Colours — ", nIn); f.querySelector("label").appendChild(nv); p.appendChild(f);
  p.appendChild(el("div","hint","Click any swatch to copy its HEX. Shares are the colour's coverage of the image."));
  root.appendChild(p);
  function render(){ if(!shell.state.img) return; p6Swatches(wrap, p6Palette(shell.state.img, state.n)); }
  nIn.addEventListener("input", function(){ state.n=parseInt(nIn.value,10); nv.textContent=nIn.value; render(); });
};

BUILDERS["color-extractor"]=function(root){
  var built=fxTool(root,{title:"Colour extractor", outName:"image", format:false, actionLabel:"Download image copy", controls:function(p,s,d){
    var sw=el("div"); sw.id="ceSwatches"; p.appendChild(el("h3","","Dominant colours")); p.appendChild(sw);
    var pick=el("div","out"); pick.id="cePick"; pick.textContent="Click the image above to pick a pixel's colour."; p.appendChild(el("h3","","Picked pixel")); p.appendChild(pick);
  }, draw:function(c,img){ p6Pixels(c,img); var sw=document.getElementById("ceSwatches"); if(sw) p6Swatches(sw, p6Palette(img, 6)); }});
  built.shell.canvas.style.cursor="crosshair";
  built.shell.canvas.addEventListener("click", function(e){
    var img=built.shell.state.img; if(!img) return;
    var r=built.shell.canvas.getBoundingClientRect();
    var x=Math.floor((e.clientX-r.left)*built.shell.canvas.width/r.width), y=Math.floor((e.clientY-r.top)*built.shell.canvas.height/r.height);
    var tmp=p6Canvas(1,1), tx=tmp.getContext("2d"); tx.drawImage(img, x, y, 1, 1, 0, 0, 1, 1);
    var d=tx.getImageData(0,0,1,1).data, hex=p6Hex(d[0],d[1],d[2]);
    var rr=d[0]/255, gg=d[1]/255, bb=d[2]/255, mx=Math.max(rr,gg,bb), mn=Math.min(rr,gg,bb), hue=0;
    if(mx!==mn){ var df=mx-mn; hue=mx===rr? ((gg-bb)/df+(gg<bb?6:0)) : mx===gg? (bb-rr)/df+2 : (rr-gg)/df+4; hue*=60; }
    var li=(mx+mn)/2, sat=mx===mn?0:(df/(1-Math.abs(2*li-1))||0);
    var pick=document.getElementById("cePick");
    if(pick){ pick.innerHTML='<span style="display:inline-block;width:22px;height:22px;border-radius:6px;border:1px solid var(--line);vertical-align:-5px;background:'+hex+'"></span>  <b class="mono">'+hex+"</b> · RGB "+d[0]+", "+d[1]+", "+d[2]+" · HSL "+Math.round(hue)+"°, "+Math.round(sat*100)+"%, "+Math.round(li*100)+"% · at pixel "+x+", "+y; }
    copyText(hex, "Copied "+hex);
  });
};

BUILDERS["image-compare"]=function(root){
  var p=panel("Compare two images");
  var grid=el("div","grid2");
  var fiA=fileInput("image/*"), fiB=fileInput("image/*");
  var l=el("div"), r=el("div"); l.appendChild(field("First image (left / before)", fiA)); r.appendChild(field("Second image (right / after)", fiB)); grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var mode=select([["wipe","Wipe slider"],["diff","Difference highlight"],["side","Side by side"]],"wipe"); p.appendChild(field("Mode", mode));
  var pos=range(0,100,50), pv=el("span","mono","50%"); pv.style.fontWeight="700";
  var pf=field("Wipe position — ", pos); pf.querySelector("label").appendChild(pv); p.appendChild(pf);
  var canvas=el("canvas","preview"); canvas.style.display="none"; p.appendChild(canvas);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow(); row.appendChild(btn("Download comparison (PNG)", true, function(){ if(canvas.style.display==="none"){ msg(m,"err","Add both images first."); return; } draw(); p6Download(canvas, "comparison.png", "image/png", 0.92, m); }));
  p.appendChild(row); root.appendChild(p);
  var imgA=null, imgB=null;
  function draw(){
    if(!imgA || !imgB) return;
    var W=Math.max(imgA.naturalWidth, imgB.naturalWidth), H=Math.max(imgA.naturalHeight, imgB.naturalHeight);
    if(mode.value==="side"){ canvas.width=imgA.naturalWidth+imgB.naturalWidth+12; canvas.height=Math.max(imgA.naturalHeight, imgB.naturalHeight); var xs=canvas.getContext("2d"); xs.fillStyle="#1b1712"; xs.fillRect(0,0,canvas.width,canvas.height); xs.drawImage(imgA,0,0); xs.drawImage(imgB, imgA.naturalWidth+12, 0); }
    else if(mode.value==="diff"){
      canvas.width=W; canvas.height=H; var x=canvas.getContext("2d"); x.drawImage(imgA,0,0,W,H);
      var tmp=p6Canvas(W,H); tmp.getContext("2d").drawImage(imgB,0,0,W,H);
      var a=x.getImageData(0,0,W,H), b=tmp.getContext("2d").getImageData(0,0,W,H), dd=a.data, bd=b.data;
      for(var i=0;i<dd.length;i+=4){ var diff=Math.max(Math.abs(dd[i]-bd[i]), Math.abs(dd[i+1]-bd[i+1]), Math.abs(dd[i+2]-bd[i+2])); if(diff>24){ dd[i]=255; dd[i+1]=Math.max(0, 90-diff); dd[i+2]=40; } else { dd[i]=dd[i]*0.35; dd[i+1]=dd[i+1]*0.35; dd[i+2]=dd[i+2]*0.35; } }
      x.putImageData(a,0,0);
    } else {
      canvas.width=W; canvas.height=H; var x2=canvas.getContext("2d");
      x2.drawImage(imgB,0,0,W,H);
      var cut=W*(parseFloat(pos.value)/100);
      x2.save(); x2.beginPath(); x2.rect(0,0,cut,H); x2.clip(); x2.drawImage(imgA,0,0,W,H); x2.restore();
      x2.strokeStyle="#ffd84d"; x2.lineWidth=Math.max(2, W/300); x2.beginPath(); x2.moveTo(cut,0); x2.lineTo(cut,H); x2.stroke();
      x2.fillStyle="rgba(0,0,0,.55)"; x2.font="700 "+Math.max(14, W/40)+"px Sora, sans-serif";
      x2.fillText(" BEFORE", 8, Math.max(22, W/36)); var label="AFTER "; x2.fillText(label, W-x2.measureText(label).width-8, Math.max(22, W/36));
    }
    canvas.style.display="block";
  }
  fiA.addEventListener("change", function(){ if(fiA.files[0]) p6Load(fiA.files[0]).then(function(im){ imgA=im; draw(); }, function(e){ msg(m,"err",e.message); }); });
  fiB.addEventListener("change", function(){ if(fiB.files[0]) p6Load(fiB.files[0]).then(function(im){ imgB=im; draw(); }, function(e){ msg(m,"err",e.message); }); });
  mode.addEventListener("change", draw);
  pos.addEventListener("input", function(){ pv.textContent=pos.value+"%"; draw(); });
  canvas.addEventListener("pointermove", function(e){ if(mode.value!=="wipe" || !imgA) return; var r=canvas.getBoundingClientRect(); pos.value=Math.round((e.clientX-r.left)/r.width*100); pv.textContent=pos.value+"%"; draw(); });
};

/* ---------- Background removal family ---------- */
BUILDERS["remove-white-background"]=function(root){ fxTool(root,{title:"Remove white background", outName:"transparent", controls:function(p,s,d){ fxSlider(p,"Tolerance (how much near-white counts as background)",10,160,60,1,"",s,"tol",d); fxCheck(p,"Keep a soft edge (feather partial pixels)",true,s,"soft",d); }, draw:function(c,img,s){
  var tol=s.tol||60;
  p6Apply(c,img,function(r,g,b,a){
    var mn=Math.min(r,g,b);
    if(mn>=255-tol*0.4) return [r,g,b,0];
    if(!s.soft) return [r,g,b,a];
    var f=Math.min(1, (255-mn)/tol); if(f>=1) return [r,g,b,a];
    var na=Math.round(a*f); if(f<=0.02) return [r,g,b,0];
    function un(v){ return Math.max(0, Math.min(255, (v-255*(1-f))/f)); }
    return [un(r),un(g),un(b),na];
  });
 }}); };

BUILDERS["green-screen-remover"]=function(root, preset){
  /* Preset {color:"white"} (remove-white-background alias) preselects white
     as the key colour; a "#rrggbb" value is accepted too. */
  var keyCol="#00b140";
  var pc=p6Preset(preset);
  if(pc && pc.color==="white") keyCol="#ffffff";
  else if(pc && typeof pc.color==="string" && /^#[0-9a-fA-F]{6}$/.test(pc.color)) keyCol=pc.color;
  fxTool(root,{title:"Chroma key remover", outName:"keyed", controls:function(p,s,d){
  fxColor(p,"Key colour (click the image's background colour)",keyCol,s,"key",d);
  fxSlider(p,"Similarity",5,120,42,1,"",s,"sim",d); fxSlider(p,"Smoothness (edge softness)",0,80,18,1,"",s,"smooth",d);
  fxCheck(p,"De-spill (tame colour fringe on edges)",true,s,"spill",d);
 }, draw:function(c,img,s){
  var key=p6Rgb(s.key||"#00b140"), sim=(s.sim||42)*4.41, smooth=(s.smooth||0)*4.41;
  var keyIsGreen=key[1]>key[0] && key[1]>key[2];
  p6Apply(c,img,function(r,g,b,a){
    var dr=r-key[0], dg=g-key[1], db=b-key[2], dist=Math.sqrt(dr*dr+dg*dg+db*db);
    var alpha; if(dist<=sim) alpha=0; else if(smooth<=0 || dist>=sim+smooth) alpha=a; else alpha=Math.round(a*(dist-sim)/smooth);
    if(s.spill && keyIsGreen && alpha>0){ g=Math.min(g, Math.max(r,b)+8); }
    return [r,g,b,alpha];
  });
 }}); };

BUILDERS["remove-background"]=function(root){ fxTool(root,{title:"Background remover — flood fill from edges", outName:"cutout", note:"This remover flood-fills inward from the edges, so it shines on plain, even backdrops (product shots, scans, ID photos). Busy backgrounds need the chroma or white removers instead — and like everything here, it runs locally with no AI upload.", controls:function(p,s,d){ fxSlider(p,"Tolerance (colour distance from the backdrop)",4,90,26,1,"",s,"tol",d); }, draw:function(c,img,s){
  var src=p6Src(img, 1800), W=src.width, H=src.height;
  c.width=W; c.height=H; var x=c.getContext("2d"); x.drawImage(src,0,0);
  var id=x.getImageData(0,0,W,H), d=id.data;
  function cornerAvg(cx, cy){ var r=0,g=0,b=0,n=0; for(var yy=cy; yy<Math.min(H,cy+6); yy++) for(var xx=cx; xx<Math.min(W,cx+6); xx++){ var i=(yy*W+xx)*4; r+=d[i]; g+=d[i+1]; b+=d[i+2]; n++; } return [r/n,g/n,b/n]; }
  var cs=[cornerAvg(0,0), cornerAvg(W-6,0), cornerAvg(0,H-6), cornerAvg(W-6,H-6)];
  var bg=[(cs[0][0]+cs[1][0]+cs[2][0]+cs[3][0])/4, (cs[0][1]+cs[1][1]+cs[2][1]+cs[3][1])/4, (cs[0][2]+cs[1][2]+cs[2][2]+cs[3][2])/4];
  var tol=(s.tol||26)*4.41, tol2=tol*tol;
  var mask=new Uint8Array(W*H), stack=[];
  function tryPush(idx){ if(mask[idx]) return; var i=idx*4, dr=d[i]-bg[0], dg=d[i+1]-bg[1], db=d[i+2]-bg[2]; if(dr*dr+dg*dg+db*db<=tol2){ mask[idx]=1; stack.push(idx); } }
  var xx, yy;
  for(xx=0; xx<W; xx++){ tryPush(xx); tryPush((H-1)*W+xx); }
  for(yy=0; yy<H; yy++){ tryPush(yy*W); tryPush(yy*W+W-1); }
  while(stack.length){ var cur=stack.pop(), cx2=cur%W, cy2=(cur/W)|0; if(cx2>0) tryPush(cur-1); if(cx2<W-1) tryPush(cur+1); if(cy2>0) tryPush(cur-W); if(cy2<H-1) tryPush(cur+W); }
  for(var i=0;i<W*H;i++){ if(mask[i]) d[i*4+3]=0; }
  x.putImageData(id,0,0);
 }}); };

BUILDERS["signature-extractor"]=function(root){ fxTool(root,{title:"Signature extractor", outName:"signature", controls:function(p,s,d){
  fxSlider(p,"Ink threshold (raise if paper shadows sneak in)",60,240,170,2,"",s,"t",d);
  fxSlider(p,"Padding around the signature",0,80,18,1,"px",s,"pad",d);
  fxSelect(p,"Ink",[["keep","Keep the pen's real colour"],["black","Force pure black"]],"keep",s,"ink",d);
 }, draw:function(c,img,s){
  var src=p6Src(img, 2000), W=src.width, H=src.height, sx=src.getContext("2d"), sd=sx.getImageData(0,0,W,H).data, t=s.t||170;
  var minX=W, minY=H, maxX=-1, maxY=-1;
  for(var yy=0; yy<H; yy++) for(var xx=0; xx<W; xx++){ var i=(yy*W+xx)*4; if(p6Lum(sd[i],sd[i+1],sd[i+2])<t){ if(xx<minX)minX=xx; if(xx>maxX)maxX=xx; if(yy<minY)minY=yy; if(yy>maxY)maxY=yy; } }
  if(maxX<0){ c.width=W; c.height=H; sx.putImageData(sx.getImageData(0,0,W,H),0,0); var x0=c.getContext("2d"); x0.drawImage(src,0,0); return; }
  var pad=s.pad==null?18:s.pad;
  minX=Math.max(0,minX-pad); minY=Math.max(0,minY-pad); maxX=Math.min(W-1,maxX+pad); maxY=Math.min(H-1,maxY+pad);
  var ow=maxX-minX+1, oh=maxY-minY+1;
  c.width=ow; c.height=oh; var x=c.getContext("2d"), out=x.createImageData(ow,oh), od=out.data;
  for(var y2=0; y2<oh; y2++) for(var x2=0; x2<ow; x2++){
    var si=((minY+y2)*W+(minX+x2))*4, oi=(y2*ow+x2)*4, lum=p6Lum(sd[si],sd[si+1],sd[si+2]);
    var alpha=lum>=t?0:Math.min(255, Math.round((t-lum)/(t*0.55)*255));
    od[oi]=s.ink==="black"?20:sd[si]; od[oi+1]=s.ink==="black"?20:sd[si+1]; od[oi+2]=s.ink==="black"?24:sd[si+2]; od[oi+3]=alpha;
  }
  x.putImageData(out,0,0);
 }}); };


/* ---------- PDF bridges ---------- */
BUILDERS["images-to-pdf"]=function(root){
  var p=panel("Images to PDF");
  var fi=fileInput("image/*", true); p.appendChild(field("Choose images — PDF pages follow this order", fi));
  var list=el("div","file-list"); p.appendChild(list);
  var sizeSel=select([["fit","Fit page to each image"],["a4","A4 pages"],["letter","Letter pages"]],"fit"); p.appendChild(field("Page size", sizeSel));
  var m=msgBox(); p.appendChild(m);
  var files=[];
  function renderList(){ list.innerHTML=""; files.forEach(function(f,i){ var r=el("div","fl","<span>"+(i+1)+". <b>"+esc(f.name)+"</b> · "+fmtBytes(f.size)+"</span>"); var rm=document.createElement("button"); rm.type="button"; rm.textContent="Remove"; rm.addEventListener("click", function(){ files.splice(i,1); renderList(); }); r.appendChild(rm); list.appendChild(r); }); }
  fi.addEventListener("change", function(){ Array.prototype.forEach.call(fi.files, function(f){ files.push(f); }); fi.value=""; renderList(); });
  window.__acceptDropped=function(f){ files.push(f); renderList(); };
  var row=btnRow();
  row.appendChild(btn("Build PDF & download", true, async function(){
    if(!files.length){ msg(m,"err","Choose at least one image."); return; }
    if(!libGuard("PDFLib","pdf-lib")) return;
    try{
      msg(m,"info","Building your PDF…");
      var doc=await PDFLib.PDFDocument.create();
      for(var i=0;i<files.length;i++){
        var f=files[i], buf=await f.arrayBuffer(), emb;
        if(/jpe?g/i.test(f.type) || /\.jpe?g$/i.test(f.name)) emb=await doc.embedJpg(buf);
        else if(/png/i.test(f.type) || /\.png$/i.test(f.name)) emb=await doc.embedPng(buf);
        else { var im=await p6Load(f); var cv=p6Canvas(im.naturalWidth, im.naturalHeight); cv.getContext("2d").drawImage(im,0,0); var blob=await new Promise(function(res){ cv.toBlob(res,"image/png"); }); emb=await doc.embedPng(await blob.arrayBuffer()); }
        var iw=emb.width, ih=emb.height, page;
        if(sizeSel.value==="fit"){ page=doc.addPage([iw*0.75, ih*0.75]); page.drawImage(emb,{x:0,y:0,width:iw*0.75,height:ih*0.75}); }
        else { var dims=sizeSel.value==="a4"? [595.28, 841.89] : [612, 792]; page=doc.addPage(dims); var margin=36, aw=dims[0]-margin*2, ah=dims[1]-margin*2, sc=Math.min(aw/iw, ah/ih); var w=iw*sc, h=ih*sc; page.drawImage(emb,{x:(dims[0]-w)/2, y:(dims[1]-h)/2, width:w, height:h}); }
      }
      var bytes=await doc.save();
      download(new Blob([bytes],{type:"application/pdf"}), "images.pdf");
      msg(m,"ok","PDF built — "+files.length+" page"+(files.length===1?"":"s")+", "+fmtBytes(bytes.length)+".");
    }catch(e){ msg(m,"err","Couldn't build the PDF: "+e.message); }
  }));
  p.appendChild(row); root.appendChild(p);
};

BUILDERS["pdf-to-images"]=function(root, preset){
  /* Presets {format:"jpg"|"png"|"webp"} (pdf-to-jpg / pdf-to-png /
     pdf-to-webp aliases) select the output format. */
  var fmt0=p6PresetPick(preset,"format",["jpg","png","webp"]);
  var fmtMime={jpg:"image/jpeg", png:"image/png", webp:"image/webp"};
  var p=panel("PDF to images");
  var fi=fileInput("application/pdf,.pdf"); p.appendChild(field("Choose a PDF", fi));
  var fmtSel=select([["image/png","PNG (lossless)"],["image/jpeg","JPEG (smaller)"],["image/webp","WebP (smallest)"]], fmt0?fmtMime[fmt0]:"image/png"); p.appendChild(field("Image format", fmtSel));
  var scaleSel=select([["2","2× — print-ready"],["1.5","1.5×"],["1","1× — screen"]],"2"); p.appendChild(field("Render scale", scaleSel));
  var m=msgBox(); p.appendChild(m);
  var thumbs=el("div"); thumbs.style.cssText="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:12px"; p.appendChild(thumbs);
  var file=null;
  fi.addEventListener("change", function(){ file=fi.files[0]||null; if(file) msg(m,"info","“"+file.name+"” ready — hit Render."); });
  window.__acceptDropped=function(f){ file=f; msg(m,"info","“"+f.name+"” ready — hit Render."); };
  var row=btnRow();
  row.appendChild(btn("Render pages", true, function(){
    if(!file){ msg(m,"err","Choose a PDF first."); return; }
    msg(m,"info","Loading the PDF engine…");
    p6LoadPdfJs(async function(pdfjs){
      if(!pdfjs){ msg(m,"err","The PDF engine (pdf.js) couldn't load — check your connection and try again."); return; }
      try{
        var buf=await file.arrayBuffer();
        var pdf=await pdfjs.getDocument({data:buf}).promise;
        thumbs.innerHTML=""; var mime=fmtSel.value, ext=mime==="image/png"?"png":mime==="image/webp"?"webp":"jpg", scale=parseFloat(scaleSel.value);
        if(pdf.numPages===1){
          var page=await pdf.getPage(1), vp=page.getViewport({scale:scale});
          var cv=p6Canvas(vp.width, vp.height); await page.render({canvasContext:cv.getContext("2d"), viewport:vp}).promise;
          cv.className="preview"; thumbs.appendChild(cv);
          p6Download(cv, "page-1."+ext, mime, 0.92, m);
        } else {
          if(!libGuard("JSZip","JSZip")) return;
          var zip=new JSZip();
          for(var i=1;i<=pdf.numPages;i++){
            msg(m,"info","Rendering page "+i+" of "+pdf.numPages+"…");
            var pg=await pdf.getPage(i), vp2=pg.getViewport({scale:scale});
            var cv2=p6Canvas(vp2.width, vp2.height); await pg.render({canvasContext:cv2.getContext("2d"), viewport:vp2}).promise;
            var thumb=p6Src(cv2, 300); thumb.className="preview"; thumb.style.width="100%"; thumbs.appendChild(thumb);
            var blob=await new Promise(function(res){ cv2.toBlob(res, mime, 0.92); });
            zip.file("page-"+i+"."+ext, blob);
          }
          var zb=await zip.generateAsync({type:"blob"});
          download(zb, "pdf-pages.zip");
          msg(m,"ok",pdf.numPages+" pages rendered and zipped ("+fmtBytes(zb.size)+").");
        }
      }catch(e){ msg(m,"err","Couldn't render that PDF: "+e.message); }
    });
  }));
  p.appendChild(row); root.appendChild(p);
};

BUILDERS["pdf-images"]=function(root){
  var p=panel("Extract images embedded in a PDF");
  var fi=fileInput("application/pdf,.pdf"); p.appendChild(field("Choose a PDF", fi));
  p.appendChild(el("div","hint","Extracts the original embedded image data — not screenshots of pages — so photos keep their full stored resolution."));
  var m=msgBox(); p.appendChild(m);
  var thumbs=el("div"); thumbs.style.cssText="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:12px"; p.appendChild(thumbs);
  var file=null;
  fi.addEventListener("change", function(){ file=fi.files[0]||null; if(file) msg(m,"info","“"+file.name+"” ready — hit Extract."); });
  window.__acceptDropped=function(f){ file=f; msg(m,"info","“"+f.name+"” ready — hit Extract."); };
  var row=btnRow();
  row.appendChild(btn("Extract images", true, function(){
    if(!file){ msg(m,"err","Choose a PDF first."); return; }
    msg(m,"info","Loading the PDF engine…");
    p6LoadPdfJs(async function(pdfjs){
      if(!pdfjs){ msg(m,"err","The PDF engine (pdf.js) couldn't load — check your connection and try again."); return; }
      try{
        var buf=await file.arrayBuffer();
        var pdf=await pdfjs.getDocument({data:buf}).promise;
        var OPS=pdfjs.OPS, found=[];
        for(var pn=1; pn<=pdf.numPages; pn++){
          var page=await pdf.getPage(pn);
          var ops=await page.getOperatorList();
          var names={};
          for(var i=0;i<ops.fnArray.length;i++){
            if(ops.fnArray[i]===OPS.paintImageXObject || ops.fnArray[i]===OPS.paintJpegXObject || ops.fnArray[i]===OPS.paintImageXObjectRepeat){ names[ops.argsArray[i][0]]=true; }
          }
          var keys=Object.keys(names);
          for(var k=0;k<keys.length;k++){
            var imgObj=await new Promise(function(res){ try{ page.objs.get(keys[k], function(o){ res(o); }); }catch(e){ res(null); } setTimeout(function(){ res(null); }, 1500); });
            if(!imgObj || !imgObj.width || !imgObj.height || !imgObj.data) continue;
            var cv=p6Canvas(imgObj.width, imgObj.height), cx=cv.getContext("2d"), idata=cx.createImageData(imgObj.width, imgObj.height), dd=idata.data, src=imgObj.data;
            if(imgObj.kind===3){ dd.set(src.subarray(0, dd.length)); }
            else if(imgObj.kind===2){ for(var j=0, q=0; j<src.length && q<dd.length; j+=3, q+=4){ dd[q]=src[j]; dd[q+1]=src[j+1]; dd[q+2]=src[j+2]; dd[q+3]=255; } }
            else if(imgObj.kind===1){ for(var j2=0, q2=0; q2<dd.length; j2++, q2+=4){ var byte=src[(j2/8)|0], bit=(byte>>(7-(j2%8)))&1, v=bit?255:0; dd[q2]=dd[q2+1]=dd[q2+2]=v; dd[q2+3]=255; } }
            else continue;
            cx.putImageData(idata,0,0);
            found.push({canvas:cv, name:"page"+pn+"-image"+(found.length+1)+".png"});
            var th=p6Src(cv, 300); th.className="preview"; th.style.width="100%"; thumbs.appendChild(th);
          }
        }
        if(!found.length){ msg(m,"info","No extractable embedded images found — this PDF may store its pages as vector art or scanned page renders. Try PDF to Images instead."); return; }
        if(!libGuard("JSZip","JSZip")) return;
        var zip=new JSZip();
        for(var z=0; z<found.length; z++){ var b=await new Promise(function(res){ found[z].canvas.toBlob(res,"image/png"); }); zip.file(found[z].name, b); }
        var zb=await zip.generateAsync({type:"blob"});
        download(zb, "pdf-images.zip");
        msg(m,"ok",found.length+" embedded image"+(found.length===1?"":"s")+" extracted and zipped ("+fmtBytes(zb.size)+").");
      }catch(e){ msg(m,"err","Couldn't extract: "+e.message); }
    });
  }));
  p.appendChild(row); root.appendChild(p);
};

/* ---------- SVG ---------- */
BUILDERS["svg-to-png"]=function(root){
  var p=panel("SVG to PNG");
  var fi=fileInput("image/svg+xml,.svg"); p.appendChild(field("Choose an SVG file", fi));
  var ta=area("…or paste SVG markup here"); p.appendChild(field("SVG markup", ta));
  var wIn=numInput(1024); p.appendChild(field("Output width (px) — height follows the viewBox", wIn));
  var bgSel=select([["transparent","Transparent"],["white","White"],["black","Black"],["custom","Custom colour"]],"transparent"); p.appendChild(field("Background", bgSel));
  var bgCol=el("input","ti"); bgCol.type="color"; bgCol.value="#ffd84d"; p.appendChild(field("Custom background", bgCol));
  var prev=el("canvas","preview"); prev.style.display="none"; p.appendChild(prev);
  var m=msgBox(); p.appendChild(m);
  var svgText="";
  fi.addEventListener("change", function(){ if(fi.files[0]) fi.files[0].text().then(function(t){ svgText=t; ta.value=t; render(); }); });
  ta.addEventListener("input", function(){ svgText=ta.value; });
  var row=btnRow();
  row.appendChild(btn("Render preview", true, render));
  row.appendChild(btn("Download PNG", false, function(){ if(prev.style.display==="none"){ msg(m,"err","Render a preview first."); return; } p6Download(prev, "svg.png", "image/png", 0.92, m); }));
  p.appendChild(row); root.appendChild(p);
  function render(){
    if(!svgText.trim()){ msg(m,"err","Add an SVG file or paste markup first."); return; }
    var url=URL.createObjectURL(new Blob([svgText],{type:"image/svg+xml;charset=utf-8"}));
    var img=new Image();
    img.onload=function(){
      var W=parseInt(wIn.value,10)||1024, H=Math.round(W*img.naturalHeight/img.naturalWidth);
      prev.width=W; prev.height=H; var x=prev.getContext("2d");
      if(bgSel.value!=="transparent"){ x.fillStyle=bgSel.value==="custom"?bgCol.value:bgSel.value; x.fillRect(0,0,W,H); }
      x.drawImage(img,0,0,W,H); prev.style.display="block"; URL.revokeObjectURL(url);
      msg(m,"ok","Rendered at "+W+" × "+H+".");
    };
    img.onerror=function(){ URL.revokeObjectURL(url); msg(m,"err","That SVG couldn't be rendered — check the markup."); };
    img.src=url;
  }
};

BUILDERS["background-generator"]=function(root){
  var out=null;
  p6Gen(root,{title:"Background generator", outName:"background", controls:function(p,s,d){
    fxSelect(p,"Size",[["1920x1080","1920 × 1080 — desktop"],["1600x900","1600 × 900"],["1200x630","1200 × 630 — social / OG"],["1080x1080","1080 × 1080 — square"],["750x1334","750 × 1334 — phone"]],"1920x1080",s,"size",d);
    fxSelect(p,"Style",[["linear","Linear gradient"],["radial","Radial glow"],["conic","Conic sweep"]],"linear",s,"style",d);
    fxColor(p,"Colour A","#4d6fff",s,"a",d); fxColor(p,"Colour B","#ff8fc7",s,"b",d); fxColor(p,"Colour C (radial / conic centre)","#ffd84d",s,"cc",d);
    fxSlider(p,"Angle (linear / conic)",0,360,135,1,"°",s,"ang",d);
    out=outBox(); p.appendChild(el("h3","","CSS for the web version")); p.appendChild(out);
  }, draw:function(c,s){
    var dims=(s.size||"1920x1080").split("x"), W=parseInt(dims[0],10), H=parseInt(dims[1],10);
    c.width=W; c.height=H; var x=c.getContext("2d"), ang=(s.ang==null?135:s.ang)*Math.PI/180;
    var css;
    if(s.style==="radial"){ var g=x.createRadialGradient(W/2,H/2,10,W/2,H/2,Math.max(W,H)*0.75); g.addColorStop(0,s.cc||"#ffd84d"); g.addColorStop(0.55,s.a||"#4d6fff"); g.addColorStop(1,s.b||"#ff8fc7"); x.fillStyle=g; css="radial-gradient(circle at 50% 50%, "+(s.cc||"#ffd84d")+", "+(s.a||"#4d6fff")+" 55%, "+(s.b||"#ff8fc7")+")"; }
    else if(s.style==="conic"){ var g2=x.createConicGradient? x.createConicGradient(ang, W/2, H/2) : null; if(g2){ g2.addColorStop(0,s.a); g2.addColorStop(0.5,s.b); g2.addColorStop(1,s.a); x.fillStyle=g2; } else { x.fillStyle=s.a; } css="conic-gradient(from "+(s.ang==null?135:s.ang)+"deg at 50% 50%, "+s.a+", "+s.b+", "+s.a+")"; }
    else { var x0=W/2-Math.cos(ang)*W/2, y0=H/2-Math.sin(ang)*H/2, x1=W/2+Math.cos(ang)*W/2, y1=H/2+Math.sin(ang)*H/2; var g3=x.createLinearGradient(x0,y0,x1,y1); g3.addColorStop(0,s.a); g3.addColorStop(1,s.b); x.fillStyle=g3; css="linear-gradient("+(s.ang==null?135:s.ang)+"deg, "+s.a+", "+s.b+")"; }
    x.fillRect(0,0,W,H);
    if(out) out.textContent="background: "+css+";";
  }, extra:function(row, s, canvas, m){ row.appendChild(btn("Copy CSS", false, function(){ if(out) copyText(out.textContent.replace(/^background: /,"background: ")); })); }});
};

BUILDERS["mesh-gradient-generator"]=function(root){
  var spots=null;
  var palettes=[["#ff8fc7","#ffd84d","#4d6fff","#43d6c5"],["#5b3df0","#ff5e7a","#ff9a5e","#3db6d6"],["#0e9594","#a8e04a","#ffd84d","#ff8fc7"],["#232323","#5b3df0","#ff5e7a","#ffb35e"],["#f6f2e9","#ffd84d","#ff8fc7","#5ec8f2"]];
  p6Gen(root,{title:"Mesh gradient generator", outName:"mesh-gradient", regen:true, controls:function(p,s,d){
    fxSelect(p,"Palette", palettes.map(function(pl,i){ return [String(i), pl.join("  ")]; }), "0", s, "pal", d);
    fxSelect(p,"Size",[["1600x1000","1600 × 1000"],["1920x1080","1920 × 1080"],["1080x1080","1080 × 1080"]],"1600x1000",s,"size",d);
    fxSlider(p,"Softness (blur)",10,120,55,1,"px",s,"soft",d);
  }, draw:function(c,s,regen){
    var dims=(s.size||"1600x1000").split("x"), W=parseInt(dims[0],10), H=parseInt(dims[1],10);
    c.width=W; c.height=H; var x=c.getContext("2d");
    var pal=palettes[parseInt(s.pal||"0",10)];
    x.fillStyle=pal[0]; x.fillRect(0,0,W,H);
    if(!spots || regen){ spots=[]; for(var i=0;i<7;i++) spots.push({x:Math.random(), y:Math.random(), r:0.28+Math.random()*0.4, ci:i%pal.length}); }
    var layer=p6Canvas(W,H), lx=layer.getContext("2d");
    spots.forEach(function(sp){ var rad=sp.r*Math.max(W,H); var g=lx.createRadialGradient(sp.x*W, sp.y*H, 0, sp.x*W, sp.y*H, rad); var col=p6Rgb(pal[sp.ci]); g.addColorStop(0, "rgba("+col[0]+","+col[1]+","+col[2]+",0.95)"); g.addColorStop(1, "rgba("+col[0]+","+col[1]+","+col[2]+",0)"); lx.fillStyle=g; lx.fillRect(0,0,W,H); });
    x.filter="blur("+(s.soft==null?55:s.soft)+"px)"; x.drawImage(layer,-(s.soft||55),-(s.soft||55), W+(s.soft||55)*2, H+(s.soft||55)*2); x.filter="none";
  }});
};

BUILDERS["pattern-generator"]=function(root, preset){
  /* Preset {output:"css"} (css-pattern-generator alias) selects CSS output:
     the same pattern as copyable CSS, with a live PNG preview. Motifs without
     a pure-CSS equivalent say so in the CSS box instead. */
  var outMode=p6PresetPick(preset,"output",["css","png"])||"png";
  var cssBox=null, cssWrap=null;
  function patternCss(s){
    var defs={
      dots:function(st){ return "background-color: "+st.bg+";\nbackground-image: radial-gradient("+st.fg+" "+Math.max(2,(st.tile||36)*0.14)+"px, transparent "+Math.max(3,(st.tile||36)*0.15)+"px);\nbackground-size: "+(st.tile||36)+"px "+(st.tile||36)+"px;"; },
      grid:function(st){ return "background-color: "+st.bg+";\nbackground-image: linear-gradient("+st.fg+" 1px, transparent 1px), linear-gradient(90deg, "+st.fg+" 1px, transparent 1px);\nbackground-size: "+(st.tile||36)+"px "+(st.tile||36)+"px;"; },
      diag:function(st){ return "background-color: "+st.bg+";\nbackground-image: repeating-linear-gradient(45deg, "+st.fg+" 0, "+st.fg+" "+Math.max(2,(st.lw||3))+"px, transparent "+(st.lw||3)+"px, transparent "+(st.tile||36)+"px);"; },
      check:function(st){ var t=st.tile||36; return "background-color: "+st.bg+";\nbackground-image: conic-gradient("+st.fg+" 25%, transparent 0 50%, "+st.fg+" 0 75%, transparent 0);\nbackground-size: "+t+"px "+t+"px;"; }
    };
    var fn=defs[s.shape||"dots"];
    return fn? fn(s) : null;
  }
  p6Gen(root,{title:"Pattern generator", outName:"pattern-sheet", controls:function(p,s,d){
    fxSelect(p,"Motif",[["dots","Dots"],["grid","Grid"],["diag","Diagonal lines"],["cross","Crosses"],["zigzag","Zigzag"],["tri","Triangles"],["check","Checkerboard"]],"dots",s,"shape",d);
    fxSlider(p,"Tile size",16,120,44,2,"px",s,"tile",d); fxSlider(p,"Line weight",1,8,2,1,"px",s,"lw",d);
    fxColor(p,"Motif colour","#1b1712",s,"fg",d); fxColor(p,"Background","#f6f2e9",s,"bg",d);
    fxSelect(p,"Output",[["png","PNG image"],["css","CSS code"]],outMode,s,"output",d);
    cssWrap=el("div"); cssWrap.appendChild(el("h3","","CSS — click to copy")); cssBox=outBox(); cssBox.style.cursor="pointer"; cssBox.addEventListener("click", function(){ copyText(cssBox.textContent); }); cssWrap.appendChild(cssBox); p.appendChild(cssWrap);
  }, draw:function(c,s){
    c.width=1200; c.height=800; var x=c.getContext("2d");
    var tile=p6PatternTile(s.shape||"dots", s.tile||44, s.fg||"#1b1712", s.bg||"#f6f2e9", s.lw||2);
    var pat=x.createPattern(tile,"repeat"); x.fillStyle=pat; x.fillRect(0,0,c.width,c.height);
    if(cssBox){
      var css=patternCss(s);
      cssBox.textContent=css||"This motif has no pure-CSS equivalent — download the PNG tile instead.";
      cssWrap.style.display=(s.output==="css")?"":"none";
    }
  }, extra:function(row, s, canvas, m){ row.appendChild(btn("Download tile only", false, function(){ var tile=p6PatternTile(s.shape||"dots", s.tile||44, s.fg||"#1b1712", s.bg||"#f6f2e9", s.lw||2); p6Download(tile, "pattern-tile.png", "image/png", 0.92, m); })); row.appendChild(btn("Copy CSS", false, function(){ if(cssBox && cssBox.textContent) copyText(cssBox.textContent); })); }});
};

BUILDERS["noise-texture-generator"]=function(root, preset){
  /* Preset {output:"css"} (css-noise-generator alias) selects CSS output:
     the same grain as a copyable SVG-turbulence data-URI background. */
  var outMode=p6PresetPick(preset,"output",["css","png"])||"png";
  var cssBox=null, cssWrap=null;
  function noiseCss(s){
    var amt=Math.round(((s.amt==null?45:s.amt))/100*100)/100;
    var svg="<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='"+(s.type==="color"?"1":"0")+"'/></filter><rect width='240' height='240' filter='url(#n)' opacity='"+amt+"'/></svg>";
    var css="background-color: "+(s.base||"#808080")+";\nbackground-image: url(\"data:image/svg+xml;utf8,"+encodeURIComponent(svg)+"\");";
    if(s.type==="alpha") css+="\n/* Overlay: the noise layer is semi-transparent — stack it over any background. */";
    return css;
  }
  p6Gen(root,{title:"Noise texture generator", outName:"noise-texture", regen:true, controls:function(p,s,d){
    fxSelect(p,"Size",[["1024","1024 × 1024"],["512","512 × 512"],["1920x1080","1920 × 1080"]],"1024",s,"size",d);
    fxSelect(p,"Type",[["mono","Monochrome grain"],["color","Colour noise"],["alpha","Transparent grain (overlay)"]],"mono",s,"type",d);
    fxSlider(p,"Intensity",5,100,45,1,"%",s,"amt",d);
    fxColor(p,"Base colour (mono)","#808080",s,"base",d);
    fxSelect(p,"Output",[["png","PNG image"],["css","CSS code"]],outMode,s,"output",d);
    cssWrap=el("div"); cssWrap.appendChild(el("h3","","CSS — click to copy")); cssBox=outBox(); cssBox.style.cursor="pointer"; cssBox.addEventListener("click", function(){ copyText(cssBox.textContent); }); cssWrap.appendChild(cssBox); p.appendChild(cssWrap);
  }, draw:function(c,s){
    var W=1024,H=1024; if(s.size==="512"){W=H=512;} if(s.size==="1920x1080"){W=1920;H=1080;}
    c.width=W; c.height=H; var x=c.getContext("2d"), id=x.createImageData(W,H), dd=id.data, amt=(s.amt==null?45:s.amt)/100, base=p6Rgb(s.base||"#808080");
    for(var i=0;i<dd.length;i+=4){
      if(s.type==="color"){ dd[i]=Math.random()*255; dd[i+1]=Math.random()*255; dd[i+2]=Math.random()*255; dd[i+3]=255; }
      else if(s.type==="alpha"){ var v=Math.random()*255; dd[i]=dd[i+1]=dd[i+2]=v; dd[i+3]=Math.round(Math.random()*amt*255); }
      else { var n=(Math.random()-0.5)*2*amt*255; dd[i]=base[0]+n; dd[i+1]=base[1]+n; dd[i+2]=base[2]+n; dd[i+3]=255; }
    }
    x.putImageData(id,0,0);
    if(cssBox){ cssBox.textContent=noiseCss(s); cssWrap.style.display=(s.output==="css")?"":"none"; }
  }, extra:function(row, s, canvas, m){ row.appendChild(btn("Copy CSS", false, function(){ if(cssBox && cssBox.textContent) copyText(cssBox.textContent); })); }});
};

BUILDERS["css-pattern-generator"]=function(root){
  var p=panel("CSS pattern generator");
  var state={};
  var prev=el("div"); prev.style.cssText="height:300px;border:1px solid var(--line);border-radius:12px;margin-top:12px";
  var defs={
    dots:{name:"Polka dots", css:function(s){ return "background-color: "+s.bg+";\nbackground-image: radial-gradient("+s.fg+" "+Math.max(2,(s.tile||36)*0.14)+"px, transparent "+Math.max(3,(s.tile||36)*0.15)+"px);\nbackground-size: "+(s.tile||36)+"px "+(s.tile||36)+"px;"; }},
    grid:{name:"Grid", css:function(s){ return "background-color: "+s.bg+";\nbackground-image: linear-gradient("+s.fg+" 1px, transparent 1px), linear-gradient(90deg, "+s.fg+" 1px, transparent 1px);\nbackground-size: "+(s.tile||36)+"px "+(s.tile||36)+"px;"; }},
    diag:{name:"Diagonal stripes", css:function(s){ return "background-color: "+s.bg+";\nbackground-image: repeating-linear-gradient(45deg, "+s.fg+" 0, "+s.fg+" "+Math.max(2,(s.lw||3))+"px, transparent "+(s.lw||3)+"px, transparent "+(s.tile||36)+"px);"; }},
    check:{name:"Checkerboard", css:function(s){ var t=s.tile||36; return "background-color: "+s.bg+";\nbackground-image: conic-gradient("+s.fg+" 25%, transparent 0 50%, "+s.fg+" 0 75%, transparent 0);\nbackground-size: "+t+"px "+t+"px;"; }}
  };
  fxSelect(p,"Pattern", Object.keys(defs).map(function(k){ return [k, defs[k].name]; }), "dots", state, "shape", render);
  fxSlider(p,"Tile size",16,90,36,2,"px",state,"tile",render);
  fxSlider(p,"Line / dot weight",1,8,3,1,"px",state,"lw",render);
  fxColor(p,"Pattern colour","#1b1712",state,"fg",render); fxColor(p,"Background","#f6f2e9",state,"bg",render);
  p.appendChild(prev);
  var out=outBox(); p.appendChild(el("h3","","CSS — click to copy")); p.appendChild(out);
  out.style.cursor="pointer"; out.addEventListener("click", function(){ copyText(out.textContent); });
  var m=msgBox(); p.appendChild(m);
  var row=btnRow(); row.appendChild(btn("Download as PNG (1200 × 800)", false, function(){
    var tile=p6PatternTile(state.shape==="diag"?"diag":state.shape, state.tile||36, state.fg||"#1b1712", state.bg||"#f6f2e9", state.lw||3);
    var c=p6Canvas(1200,800), x=c.getContext("2d"); x.fillStyle=x.createPattern(tile,"repeat"); x.fillRect(0,0,1200,800);
    p6Download(c, "css-pattern.png", "image/png", 0.92, m);
  }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function render(){
    var css=defs[state.shape||"dots"].css(state);
    prev.style.cssText="height:300px;border:1px solid var(--line);border-radius:12px;margin-top:12px;"+css.replace(/\n/g," ");
    out.textContent=css;
  }
  render();
};

BUILDERS["text-favicon"]=function(root){
  var p=panel("Text / emoji favicon");
  var state={};
  var cv=el("canvas","preview"); cv.width=256; cv.height=256; cv.style.width="256px"; cv.style.maxWidth="100%";
  fxText(p,"Text or emoji (1–2 characters)","T",state,"text",draw);
  fxColor(p,"Background","#1b1712",state,"bg",draw); fxColor(p,"Text colour","#ffd84d",state,"fg",draw);
  fxSelect(p,"Shape",[["round","Rounded square"],["circle","Circle"],["square","Square"]],"round",state,"shape",draw);
  p.appendChild(cv);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Download PNG (64px)", true, function(){ var small=p6Canvas(64,64); small.getContext("2d").drawImage(cv,0,0,64,64); p6Download(small, "favicon-64.png", "image/png", 0.92, m); }));
  row.appendChild(btn("Download favicon.ico", false, async function(){
    var url=cv.toDataURL("image/png"); var img=new Image();
    img.onload=async function(){ var ico=await p6MakeIco(img, [16,32,48]); download(ico, "favicon.ico"); msg(m,"ok","favicon.ico saved — 16, 32 and 48px inside."); };
    img.src=url;
  }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function draw(){
    var x=cv.getContext("2d"); x.clearRect(0,0,256,256);
    x.fillStyle=state.bg||"#1b1712";
    x.beginPath();
    if(state.shape==="circle"){ x.arc(128,128,126,0,6.2832); }
    else if(state.shape==="square"){ x.rect(2,2,252,252); }
    else if(x.roundRect){ x.roundRect(2,2,252,252,52); } else x.rect(2,2,252,252);
    x.fill();
    var txt=(state.text||"T").slice(0,2);
    x.fillStyle=state.fg||"#ffd84d"; x.textAlign="center"; x.textBaseline="middle";
    x.font="700 "+(txt.length>1?120:150)+"px Sora, sans-serif";
    x.fillText(txt, 128, 134);
  }
  draw();
};

BUILDERS["image-to-ico"]=function(root){
  var shell=imageToolShell(root,{label:"Choose an image for the icon", onImage:function(){ drawPrev(); }});
  var p=panel("Build .ico");
  p.appendChild(el("div","hint","The .ico will contain 16, 32, 48 and 256 px PNG layers — the sizes Windows and browsers ask for. Non-square images are centred on transparency."));
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Download favicon.ico", true, async function(){
    if(!shell.state.img){ msg(m,"err","Choose an image first."); return; }
    try{ var ico=await p6MakeIco(shell.state.img, [16,32,48,256]); download(ico, "icon.ico"); msg(m,"ok","ICO saved ("+fmtBytes(ico.size)+") with 16 / 32 / 48 / 256 px layers."); }
    catch(e){ msg(m,"err","Couldn't build the ICO: "+e.message); }
  }));
  p.appendChild(row); root.appendChild(p);
  function drawPrev(){ var img=shell.state.img; if(!img) return; shell.canvas.width=img.naturalWidth; shell.canvas.height=img.naturalHeight; shell.canvas.getContext("2d").drawImage(img,0,0); }
};

BUILDERS["gif-maker"]=function(root, preset){
  /* Presets {fit:"cover"|"contain", pingpong:true} (gif-maker-media alias).
     Cover (default) crops each frame to fill; contain letterboxes on white. */
  var fit0=p6PresetPick(preset,"fit",["cover","contain"])||"cover";
  var pp=p6Preset(preset), pingpong0=!!(pp&&pp.pingpong===true);
  var p=panel("GIF maker");
  var fi=fileInput("image/*", true); p.appendChild(field("Choose the frames (in order)", fi));
  var list=el("div","file-list"); p.appendChild(list);
  var state={};
  fxSelect(p,"Frame width",[["480","480 px"],["320","320 px"],["240","240 px"],["640","640 px"]],"480",state,"w",function(){});
  fxSlider(p,"Delay between frames",60,2000,400,20,"ms",state,"delay",function(){});
  fxCheck(p,"Loop forever",true,state,"loop",function(){});
  fxSelect(p,"Fit",[["cover","Cover — crop each frame to fill"],["contain","Contain — fit inside, letterboxed on white"]],fit0,state,"fit",function(){});
  fxCheck(p,"Ping-pong loop (play forward, then back again)",pingpong0,state,"pingpong",function(){});
  var prev=el("img","preview"); prev.style.display="none"; prev.alt="Animated GIF preview"; p.appendChild(prev);
  var m=msgBox(); p.appendChild(m);
  var files=[], gifBlob=null;
  function renderList(){ list.innerHTML=""; files.forEach(function(f,i){ var r=el("div","fl","<span>Frame "+(i+1)+" · <b>"+esc(f.name)+"</b></span>"); var rm=document.createElement("button"); rm.type="button"; rm.textContent="Remove"; rm.addEventListener("click", function(){ files.splice(i,1); renderList(); }); r.appendChild(rm); list.appendChild(r); }); }
  fi.addEventListener("change", function(){ Array.prototype.forEach.call(fi.files, function(f){ files.push(f); }); fi.value=""; renderList(); });
  var row=btnRow();
  row.appendChild(btn("Build GIF", true, async function(){
    if(files.length<2){ msg(m,"err","Pick at least two frames."); return; }
    try{
      msg(m,"info","Encoding "+files.length+" frames…");
      var W=parseInt(state.w||"480",10), frames=[], H=0;
      var imgs=[];
      for(var i=0;i<files.length;i++) imgs.push(await p6Load(files[i]));
      H=Math.round(W*imgs[0].naturalHeight/imgs[0].naturalWidth);
      for(var i=0;i<imgs.length;i++){
        var cv=p6Canvas(W,H), x=cv.getContext("2d");
        var sc, dw, dh;
        if(state.fit==="contain"){ sc=Math.min(W/imgs[i].naturalWidth, H/imgs[i].naturalHeight); dw=imgs[i].naturalWidth*sc; dh=imgs[i].naturalHeight*sc; x.fillStyle="#ffffff"; x.fillRect(0,0,W,H); }
        else { sc=Math.max(W/imgs[i].naturalWidth, H/imgs[i].naturalHeight); dw=imgs[i].naturalWidth*sc; dh=imgs[i].naturalHeight*sc; }
        x.drawImage(imgs[i], (W-dw)/2, (H-dh)/2, dw, dh);
        frames.push(x.getImageData(0,0,W,H));
      }
      if(state.pingpong && frames.length>2) frames=frames.concat(frames.slice(1,-1).reverse());
      gifBlob=p6GifEncode(frames, W, H, Math.round((state.delay||400)/10), state.loop!==false);
      prev.src=URL.createObjectURL(gifBlob); prev.style.display="block";
      msg(m,"ok","GIF built — "+W+" × "+H+", "+frames.length+" frames, "+fmtBytes(gifBlob.size)+". Colours are quantised to a 256-colour palette, as GIF requires.");
    }catch(e){ msg(m,"err","GIF encoding failed: "+e.message); }
  }));
  row.appendChild(btn("Download GIF", false, function(){ if(gifBlob) download(gifBlob, "animation.gif"); else msg(m,"err","Build the GIF first."); }));
  p.appendChild(row); root.appendChild(p);
};

BUILDERS["gif-frames"]=function(root){
  var p=panel("GIF frame extractor");
  var fi=fileInput("image/gif,.gif"); p.appendChild(field("Choose an animated GIF", fi));
  var grid=el("div"); grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;margin-top:12px"; p.appendChild(grid);
  var m=msgBox(); p.appendChild(m);
  var framesData=null;
  var row=btnRow();
  row.appendChild(btn("Download all frames (ZIP)", true, async function(){
    if(!framesData){ msg(m,"err","Extract a GIF first."); return; }
    if(!libGuard("JSZip","JSZip")) return;
    var zip=new JSZip();
    for(var i=0;i<framesData.frames.length;i++){
      var fr=framesData.frames[i], cv=p6Canvas(framesData.width, framesData.height);
      cv.getContext("2d").putImageData(new ImageData(fr.data, framesData.width, framesData.height), 0, 0);
      var b=await new Promise(function(res){ cv.toBlob(res,"image/png"); });
      zip.file("frame-"+String(i+1).padStart(3,"0")+".png", b);
    }
    var zb=await zip.generateAsync({type:"blob"});
    download(zb, "gif-frames.zip");
    msg(m,"ok",framesData.frames.length+" frames zipped ("+fmtBytes(zb.size)+").");
  }));
  p.appendChild(row); root.appendChild(p);
  async function handle(file){
    try{
      var buf=await file.arrayBuffer();
      framesData=p6ParseGif(buf);
      grid.innerHTML="";
      if(!framesData.frames.length){ msg(m,"err","No frames could be decoded from that GIF."); return; }
      framesData.frames.forEach(function(fr,i){
        var cell=el("div"); cell.innerHTML="<b>Frame "+(i+1)+"</b> <span style='color:var(--ink2);font-size:12px'>"+(fr.delay*10)+" ms</span>";
        var cv=p6Canvas(framesData.width, framesData.height); cv.getContext("2d").putImageData(new ImageData(fr.data, framesData.width, framesData.height), 0, 0);
        cv.className="preview"; cv.style.width="100%"; cell.appendChild(cv); grid.appendChild(cell);
      });
      msg(m,"ok",framesData.frames.length+" frame"+(framesData.frames.length===1?"":"s")+" decoded at "+framesData.width+" × "+framesData.height+". A single-frame GIF is a still image — that's all it contains.");
    }catch(e){ msg(m,"err",e.message); }
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
};

BUILDERS["webcam-photo"]=function(root){
  var p=panel("Webcam photo booth");
  var vid=document.createElement("video"); vid.autoplay=true; vid.playsInline=true; vid.muted=true;
  vid.style.cssText="width:100%;border-radius:12px;border:1px solid var(--line);background:#111;display:none";
  p.appendChild(vid);
  var filt=select([["none","No filter"],["grayscale(100%)","Black & white"],["sepia(70%)","Sepia"],["invert(100%)","Invert"],["saturate(160%)","Vivid"],["hue-rotate(90deg)","Hue twist"]],"none");
  p.appendChild(field("Filter", filt));
  var mirror=document.createElement("input"); mirror.type="checkbox"; mirror.checked=true;
  var ml=el("label","ck"); ml.appendChild(mirror); ml.appendChild(document.createTextNode(" Mirror preview (selfie view)")); p.appendChild(ml);
  var shot=el("canvas","preview"); shot.style.display="none"; p.appendChild(shot);
  var m=msgBox(); p.appendChild(m);
  var stream=null;
  function applyMirror(){ vid.style.transform=mirror.checked? "scaleX(-1)" : "none"; }
  mirror.addEventListener("change", applyMirror);
  filt.addEventListener("change", function(){ vid.style.filter=filt.value; });
  var row=btnRow();
  var startBtn=btn("Start camera", true, async function(){
    if(stream){ stream.getTracks().forEach(function(t){ t.stop(); }); stream=null; vid.style.display="none"; startBtn.textContent="Start camera"; return; }
    try{
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user"}, audio:false});
      vid.srcObject=stream; vid.style.display="block"; applyMirror();
      startBtn.textContent="Stop camera";
      msg(m,"ok","Camera is live — only in this tab. Nothing is recorded or sent anywhere.");
    }catch(e){ msg(m,"err","Camera unavailable: "+e.message+" — check the browser's camera permission."); }
  });
  row.appendChild(startBtn);
  row.appendChild(btn("Capture photo", false, function(){
    if(!stream || !vid.videoWidth){ msg(m,"err","Start the camera first."); return; }
    shot.width=vid.videoWidth; shot.height=vid.videoHeight;
    var x=shot.getContext("2d");
    if(mirror.checked){ x.translate(shot.width,0); x.scale(-1,1); }
    x.filter=filt.value; x.drawImage(vid,0,0); x.filter="none";
    shot.style.display="block";
    msg(m,"ok","Captured — download it below, or capture again.");
  }));
  row.appendChild(btn("Download photo (PNG)", false, function(){ if(shot.style.display==="none"){ msg(m,"err","Capture a photo first."); return; } p6Download(shot, "webcam-photo.png", "image/png", 0.92, m); }));
  p.appendChild(row); root.appendChild(p);
  var iv=setInterval(function(){ if(!document.body.contains(root)){ if(stream) stream.getTracks().forEach(function(t){ t.stop(); }); clearInterval(iv); } }, 700);
};
