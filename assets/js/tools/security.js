/* PanKit — Security tools — 8 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


/* ---- Password Generator ---- */
BUILDERS["password-generator"]=function(root){
  var p=panel("Generate a strong password");
  var len=range(8,64,20); var lenV=el("span","mono","20"); lenV.style.fontWeight="700";
  var lf=field("Length — ", len); lf.querySelector("label").appendChild(lenV);
  p.appendChild(lf);
  var sets={lower:"abcdefghijklmnopqrstuvwxyz", upper:"ABCDEFGHIJKLMNOPQRSTUVWXYZ", digits:"0123456789", symbols:"!@#$%^&*()_+-=[]{};:,.<>?"};
  var checks={};
  var row=el("div");
  [["lower","Lowercase a–z",true],["upper","Uppercase A–Z",true],["digits","Digits 0–9",true],["symbols","Symbols !@#$…",true]].forEach(function(cfg){
    var cb=el("input"); cb.type="checkbox"; cb.checked=cfg[2]; checks[cfg[0]]=cb;
    cb.addEventListener("change", generate);
    var l=el("label","ck"); l.appendChild(cb); l.appendChild(document.createTextNode(" "+cfg[1])); row.appendChild(l);
  });
  p.appendChild(row);
  var out=el("div","pw-out"); p.appendChild(out);
  var bar=el("div","strength"); var fill=el("i"); bar.appendChild(fill); bar.style.marginTop="12px"; p.appendChild(bar);
  var verdict=el("div","hint"); p.appendChild(verdict);
  var history=outBox(); history.style.maxHeight="150px";
  var m=msgBox(); p.appendChild(m);
  function randInt(max){ var a=new Uint32Array(1); var limit=Math.floor(4294967296/max)*max; do{ crypto.getRandomValues(a); }while(a[0]>=limit); return a[0]%max; }
  function generate(){
    var pool="";
    Object.keys(sets).forEach(function(k){ if(checks[k].checked) pool+=sets[k]; });
    if(!pool){ msg(m,"err","Tick at least one character set."); return; }
    hideMsg(m);
    var pw="";
    Object.keys(sets).forEach(function(k){ if(checks[k].checked) pw+=sets[k][randInt(sets[k].length)]; });
    while(pw.length<+len.value) pw+=pool[randInt(pool.length)];
    pw=pw.split("").sort(function(){ return randInt(3)-1; }).slice(0, +len.value).join("");
    out.textContent=pw;
    var entropy=Math.round(+len.value*Math.log2(pool.length));
    var pct=Math.min(100, entropy/128*100);
    fill.style.width=pct+"%";
    fill.style.background= entropy<50?"var(--bad)": entropy<80?"#e0a81c":"var(--ok)";
    verdict.textContent="≈ "+entropy+" bits of entropy · "+(entropy<50?"Weak — lengthen it":entropy<80?"Good":"Excellent")+" · generated with crypto.getRandomValues, never a server.";
    history.textContent=(pw+"\n"+history.textContent).split("\n").slice(0,11).join("\n");
  }
  len.addEventListener("input", function(){ lenV.textContent=len.value; generate(); });
  var brow=btnRow();
  brow.appendChild(btn("Generate new", true, generate));
  brow.appendChild(btn("Copy password", false, function(){ if(out.textContent) copyText(out.textContent, "Password copied"); }));
  p.appendChild(brow);
  p.appendChild(el("h3","","This session’s passwords")); p.appendChild(history); p.appendChild(m);
  root.appendChild(p); generate();
};

