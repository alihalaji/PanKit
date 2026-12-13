/* Toolnest — Design tools — 20 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


/* ---- Colour Tools ---- */
BUILDERS["color-tools"]=function(root){
  var p=panel("Pick & convert a colour");
  var picker=el("input","ti"); picker.type="color"; picker.value="#4d6fff";
  var hexIn=textInput("#RRGGBB", "#4D6FFF"); hexIn.classList.add("mono");
  var grid=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Colour picker", picker)); r.appendChild(field("HEX value", hexIn));
  grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var sw=el("div","swatch"); p.appendChild(sw);
  var stats=el("div","kv"); p.appendChild(stats);
  p.appendChild(el("h3","","Shades & tints — click to select"));
  var shades=el("div","shades"); p.appendChild(shades);
  p.appendChild(el("h3","","Contrast (WCAG)"));
  var contrast=outBox(); p.appendChild(contrast);
  var m=msgBox(); p.appendChild(m);
  root.appendChild(p);
  function hexToRgb(h){ h=h.replace("#",""); if(h.length===3) h=h.split("").map(function(c){ return c+c; }).join(""); var n=parseInt(h,16); return {r:(n>>16)&255, g:(n>>8)&255, b:n&255}; }
  function rgbToHex(r,g,b){ return "#"+[r,g,b].map(function(x){ return Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,"0"); }).join("").toUpperCase(); }
  function rgbToHsl(r,g,b){ r/=255; g/=255; b/=255; var mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn, h=0, s=0, li=(mx+mn)/2;
    if(d){ s= li>0.5? d/(2-mx-mn) : d/(mx+mn); if(mx===r) h=((g-b)/d+(g<b?6:0)); else if(mx===g) h=(b-r)/d+2; else h=(r-g)/d+4; h*=60; }
    return {h:Math.round(h), s:Math.round(s*100), l:Math.round(li*100)}; }
  function lum(r,g,b){ function f(c){ c/=255; return c<=0.03928? c/12.92 : Math.pow((c+0.055)/1.055, 2.4); } return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); }
  function ratio(l1,l2){ var a=Math.max(l1,l2), b=Math.min(l1,l2); return (a+0.05)/(b+0.05); }
  function grade(r){ return r>=7? "AAA — excellent" : r>=4.5? "AA — good for text" : r>=3? "AA large text only" : "Fails WCAG"; }
  function render(hex){
    var rgb; try{ rgb=hexToRgb(hex); }catch(e){ msg(m,"err","Enter a HEX colour like #4D6FFF."); return; }
    hideMsg(m);
    var norm=rgbToHex(rgb.r,rgb.g,rgb.b), hsl=rgbToHsl(rgb.r,rgb.g,rgb.b);
    picker.value=norm.toLowerCase(); if(document.activeElement!==hexIn) hexIn.value=norm;
    sw.style.background=norm;
    stats.innerHTML='<div class="k"><b style="font-size:16px">'+norm+'</b><span>HEX</span></div><div class="k"><b style="font-size:16px">rgb('+rgb.r+", "+rgb.g+", "+rgb.b+')</b><span>RGB</span></div><div class="k"><b style="font-size:16px">hsl('+hsl.h+", "+hsl.s+"%, "+hsl.l+'%)</b><span>HSL</span></div>';
    shades.innerHTML="";
    [-0.36,-0.18,0,0.22,0.45].forEach(function(f){
      var c= f<0? {r:rgb.r*(1+f), g:rgb.g*(1+f), b:rgb.b*(1+f)} : {r:rgb.r+(255-rgb.r)*f, g:rgb.g+(255-rgb.g)*f, b:rgb.b+(255-rgb.b)*f};
      var hx=rgbToHex(c.r,c.g,c.b);
      var b=el("button","shade"); b.type="button"; b.style.background=hx; b.title=hx; b.setAttribute("aria-label","Select shade "+hx);
      b.addEventListener("click", function(){ render(hx); });
      shades.appendChild(b);
    });
    var L=lum(rgb.r,rgb.g,rgb.b);
    var rw=ratio(L,1), rb=ratio(L,0);
    contrast.textContent="On white background:  "+rw.toFixed(2)+":1 — "+grade(rw)+"\nOn black background:  "+rb.toFixed(2)+":1 — "+grade(rb);
  }
  picker.addEventListener("input", function(){ render(picker.value); });
  hexIn.addEventListener("input", function(){ if(/^#?[0-9a-fA-F]{6}$/.test(hexIn.value.trim())) render(hexIn.value.trim()); });
  render("#4D6FFF");
};


/* ---------- DESIGN ---------- */
BUILDERS["palette-generator"]=function(root){
  var p=panel("Build a palette");
  var base=p8ColorInput("#4d6fff"); var mode=select([["analogous","Analogous"],["complementary","Complementary"],["split","Split-complementary"],["triadic","Triadic"],["tetradic","Tetradic (square)"],["mono","Monochromatic"],["shades","Shades & tints"]],"analogous");
  var count=range(3,8,5);
  p.appendChild(field("Base colour", base)); p.appendChild(field("Harmony", mode));
  var cf=field("Colours — 5", count); p.appendChild(cf);
  var swWrap=el("div"); swWrap.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px;margin-top:6px"; p.appendChild(swWrap);
  var out=outBox(); p.appendChild(el("h3","","Palette — CSS variables")); p.appendChild(out);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function render(){
    uiSetText(cf.querySelector("label"), "Colours — "+count.value);
    var rgb=p8HexRgb(base.value), hsl=p8RgbToHsl(rgb.r,rgb.g,rgb.b), n=parseInt(count.value,10), cols=[];
    function push(h,s,l){ cols.push(p8HslToHex(((h%360)+360)%360, Math.max(4,Math.min(96,s)), Math.max(6,Math.min(94,l)))); }
    if(mode.value==="mono"){ for(var i=0;i<n;i++) push(hsl.h, hsl.s, 12+ (76*(i/Math.max(1,n-1)))); }
    else if(mode.value==="shades"){ for(var j=0;j<n;j++){ var f=j/(n-1)-0.5; if(f<0) cols.push(p8RgbHex(rgb.r*(1+f*1.4),rgb.g*(1+f*1.4),rgb.b*(1+f*1.4))); else cols.push(p8RgbHex(rgb.r+(255-rgb.r)*f*1.4,rgb.g+(255-rgb.g)*f*1.4,rgb.b+(255-rgb.b)*f*1.4)); } }
    else { var offs={analogous:[-40,-20,0,20,40,60,-60,80],complementary:[0,180,0,180,0,180,0,180],split:[0,150,210,0,150,210,0,150],triadic:[0,120,240,0,120,240,0,120],tetradic:[0,90,180,270,0,90,180,270]}[mode.value]; for(var k=0;k<n;k++){ var vary=(k%3-1)*8; push(hsl.h+offs[k], hsl.s, Math.max(14,Math.min(86,hsl.l+vary))); } }
    swWrap.innerHTML="";
    cols.forEach(function(hex){ var c=p8HexRgb(hex); var d=el("div"); d.style.cssText="border:1px solid var(--line2);border-radius:12px;overflow:hidden;cursor:pointer"; d.innerHTML='<div style="height:64px;background:'+hex+'"></div><div style="padding:8px;font-family:var(--mono);font-size:12px"><b>'+hex+'</b><br/>rgb('+c.r+", "+c.g+", "+c.b+')</div>'; d.title="Copy "+hex; d.addEventListener("click",function(){ copyText(hex); }); swWrap.appendChild(d); });
    out.textContent=":root{\n"+cols.map(function(hex,i){ return "  --color-"+(i+1)+": "+hex+";"; }).join("\n")+"\n}";
  }
  [base,mode,count].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); });
  var row=btnRow(); row.appendChild(btn("Copy CSS variables",false,function(){ copyText(out.textContent); })); row.appendChild(btn("Random base colour",false,function(){ base.value=p8RgbHex(Math.random()*255,Math.random()*255,Math.random()*255).toLowerCase(); render(); })); p.appendChild(row);
  render();
};