BUILDERS["passphrase-generator"]=function(root){
  var p=panel("Passphrase generator — memorable & strong");
  var words=numInput(5), sep=select([["-","Hyphens (correct-horse-battery)"],[" ","Spaces"],["_","Underscores"],[".","Dots"],["","No separator"]],"-");
  var cap=el("input"); cap.type="checkbox"; cap.checked=true;
  var num=el("input"); num.type="checkbox"; num.checked=true;
  var sym=el("input"); sym.type="checkbox";
  var count=numInput(8);
  function ck(box, label){ var l=el("label","ck"); l.appendChild(box); l.appendChild(document.createTextNode(" "+label)); return l; }
  p.appendChild(field("Words per passphrase", words));
  p.appendChild(field("Separator", sep));
  p.appendChild(ck(cap,"Capitalise each word")); p.appendChild(ck(num,"Add a random number")); p.appendChild(ck(sym,"Add a symbol (!@#$…)"));
  p.appendChild(field("How many to generate", count));
  var stats=el("div","kv"); p.appendChild(stats);
  var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m);
  function gen(){
    var nw=Math.max(2, Math.min(12, parseInt(words.value,10)||5));
    var n=Math.max(1, Math.min(100, parseInt(count.value,10)||8));
    var bits=nw*Math.log2(P9_WORDS.length);
    if(num.checked) bits+=Math.log2(90);
    if(sym.checked) bits+=Math.log2(12);
    if(cap.checked) bits+=nw*0.4;
    var lines=[];
    for(var i=0;i<n;i++){
      var parts=[];
      for(var j=0;j<nw;j++){ var w=P9_WORDS[vRandBelow(P9_WORDS.length)]; if(cap.checked) w=w.charAt(0).toUpperCase()+w.slice(1); parts.push(w); }
      var s=parts.join(sep.value);
      if(num.checked) s+=(sep.value||"")+ (10+vRandBelow(90));
      if(sym.checked) s+="!@#$%^&*-_=+".charAt(vRandBelow(12));
      lines.push(s);
    }
    out.textContent=lines.join("\n");
    stats.hidden=false;
    stats.innerHTML=kvStats([[Math.round(bits)+" bits","Entropy per passphrase"],[P9_WORDS.length,"Word list size"],[nw,"Words"]]);
    hideMsg(m);
  }
  var row=btnRow();
  row.appendChild(btn("Generate passphrases", true, gen));
  row.appendChild(btn("Copy all", false, function(){ if(out.textContent) copyText(out.textContent); }));
  p.appendChild(row);
  p.appendChild(el("div","hint","Drawn from a "+P9_WORDS.length+"-word list with crypto-grade randomness. Five words alone give about "+Math.round(5*Math.log2(P9_WORDS.length))+" bits — the number and capitalisation add more. Store it in a password manager."));
  root.appendChild(p); gen();
};

BUILDERS["pin-generator"]=function(root){
  var p=panel("PIN generator");
  var len=select([["4","4 digits"],["6","6 digits"],["8","8 digits"],["10","10 digits"],["12","12 digits"]],"6");
  var count=numInput(12);
  var strict=el("input"); strict.type="checkbox"; strict.checked=true;
  var sl=el("label","ck"); sl.appendChild(strict); sl.appendChild(document.createTextNode(" Reject obvious PINs (all-same digit, 1234-style runs, repeated pairs)"));
  p.appendChild(field("PIN length", len)); p.appendChild(field("How many", count)); p.appendChild(sl);
  var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m);
  function obvious(pin){
    if(/^(\d)\1+$/.test(pin)) return true;
    var asc=true, desc=true;
    for(var i=1;i<pin.length;i++){ var d=+pin[i]- +pin[i-1]; if(d!==1) asc=false; if(d!==-1) desc=false; }
    if(asc||desc) return true;
    if(pin.length>=4 && pin.length%2===0){ var half=pin.slice(0,pin.length/2); if(half+half===pin) return true; }
    return false;
  }
  function gen(){
    var L=parseInt(len.value,10), n=Math.max(1, Math.min(200, parseInt(count.value,10)||12)), pins=[];
    var guard=0;
    while(pins.length<n && guard++<n*300){
      var pin=""; for(var i=0;i<L;i++) pin+=vRandBelow(10);
      if(strict.checked && obvious(pin)) continue;
      pins.push(pin);
    }
    out.textContent=pins.join("\n");
    hideMsg(m);
  }
  var row=btnRow();
  row.appendChild(btn("Generate PINs", true, gen));
  row.appendChild(btn("Copy all", false, function(){ if(out.textContent) copyText(out.textContent); }));
  p.appendChild(row);
  p.appendChild(el("div","hint","A 4-digit PIN has only 10,000 combinations — fine for a SIM or a locker, never as your only protection for anything valuable. Longer PINs are exponentially stronger."));
  root.appendChild(p); gen();
};

BUILDERS["random-hex"]=function(root){
  var p=panel("Random hex generator");
  var bytes=select([["4","4 bytes · 8 hex chars"],["8","8 bytes · 16 hex chars"],["16","16 bytes · 32 hex chars"],["24","24 bytes · 48 hex chars"],["32","32 bytes · 64 hex chars"],["64","64 bytes · 128 hex chars"]],"16");
  var count=numInput(10);
  var upper=el("input"); upper.type="checkbox";
  var prefix=el("input"); prefix.type="checkbox";
  var spaced=el("input"); spaced.type="checkbox";
  function ck(b,l){ var x=el("label","ck"); x.appendChild(b); x.appendChild(document.createTextNode(" "+l)); return x; }
  p.appendChild(field("Entropy", bytes)); p.appendChild(field("How many", count));
  p.appendChild(ck(upper,"UPPERCASE")); p.appendChild(ck(prefix,"0x prefix")); p.appendChild(ck(spaced,"Space between bytes"));
  var out=outBox(); p.appendChild(out);
  function gen(){
    var nB=parseInt(bytes.value,10), n=Math.max(1, Math.min(200, parseInt(count.value,10)||10)), lines=[];
    for(var i=0;i<n;i++){ var b=new Uint8Array(nB); crypto.getRandomValues(b); lines.push((prefix.checked?"0x":"")+vHex(b, spaced.checked?"":"", upper.checked)); }
    out.textContent=lines.join("\n");
  }
  var row=btnRow();
  row.appendChild(btn("Generate", true, gen));
  row.appendChild(btn("Copy all", false, function(){ if(out.textContent) copyText(out.textContent); }));
  p.appendChild(row); root.appendChild(p); gen();
};

BUILDERS["random-base64"]=function(root){
  var p=panel("Random Base64 generator");
  var bytes=select([["12","12 bytes · 96-bit"],["16","16 bytes · 128-bit"],["24","24 bytes · 192-bit"],["32","32 bytes · 256-bit"],["48","48 bytes · 384-bit"]],"32");
  var fmt=select([["std","Standard Base64 (with padding)"],["url","URL-safe (- and _, no padding)"],["nopad","Standard alphabet, no padding"]],"url");
  var count=numInput(10);
  p.appendChild(field("Entropy", bytes)); p.appendChild(field("Format", fmt)); p.appendChild(field("How many", count));
  var out=outBox(); p.appendChild(out);
  function gen(){
    var nB=parseInt(bytes.value,10), n=Math.max(1, Math.min(200, parseInt(count.value,10)||10)), lines=[];
    for(var i=0;i<n;i++){
      var b=new Uint8Array(nB); crypto.getRandomValues(b);
      if(fmt.value==="url") lines.push(vB64UrlFromBytes(b));
      else if(fmt.value==="nopad") lines.push(vB64FromBytes(b).replace(/=+$/,""));
      else lines.push(vB64FromBytes(b));
    }
    out.textContent=lines.join("\n");
  }
  var row=btnRow();
  row.appendChild(btn("Generate", true, gen));
  row.appendChild(btn("Copy all", false, function(){ if(out.textContent) copyText(out.textContent); }));
  p.appendChild(row);
  p.appendChild(el("div","hint","For API tokens, session IDs and CSRF secrets. 32 bytes (256-bit) is the comfortable default for anything security-sensitive."));
  root.appendChild(p); gen();
};