BUILDERS["gradient-generator"]=function(root, preset){
  var initialExport=(preset&&preset.mode==="png")? "png" : "css";
  var p=panel("Design a gradient");
  var c1=p8ColorInput("#4d6fff"), c2=p8ColorInput("#ff6b5e"), c3=p8ColorInput("#ffd84d");
  var type=select([["linear","Linear"],["radial","Radial"]],"linear"); var angle=range(0,360,135); var use3=el("input"); use3.type="checkbox";
  var g=el("div","grid2"); var a=el("div"),b=el("div"); a.appendChild(field("Colour 1",c1)); b.appendChild(field("Colour 2",c2)); g.appendChild(a); g.appendChild(b); p.appendChild(g);
  p.appendChild(field("Colour 3 (optional)",c3)); var l3=el("label","ck"); l3.appendChild(use3); l3.appendChild(document.createTextNode(" Use colour 3 as a middle stop")); p.appendChild(l3);
  p.appendChild(field("Type",type)); var af=field("Angle — 135°",angle); p.appendChild(af);
  var prev=el("div"); prev.style.cssText="height:170px;border-radius:14px;border:1px solid var(--line2)"; p.appendChild(prev);
  var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  function css(){ var stops=c1.value+" 0%, "+(use3.checked? c3.value+" 50%, ":"")+c2.value+" 100%"; return type.value==="radial"? "radial-gradient(circle, "+stops+")" : "linear-gradient("+angle.value+"deg, "+stops+")"; }
  function render(){ af.querySelector("label").textContent="Angle — "+angle.value+"°"; var v=css(); prev.style.background=v; out.textContent="background: "+v+";"; }
  [c1,c2,c3,type,angle,use3].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); });
  var row=btnRow(); row.appendChild(btn("Copy CSS",true,function(){ copyText(out.textContent); })); row.appendChild(btn("Randomise",false,function(){ [c1,c2,c3].forEach(function(c){ c.value=p8RgbHex(Math.random()*255,Math.random()*255,Math.random()*255).toLowerCase(); }); render(); })); p.appendChild(row);
  var expSel=select([["css","CSS code"],["png","PNG image"]], initialExport);
  p.appendChild(field("Export as", expSel));
  var pngWrap=el("div"); pngWrap.style.display=initialExport==="png"? "":"none";
  var pngSize=select([["1920x1080","1920 × 1080 — desktop"],["1600x900","1600 × 900"],["1200x630","1200 × 630 — social / OG"],["1080x1080","1080 × 1080 — square"],["750x1334","750 × 1334 — phone"]],"1920x1080");
  pngWrap.appendChild(field("PNG size", pngSize));
  var pngRow=btnRow();
  pngRow.appendChild(btn("Download PNG", true, function(){
    var dims=pngSize.value.split("x"), W=parseInt(dims[0],10), H=parseInt(dims[1],10);
    var cv=el("canvas"); cv.width=W; cv.height=H; var x=cv.getContext("2d"); var g;
    if(type.value==="radial"){ g=x.createRadialGradient(W/2,H/2,10,W/2,H/2,Math.max(W,H)*0.75); }
    else { var ang=(+angle.value)*Math.PI/180; g=x.createLinearGradient(W/2-Math.cos(ang)*W/2, H/2-Math.sin(ang)*H/2, W/2+Math.cos(ang)*W/2, H/2+Math.sin(ang)*H/2); }
    g.addColorStop(0,c1.value); if(use3.checked) g.addColorStop(0.5,c3.value); g.addColorStop(1,c2.value);
    x.fillStyle=g; x.fillRect(0,0,W,H);
    cv.toBlob(function(b){ if(b) download(b, "gradient-"+W+"x"+H+".png"); });
  }));
  pngWrap.appendChild(pngRow); p.appendChild(pngWrap);
  expSel.addEventListener("change", function(){
    pngWrap.style.display=expSel.value==="png"? "":"none";
    if(expSel.value==="png") setTimeout(function(){ pngWrap.scrollIntoView({block:"nearest"}); }, 60);
  });
  render();
};

BUILDERS["css-shadow"]=function(root){
  var p=panel("Box shadow");
  var x=range(-60,60,0), y=range(-60,60,18), blur=range(0,100,32), spread=range(-30,60,-6), col=p8ColorInput("#1b1712"), op=range(5,80,28), inset=el("input"); inset.type="checkbox";
  function rf(label,inp,unit){ var f=field(label,inp); inp.addEventListener("input",render); return f; }
  p.appendChild(rf("Horizontal offset (px)",x)); p.appendChild(rf("Vertical offset (px)",y)); p.appendChild(rf("Blur (px)",blur)); p.appendChild(rf("Spread (px)",spread)); p.appendChild(rf("Opacity %",op)); p.appendChild(field("Shadow colour",col));
  var li=el("label","ck"); li.appendChild(inset); li.appendChild(document.createTextNode(" Inset shadow")); p.appendChild(li);
  var prevWrap=el("div"); prevWrap.style.cssText="background:var(--surface2);border:1px solid var(--line);border-radius:12px;padding:34px;display:grid;place-items:center;margin-top:10px";
  var card=el("div"); card.style.cssText="width:190px;height:120px;background:var(--surface);border-radius:14px;display:grid;place-items:center;font-weight:700"; card.textContent="Preview card"; prevWrap.appendChild(card); p.appendChild(prevWrap);
  var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  function render(){ var rgb=p8HexRgb(col.value); var v=(inset.checked?"inset ":"")+x.value+"px "+y.value+"px "+blur.value+"px "+spread.value+"px rgba("+rgb.r+", "+rgb.g+", "+rgb.b+", "+(op.value/100)+")"; card.style.boxShadow=v; out.textContent="box-shadow: "+v+";"; }
  col.addEventListener("input",render); inset.addEventListener("change",render); render();
};

BUILDERS["text-shadow-generator"]=function(root){
  var p=panel("Text shadow");
  var sample=textInput("Headline","Hello, shadows"); var x=range(-12,12,3), y=range(-12,12,3), blur=range(0,24,0), col=p8ColorInput("#ff6b5e"), layers=range(1,6,1);
  p.appendChild(field("Preview text",sample));
  p.appendChild(field("Horizontal (px)",x)); p.appendChild(field("Vertical (px)",y)); p.appendChild(field("Blur (px)",blur)); p.appendChild(field("Layers (stacked offset)",layers)); p.appendChild(field("Colour",col));
  var prev=el("div"); prev.style.cssText="font-family:Sora,sans-serif;font-weight:800;font-size:44px;padding:26px;text-align:center;background:var(--surface2);border:1px solid var(--line);border-radius:12px;margin-top:8px"; p.appendChild(prev);
  var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  function render(){ var parts=[]; for(var i=1;i<=parseInt(layers.value,10);i++) parts.push((x.value*i)+"px "+(y.value*i)+"px "+blur.value+"px "+col.value); var v=parts.join(", "); prev.textContent=sample.value||"Hello"; prev.style.textShadow=v; out.textContent="text-shadow: "+v+";"; }
  [sample,x,y,blur,col,layers].forEach(function(i){ i.addEventListener("input",render); }); render();
};