BUILDERS["jwt-inspect"]=function(root){
  var p=panel("JWT inspector — decode, audit & verify HMAC");
  var input=area("Paste a JWT…");
  input.value="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsImlhdCI6MTUxNjIzOTAyMn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
  p.appendChild(field("Token", input));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Header & claims"));
  var out=outBox(); p.appendChild(out);
  p.appendChild(el("h3","","Security notes"));
  var notes=outBox(); p.appendChild(notes);
  var secret=textInput("HMAC secret (only needed to verify HS256 / HS384 / HS512)");
  p.appendChild(field("Verify signature (optional)", secret));
  var vres=msgBox(); p.appendChild(vres);
  var m=msgBox(); p.appendChild(m);
  var cur=null;
  function rel(ts){ var diff=ts-Math.floor(Date.now()/1000); var abs=Math.abs(diff); var u=abs>86400? Math.round(abs/86400)+"d" : abs>3600? Math.round(abs/3600)+"h" : abs>60? Math.round(abs/60)+"m" : abs+"s"; return diff>=0? "in "+u : u+" ago"; }
  function run(){
    hideMsg(vres);
    var parts=input.value.trim().split(".");
    if(parts.length!==3){ cur=null; stats.hidden=true; out.textContent=""; notes.textContent=""; if(input.value.trim()) msg(m,"err","A JWT has three dot-separated parts — this has "+parts.length+"."); else hideMsg(m); return; }
    try{
      var header=JSON.parse(vText(vBytesFromB64(parts[0],true))), payload=JSON.parse(vText(vBytesFromB64(parts[1],true)));
      cur={header:header, payload:payload, parts:parts};
      var now=Math.floor(Date.now()/1000), warns=[];
      out.textContent="HEADER\n"+JSON.stringify(header,null,2)+"\n\nPAYLOAD\n"+JSON.stringify(payload,null,2);
      if(!header.alg) warns.push("⚠ No alg claim in the header.");
      if(header.alg==="none") warns.push("⛔ alg is 'none' — this token is UNSIGNED. Any server accepting it is wide open.");
      if(header.alg && header.alg.charAt(0)==="H") warns.push("ℹ HMAC algorithm ("+header.alg+") — symmetric secret: whoever can verify can also forge.");
      if(header.alg && header.alg.charAt(0)==="R") warns.push("ℹ RSA/ECDSA algorithm ("+header.alg+") — verify only with the public key; never swap in an HMAC check (classic alg-confusion attack).");
      if(payload.exp==null) warns.push("⚠ No exp claim — this token never expires.");
      else if(payload.exp<now) warns.push("⚠ Token is EXPIRED ("+rel(payload.exp)+").");
      else if(payload.exp-now>366*86400) warns.push("⚠ Expiry is more than a year out ("+rel(payload.exp)+") — unusually long-lived.");
      if(payload.iat && payload.iat>now+300) warns.push("⚠ iat is in the future — clock skew or a forged issue date.");
      Object.keys(payload).forEach(function(k){ if(/pass|secret|ssn|card|cvv|private/i.test(k)) warns.push("⚠ Claim '"+k+"' looks sensitive — JWT payloads are only Base64-encoded, anyone holding the token can read it."); });
      if(parts[2].length===0) warns.push("⛔ Empty signature segment.");
      notes.textContent=warns.length? warns.join("\n") : "✓ No common issues spotted. (This is a checklist, not a proof of safety.)";
      stats.hidden=false;
      stats.innerHTML=kvStats([[header.alg||"—","Algorithm"],[Object.keys(payload).length,"Claims"],[payload.exp? (payload.exp<now? "Expired ":"Expires ")+rel(payload.exp) : "No expiry","Lifetime"],[payload.iss||"—","Issuer (iss)"],[payload.sub||"—","Subject (sub)"]]);
      hideMsg(m);
    }catch(e){ cur=null; msg(m,"err","Couldn't decode: "+e.message); }
  }
  var row=btnRow();
  row.appendChild(btn("Verify signature with secret", true, function(){
    if(!cur){ msg(vres,"err","Paste a decodable token first."); return; }
    var alg=cur.header.alg||"";
    if(!/^HS(256|384|512)$/.test(alg)){ msg(vres,"err","This token uses "+(alg||"no")+" — only HS256/HS384/HS512 can be verified with a shared secret here."); return; }
    if(!secret.value){ msg(vres,"err","Enter the HMAC secret to verify against."); return; }
    var bits=alg.slice(2);
    crypto.subtle.importKey("raw", vBytes(secret.value), {name:"HMAC", hash:"SHA-"+bits}, false, ["verify"]).then(function(key){
      return crypto.subtle.verify("HMAC", key, vBytesFromB64(cur.parts[2],true), vBytes(cur.parts[0]+"."+cur.parts[1]));
    }).then(function(ok){
      if(ok) msg(vres,"ok","✓ Signature VALID for this secret — the token is authentic and unmodified.");
      else msg(vres,"err","✗ Signature does NOT match this secret — the token was altered, or the secret is wrong.");
    }).catch(function(e){ msg(vres,"err","Verification failed: "+e.message); });
  }));
  row.appendChild(btn("Copy decoded", false, function(){ if(out.textContent) copyText(out.textContent); }));
  p.appendChild(row); root.appendChild(p);
  input.addEventListener("input", run); run();
};