BUILDERS["border-radius"]=function(root){
  var p=panel("Border radius — drag each corner");
  var tl=range(0,100,24), tr=range(0,100,24), br=range(0,100,24), bl=range(0,100,24), unit=select([["px","px"],["%","%"]],"px");
  p.appendChild(field("Top-left",tl)); p.appendChild(field("Top-right",tr)); p.appendChild(field("Bottom-right",br)); p.appendChild(field("Bottom-left",bl)); p.appendChild(field("Unit",unit));
  var prev=el("div"); prev.style.cssText="height:170px;background:var(--yellow);border:2px solid var(--ink);margin-top:8px"; p.appendChild(prev);
  var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  function render(){ var u=unit.value; var v=tl.value+u+" "+tr.value+u+" "+br.value+u+" "+bl.value+u; prev.style.borderRadius=v; out.textContent="border-radius: "+v+";"; }
  [tl,tr,br,bl,unit].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); });
  var row=btnRow(); [["Square","0,0,0,0"],["Rounded","24,24,24,24"],["Pill top","80,80,8,8"],["Blob-ish","62,38,55,45"]].forEach(function(pr){ row.appendChild(btn(pr[0],false,function(){ var v=pr[1].split(","); tl.value=v[0]; tr.value=v[1]; br.value=v[2]; bl.value=v[3]; render(); })); }); p.appendChild(row); render();
};

BUILDERS["type-scale"]=function(root){
  var p=panel("Modular type scale");
  var base=numInput(16); var ratio=select([["1.125","1.125 — Major second"],["1.2","1.200 — Minor third"],["1.25","1.250 — Major third"],["1.333","1.333 — Perfect fourth"],["1.414","1.414 — Augmented fourth"],["1.5","1.500 — Perfect fifth"],["1.618","1.618 — Golden ratio"]],"1.25");
  p.appendChild(field("Base size (px)",base)); p.appendChild(field("Ratio",ratio));
  var spec=el("div"); p.appendChild(spec); var out=outBox(); p.appendChild(el("h3","","CSS variables")); p.appendChild(out); root.appendChild(p);
  function render(){ var b=p8Num(base.value,16), r=parseFloat(ratio.value); var steps=[["Small",-1],["Body",0],["H6 / Lead",1],["H5",2],["H4",3],["H3",4],["H2",5],["H1",6]]; spec.innerHTML=""; var vars=[]; steps.forEach(function(st){ var px=b*Math.pow(r,st[1]); vars.push("  --text-"+st[0].toLowerCase().replace(/[^a-z0-9]+/g,"-")+": "+px.toFixed(2)+"px; /* "+(px/16).toFixed(3)+"rem */"); var row=el("div"); row.style.cssText="border-bottom:1px solid var(--line);padding:8px 2px;display:flex;gap:14px;align-items:baseline;overflow:hidden"; row.innerHTML='<span style="font-size:'+Math.min(54,px)+'px;line-height:1.15;font-family:Sora,sans-serif;font-weight:700;white-space:nowrap">Ag '+esc(st[0])+'</span><span class="mono" style="color:var(--ink2);font-size:12.5px;margin-left:auto;flex:none">'+px.toFixed(1)+'px · '+(px/16).toFixed(3)+'rem</span>'; spec.appendChild(row); }); out.textContent=":root{\n"+vars.join("\n")+"\n}"; }
  base.addEventListener("input",render); ratio.addEventListener("change",render); render();
};

BUILDERS["font-pairing"]=function(root){
  var pairs=[["Sora + System Sans","Sora","ui-sans-system, system-ui, sans-serif","Editorial and confident — a geometric heading with a neutral workhorse body."],["Georgia + System Sans","Georgia, serif","ui-sans-system, system-ui, sans-serif","Classic book feel: serif headlines, clean sans body."],["Playfair-style Serif + Sans","Georgia, 'Times New Roman', serif","ui-sans-system, system-ui, sans-serif","High-contrast elegance for fashion, weddings and portfolios."],["Mono Headings + Sans","'IBM Plex Mono', monospace","ui-sans-system, system-ui, sans-serif","Technical, developer-flavoured — great for docs and tools."],["Heavy Sans + Serif Body","'Arial Black', sans-serif","Georgia, serif","Poster energy up top, readable long-form underneath."]];
  var p=panel("Try a pairing"); var sel=select(pairs.map(function(x,i){ return [String(i), x[0]]; }),"0"); var words=textInput("","Your headline here");
  p.appendChild(field("Pairing",sel)); p.appendChild(field("Your words",words));
  var prev=el("div","md-preview"); p.appendChild(prev); var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  function render(){ var pr=pairs[parseInt(sel.value,10)]; var t=words.value.trim()||"Design is intelligence made visible"; prev.innerHTML='<h1 style="font-family:'+pr[1]+'">'+esc(t)+'</h1><p style="font-family:'+pr[2]+'">'+esc(pr[3])+' Good typography is invisible — the reader should fall into the words, not trip over the letterforms. Set body text at 16–18px with a line-height near 1.6 and a measure of 55–75 characters.</p>'; out.textContent="h1, h2, h3 { font-family: "+pr[1]+"; }\nbody { font-family: "+pr[2]+"; }"; }
  sel.addEventListener("change",render); words.addEventListener("input",render); render();
};

BUILDERS["font-inspector"]=function(root){
  var p=panel("Inspect a font stack");
  var fam=select([["Sora, sans-serif","Sora (this site's display face)"],["'IBM Plex Mono', monospace","IBM Plex Mono"],["Georgia, serif","Georgia (serif)"],["ui-sans-system, system-ui, sans-serif","System sans"],["ui-serif, Georgia, serif","System serif"],["ui-monospace, Menlo, monospace","System mono"]],"Sora, sans-serif");
  var size=range(10,72,28), weight=select([["400","400 — Regular"],["500","500 — Medium"],["600","600 — Semi-bold"],["700","700 — Bold"],["800","800 — Extra-bold"]],"700"), lh=range(10,24,14);
  p.appendChild(field("Font stack",fam)); p.appendChild(field("Size (px)",size)); p.appendChild(field("Weight",weight)); p.appendChild(field("Line-height ×10",lh));
  var prev=el("div","md-preview"); p.appendChild(prev); var out=outBox(); p.appendChild(el("h3","","Computed CSS")); p.appendChild(out); root.appendChild(p);
  function render(){ var lhV=(lh.value/10).toFixed(1); prev.innerHTML='<p style="font-family:'+fam.value+';font-size:'+size.value+'px;font-weight:'+weight.value+';line-height:'+lhV+';margin:0">The quick brown fox jumps over the lazy dog 0123456789<br/>Pack my box with five dozen liquor jugs.</p>'; out.textContent="font-family: "+fam.value+";\nfont-size: "+size.value+"px; /* "+(size.value/16).toFixed(3)+"rem */\nfont-weight: "+weight.value+";\nline-height: "+lhV+";"; }
  [fam,size,weight,lh].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); }); render();
};

BUILDERS["spacing-calculator"]=function(root){
  var p=panel("Spacing scale");
  var base=numInput(4); var steps=numInput(10); var nameIn=textInput("","space");
  p.appendChild(field("Base unit (px) — 4 or 8 are standard",base)); p.appendChild(field("Number of steps",steps)); p.appendChild(field("Token prefix",nameIn));
  var stats=el("div","kv"); p.appendChild(stats); var out=outBox(); p.appendChild(el("h3","","Tokens")); p.appendChild(out); root.appendChild(p);
  function render(){ var b=p8Num(base.value,4), n=Math.max(1,Math.min(20,p8Num(steps.value,10))), pre=(nameIn.value.trim()||"space").replace(/\s+/g,"-"); var lines=[], bars=""; for(var i=0;i<n;i++){ var px=i===0? b/2 : b*Math.pow(2, Math.floor(i/2))*(i%2? 1.5:1); if(i===0) px=b/2; lines.push("  --"+pre+"-"+(i+1)+": "+px+"px; /* "+(px/16)+"rem */"); bars+='<div style="display:flex;align-items:center;gap:10px;margin:4px 0"><span class="mono" style="font-size:12px;width:86px">'+px+'px</span><span style="height:14px;background:var(--blue);border-radius:3px;width:'+Math.min(320,px*2)+'px"></span></div>'; } stats.innerHTML=kvStats([[b+"px","Base unit"],[n,"Steps"]]); var vis=el("div"); vis.innerHTML=bars; out.textContent=":root{\n"+lines.join("\n")+"\n}"; var old=p.querySelector(".p8-bars"); if(old) old.remove(); vis.className="p8-bars"; p.insertBefore(vis, out.previousSibling); }
  [base,steps,nameIn].forEach(function(i){ i.addEventListener("input",render); }); render();
};

BUILDERS["responsive-font-calculator"]=function(root){
  var p=panel("Fluid type with clamp()");
  var minS=numInput(16), maxS=numInput(28), minV=numInput(360), maxV=numInput(1200);
  var g=el("div","grid2"); var a=el("div"),b=el("div"); a.appendChild(field("Min size (px)",minS)); a.appendChild(field("At viewport (px)",minV)); b.appendChild(field("Max size (px)",maxS)); b.appendChild(field("At viewport (px)",maxV)); g.appendChild(a); g.appendChild(b); p.appendChild(g);
  var prev=el("div","md-preview"); p.appendChild(prev); var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  function render(){ var a1=p8Num(minS.value,16), a2=p8Num(maxS.value,28), v1=p8Num(minV.value,360), v2=p8Num(maxV.value,1200); if(v2<=v1){ out.textContent="Max viewport must be larger than min viewport."; return; } var slope=(a2-a1)/(v2-v1); var inter=a1-slope*v1; var css="clamp("+(a1/16)+"rem, "+(inter/16).toFixed(4)+"rem + "+(slope*100).toFixed(3)+"vw, "+(a2/16)+"rem)"; out.textContent="font-size: "+css+";\n/* "+a1+"px at "+v1+"px viewport → "+a2+"px at "+v2+"px viewport */"; prev.innerHTML='<p style="font-size:'+css+';line-height:1.3;font-family:Sora,sans-serif;font-weight:700;margin:0">Resize the window — this headline scales fluidly between '+a1+'px and '+a2+'px.</p>'; }
  [minS,maxS,minV,maxV].forEach(function(i){ i.addEventListener("input",render); }); render();
};