BUILDERS["exif-viewer"]=function(root){
  var p=panel("EXIF viewer — what your photo reveals");
  var fi=fileInput("image/*"); p.appendChild(field("Choose a photo (JPEG for full EXIF)", fi));
  var prev=el("img","preview"); prev.style.display="none"; prev.alt="Selected photo"; p.appendChild(prev);
  var kv=el("div","kv"); kv.hidden=true; p.appendChild(kv);
  var out=outBox(); out.hidden=true; p.appendChild(out);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  async function handle(file){
    try{
      var img=await p6Load(file);
      prev.src=URL.createObjectURL(file); prev.style.display="block";
      var buf=await file.arrayBuffer();
      var ex=p6Exif(buf), lines=[];
      var gps=null;
      if(ex){
        var names={0x010F:"Camera make",0x0110:"Camera model",0x0112:"Orientation",0x0131:"Software",0x0132:"Date modified",0x013B:"Artist",0x829A:"Exposure time (s)",0x829D:"F-number",0x8822:"Exposure program",0x8827:"ISO speed",0x9003:"Date / time taken",0x920A:"Focal length (mm)",0x9209:"Flash",0xA002:"EXIF image width",0xA003:"EXIF image height",0xA434:"Lens model"};
        Object.keys(names).forEach(function(k){ var v=ex[k]; if(v!=null && v!=="") lines.push(names[k]+": "+(Array.isArray(v)? v.join(", ") : v)); });
        if(ex.__gps && ex.__gps[2] && ex.__gps[4]){
          function dec(a, ref){ var d=(a[0]||0)+(a[1]||0)/60+(a[2]||0)/3600; return (ref==="S"||ref==="W")? -d : d; }
          gps=[dec(ex.__gps[2], ex.__gps[1]), dec(ex.__gps[4], ex.__gps[3])];
          lines.push("", "⚠ GPS LOCATION IS EMBEDDED: "+gps[0].toFixed(6)+", "+gps[1].toFixed(6));
        }
        if(!lines.length) lines.push("An EXIF block is present but holds none of the common tags.");
      } else lines.push(/jpe?g/i.test(file.type||file.name)? "No EXIF block in this JPEG — it was likely exported or already stripped." : "EXIF lives in JPEG/TIFF files. This file's format doesn't carry a standard EXIF block.");
      var chunks=p6PngChunks(buf);
      if(chunks){ lines.push("", "PNG chunks:"); chunks.forEach(function(c){ lines.push("  "+c); }); }
      kv.hidden=false;
      kv.innerHTML=kvStats([[img.naturalWidth+" × "+img.naturalHeight,"Dimensions"],[fmtBytes(file.size),"File size"],[ex? "Present":"Not found","EXIF"],[gps? "⚠ EMBEDDED":"None","GPS location"]]);
      out.hidden=false; out.textContent=lines.join("\n");
      if(gps) msg(m,"err","This photo carries its GPS location. Strip it with EXIF Remover before posting publicly.");
      else msg(m,"ok","Read locally — nothing was uploaded.");
    }catch(e){ msg(m,"err",e.message); }
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
};

BUILDERS["exif-remover"]=function(root){
  var p=panel("EXIF remover — byte-level, pixels untouched");
  var fi=fileInput("image/*"); p.appendChild(field("Choose a JPEG, PNG or GIF", fi));
  var kv=el("div","kv"); kv.hidden=true; p.appendChild(kv);
  var out=outBox(); out.hidden=true; p.appendChild(out);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow(); p.appendChild(row); root.appendChild(p);
  var cleanBlob=null, cleanName="clean.jpg";
  var dlBtn=btn("Download cleaned file", true, function(){ if(cleanBlob) download(cleanBlob, cleanName); else msg(m,"err","Choose a file first."); });
  dlBtn.disabled=true; row.appendChild(dlBtn);
  p.appendChild(el("div","hint","Unlike a canvas re-encode, this walks the file's segments and deletes only the metadata blocks — JPEG quality and PNG pixels stay bit-identical. APP2 (ICC colour profile) is kept so colours don't shift. Other formats fall back to a canvas re-encode."));
  async function handle(file){
    cleanBlob=null; dlBtn.disabled=true;
    try{
      var buf=await file.arrayBuffer(), u8=new Uint8Array(buf);
      var res=p9StripJpeg(u8), type="image/jpeg", ext="jpg";
      if(!res){ res=p9StripPng(u8); type="image/png"; ext="png"; }
      if(!res){ res=p9StripGif(u8); type="image/gif"; ext="gif"; }
      if(res){
        cleanBlob=new Blob([res.out], {type:type});
        cleanName=file.name.replace(/\.[^.]+$/, "")+"-no-exif."+ext;
        kv.hidden=false;
        kv.innerHTML=kvStats([[fmtBytes(file.size),"Before"],[fmtBytes(cleanBlob.size),"After"],[res.removed.length? res.removed.join(" · ") : "Nothing found","Removed"],[fmtBytes(file.size-cleanBlob.size),"Bytes saved"]]);
        out.hidden=false;
        uiSetText(out, res.removed.length? "Removed:\n"+res.removed.map(function(r){ return "  • "+r; }).join("\n")+"\n\nImage data was copied byte-for-byte — no re-encoding, no quality loss." : "No metadata blocks found — this file was already clean. The download is an identical copy.");
        dlBtn.disabled=false;
        msg(m,"ok","Cleaned copy ready — the original file on your disk is untouched.");
      } else {
        var img=await p6Load(file);
        var cv=p6Canvas(img.naturalWidth, img.naturalHeight);
        cv.getContext("2d").drawImage(img, 0, 0);
        cleanBlob=await new Promise(function(r){ cv.toBlob(r, "image/png"); });
        cleanName=file.name.replace(/\.[^.]+$/, "")+"-no-exif.png";
        kv.hidden=false;
        kv.innerHTML=kvStats([[fmtBytes(file.size),"Before"],[fmtBytes(cleanBlob.size),"After (PNG re-encode)"],["All embedded blocks","Removed"]]);
        out.hidden=false; out.textContent="This format has no segment structure to strip, so the image was re-encoded through canvas as PNG — only pixels survive, which removes every embedded block.";
        dlBtn.disabled=false;
        msg(m,"ok","Cleaned via re-encode — download when ready.");
      }
    }catch(e){ msg(m,"err",e.message); }
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
};