BUILDERS["glassmorphism-generator"]=function(root){
  var p=panel("Glassmorphism card");
  var blur=range(0,40,14), alpha=range(2,60,18), radius=range(0,40,18), borderA=range(0,80,35), bg=p8ColorInput("#7c5cd6");
  p.appendChild(field("Backdrop blur (px)",blur)); p.appendChild(field("Tint opacity %",alpha)); p.appendChild(field("Corner radius (px)",radius)); p.appendChild(field("Border opacity %",borderA)); p.appendChild(field("Scene colour (behind the glass)",bg));
  var scene=el("div"); scene.style.cssText="border-radius:14px;padding:38px;display:grid;place-items:center;margin-top:8px"; var card=el("div"); card.style.cssText="padding:26px 30px;max-width:340px"; card.innerHTML="<b style='font-family:Sora,sans-serif;font-size:19px'>Glass card</b><p style='margin:6px 0 0'>Frosted, translucent and floating above the scene behind it.</p>"; scene.appendChild(card); p.appendChild(scene);
  var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  function render(){ scene.style.background="linear-gradient(135deg,"+bg.value+",#ff8fc7)"; var v="background: rgba(255, 255, 255, "+(alpha.value/100)+");\nbackdrop-filter: blur("+blur.value+"px);\n-webkit-backdrop-filter: blur("+blur.value+"px);\nborder-radius: "+radius.value+"px;\nborder: 1px solid rgba(255, 255, 255, "+(borderA.value/100)+");\nbox-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);"; card.style.cssText+=";background:rgba(255,255,255,"+(alpha.value/100)+");backdrop-filter:blur("+blur.value+"px);-webkit-backdrop-filter:blur("+blur.value+"px);border-radius:"+radius.value+"px;border:1px solid rgba(255,255,255,"+(borderA.value/100)+");box-shadow:0 8px 32px rgba(0,0,0,.18)"; out.textContent=v; }
  [blur,alpha,radius,borderA,bg].forEach(function(i){ i.addEventListener("input",render); }); render();
};

BUILDERS["neumorphism-generator"]=function(root){
  var p=panel("Neumorphism (soft UI)");
  var surf=p8ColorInput("#e0e5ec"), dist=range(2,24,9), blur2=range(4,40,18), inten=range(5,40,18), shape=select([["flat","Flat"],["concave","Concave"],["convex","Convex"],["pressed","Pressed (inset)"]],"flat");
  p.appendChild(field("Surface colour",surf)); p.appendChild(field("Distance (px)",dist)); p.appendChild(field("Blur (px)",blur2)); p.appendChild(field("Shadow intensity %",inten)); p.appendChild(field("Shape",shape));
  var scene=el("div"); scene.style.cssText="padding:40px;display:grid;place-items:center;border-radius:14px;margin-top:8px;border:1px solid var(--line)"; var card=el("div"); card.style.cssText="width:170px;height:120px;border-radius:22px;display:grid;place-items:center;font-weight:700"; card.textContent="Soft UI"; scene.appendChild(card); p.appendChild(scene);
  var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  function shade(hex,f){ var c=p8HexRgb(hex); return p8RgbHex(c.r*f,c.g*f,c.b*f); }
  function render(){ var dark=shade(surf.value, 1-(inten.value/100)), light=shade(surf.value, 1+(inten.value/140)); var d=dist.value, b=blur2.value; var v; if(shape.value==="pressed") v="inset "+d+"px "+d+"px "+b+"px "+dark+", inset -"+d+"px -"+d+"px "+b+"px "+light; else v=d+"px "+d+"px "+b+"px "+dark+", -"+d+"px -"+d+"px "+b+"px "+light; scene.style.background=surf.value; card.style.background= shape.value==="concave"? "linear-gradient(145deg,"+shade(surf.value,0.96)+","+shade(surf.value,1.05)+")" : shape.value==="convex"? "linear-gradient(145deg,"+shade(surf.value,1.05)+","+shade(surf.value,0.96)+")" : surf.value; card.style.boxShadow=v; card.style.color="#3a4152"; out.textContent="background: "+surf.value+";\nborder-radius: 22px;\nbox-shadow: "+v+";"; }
  [surf,dist,blur2,inten,shape].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); }); render();
};

BUILDERS["neo-brutalism-generator"]=function(root){
  var p=panel("Neo-brutalism");
  var bg=p8ColorInput("#ffd84d"), fg=p8ColorInput("#1b1712"), bw=range(1,6,3), sh=range(0,14,6), rad=range(0,24,0);
  p.appendChild(field("Background",bg)); p.appendChild(field("Ink / border",fg)); p.appendChild(field("Border width (px)",bw)); p.appendChild(field("Hard shadow offset (px)",sh)); p.appendChild(field("Corner radius (px)",rad));
  var scene=el("div"); scene.style.cssText="background:var(--surface2);border:1px solid var(--line);border-radius:12px;padding:36px;display:grid;place-items:center;margin-top:8px"; var card=el("div"); card.style.cssText="padding:20px 26px;font-family:Sora,sans-serif;font-weight:800;font-size:20px"; card.textContent="LOUD & PROUD"; scene.appendChild(card); p.appendChild(scene);
  var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  function render(){ var v="background: "+bg.value+";\ncolor: "+fg.value+";\nborder: "+bw.value+"px solid "+fg.value+";\nborder-radius: "+rad.value+"px;\nbox-shadow: "+sh.value+"px "+sh.value+"px 0 "+fg.value+";"; card.style.background=bg.value; card.style.color=fg.value; card.style.border=bw.value+"px solid "+fg.value; card.style.borderRadius=rad.value+"px"; card.style.boxShadow=sh.value+"px "+sh.value+"px 0 "+fg.value; out.textContent=v; }
  [bg,fg,bw,sh,rad].forEach(function(i){ i.addEventListener("input",render); }); render();
};

BUILDERS["css-button-generator"]=function(root){
  var p=panel("Button designer");
  var label=textInput("","Get started"); var bg=p8ColorInput("#1b1712"), fg=p8ColorInput("#fffdf8"), px=range(8,40,16), py=range(4,24,11), rad=range(0,30,10), fs=range(12,22,15), shadow=select([["none","None"],["soft","Soft"],["hard","Hard offset"],["glow","Glow"]],"soft");
  p.appendChild(field("Label",label)); p.appendChild(field("Background",bg)); p.appendChild(field("Text colour",fg)); p.appendChild(field("Horizontal padding (px)",px)); p.appendChild(field("Vertical padding (px)",py)); p.appendChild(field("Radius (px)",rad)); p.appendChild(field("Font size (px)",fs)); p.appendChild(field("Shadow",shadow));
  var scene=el("div"); scene.style.cssText="background:var(--surface2);border:1px solid var(--line);border-radius:12px;padding:32px;display:grid;place-items:center;margin-top:8px"; var bEl=el("button"); bEl.type="button"; scene.appendChild(bEl); p.appendChild(scene);
  var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  function shVal(){ return shadow.value==="soft"? "0 6px 18px -6px rgba(0,0,0,.35)" : shadow.value==="hard"? "4px 4px 0 rgba(0,0,0,.9)" : shadow.value==="glow"? "0 0 0 4px rgba(77,111,255,.25), 0 8px 22px -6px rgba(77,111,255,.6)" : "none"; }
  function render(){ bEl.textContent=label.value||"Button"; bEl.style.cssText="background:"+bg.value+";color:"+fg.value+";border:1px solid "+bg.value+";padding:"+py.value+"px "+px.value+"px;border-radius:"+rad.value+"px;font-size:"+fs.value+"px;font-weight:700;box-shadow:"+shVal(); out.textContent=".btn{\n  background: "+bg.value+";\n  color: "+fg.value+";\n  border: 1px solid "+bg.value+";\n  padding: "+py.value+"px "+px.value+"px;\n  border-radius: "+rad.value+"px;\n  font-size: "+fs.value+"px;\n  font-weight: 700;\n  box-shadow: "+shVal()+";\n  cursor: pointer;\n}\n.btn:hover{ filter: brightness(1.08); }\n.btn:active{ transform: translateY(1px); }"; }
  [label,bg,fg,px,py,rad,fs,shadow].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); }); render();
};

BUILDERS["css-blob-generator"]=function(root){
  var p=panel("Blob shapes");
  var seed=[58,42,55,45,48,62,38,52]; var vals=seed.slice();
  var prev=el("div"); prev.style.cssText="height:220px;max-width:340px;margin:10px auto;background:linear-gradient(135deg,var(--blue),var(--pink))"; p.appendChild(prev);
  var out=outBox(); p.appendChild(el("h3","","CSS")); p.appendChild(out); root.appendChild(p);
  var row=btnRow(); row.appendChild(btn("Randomise blob",true,function(){ vals=vals.map(function(){ return 30+Math.round(Math.random()*40); }); render(); })); row.appendChild(btn("Copy CSS",false,function(){ copyText(out.textContent); })); p.appendChild(row);
  function render(){ var v=vals[0]+"% "+vals[1]+"% "+vals[2]+"% "+vals[3]+"% / "+vals[4]+"% "+vals[5]+"% "+vals[6]+"% "+vals[7]+"%"; prev.style.borderRadius=v; out.textContent="border-radius: "+v+";\nwidth: 340px; height: 220px;"; }
  render();
};

BUILDERS["css-noise-generator"]=function(root){
  var p=panel("Noise / grain background");
  var freq=range(40,120,80), op=range(4,40,14), mono=el("input"); mono.type="checkbox"; mono.checked=true;
  p.appendChild(field("Turbulence frequency ×1000",freq)); p.appendChild(field("Opacity %",op)); var l=el("label","ck"); l.appendChild(mono); l.appendChild(document.createTextNode(" Monochrome grain")); p.appendChild(l);
  var prev=el("div"); prev.style.cssText="height:170px;border-radius:12px;border:1px solid var(--line2);background:#4d6fff;margin-top:8px"; p.appendChild(prev);
  var out=outBox(); p.appendChild(el("h3","","CSS (inline SVG data URI)")); p.appendChild(out); root.appendChild(p);
  function svgUri(){ var f=(freq.value/1000).toFixed(3); var svg="<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='"+f+"' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='"+(mono.checked?"saturate":"matrix")+"' values='"+(mono.checked?"0":"1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0")+"'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='"+(op.value/100)+"'/></svg>"; return "url(\"data:image/svg+xml,"+encodeURIComponent(svg).replace(/'/g,"%27").replace(/"/g,"%22")+"\")"; }
  function render(){ var u=svgUri(); prev.style.backgroundImage=u; out.textContent="background-image: "+u+";"; }
  [freq,op,mono].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); });
  var row=btnRow(); row.appendChild(btn("Copy CSS",true,function(){ copyText(out.textContent); })); p.appendChild(row); render();
};

BUILDERS["svg-tools"]=function(root, preset){
  var showStats=preset&&preset.tab==="stats";
  var fill=p8ColorInput("#e7549a"); var wIn=numInput(400);
  var statsPanel=panel("SVG stats"); var statsOut=outBox(); statsPanel.appendChild(statsOut);
  var shell=p8SvgShell(root,"SVG editor — recolour, resize, export", function(svg, out, m, stats, prev){
    out.textContent=svg;
    statsOut.textContent=svgStatsText(svg);
  });
  var p2=panel("Recolour & export"); p2.appendChild(field("Replace the first fill colour with",fill)); p2.appendChild(field("Export width (px, for PNG)",wIn));
  var m2=msgBox(); var row=btnRow();
  row.appendChild(btn("Apply recolour",true,function(){ var svg=shell.ta.value; var replaced=svg.replace(/fill="[^"]*"/, 'fill="'+fill.value.toUpperCase()+'"'); if(replaced===svg){ msg(m2,"info","No fill=\"…\" found to replace — add one, or edit the markup directly."); } else { shell.ta.value=replaced; shell.render(); msg(m2,"ok","First fill replaced with "+fill.value.toUpperCase()+"."); } }));
  row.appendChild(btn("Download SVG",false,function(){ downloadText(shell.ta.value,"edited.svg","image/svg+xml"); }));
  row.appendChild(btn("Download PNG",false,function(){ var svg=shell.ta.value; var img=new Image(); var url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"})); img.onload=function(){ var w=p8Num(wIn.value,400); var h=Math.round(w*(img.height/Math.max(1,img.width))); var cv=el("canvas"); cv.width=w; cv.height=h||w; cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height); URL.revokeObjectURL(url); cv.toBlob(function(b){ download(b,"svg-export.png"); }); }; img.src=url; }));
  p2.appendChild(row); p2.appendChild(m2); root.appendChild(p2);
  root.appendChild(statsPanel);
  if(showStats) setTimeout(function(){ statsPanel.scrollIntoView({block:"start"}); }, 60);
  function svgStatsText(svg){
    var doc; try{ doc=new DOMParser().parseFromString(svg,"image/svg+xml"); }catch(e){ return "Could not parse SVG: "+e.message; }
    var svgEl=doc.querySelector("svg"); if(!svgEl) return "No <svg> root element found.";
    var counts={}; Array.prototype.forEach.call(doc.querySelectorAll("*"), function(n){ counts[n.tagName]=(counts[n.tagName]||0)+1; });
    var lines=["viewBox:  "+(svgEl.getAttribute("viewBox")||"—"), "width:    "+(svgEl.getAttribute("width")||"—"), "height:   "+(svgEl.getAttribute("height")||"—"), "", "Elements:"];
    Object.keys(counts).sort().forEach(function(k){ lines.push("  <"+k+"> × "+counts[k]); });
    var fills={}; (svg.match(/fill="[^"]*"/g)||[]).forEach(function(f){ fills[f]=(fills[f]||0)+1; });
    var fk=Object.keys(fills); if(fk.length){ lines.push("", "Fills:"); fk.slice(0,12).forEach(function(k){ lines.push("  "+k+" × "+fills[k]); }); }
    return lines.join("\n");
  }
};

BUILDERS["svg-optimizer"]=function(root){
  p8SvgShell(root,"SVG optimizer", function(svg, out, m, stats){
    var before=svg.length;
    var o=svg.replace(/<!--[\s\S]*?-->/g,"").replace(/<\?xml[^>]*\?>/g,"").replace(/<metadata[\s\S]*?<\/metadata>/gi,"").replace(/\s+/g," ").replace(/> </g,"><").replace(/\s\/>/g,"/>").trim();
    var after=o.length; var saving=before? Math.round((1-after/Math.max(1,before))*100):0;
    stats.innerHTML=kvStats([[before+" B","Before"],[after+" B","After"],["−"+Math.max(0,saving)+"%","Saved"]]);
    out.textContent=o; msg(m,"ok","Optimised: removed comments, XML declaration, metadata and excess whitespace. Copy or download the result from the result box, or select the text above to copy it.");
  });
  var note=el("div","hint","Tip: the optimised markup is in the Result box above — select it to copy, or use the SVG Tools download."); root.appendChild(note);
};

BUILDERS["svg-inspector"]=function(root){
  p8SvgShell(root,"SVG inspector", function(svg, out, m, stats){
    var doc; try{ doc=new DOMParser().parseFromString(svg,"image/svg+xml"); }catch(e){ uiSetText(out, "Could not parse: "+e.message); return; }
    var svgEl=doc.querySelector("svg"); if(!svgEl){ uiSetText(out, "No <svg> root element found."); return; }
    var counts={}; Array.prototype.forEach.call(doc.querySelectorAll("*"), function(n){ counts[n.tagName]=(counts[n.tagName]||0)+1; });
    var lines=["viewBox:  "+(svgEl.getAttribute("viewBox")||"—"), "width:    "+(svgEl.getAttribute("width")||"—"), "height:   "+(svgEl.getAttribute("height")||"—"), "", "Elements:"];
    Object.keys(counts).sort().forEach(function(k){ lines.push("  <"+k+"> × "+counts[k]); });
    var fills={}; (svg.match(/fill="[^"]*"/g)||[]).forEach(function(f){ fills[f]=(fills[f]||0)+1; });
    var fk=Object.keys(fills); if(fk.length){ lines.push("", "Fills:"); fk.slice(0,12).forEach(function(k){ lines.push("  "+k+" × "+fills[k]); }); }
    stats.innerHTML=kvStats([[new Blob([svg]).size+" B","Size"],[Object.keys(counts).reduce(function(a,k){return a+counts[k];},0),"Total elements"],[fk.length,"Distinct fills"]]);
    out.textContent=lines.join("\n");
  });
};
