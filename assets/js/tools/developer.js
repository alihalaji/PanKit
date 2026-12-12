/* Toolnest — Developer tools — 109 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


/* ---- Regex Tester ---- */
BUILDERS["regex-tester"]=function(root){
  var p=panel("Test a regular expression");
  var pat=textInput("Pattern — e.g. \\b\\w+@\\w+\\.\\w+\\b", "\\b[\\w.]+@[\\w.]+\\.\\w+\\b");
  pat.classList.add("mono");
  var flagsRow=el("div");
  var flagState={g:true,i:true,m:false,s:false};
  ["g — global","i — ignore case","m — multiline","s — dot matches newline"].forEach(function(lbl,idx){
    var key="gims"[idx];
    var cb=el("input"); cb.type="checkbox"; cb.checked=flagState[key];
    cb.addEventListener("change", function(){ flagState[key]=cb.checked; run(); });
    var l=el("label","ck"); l.appendChild(cb); l.appendChild(document.createTextNode(" "+lbl)); flagsRow.appendChild(l);
  });
  var text=area("Test string…", true); text.value="Reach Ada at ada@example.com or grace@navy.mil — but not bad@ — by Friday.";
  p.appendChild(field("Pattern", pat)); p.appendChild(field("Flags", flagsRow));
  p.appendChild(field("Test string", text));
  var stats=el("div","kv"); var preview=el("div","out"); preview.style.fontFamily="inherit"; preview.style.fontSize="15px";
  var list=outBox(); var m=msgBox();
  p.appendChild(stats); p.appendChild(el("h3","","Highlighted text")); p.appendChild(preview);
  p.appendChild(el("h3","","Matches")); p.appendChild(list); p.appendChild(m);
  function run(){
    var flags=Object.keys(flagState).filter(function(k){ return flagState[k]; }).join("");
    var re;
    try{ re=new RegExp(pat.value, flags); hideMsg(m); }
    catch(e){ msg(m,"err","Invalid pattern: "+e.message); stats.hidden=true; preview.textContent=text.value; list.textContent=""; return; }
    var src=text.value, matches=[], mm, guard=0;
    var global=flags.indexOf("g")>-1;
    while((mm=re.exec(src))!==null && guard++<500){
      matches.push(mm);
      if(!global) break;
      if(mm.index===re.lastIndex) re.lastIndex++;
    }
    stats.hidden=false;
    stats.innerHTML='<div class="k"><b>'+matches.length+'</b><span>Matches</span></div><div class="k"><b>'+(matches.length?matches[0].length-1:0)+'</b><span>Groups in 1st match</span></div>';
    /* highlighted preview */
    var html="", last=0;
    matches.forEach(function(x){ html+=esc(src.slice(last, x.index))+'<mark class="hl">'+esc(x[0])+"</mark>"; last=x.index+x[0].length; });
    html+=esc(src.slice(last));
    preview.innerHTML=html||esc(src);
    list.textContent=matches.length? matches.map(function(x,i){ return "#"+(i+1)+"  "+JSON.stringify(x[0])+"  @ index "+x.index+(x.length>1? "  · groups: "+x.slice(1).map(function(g){ return JSON.stringify(g); }).join(", ") : ""); }).join("\n") : "No matches.";
  }
  [pat, text].forEach(function(i){ i.addEventListener("input", run); });
  root.appendChild(p); run();
};


/* ---- Diff Checker ---- */
BUILDERS["diff-checker"]=function(root){
  var p=panel("Compare two texts");
  var grid=el("div","grid2");
  var a=area("Original text…", true); a.value="The quick brown fox\njumps over the lazy dog.\nPack my box with five dozen liquor jugs.";
  var b=area("Changed text…", true); b.value="The quick red fox\njumps over the lazy dog.\nPack my box with six dozen liquor jugs!\nA new line appears.";
  var l=el("div"), r=el("div");
  l.appendChild(field("Original", a)); r.appendChild(field("Changed", b));
  grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var outWrap=el("div","out"); outWrap.style.padding="8px 0";
  var m=msgBox(); p.appendChild(m);
  function diffLines(x, y){
    var n=x.length, mm=y.length, dp=[];
    for(var i=0;i<=n;i++){ dp.push(new Array(mm+1).fill(0)); }
    for(i=n-1;i>=0;i--) for(var j=mm-1;j>=0;j--) dp[i][j]= x[i]===y[j]? dp[i+1][j+1]+1 : Math.max(dp[i+1][j], dp[i][j+1]);
    var res=[]; i=0; j=0;
    while(i<n && j<mm){ if(x[i]===y[j]){ res.push({t:" ", v:x[i]}); i++; j++; } else if(dp[i+1][j]>=dp[i][j+1]){ res.push({t:"-", v:x[i]}); i++; } else { res.push({t:"+", v:y[j]}); j++; } }
    while(i<n) res.push({t:"-", v:x[i++]});
    while(j<mm) res.push({t:"+", v:y[j++]});
    return res;
  }
  function run(){
    var res=diffLines(a.value.split("\n"), b.value.split("\n"));
    var added=res.filter(function(r){ return r.t==="+"; }).length, removed=res.filter(function(r){ return r.t==="-"; }).length;
    stats.hidden=false;
    stats.innerHTML='<div class="k"><b>'+added+'</b><span>Lines added</span></div><div class="k"><b>'+removed+'</b><span>Lines removed</span></div><div class="k"><b>'+(added+removed===0?"Identical":"Different")+'</b><span>Verdict</span></div>';
    outWrap.innerHTML=res.map(function(r){
      var cls=r.t==="+"?"diff-line diff-add":r.t==="-"?"diff-line diff-del":"diff-line";
      return '<div class="'+cls+'">'+esc(r.t)+" "+esc(r.v)+"</div>";
    }).join("");
    if(added+removed===0) msg(m,"ok","The two texts are identical, line for line."); else hideMsg(m);
  }
  var row=btnRow(); row.appendChild(btn("Compare", true, run));
  row.appendChild(btn("Swap sides", false, function(){ var t=a.value; a.value=b.value; b.value=t; run(); }));
  p.appendChild(row); p.appendChild(outWrap); p.appendChild(m);
  [a,b].forEach(function(i){ i.addEventListener("input", run); });
  root.appendChild(p); run();
};


/* ---- Base64 ---- */
BUILDERS["base64"]=function(root, preset){
  var decodeMode=preset && preset.mode==="decode";
  var p=panel("Encode & decode Base64");
  var input=area("Type or paste text…"); input.value=decodeMode?"SGVsbG8sIFdvcmxkIQ==":"Hello from Toolnest — everything stays in your browser.";
  var urlSafe=el("input"); urlSafe.type="checkbox";
  var ul=el("label","ck"); ul.appendChild(urlSafe); ul.appendChild(document.createTextNode(" URL-safe alphabet (− and _ instead of + and /)"));
  p.appendChild(field("Text", input)); p.appendChild(ul);
  var fi=fileInput("");
  p.appendChild(field("…or encode a file to Base64", fi, "Files are read locally. Large files produce very long output."));
  var modeSel=select([["enc","Encode text → Base64"],["dec","Decode Base64 → text"]], decodeMode?"dec":"enc");
  p.appendChild(field("Mode", modeSel));
  var out=outBox(); var m=msgBox();
  function toB64(str){
    var bytes=new TextEncoder().encode(str), bin="";
    bytes.forEach(function(x){ bin+=String.fromCharCode(x); });
    var b=btoa(bin);
    return urlSafe.checked? b.replace(/\+/g,"-").replace(/\//g,"_") : b;
  }
  function fromB64(str){
    var b=str.trim().replace(/-/g,"+").replace(/_/g,"/"); while(b.length%4) b+="=";
    var bin=atob(b), bytes=new Uint8Array(bin.length);
    for(var i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function doEncode(){ try{ out.textContent=toB64(input.value); hideMsg(m); }catch(e){ msg(m,"err","Encoding failed: "+e.message); } }
  function doDecode(){ try{ out.textContent=fromB64(input.value); hideMsg(m); }catch(e){ msg(m,"err","That isn’t valid Base64: "+e.message); } }
  modeSel.addEventListener("change", function(){ if(modeSel.value==="dec") doDecode(); else doEncode(); });
  var row=btnRow();
  row.appendChild(btn("Encode →", true, function(){ modeSel.value="enc"; doEncode(); }));
  row.appendChild(btn("← Decode", true, function(){ modeSel.value="dec"; doDecode(); }));
  row.appendChild(btn("Copy result", false, function(){ if(out.textContent) copyText(out.textContent); }));
  row.appendChild(btn("Use result as input", false, function(){ if(out.textContent){ input.value=out.textContent; out.textContent=""; } }));
  p.appendChild(row); p.appendChild(out); p.appendChild(m);
  fi.addEventListener("change", function(){
    var f=fi.files[0]; if(!f) return;
    var reader=new FileReader();
    reader.onload=function(){ out.textContent=String(reader.result).split(",")[1]||""; msg(m,"ok","Encoded “"+f.name+"” ("+fmtBytes(f.size)+") → "+fmtBytes(out.textContent.length)+" of Base64."); };
    reader.readAsDataURL(f);
  });
  root.appendChild(p);
  if(decodeMode) doDecode();
};


/* ---- Timestamp Converter ---- */
BUILDERS["timestamp-converter"]=function(root){
  var p=panel("Timestamp → date");
  var tsIn=textInput("Unix timestamp — seconds or milliseconds", "");
  tsIn.classList.add("mono");
  var unit=select([["auto","Auto-detect"],["s","Seconds"],["ms","Milliseconds"]],"auto");
  p.appendChild(field("Unix timestamp", tsIn));
  p.appendChild(field("Unit", unit));
  var nowLine=el("div","pw-out"); p.appendChild(nowLine);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var m1=msgBox(); p.appendChild(m1);
  var row=btnRow();
  row.appendChild(btn("Use current time", false, function(){ tsIn.value=String(Math.floor(Date.now()/1000)); convert(); }));
  p.appendChild(row);
  root.appendChild(p);
  var p2=panel("Date → timestamp");
  var dt=el("input","ti"); dt.type="datetime-local";
  p2.appendChild(field("Pick a date & time (your local timezone)", dt));
  var out2=outBox(); p2.appendChild(out2); root.appendChild(p2);
  function rel(d){
    var s=Math.round((Date.now()-d.getTime())/1000), abs=Math.abs(s);
    var u= abs<60? abs+" seconds" : abs<3600? Math.round(abs/60)+" minutes" : abs<86400? Math.round(abs/3600)+" hours" : abs<2592000? Math.round(abs/86400)+" days" : abs<31557600? Math.round(abs/2592000)+" months" : Math.round(abs/31557600)+" years";
    return s>=0? u+" ago" : "in "+u;
  }
  function convert(){
    var raw=tsIn.value.trim(); if(!raw){ stats.hidden=true; return; }
    var n=Number(raw);
    if(isNaN(n)){ msg(m1,"err","That isn’t a number."); stats.hidden=true; return; }
    var ms= unit.value==="ms"? n : unit.value==="s"? n*1000 : (Math.abs(n)<1e11? n*1000 : n);
    var d=new Date(ms);
    if(isNaN(d.getTime())){ msg(m1,"err","That timestamp is out of range."); return; }
    hideMsg(m1);
    stats.hidden=false;
    stats.innerHTML='<div class="k"><b style="font-size:15px">'+esc(d.toUTCString())+'</b><span>UTC</span></div><div class="k"><b style="font-size:15px">'+esc(d.toLocaleString())+'</b><span>Your local time</span></div><div class="k"><b style="font-size:15px">'+esc(d.toISOString())+'</b><span>ISO 8601</span></div><div class="k"><b style="font-size:15px">'+esc(rel(d))+'</b><span>Relative</span></div>';
  }
  tsIn.addEventListener("input", convert); unit.addEventListener("change", convert);
  function tick(){ nowLine.textContent="Now: "+Math.floor(Date.now()/1000)+" s · "+Date.now()+" ms · "+new Date().toUTCString(); }
  tick(); var iv=setInterval(function(){ if(!document.body.contains(root)){ clearInterval(iv); return; } tick(); }, 1000);
  dt.addEventListener("input", function(){
    if(!dt.value){ out2.textContent=""; return; }
    var d=new Date(dt.value);
    out2.textContent="Seconds:      "+Math.floor(d.getTime()/1000)+"\nMilliseconds: "+d.getTime()+"\nISO 8601:     "+d.toISOString();
  });
  tsIn.value=String(Math.floor(Date.now()/1000)); convert();
};


/* ---- UUID Generator ---- */
BUILDERS["uuid-generator"]=function(root){
  var p=panel("Generate UUIDs (v4)");
  var count=numInput(5);
  var upper=el("input"); upper.type="checkbox";
  var hyph=el("input"); hyph.type="checkbox"; hyph.checked=true;
  var ul=el("label","ck"); ul.appendChild(upper); ul.appendChild(document.createTextNode(" UPPERCASE"));
  var hl=el("label","ck"); hl.appendChild(hyph); hl.appendChild(document.createTextNode(" With hyphens"));
  p.appendChild(field("How many (1–100)", count)); p.appendChild(ul); p.appendChild(hl);
  var out=outBox(); p.appendChild(out);
  function gen(){
    var n=Math.max(1, Math.min(100, parseInt(count.value,10)||1));
    var list=[];
    for(var i=0;i<n;i++){
      var u;
      if(crypto.randomUUID){ u=crypto.randomUUID(); }
      else { var b=new Uint8Array(16); crypto.getRandomValues(b); b[6]=(b[6]&0x0f)|0x40; b[8]=(b[8]&0x3f)|0x80;
        u=Array.prototype.map.call(b, function(x){ return x.toString(16).padStart(2,"0"); }).join("");
        u=u.slice(0,8)+"-"+u.slice(8,12)+"-"+u.slice(12,16)+"-"+u.slice(16,20)+"-"+u.slice(20); }
      if(!hyph.checked) u=u.replace(/-/g,"");
      if(upper.checked) u=u.toUpperCase();
      list.push(u);
    }
    out.textContent=list.join("\n");
  }
  var row=btnRow();
  row.appendChild(btn("Generate", true, gen));
  row.appendChild(btn("Copy all", false, function(){ if(out.textContent) copyText(out.textContent, "UUIDs copied"); }));
  p.appendChild(row); root.appendChild(p); gen();
};

BUILDERS["whitespace-visualizer"]=function(root){ textTool(root,{title:"Whitespace visualizer", sample:"Hello world\twith a tab\n  indented  line  ", transform:function(txt){ return txt.replace(/ /g,"·").replace(/\t/g,"→→→→").replace(/\r/g,"␍").split("\n").map(function(l){return l+"¶";}).join("\n"); }}); };

BUILDERS["camel-case"]=function(root){ caseTool(root,toCamel); };

BUILDERS["pascal-case"]=function(root){ caseTool(root,toPascal); };

BUILDERS["snake-case"]=function(root){ caseTool(root,toSnake); };

BUILDERS["kebab-case"]=function(root){ caseTool(root,toKebab); };

BUILDERS["constant-case"]=function(root){ caseTool(root,toConstant); };

BUILDERS["dot-case"]=function(root){ caseTool(root,toDot); };

BUILDERS["path-case"]=function(root){ caseTool(root,toPathCase); };

BUILDERS["lowercase"]=function(root){ caseTool(root,function(s){return s.toLowerCase();},"HELLO WORLD From Toolnest"); };

BUILDERS["uppercase"]=function(root){ caseTool(root,function(s){return s.toUpperCase();}); };

BUILDERS["title-case"]=function(root){ caseTool(root,toTitle,"the lord of the rings: a tale of two cities"); };

BUILDERS["sentence-case"]=function(root){ caseTool(root,toSentenceCase,"hello world. this is a TEST. does it work? yes! it does."); };

BUILDERS["slug-generator"]=function(root){ textTool(root,{title:"Generate a URL slug", sample:"10 Tips for Better Coffee at Home!", controls:function(c,ctx,r){ ctrlSelect(c,"Separator",[["-","Hyphen -"],["_","Underscore _"]],"sep",ctx,r,"-"); ctrlNum(c,"Max length (0 = no limit)","max",ctx,r,0); }, transform:function(txt,ctx){ var s=slugify(txt, ctx.options.sep||"-"); var max=ctx.options.max||0; if(max>0 && s.length>max) s=s.slice(0,max).replace(/[-_]+$/,""); return s; }}); };


/* Unicode inspector */
BUILDERS["unicode-inspector"]=function(root){ textTool(root,{title:"Inspect characters", sample:"Héllo 👋 — café", transform:function(txt){ var chars=Array.from(txt).slice(0,500); var lines=chars.map(function(ch,i){ var cp=ch.codePointAt(0); var utf8=Array.from(new TextEncoder().encode(ch)).map(function(b){return b.toString(16).padStart(2,"0").toUpperCase();}).join(" "); var cat=/\p{L}/u.test(ch)?"Letter":/\p{N}/u.test(ch)?"Number":/\s/.test(ch)?"Whitespace":/\p{P}/u.test(ch)?"Punctuation":/\p{S}/u.test(ch)?"Symbol / Emoji":cp<32?"Control":"Other"; var disp=ch===" "?"␣ (space)":ch==="\n"?"↵ (newline)":ch==="\t"?"⇥ (tab)":ch; return (i+1)+". "+disp+"  ·  U+"+cp.toString(16).toUpperCase().padStart(4,"0")+"  ·  dec "+cp+"  ·  UTF-8 "+utf8+"  ·  "+cat; }); if(Array.from(txt).length>500) lines.push("… truncated at 500 characters."); return {text:lines.join("\n")||"Type something to inspect.", stats:kvStats([[Array.from(txt).length,"Characters"],[new TextEncoder().encode(txt).length,"UTF-8 bytes"]])}; }}); };


/* ---------- Encoders & decoders ---------- */
BUILDERS["base64-decode"]=function(root){ textTool(root,{title:"Decode Base64 to text", sample:"SGVsbG8sIFdvcmxkIQ==", controls:function(c,ctx,r){ ctrlCheck(c,"URL-safe alphabet (- and _)","urlsafe",ctx,r,false); }, transform:function(txt,ctx){ var bytes=vBytesFromB64(txt, ctx.options.urlsafe); var text; try{ text=new TextDecoder("utf-8",{fatal:true}).decode(bytes); }catch(e){ text=vText(bytes); return {text:text, stats:kvStats([[bytes.length,"Bytes decoded"]]), msg:"Decoded, but the bytes aren't clean UTF-8 text — invalid sequences were replaced. It may be binary data.", msgKind:"info"}; } return {text:text, stats:kvStats([[bytes.length,"Bytes decoded"],[text.length,"Characters"]])}; }}); };

BUILDERS["url-encoder"]=function(root, preset){ var dec=preset && preset.mode==="decode"; textTool(root,{title:"Encode / decode a URL", sample:dec?"https%3A%2F%2Fexample.com%2Fsearch%3Fq%3Dfish%20%26%20chips":"https://example.com/search?q=fish & chips#top", controls:function(c,ctx,r){ ctrlSelect(c,"Direction",[["enc","Encode"],["dec","Decode"]],"dir",ctx,r,dec?"dec":"enc"); ctrlSelect(c,"Encode mode",[["component","Component — encode everything reserved (encodeURIComponent)"],["full","Full URL — keep : / ? # & = (encodeURI)"],["all","Aggressive — encode every non-alphanumeric byte"]],"mode",ctx,r,"component"); }, transform:function(txt,ctx){ if(ctx.options.dir==="dec"){ try{ return decodeURIComponent(txt); }catch(e){ var bytes=[]; for(var i=0;i<txt.length;i++){ if(txt[i]==="%"&&/^[0-9a-fA-F]{2}$/.test(txt.substr(i+1,2))){ bytes.push(parseInt(txt.substr(i+1,2),16)); i+=2; } else { var b=vBytes(txt[i]); for(var j=0;j<b.length;j++) bytes.push(b[j]); } } return vText(new Uint8Array(bytes)); } } if(ctx.options.mode==="full") return encodeURI(txt); if(ctx.options.mode==="all"){ return Array.prototype.map.call(vBytes(txt), function(b){ var ch=String.fromCharCode(b); return /[A-Za-z0-9\-._~]/.test(ch)? ch : "%"+b.toString(16).toUpperCase().padStart(2,"0"); }).join(""); } return encodeURIComponent(txt); }}); };

BUILDERS["url-decoder"]=function(root){ textTool(root,{title:"Decode a percent-encoded URL", sample:"https%3A%2F%2Fexample.com%2Fsearch%3Fq%3Dfish%2520%2526%2520chips", transform:function(txt){ try{ return decodeURIComponent(txt); }catch(e){ var bytes=[]; for(var i=0;i<txt.length;i++){ if(txt[i]==="%"&&/^[0-9a-fA-F]{2}$/.test(txt.substr(i+1,2))){ bytes.push(parseInt(txt.substr(i+1,2),16)); i+=2; } else { var b=vBytes(txt[i]); for(var j=0;j<b.length;j++) bytes.push(b[j]); } } return vText(new Uint8Array(bytes)); } }}); };

BUILDERS["html-entities"]=function(root, preset){ var dec=preset && preset.mode==="decode"; textTool(root,{title:"Encode / decode HTML entities", sample:dec?"Fish &amp; Chips &lt;tag&gt; &copy; 2026 &#8212; &#x2713;":"Fish & Chips <tag> “quoted” — © 2026", controls:function(c,ctx,r){ ctrlSelect(c,"Direction",[["enc","Encode"],["dec","Decode"]],"dir",ctx,r,dec?"dec":"enc"); ctrlSelect(c,"Reference style",[["named","Named where one exists (&copy;)"],["decimal","Decimal (&#169;)"],["hex","Hexadecimal (&#xA9;)"]],"mode",ctx,r,"named"); }, transform:function(txt,ctx){ if(ctx.options.dir==="dec"){ var ta=document.createElement("textarea"); ta.innerHTML=txt; return ta.value; } return txt.split("").map(function(ch){ var cp=ch.codePointAt(0); if(ctx.options.mode==="decimal") return (V_ENTITIES[ch]&&cp<128&&ch!==" ")? ch : (cp>126||ch==="&"||ch==="<"||ch===">"||ch==='"'||ch==="'")? "&#"+cp+";" : ch; if(ctx.options.mode==="hex") return (cp>126||ch==="&"||ch==="<"||ch===">"||ch==='"'||ch==="'")? "&#x"+cp.toString(16).toUpperCase()+";" : ch; if(V_ENTITIES[ch]) return V_ENTITIES[ch]; if(cp>126) return "&#"+cp+";"; return ch; }).join(""); }}); };

BUILDERS["html-decode"]=function(root){ textTool(root,{title:"Decode HTML entities", sample:"Fish &amp; Chips &lt;tag&gt; &copy; 2026 &#8212; &#x2713;", transform:function(txt){ var ta=document.createElement("textarea"); ta.innerHTML=txt; return ta.value; }}); };

BUILDERS["hex-encoder"]=function(root, preset){ var dec=preset && preset.mode==="decode"; textTool(root,{title:"Encode / decode hex", sample:dec?"48 65 6c 6c 6f 2c 20 57 6f 72 6c 64 21":"Hello, World!", controls:function(c,ctx,r){ ctrlSelect(c,"Direction",[["enc","Encode"],["dec","Decode"]],"dir",ctx,r,dec?"dec":"enc"); ctrlSelect(c,"Separator",[[" ","Space"],["","None"],[",","Comma"],["0x","0x prefix per byte"]],"sep",ctx,r," "); ctrlCheck(c,"Uppercase A–F","upper",ctx,r,false); }, transform:function(txt,ctx){ if(ctx.options.dir==="dec"){ var db=vParseHex(txt); try{ return new TextDecoder("utf-8",{fatal:true}).decode(db); }catch(e){ return vText(db); } } var bytes=vBytes(txt); var parts=Array.prototype.map.call(bytes,function(b){ var x=b.toString(16); if(x.length<2) x="0"+x; return ctx.options.upper? x.toUpperCase():x; }); if(ctx.options.sep==="0x") return parts.map(function(x){ return "0x"+x; }).join(" "); return parts.join(ctx.options.sep); }}); };

BUILDERS["hex-decoder"]=function(root){ textTool(root,{title:"Decode hex to text", sample:"48 65 6c 6c 6f 2c 20 57 6f 72 6c 64 21", transform:function(txt){ var bytes=vParseHex(txt); try{ return new TextDecoder("utf-8",{fatal:true}).decode(bytes); }catch(e){ return vText(bytes); } }}); };

BUILDERS["binary-converter"]=function(root){ textTool(root,{title:"Binary converter", sample:"Hello", controls:function(c,ctx,r){ ctrlSelect(c,"Direction",[["t2b","Text → Binary"],["b2t","Binary → Text"],["n2b","Number → Binary"]],"mode",ctx,r,"t2b"); }, transform:function(txt,ctx){ if(ctx.options.mode==="b2t"){ var toks=txt.replace(/[^01]/g," ").split(/\s+/).filter(Boolean); var bytes=toks.map(function(t){ if(t.length>8) throw new Error("Group “"+t.slice(0,20)+"…” is longer than 8 bits."); return parseInt(t.padStart(8,"0"),2); }); return vText(new Uint8Array(bytes)); } if(ctx.options.mode==="n2b"){ var n; try{ n=BigInt(txt.trim()); }catch(e){ throw new Error("Enter a whole number, e.g. 1234."); } var bin=n.toString(2); var bytes=[]; var bits=bin.length%8? bin.padStart(bin.length+(8-bin.length%8),"0"):bin; for(var i=0;i<bits.length;i+=8) bytes.push(bits.substr(i,8)); return bytes.join(" ")+"\n\n"+bin.length+" bits · decimal "+n.toString()+" · hex 0x"+n.toString(16).toUpperCase(); } return Array.prototype.map.call(vBytes(txt),function(b){ return b.toString(2).padStart(8,"0"); }).join(" "); }}); };

BUILDERS["ascii-converter"]=function(root){ textTool(root,{title:"ASCII converter", sample:"Hello!", controls:function(c,ctx,r){ ctrlSelect(c,"Direction",[["t2c","Text → Codes"],["c2t","Codes → Text"]],"mode",ctx,r,"t2c"); ctrlSelect(c,"Code format",[["dec","Decimal"],["hex","Hexadecimal"]],"fmt",ctx,r,"dec"); }, transform:function(txt,ctx){ if(ctx.options.mode==="c2t"){ var toks=txt.split(/[\s,]+/).filter(Boolean); var out=toks.map(function(t){ var n=/^0x/i.test(t)||ctx.options.fmt==="hex"&&/^[0-9a-fA-F]+$/.test(t)&&/[a-fA-F]/.test(t)? parseInt(t,16):parseInt(t,10); if(isNaN(n)) throw new Error("Couldn't parse code: "+t); return String.fromCharCode(n); }); return out.join(""); } return txt.split("").map(function(ch){ var cp=ch.codePointAt(0); return ctx.options.fmt==="hex"? "0x"+cp.toString(16).toUpperCase() : String(cp); }).join(" "); }}); };

BUILDERS["octal-converter"]=function(root){ textTool(root,{title:"Octal converter", sample:"Hello", controls:function(c,ctx,r){ ctrlSelect(c,"Direction",[["t2o","Text → Octal"],["o2t","Octal → Text"]],"mode",ctx,r,"t2o"); }, transform:function(txt,ctx){ if(ctx.options.mode==="o2t"){ var toks=txt.split(/[\s,]+/).filter(Boolean); return vText(new Uint8Array(toks.map(function(t){ var n=parseInt(t,8); if(isNaN(n)||n>255) throw new Error("Invalid octal byte: "+t); return n; }))); } return Array.prototype.map.call(vBytes(txt),function(b){ return b.toString(8).padStart(3,"0"); }).join(" "); }}); };

BUILDERS["unicode-converter"]=function(root){ textTool(root,{title:"Unicode escape converter", sample:"Café — “smart” ✓", controls:function(c,ctx,r){ ctrlSelect(c,"Mode",[["nonascii","Escape non-ASCII only"],["all","Escape everything"],["decode","Unescape \\uXXXX → text"]],"mode",ctx,r,"nonascii"); }, transform:function(txt,ctx){ if(ctx.options.mode==="decode"){ return txt.replace(/\\u\{([0-9a-fA-F]+)\}/g,function(m,h){ return String.fromCodePoint(parseInt(h,16)); }).replace(/\\u([0-9a-fA-F]{4})/g,function(m,h){ return String.fromCharCode(parseInt(h,16)); }); } var out=""; for(var i=0;i<txt.length;i++){ var code=txt.charCodeAt(i); if(ctx.options.mode==="all"||code>126){ out+="\\u"+code.toString(16).toUpperCase().padStart(4,"0"); } else out+=txt[i]; } return out; }}); };

BUILDERS["code-point-converter"]=function(root){ textTool(root,{title:"Code points", sample:"Aé✓", controls:function(c,ctx,r){ ctrlSelect(c,"Mode",[["list","Text → code point list"],["decode","Code points → text"]],"mode",ctx,r,"list"); }, transform:function(txt,ctx){ if(ctx.options.mode==="decode"){ var toks=txt.split(/[\s,]+/).filter(Boolean); return toks.map(function(t){ var n; if(/^u\+/i.test(t)) n=parseInt(t.slice(2),16); else if(/^0x/i.test(t)) n=parseInt(t,16); else if(/^&#x/i.test(t)) n=parseInt(t.replace(/&#x|;/gi,""),16); else if(/^&#/i.test(t)) n=parseInt(t.replace(/&#|;/g,""),10); else n=parseInt(t,10); if(isNaN(n)) throw new Error("Couldn't parse: "+t); return String.fromCodePoint(n); }).join(""); } var lines=[]; Array.from(txt).forEach(function(ch){ var cp=ch.codePointAt(0); lines.push(ch+"  ·  U+"+cp.toString(16).toUpperCase().padStart(4,"0")+"  ·  decimal "+cp+"  ·  HTML &#"+cp+";  ·  JS \\u"+cp.toString(16).padStart(4,"0")); }); return {text:lines.join("\n"), stats:kvStats([[Array.from(txt).length,"Characters"]])}; }}); };

BUILDERS["base32-encoder"]=function(root){ textTool(root,{title:"Base32 encode / decode", sample:"Hello, World!", controls:function(c,ctx,r){ ctrlSelect(c,"Direction",[["enc","Encode text → Base32"],["dec","Decode Base32 → text"]],"mode",ctx,r,"enc"); ctrlCheck(c,"Include = padding (encode)","pad",ctx,r,true); }, transform:function(txt,ctx){ if(ctx.options.mode==="dec") return vText(vB32Decode(txt)); return vB32Encode(vBytes(txt), ctx.options.pad); }}); };

BUILDERS["rot13"]=function(root){ textTool(root,{title:"ROT-N cipher", sample:"Hello, World! This is a secret.", controls:function(c,ctx,r){ ctrlNum(c,"Shift (13 = classic ROT13)","shift",ctx,r,13); }, transform:function(txt,ctx){ var sh=((ctx.options.shift%26)+26)%26; return txt.replace(/[a-zA-Z]/g,function(ch){ var base=ch<="Z"? 65:97; return String.fromCharCode((ch.charCodeAt(0)-base+sh)%26+base); }); }}); };

BUILDERS["morse-code"]=function(root){ textTool(root,{title:"Morse code translator", sample:"HELLO WORLD", controls:function(c,ctx,r){ ctrlSelect(c,"Mode",[["auto","Auto-detect"],["enc","Text → Morse"],["dec","Morse → Text"]],"mode",ctx,r,"auto"); }, transform:function(txt,ctx){ var mode=ctx.options.mode; if(mode==="auto") mode=/^[.\-/ ]+$/.test(txt.trim())&&/[.-]/.test(txt)? "dec":"enc"; if(mode==="dec"){ return txt.trim().split(/\s*\/\s*|\s{2,}/).map(function(word){ return word.split(/\s+/).filter(Boolean).map(function(code){ return V_MORSE_REV[code]||"�"; }).join(""); }).join(" "); } return txt.toUpperCase().split("").map(function(ch){ return V_MORSE[ch]!=null? V_MORSE[ch] : ch; }).join(" ").replace(/ \/ /g," / "); }}); };

BUILDERS["regex-escape"]=function(root){ textTool(root,{title:"Escape for regex", sample:"price is $19.99 (plus tax) [2026]", controls:function(c,ctx,r){ ctrlSelect(c,"Mode",[["esc","Escape — make text match literally"],["unesc","Unescape — remove regex backslashes"]],"mode",ctx,r,"esc"); }, transform:function(txt,ctx){ if(ctx.options.mode==="unesc") return txt.replace(/\\(.)/g,"$1"); return txt.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); }}); };

BUILDERS["number-base-converter"]=function(root){ textTool(root,{title:"Convert a number between bases", sample:"255", controls:function(c,ctx,r){ ctrlSelect(c,"Input base",[["10","Decimal (10)"],["2","Binary (2)"],["8","Octal (8)"],["16","Hexadecimal (16)"],["36","Base 36"]],"base",ctx,r,"10"); }, transform:function(txt,ctx){ var base=parseInt(ctx.options.base,10); var s=txt.trim().replace(/^0x/i,""); var n; try{ n=BigInt(base===10? s : "0"); if(base!==10){ n=0n; var digits="0123456789abcdefghijklmnopqrstuvwxyz"; for(var i=0;i<s.length;i++){ var d=digits.indexOf(s[i].toLowerCase()); if(d<0||d>=base) throw new Error("bad"); n=n*BigInt(base)+BigInt(d); } } }catch(e){ throw new Error("That isn't a valid base-"+base+" number."); } var lines=[]; for(var b=2;b<=36;b++){ lines.push("Base "+String(b).padStart(2)+":  "+n.toString(b).toUpperCase()); } var bin=n.toString(2); lines.push(""); lines.push("Binary grouped: "+(bin.padStart(Math.ceil(bin.length/8)*8,"0").match(/.{8}/g)||[]).join(" ")); return {text:lines.join("\n"), stats:kvStats([[n.toString(),"Decimal"],[bin.length,"Bits"]])}; }}); };

BUILDERS["nanoid-generator"]=function(root){ textTool(root,{title:"Generate Nano IDs", hideInput:true, manual:true, actionLabel:"Generate IDs", controls:function(c,ctx,r){ ctrlNum(c,"Length","len",ctx,r,21); ctrlNum(c,"How many","count",ctx,r,10); ctrlSelect(c,"Alphabet",[["url","URL-safe (A–Z a–z 0–9 _ -)"],["alnum","Letters + digits"],["hex","Hexadecimal"],["digits","Digits only"]],"alpha",ctx,r,"url"); }, transform:function(txt,ctx){ var alphas={url:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-",alnum:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",hex:"0123456789abcdef",digits:"0123456789"}; var a=alphas[ctx.options.alpha]; var len=Math.max(1,Math.min(512,ctx.options.len||21)), count=Math.max(1,Math.min(500,ctx.options.count||10)); var out=[]; for(var i=0;i<count;i++) out.push(vRandString(len,a)); return out.join("\n"); }}); };

BUILDERS["random-string"]=function(root){ textTool(root,{title:"Generate random strings", hideInput:true, manual:true, actionLabel:"Generate strings", controls:function(c,ctx,r){ ctrlNum(c,"Length","len",ctx,r,16); ctrlNum(c,"How many","count",ctx,r,10); ctrlCheck(c,"Lowercase a–z","lower",ctx,r,true); ctrlCheck(c,"Uppercase A–Z","upper",ctx,r,true); ctrlCheck(c,"Digits 0–9","digits",ctx,r,true); ctrlCheck(c,"Symbols !@#$…","symbols",ctx,r,false); ctrlCheck(c,"Exclude look-alikes (0 O 1 l I)","noambi",ctx,r,false); }, transform:function(txt,ctx){ var a=""; if(ctx.options.lower) a+="abcdefghijklmnopqrstuvwxyz"; if(ctx.options.upper) a+="ABCDEFGHIJKLMNOPQRSTUVWXYZ"; if(ctx.options.digits) a+="0123456789"; if(ctx.options.symbols) a+="!@#$%^&*()-_=+[]{}<>?"; if(ctx.options.noambi) a=a.replace(/[0O1lI]/g,""); if(!a) throw new Error("Pick at least one character set."); var len=Math.max(1,Math.min(512,ctx.options.len||16)), count=Math.max(1,Math.min(500,ctx.options.count||10)); var out=[]; for(var i=0;i<count;i++) out.push(vRandString(len,a)); return out.join("\n"); }}); };

BUILDERS["secret-generator"]=function(root, preset){ var fmt0=(preset && preset.format==="base64")?"b64":"hex"; textTool(root,{title:"Generate a secret / token", hideInput:true, manual:true, actionLabel:"Generate secrets", controls:function(c,ctx,r){ ctrlSelect(c,"Entropy",[["16","16 bytes (128-bit)"],["24","24 bytes (192-bit)"],["32","32 bytes (256-bit)"],["48","48 bytes (384-bit)"],["64","64 bytes (512-bit)"]],"bytes",ctx,r,"32"); ctrlSelect(c,"Format",[["hex","Hexadecimal"],["b64","Base64"],["b64url","Base64 URL-safe"]],"fmt",ctx,r,fmt0); ctrlSelect(c,"Hex separator",[["","None"],[" ","Space"],["-", "Hyphen -"],[":","Colon :"]],"hexsep",ctx,r,""); ctrlCheck(c,"Uppercase hex (A–F)","hexupper",ctx,r,false); ctrlCheck(c,"0x prefix (hex)","hex0x",ctx,r,false); ctrlCheck(c,"Unpadded Base64 (strip trailing =)","b64nopad",ctx,r,false); ctrlNum(c,"How many","count",ctx,r,5); }, transform:function(txt,ctx){ var n=parseInt(ctx.options.bytes,10), count=Math.max(1,Math.min(100,ctx.options.count||5)); var out=[]; for(var i=0;i<count;i++){ var b=new Uint8Array(n); crypto.getRandomValues(b); if(ctx.options.fmt==="hex"){ var h=vHex(b, ctx.options.hexsep||"", !!ctx.options.hexupper); if(ctx.options.hex0x) h="0x"+h; out.push(h); } else { var s=ctx.options.fmt==="b64url"? vB64UrlFromBytes(b) : vB64FromBytes(b); if(ctx.options.b64nopad) s=s.replace(/=+$/,""); out.push(s); } } return out.join("\n"); }}); };

BUILDERS["sql-formatter"]=function(root, preset){ var min=preset && preset.mode==="minify"; textTool(root,{title:"Format / minify SQL", sample:"select id, name, email from users where active = 1 and created_at > '2026-01-01' order by name limit 50", controls:function(c,ctx,r){ ctrlSelect(c,"Mode",[["format","Format"],["minify","Minify"]],"mode",ctx,r,min?"minify":"format"); ctrlCheck(c,"Indent SELECT list items","indent",ctx,r,true); }, transform:function(txt,ctx){ if(ctx.options.mode==="minify"){ var s=txt.replace(/\/\*[\s\S]*?\*\//g," ").replace(/--[^\n]*/g," ").replace(/\s+/g," ").replace(/\s*([(),;=<>])\s*/g,"$1").trim(); return {text:s, stats:kvStats([[txt.length,"Before"],[s.length,"After"],[txt.length? Math.round(100*(1-s.length/txt.length))+"%":"—","Saved"]])}; } var out=vFormatSql(txt); if(!ctx.options.indent) out=out.replace(/\n  /g,"\n"); return out; }}); };

BUILDERS["sql-minifier"]=function(root){ textTool(root,{title:"Minify SQL", sample:"SELECT id, name\nFROM users -- active users only\nWHERE active = 1\n  AND name LIKE 'A%';", transform:function(txt){ var s=txt.replace(/\/\*[\s\S]*?\*\//g," ").replace(/--[^\n]*/g," ").replace(/\s+/g," ").replace(/\s*([(),;=<>])\s*/g,"$1").trim(); return {text:s, stats:kvStats([[txt.length,"Before"],[s.length,"After"],[txt.length? Math.round(100*(1-s.length/txt.length))+"%":"—","Saved"]])}; }}); };

BUILDERS["yaml-formatter"]=function(root){ textTool(root,{title:"Format YAML", sample:"name: Ada\nskills: [math, code]\naddress: {city: London}\nactive: true", transform:function(txt){ var val=dParseYaml(txt); return dEmitYaml(val,0); }}); };

BUILDERS["xml-formatter"]=function(root){ textTool(root,{title:"Format XML", sample:'<?xml version="1.0"?><catalog><book id="1"><title>Emma</title><author>Austen</author></book><book id="2"><title>Dune</title><author>Herbert</author></book></catalog>', transform:function(txt){ var r=vParseXml(txt); if(r.err) throw new Error("XML parse error: "+r.err); var out=[]; if(/^\s*<\?xml/.test(txt)) out.push(txt.match(/^\s*(<\?xml[^?]*\?>)/)[1]); vXmlPretty(r.doc,0,out); return out.join("\n"); }}); };

BUILDERS["xml-validator"]=function(root){ textTool(root,{title:"Validate XML", sample:'<note><to>Ada</to><from>Bob</from><body>Meet at 9</body></note>', transform:function(txt){ var r=vParseXml(txt); if(r.err) return {text:"✗ Invalid XML\n\nParser error: "+r.err, msg:"The document is not well-formed.", msgKind:"err"}; var rootEl=r.doc.documentElement; var counts={}; (function walk(n,d){ if(n.nodeType===1){ counts[n.tagName]=(counts[n.tagName]||0)+1; for(var i=0;i<n.childNodes.length;i++) walk(n.childNodes[i],d+1); } })(r.doc,0); var lines=["✓ Well-formed XML","", "Root element: <"+rootEl.tagName+">", "Elements: "+Object.keys(counts).reduce(function(a,k){return a+counts[k];},0)+" ("+Object.keys(counts).length+" distinct tags)","", "Tag counts:"]; Object.keys(counts).sort().forEach(function(k){ lines.push("  <"+k+"> × "+counts[k]); }); return {text:lines.join("\n"), msg:"Well-formed — note this checks syntax, not a DTD/XSD schema.", msgKind:"ok"}; }}); };

BUILDERS["html-formatter"]=function(root, preset){ var min=preset && preset.mode==="minify"; textTool(root,{title:"Format / minify HTML", sample:'<div class="card"><h1>Hello</h1><p>Some <b>bold</b> text</p><ul><li>One</li><li>Two</li></ul></div>', controls:function(c,ctx,r){ ctrlSelect(c,"Mode",[["format","Format"],["minify","Minify"]],"mode",ctx,r,min?"minify":"format"); }, transform:function(txt,ctx){ if(ctx.options.mode==="minify"){ var keep=[]; var s=txt.replace(/<(pre|textarea|script|style)[\s\S]*?<\/\1>/gi,function(m){ keep.push(m); return "\u0003"+(keep.length-1)+"\u0004"; }); s=s.replace(/<!--[\s\S]*?-->/g,"").replace(/>\s+</g,"><").replace(/\s{2,}/g," ").trim(); s=s.replace(/\u0003(\d+)\u0004/g,function(m,i){ return keep[+i]; }); return {text:s, stats:kvStats([[txt.length,"Before"],[s.length,"After"],[txt.length? Math.round(100*(1-s.length/txt.length))+"%":"—","Saved"]])}; } return vFormatHtml(txt,2); }}); };

BUILDERS["html-minifier"]=function(root){ textTool(root,{title:"Minify HTML", sample:"<!-- header -->\n<div class=\"card\">\n  <h1>Hello</h1>\n  <pre>  keep   this  </pre>\n  <p>Some   text</p>\n</div>", transform:function(txt){ var keep=[]; var s=txt.replace(/<(pre|textarea|script|style)[\s\S]*?<\/\1>/gi,function(m){ keep.push(m); return "\u0003"+(keep.length-1)+"\u0004"; }); s=s.replace(/<!--[\s\S]*?-->/g,"").replace(/>\s+</g,"><").replace(/\s{2,}/g," ").trim(); s=s.replace(/\u0003(\d+)\u0004/g,function(m,i){ return keep[+i]; }); return {text:s, stats:kvStats([[txt.length,"Before"],[s.length,"After"],[txt.length? Math.round(100*(1-s.length/txt.length))+"%":"—","Saved"]])}; }}); };

BUILDERS["css-formatter"]=function(root, preset){ var min=preset && preset.mode==="minify"; textTool(root,{title:"Format / minify CSS", sample:".card{color:#333;margin:0 auto;padding:8px 16px}.card h1{font-size:24px}", controls:function(c,ctx,r){ ctrlSelect(c,"Mode",[["format","Format"],["minify","Minify"]],"mode",ctx,r,min?"minify":"format"); }, transform:function(txt,ctx){ if(ctx.options.mode==="minify"){ var s=txt.replace(/\/\*[\s\S]*?\*\//g,"").replace(/\s+/g," ").replace(/\s*([{}:;,>~+])\s*/g,"$1").replace(/;}/g,"}").trim(); return {text:s, stats:kvStats([[txt.length,"Before"],[s.length,"After"],[txt.length? Math.round(100*(1-s.length/txt.length))+"%":"—","Saved"]])}; } return vCssBlocks(txt).map(function(b){ return b.sel+" {\n"+b.body.map(function(d){ var p=d.split(":"); return "  "+p[0].trim()+": "+p.slice(1).join(":").trim()+";"; }).join("\n")+"\n}"; }).join("\n\n"); }}); };

BUILDERS["css-minifier"]=function(root){ textTool(root,{title:"Minify CSS", sample:"/* theme */\n.card {\n  color: #333;\n  margin: 0 auto;\n}", transform:function(txt){ var s=txt.replace(/\/\*[\s\S]*?\*\//g,"").replace(/\s+/g," ").replace(/\s*([{}:;,>~+])\s*/g,"$1").replace(/;}/g,"}").trim(); return {text:s, stats:kvStats([[txt.length,"Before"],[s.length,"After"],[txt.length? Math.round(100*(1-s.length/txt.length))+"%":"—","Saved"]])}; }}); };

BUILDERS["html-playground"]=function(root, preset){
  if(preset && preset.mode==="css"){ BUILDERS["css-playground"](root); var ta=root.querySelector("textarea"); if(ta) ta.focus(); return; }
  vPlayground(root,{title:"HTML playground", inputLabel:"HTML document (CSS & JS welcome)", live:true, height:340, sample:'<!DOCTYPE html>\n<html>\n<head><style>\n  body { font-family: system-ui; padding: 24px; }\n  .card { border: 2px solid #333; border-radius: 12px; padding: 16px; max-width: 320px; }\n  button { background: #111; color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; }\n</style></head>\n<body>\n  <div class="card">\n    <h1>Hello, playground</h1>\n    <p>Edit the code — the preview updates live.</p>\n    <button onclick="this.textContent=\'Clicked!\'">Click me</button>\n  </div>\n</body>\n</html>', doc:function(code){ return code; }}); };

BUILDERS["css-playground"]=function(root){ vPlayground(root,{title:"CSS playground — styles apply to the demo page", inputLabel:"Your CSS", live:true, height:340, sample:"body { background: #fdf6e3; }\nh1 { color: #b58900; letter-spacing: -0.5px; }\n.card { background: white; border-radius: 16px; box-shadow: 0 8px 24px rgba(0,0,0,.12); padding: 20px; }\nbutton { background: #268bd2; border-radius: 999px; }", doc:function(css){ return '<!DOCTYPE html><html><head><style>body{font-family:system-ui;padding:24px;margin:0}button{background:#111;color:#fff;border:0;padding:8px 14px}input{padding:6px}</style><style>'+css.replace(/<\/style/gi,"<\\/style")+'</style></head><body><h1>Demo heading</h1><p class="card">A demo card with a paragraph of text and a <a href="#">link</a>.</p><button>Button</button> <input placeholder="Input field"><ul><li>List item one</li><li>List item two</li></ul></body></html>'; }}); };

BUILDERS["javascript-playground"]=function(root){ vPlayground(root,{title:"JavaScript playground", inputLabel:"JavaScript — runs in a sandboxed frame", console:true, listen:true, height:60, sample:'console.log("Hello from the playground");\nconst nums = [1, 2, 3, 4, 5];\nconsole.log("Sum:", nums.reduce((a, b) => a + b, 0));\nconsole.log("Doubled:", nums.map(n => n * 2));', doc:function(code){ var harness='<script>(function(){function send(args){parent.postMessage({__pglog:args.map(function(a){try{return typeof a==="object"? JSON.stringify(a):String(a);}catch(e){return String(a);}}).join(" ")},"*");}["log","info","warn","error"].forEach(function(k){var orig=console[k];console[k]=function(){send([].slice.call(arguments));if(orig)orig.apply(console,arguments);};});window.onerror=function(m){send(["Error: "+m]);};})();<\/script>'; return '<!DOCTYPE html><html><body>'+harness+'<script>try{\n'+code.replace(/<\/script/gi,"<\\/script")+'\n}catch(e){console.error(e&&e.message?e.message:e);}<\/script></body></html>'; }}); };


/* ---------- Regex tools ---------- */
BUILDERS["regex-splitter"]=function(root){
  var p=panel("Split text with a regex");
  var pat=textInput("e.g. [,;\\s]+","[,;\\s]+"); var flags=textInput("flags","g");
  var input=area("Text to split…",true); input.value="apples, bananas; cherries  dates";
  p.appendChild(field("Pattern", pat)); p.appendChild(field("Flags", flags)); p.appendChild(field("Text", input));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Pieces — one per line")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function run(){ try{ var re=new RegExp(pat.value, flags.value.replace(/[^dgimsuy]/g,"")); var parts=input.value.split(re); out.textContent=parts.join("\n"); stats.hidden=false; stats.innerHTML=kvStats([[parts.length,"Pieces"],[parts.filter(function(x){return x!=="";}).length,"Non-empty"]]); hideMsg(m); }catch(e){ msg(m,"err","Regex error: "+e.message); } }
  var row=btnRow(); row.appendChild(btn("Copy pieces", false, function(){ if(out.textContent) copyText(out.textContent); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  [pat,flags,input].forEach(function(x){ x.addEventListener("input", run); }); run();
};

BUILDERS["regex-match-extractor"]=function(root){
  var p=panel("Extract regex matches");
  var pat=textInput("e.g. \\b\\d{4}\\b","\\b\\d{4}\\b"); var flags=textInput("flags","g");
  var grp=numInput(0);
  var input=area("Text to search…",true); input.value="Orders 1042 and 2210 shipped in 2026; ticket 9917 is pending.";
  p.appendChild(field("Pattern", pat)); p.appendChild(field("Flags", flags)); p.appendChild(field("Capture group (0 = whole match)", grp)); p.appendChild(field("Text", input));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Matches — one per line")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function run(){ try{ var f=flags.value; if(f.indexOf("g")<0) f+="g"; var re=new RegExp(pat.value, f.replace(/[^dgimsuy]/g,"")); var g=parseInt(grp.value,10)||0; var matches=[], mm; var guard=0; while((mm=re.exec(input.value))!==null && guard++<100000){ matches.push(mm[g]!=null? mm[g] : ""); if(mm.index===re.lastIndex) re.lastIndex++; } out.textContent=matches.join("\n"); stats.hidden=false; stats.innerHTML=kvStats([[matches.length,"Matches"]]); hideMsg(m); }catch(e){ msg(m,"err","Regex error: "+e.message); } }
  var row=btnRow(); row.appendChild(btn("Copy matches", false, function(){ if(out.textContent) copyText(out.textContent); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  [pat,flags,grp,input].forEach(function(x){ x.addEventListener("input", run); }); run();
};

BUILDERS["jwt-decoder"]=function(root){
  var p=panel("Decode a JWT");
  var input=area("Paste a JWT…"); input.value="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsImlhdCI6MTUxNjIzOTAyMn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
  p.appendChild(field("Token", input));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Decoded")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function run(){
    var parts=input.value.trim().split(".");
    if(parts.length!==3){ out.textContent=""; stats.hidden=true; if(input.value.trim()) msg(m,"err","A JWT has three parts separated by dots — this has "+parts.length+"."); else hideMsg(m); return; }
    try{
      var header=JSON.parse(vText(vBytesFromB64(parts[0],true))), payload=JSON.parse(vText(vBytesFromB64(parts[1],true)));
      var lines=["HEADER", JSON.stringify(header,null,2), "", "PAYLOAD", JSON.stringify(payload,null,2), "", "SIGNATURE", parts[2]];
      var now=Math.floor(Date.now()/1000), notes=[];
      if(payload.exp){ lines.push("", "Expires: "+new Date(payload.exp*1000).toUTCString()+" ("+(payload.exp<now? "EXPIRED":"still valid")+")"); notes.push(payload.exp<now); }
      if(payload.iat) lines.push("Issued at: "+new Date(payload.iat*1000).toUTCString());
      if(payload.nbf) lines.push("Not before: "+new Date(payload.nbf*1000).toUTCString());
      out.textContent=lines.join("\n");
      stats.hidden=false; stats.innerHTML=kvStats([[header.alg||"—","Algorithm"],[header.typ||"—","Type"],[payload.exp? (payload.exp<now? "Expired":"Valid"):"No exp claim","Expiry"]]);
      msg(m,"info","Decoding is not verification — anyone can read a JWT. Verify the signature server-side before trusting claims.");
    }catch(e){ out.textContent=""; msg(m,"err","Couldn't decode: "+e.message); }
  }
  var row=btnRow(); row.appendChild(btn("Copy decoded", false, function(){ if(out.textContent) copyText(out.textContent); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  input.addEventListener("input", run); run();
};

BUILDERS["jwt-generator"]=function(root){
  var p=panel("Create & sign a JWT (HS256)");
  var header=area("Header JSON"); header.value='{\n  "alg": "HS256",\n  "typ": "JWT"\n}';
  var payload=area("Payload JSON"); payload.value='{\n  "sub": "1234567890",\n  "name": "Ada Lovelace",\n  "admin": true\n}';
  var secret=textInput("Signing secret","your-256-bit-secret"); secret.type="text";
  var addExp=el("input"); addExp.type="checkbox"; addExp.checked=true;
  var expMin=numInput(60);
  p.appendChild(field("Header", header)); p.appendChild(field("Payload", payload)); p.appendChild(field("Secret", secret));
  var l=el("label","ck"); l.appendChild(addExp); l.appendChild(document.createTextNode(" Add iat and exp claims")); p.appendChild(l);
  p.appendChild(field("Expires in (minutes)", expMin));
  p.appendChild(el("h3","","Token")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function run(){
    try{
      var h=JSON.parse(header.value); h.alg="HS256"; h.typ=h.typ||"JWT";
      var pl=JSON.parse(payload.value);
      if(addExp.checked){ var now=Math.floor(Date.now()/1000); pl.iat=now; pl.exp=now+(parseInt(expMin.value,10)||60)*60; }
      var data=vB64UrlJson(h)+"."+vB64UrlJson(pl);
      var keyP=crypto.subtle.importKey("raw", vBytes(secret.value), {name:"HMAC", hash:"SHA-256"}, false, ["sign"]);
      keyP.then(function(key){ return crypto.subtle.sign("HMAC", key, vBytes(data)); }).then(function(sig){
        out.textContent=data+"."+vB64UrlFromBytes(new Uint8Array(sig)); hideMsg(m);
      }).catch(function(e){ msg(m,"err","Signing failed: "+e.message); });
    }catch(e){ out.textContent=""; msg(m,"err","JSON error: "+e.message); }
  }
  var row=btnRow(); row.appendChild(btn("Generate token", true, run)); row.appendChild(btn("Copy token", false, function(){ if(out.textContent) copyText(out.textContent); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  [header,payload,secret,expMin].forEach(function(x){ x.addEventListener("input", run); }); addExp.addEventListener("change", run); run();
};

BUILDERS["url-cleaner"]=function(root){ textTool(root,{title:"Strip tracking parameters", sample:"https://example.com/article?utm_source=newsletter&utm_medium=email&id=42&fbclid=AbC123&gclid=XyZ", transform:function(txt){ var r=vCleanUrl(txt.trim(), false); return {text:r.url, stats:kvStats([[r.removed.length,"Parameters removed"]]), msg:r.removed.length? "Removed: "+r.removed.join(", ") : "No known tracking parameters found — the URL is unchanged."}; }}); };

BUILDERS["utm-cleaner"]=function(root){ textTool(root,{title:"Remove utm_* parameters", sample:"https://shop.example.com/shoes?utm_campaign=spring_sale&color=red&utm_source=instagram", transform:function(txt){ var r=vCleanUrl(txt.trim(), true); return {text:r.url, stats:kvStats([[r.removed.length,"UTM parameters removed"]]), msg:r.removed.length? "Removed: "+r.removed.join(", ") : "No utm_* parameters found."}; }}); };

BUILDERS["url-parser"]=function(root){
  var p=panel("Parse a URL");
  var input=textInput("https://…","https://ada:secret@blog.example.com:8080/posts/2026/hello?tag=dev&tag=web&page=2#comments");
  p.appendChild(field("URL", input));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Components")); var out=outBox(); p.appendChild(out);
  p.appendChild(el("h3","","Query parameters")); var tblWrap=el("div","tbl-wrap"); var tbl=el("table","tbl"); tblWrap.appendChild(tbl); p.appendChild(tblWrap);
  var m=msgBox();
  function run(){
    var u; try{ u=new URL(input.value.trim()); }catch(e){ out.textContent=""; tbl.innerHTML=""; stats.hidden=true; msg(m,"err","That doesn't parse as a URL — include the scheme, e.g. https://"); return; }
    hideMsg(m);
    var rows=[["Full URL",u.href],["Protocol",u.protocol],["Host",u.host],["Hostname",u.hostname],["Port",u.port||"(default)"],["Path",u.pathname],["Decoded path",decodeURIComponent(u.pathname)],["Query",u.search||"—"],["Hash",u.hash||"—"],["Origin",u.origin],["Username",u.username||"—"],["Password",u.password? "•••••• (present)":"—"]];
    out.textContent=rows.map(function(r){ return r[0].padEnd(14)+r[1]; }).join("\n");
    var params=[]; u.searchParams.forEach(function(v,k){ params.push([k,v]); });
    tbl.innerHTML="<thead><tr><th>Key</th><th>Value (decoded)</th></tr></thead><tbody>"+(params.length? params.map(function(pr){ return "<tr><td class='mono'>"+esc(pr[0])+"</td><td class='mono'>"+esc(pr[1])+"</td></tr>"; }).join("") : "<tr><td colspan='2'>No query parameters.</td></tr>")+"</tbody>";
    stats.hidden=false; stats.innerHTML=kvStats([[params.length,"Query params"],[u.pathname.split("/").filter(Boolean).length,"Path segments"]]);
  }
  input.addEventListener("input", run); root.appendChild(p); p.appendChild(m); run();
};

BUILDERS["query-string-parser"]=function(root){ textTool(root,{title:"Parse a query string", sample:"?name=Ada+Lovelace&tag=dev&tag=web&empty=&flag", transform:function(txt){ var s=txt.trim(); var qi=s.indexOf("?"); if(qi>-1) s=s.slice(qi+1); var hi=s.indexOf("#"); if(hi>-1) s=s.slice(0,hi); var sp=new URLSearchParams(s); var obj={}, rows=[]; sp.forEach(function(v,k){ rows.push(k+" = "+v); if(obj[k]==null) obj[k]=v; else if(Array.isArray(obj[k])) obj[k].push(v); else obj[k]=[obj[k],v]; }); if(!rows.length) throw new Error("No parameters found."); return {text:rows.join("\n")+"\n\nAs JSON:\n"+JSON.stringify(obj,null,2), stats:kvStats([[rows.length,"Parameters"]])}; }}); };

BUILDERS["query-string-builder"]=function(root){ textTool(root,{title:"Build a query string — one key=value per line", sample:"name=Ada Lovelace\ntag=dev\ntag=web\npage=2", inputLabel:"Pairs (key=value, one per line)", transform:function(txt){ var sp=new URLSearchParams(); var n=0; txt.split("\n").forEach(function(line){ var i=line.indexOf("="); if(i<1) return; sp.append(line.slice(0,i).trim(), line.slice(i+1).trim()); n++; }); if(!n) throw new Error("Add at least one key=value line."); var qs=sp.toString(); return {text:"?"+qs+"\n\nWithout leading ?:\n"+qs, stats:kvStats([[n,"Parameters"],[qs.length,"Length"]])}; }}); };

BUILDERS["utm-builder"]=function(root){
  var p=panel("Build a campaign URL");
  var base=textInput("https://…","https://example.com/spring-sale");
  var fieldsIn={};
  p.appendChild(field("Landing page URL", base));
  [["source","utm_source — e.g. google, newsletter","google"],["medium","utm_medium — e.g. cpc, email, social","cpc"],["campaign","utm_campaign — e.g. spring_sale","spring_sale"],["term","utm_term — paid keywords (optional)",""],["content","utm_content — variant (optional)",""]].forEach(function(f){
    var inp=textInput(f[1].split(" — ")[1]||"", f[2]); fieldsIn[f[0]]=inp; p.appendChild(field(f[1], inp));
  });
  p.appendChild(el("h3","","Campaign URL")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function run(){ try{ var u=new URL(base.value.trim()); [["source","utm_source"],["medium","utm_medium"],["campaign","utm_campaign"],["term","utm_term"],["content","utm_content"]].forEach(function(f){ var v=fieldsIn[f[0]].value.trim(); if(v) u.searchParams.set(f[1], v); else u.searchParams.delete(f[1]); }); out.textContent=u.toString(); hideMsg(m); }catch(e){ out.textContent=""; msg(m,"err","Base URL needs a scheme, e.g. https://example.com/page"); } }
  var row=btnRow(); row.appendChild(btn("Copy URL", false, function(){ if(out.textContent) copyText(out.textContent); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  [base].concat(Object.keys(fieldsIn).map(function(k){return fieldsIn[k];})).forEach(function(x){ x.addEventListener("input", run); }); run();
};

BUILDERS["github-url-parser"]=function(root){ textTool(root,{title:"Parse a GitHub URL", sample:"https://github.com/vercel/next.js/blob/main/packages/next/src/build/index.ts", transform:function(txt){ var u; try{ u=new URL(txt.trim()); }catch(e){ throw new Error("Not a valid URL."); } if(u.hostname!=="github.com"&&u.hostname!=="www.github.com") throw new Error("That host isn't github.com."); var seg=u.pathname.split("/").filter(Boolean); if(seg.length<2) throw new Error("Expected github.com/<owner>/<repo>/…"); var lines=["Owner:        "+seg[0], "Repository:   "+seg[1].replace(/\.git$/,"")]; var kind=seg[2]||"(repo home)"; var kindNames={blob:"File view",tree:"Directory / branch view",issues:"Issues",pull:"Pull requests",releases:"Releases",commit:"Commit",actions:"Actions",wiki:"Wiki",settings:"Settings"}; lines.push("Page type:    "+(kindNames[kind]||kind)); if(seg[3]&&(kind==="blob"||kind==="tree")){ lines.push("Branch / ref: "+seg[3]); lines.push("Path:         "+seg.slice(4).map(decodeURIComponent).join("/")||"(root)"); } if(kind==="issues"&&seg[3]) lines.push("Issue #:      "+seg[3]); if(kind==="pull"&&seg[3]) lines.push("PR #:         "+seg[3]); if(kind==="commit"&&seg[3]) lines.push("Commit SHA:   "+seg[3]); lines.push("", "Clone (HTTPS): https://github.com/"+seg[0]+"/"+seg[1].replace(/\.git$/,"")+".git", "Clone (SSH):   git@github.com:"+seg[0]+"/"+seg[1].replace(/\.git$/,"")+".git"); return lines.join("\n"); }}); };

/* ---------- Hashing & files ---------- */
BUILDERS["hash-generator"]=function(root){
  var p=panel("Hash any text");
  var input=area("Type or paste text…",true); input.value="Hello, World!";
  var upper=el("input"); upper.type="checkbox";
  p.appendChild(field("Text", input));
  var l=el("label","ck"); l.appendChild(upper); l.appendChild(document.createTextNode(" Uppercase hex")); p.appendChild(l);
  p.appendChild(el("h3","","Hashes")); var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m);
  function run(){
    var bytes=vBytes(input.value);
    var md5=vMd5(bytes);
    out.textContent="MD5:      "+md5+"\nSHA-1:    computing…\nSHA-256:  computing…\nSHA-384:  computing…\nSHA-512:  computing…";
    Promise.all([vSha("SHA-1",bytes), vSha("SHA-256",bytes), vSha("SHA-384",bytes), vSha("SHA-512",bytes)]).then(function(h){
      var lines=["MD5:      "+md5,"SHA-1:    "+h[0],"SHA-256:  "+h[1],"SHA-384:  "+h[2],"SHA-512:  "+h[3]];
      out.textContent=upper.checked? lines.join("\n").replace(/[0-9a-f]{16,}/g,function(x){ return x.toUpperCase(); }) : lines.join("\n");
    }).catch(function(e){ msg(m,"err","Hashing failed: "+e.message); });
  }
  var row=btnRow(); row.appendChild(btn("Copy all", false, function(){ if(out.textContent) copyText(out.textContent); })); p.appendChild(row); root.appendChild(p);
  input.addEventListener("input", run); upper.addEventListener("change", run); run();
};

BUILDERS["file-hash"]=function(root){
  vFileHashTool(root,{title:"Hash a file", outLabel:"Checksums", onFile:function(f, bytes, refs){
    refs.stats.hidden=false; refs.stats.innerHTML=kvStats([[f.name,"File"],[fmtBytes(f.size),"Size"],[f.type||"—","Type"]]);
    refs.out.textContent="MD5:      "+vMd5(bytes)+"\nSHA-1:    computing…\nSHA-256:  computing…\nSHA-512:  computing…";
    Promise.all([vSha("SHA-1",bytes), vSha("SHA-256",bytes), vSha("SHA-512",bytes)]).then(function(h){
      refs.out.textContent="MD5:      "+vMd5(bytes)+"\nSHA-1:    "+h[0]+"\nSHA-256:  "+h[1]+"\nSHA-512:  "+h[2];
      msg(refs.m,"ok","Hashed "+fmtBytes(f.size)+" locally.");
    });
  }});
};

BUILDERS["hex-viewer"]=function(root){
  vFileHashTool(root,{title:"Hex dump of a file", outLabel:"Hex dump", onFile:function(f, bytes, refs){
    var CAP=256*1024, view=bytes.subarray(0, CAP), perLine=16, lines=[];
    for(var off=0;off<view.length;off+=perLine){
      var slice=view.subarray(off, off+perLine), hex="", asc="";
      for(var i=0;i<perLine;i++){ if(i<slice.length){ hex+=slice[i].toString(16).padStart(2,"0")+" "; asc+=(slice[i]>=32&&slice[i]<127)? String.fromCharCode(slice[i]):"."; } else hex+="   "; }
      lines.push(off.toString(16).padStart(8,"0")+"  "+hex+" |"+asc+"|");
    }
    refs.stats.hidden=false; refs.stats.innerHTML=kvStats([[f.name,"File"],[fmtBytes(f.size),"Size"],[view.length,"Bytes shown"]]);
    refs.out.textContent=lines.join("\n");
    if(bytes.length>CAP) msg(refs.m,"info","Showing the first "+fmtBytes(CAP)+" of "+fmtBytes(bytes.length)+" — the full dump would be very large.");
    else msg(refs.m,"ok","Dumped "+bytes.length+" bytes.");
  }});
};

BUILDERS["unix-timestamp"]=function(root){
  var p=panel("Unix timestamp — live");
  var stats=el("div","kv"); p.appendChild(stats);
  var input=textInput("e.g. 1796460494 or 1796460494141","1796460494");
  var unitSel=select([["auto","Auto-detect"],["s","Seconds"],["ms","Milliseconds"]],"auto");
  p.appendChild(field("Timestamp to convert", input)); p.appendChild(field("Unit", unitSel));
  p.appendChild(el("h3","","Converted")); var out=outBox(); p.appendChild(out);
  var dt=document.createElement("input"); dt.type="datetime-local"; dt.className="ti";
  p.appendChild(field("…or pick a date & time", dt));
  p.appendChild(el("h3","","As timestamps")); var out2=outBox(); p.appendChild(out2);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function rel(d){ var diff=(Date.now()-d.getTime())/1000; var abs=Math.abs(diff); var units=[[31536000,"year"],[2592000,"month"],[604800,"week"],[86400,"day"],[3600,"hour"],[60,"minute"],[1,"second"]]; for(var i=0;i<units.length;i++){ if(abs>=units[i][0]){ var n=Math.floor(abs/units[i][0]); return n+" "+units[i][1]+(n===1?"":"s")+(diff>=0?" ago":" from now"); } } return "just now"; }
  function convert(){
    var raw=input.value.trim(); if(!raw){ out.textContent=""; return; }
    var n=Number(raw); if(isNaN(n)){ msg(m,"err","Enter a number."); return; }
    var unit=unitSel.value; if(unit==="auto") unit=Math.abs(n)>=1e12? "ms":"s";
    var ms=unit==="ms"? n : n*1000; var d=new Date(ms);
    if(isNaN(d.getTime())){ msg(m,"err","That timestamp is out of range."); return; }
    hideMsg(m);
    out.textContent=["ISO 8601:   "+d.toISOString(),"UTC:        "+d.toUTCString(),"Local:      "+d.toLocaleString(),"Date only:  "+d.toISOString().slice(0,10),"Relative:   "+rel(d),"","In seconds: "+Math.floor(ms/1000),"In millis:  "+Math.floor(ms)].join("\n");
  }
  function fromDate(){ if(!dt.value){ out2.textContent=""; return; } var d=new Date(dt.value); out2.textContent="Seconds:      "+Math.floor(d.getTime()/1000)+"\nMilliseconds: "+d.getTime()+"\nISO 8601:     "+d.toISOString(); }
  function tick(){
    if(!document.body.contains(p)){ clearInterval(timer); return; }
    var now=new Date();
    stats.innerHTML=kvStats([[Math.floor(now.getTime()/1000),"Now — seconds"],[now.getTime(),"Now — milliseconds"],[now.toISOString(),"Now — ISO 8601"]]);
  }
  var timer=setInterval(tick, 250); tick();
  input.addEventListener("input", convert); unitSel.addEventListener("change", convert); dt.addEventListener("input", fromDate); convert();
};

BUILDERS["http-status"]=function(root){ vRefTool(root,{title:"HTTP status codes", searchPh:"Try 404, redirect, rate limit…", items:V_HTTP_STATUS.map(function(r){ return [r[0]+" "+r[1], r[3], r[2], "", r[0]]; })}); };

BUILDERS["http-headers-reference"]=function(root){ vRefTool(root,{title:"HTTP headers reference", searchPh:"Try cache, cors, cookie…", items:V_HTTP_HEADERS.map(function(r){ return [r[0], r[2], r[1]]; })}); };

BUILDERS["git-commands"]=function(root){ vRefTool(root,{title:"Git commands cheat sheet", searchPh:"Try undo, branch, stash…", items:V_GIT}); };

BUILDERS["mime-lookup"]=function(root){ vRefTool(root,{title:"MIME types by extension", searchPh:"Try png, application/pdf, video…", items:V_MIME.map(function(r){ return ["."+r[0], r[1], "", r[1], r[1]]; })}); };

BUILDERS["regex-library"]=function(root){ vRefTool(root,{title:"Regex pattern library", searchPh:"Try email, date, password…", items:V_REGEX_LIB.map(function(r){ return [r[0], r[2]+"  Pattern: "+r[1], "", r[1], r[1]]; })}); };

BUILDERS["gitignore-generator"]=function(root){
  var p=panel("Build a .gitignore");
  var checks={};
  var wrap=el("div");
  Object.keys(V_GITIGNORE_TEMPLATES).forEach(function(name){
    var cb=el("input"); cb.type="checkbox"; checks[name]=cb;
    var l=el("label","ck"); l.appendChild(cb); l.appendChild(document.createTextNode(" "+name)); wrap.appendChild(l);
    cb.addEventListener("change", run);
  });
  p.appendChild(wrap);
  var custom=area("One pattern per line…"); custom.placeholder="Extra patterns — e.g. *.log, /tmp/";
  p.appendChild(field("Custom patterns", custom));
  p.appendChild(el("h3","",".gitignore")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function run(){
    var parts=[];
    Object.keys(checks).forEach(function(name){ if(checks[name].checked) parts.push("# "+name+"\n"+V_GITIGNORE_TEMPLATES[name].join("\n")); });
    if(custom.value.trim()) parts.push("# Custom\n"+custom.value.trim());
    out.textContent=parts.length? parts.join("\n\n")+"\n" : "Tick at least one template above.";
  }
  var row=btnRow();
  row.appendChild(btn("Copy", false, function(){ if(out.textContent) copyText(out.textContent); }));
  row.appendChild(btn("Download .gitignore", false, function(){ if(out.textContent) downloadText(out.textContent, ".gitignore"); }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  checks["Node"].checked=true; custom.addEventListener("input", run); run();
};

BUILDERS["conventional-commit"]=function(root){
  var p=panel("Build a Conventional Commit");
  var typeSel=select([["feat","feat — a new feature"],["fix","fix — a bug fix"],["docs","docs — documentation only"],["style","style — formatting, no code change"],["refactor","refactor — neither fix nor feature"],["perf","perf — performance improvement"],["test","test — adding or fixing tests"],["build","build — build system or dependencies"],["ci","ci — CI configuration"],["chore","chore — other maintenance"],["revert","revert — reverts a previous commit"]],"feat");
  var scope=textInput("e.g. auth, api (optional)","");
  var breaking=el("input"); breaking.type="checkbox";
  var desc=textInput("Short summary in imperative mood","add password reset flow");
  var body=area("Longer explanation (optional)…");
  p.appendChild(field("Type", typeSel)); p.appendChild(field("Scope", scope));
  var l=el("label","ck"); l.appendChild(breaking); l.appendChild(document.createTextNode(" Breaking change (!)")); p.appendChild(l);
  p.appendChild(field("Description", desc)); p.appendChild(field("Body", body));
  p.appendChild(el("h3","","Commit message")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function run(){
    var d=desc.value.trim();
    if(!d){ out.textContent=""; msg(m,"err","Add a description — e.g. “add password reset flow”."); return; }
    hideMsg(m);
    var head=typeSel.value+(scope.value.trim()? "("+scope.value.trim()+")":"")+(breaking.checked?"!":"")+": "+d;
    out.textContent=head+(body.value.trim()? "\n\n"+body.value.trim():"")+(breaking.checked? "\n\nBREAKING CHANGE: described in the body / ticket":"");
  }
  var row=btnRow(); row.appendChild(btn("Copy message", false, function(){ if(out.textContent) copyText(out.textContent); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  [typeSel,scope,desc,body].forEach(function(x){ x.addEventListener("input", run); x.addEventListener("change", run); }); breaking.addEventListener("change", run); run();
};

BUILDERS["git-branch-name"]=function(root){ textTool(root,{title:"Branch name from a task", sample:"Fix login redirect loop on Safari", controls:function(c,ctx,r){ ctrlSelect(c,"Prefix",[["feature","feature/"],["fix","fix/"],["hotfix","hotfix/"],["chore","chore/"],["docs","docs/"],["refactor","refactor/"],["test","test/"],["release","release/"],["","No prefix"]],"prefix",ctx,r,"feature"); ctrlText(c,"Ticket / issue (optional)","ticket",ctx,r,"","e.g. PROJ-123"); }, transform:function(txt,ctx){ var slug=slugify(txt); if(!slug) throw new Error("Add a task description first."); if(slug.length>50) slug=slug.slice(0,50).replace(/-[^-]*$/,""); var name=(ctx.options.prefix||"")+slug; if(ctx.options.ticket) name=(ctx.options.prefix||"")+ctx.options.ticket.toLowerCase()+"-"+slug; return {text:name, stats:kvStats([[name.length,"Characters"]])}; }}); };

BUILDERS["ascii-table"]=function(root){ textTool(root,{title:"Generate a table", sample:"Name,Role,City\nAda Lovelace,Engineer,London\nAlan Turing,Mathematician,London\nGrace Hopper,Admiral,New York", controls:function(c,ctx,r){ ctrlSelect(c,"Style",[["mysql","ASCII (MySQL style)"],["md","Markdown"],["plain","Plain aligned"]],"style",ctx,r,"mysql"); ctrlCheck(c,"First row is a header","header",ctx,r,true); }, transform:function(txt,ctx){ var delim=txt.indexOf("\t")>-1? "\t" : txt.indexOf("|")>-1? "|" : ","; var rows=txt.split("\n").filter(function(l){ return l.trim(); }).map(function(l){ return l.split(delim).map(function(c){ return c.trim(); }); }); if(!rows.length) throw new Error("Add some rows first."); var cols=Math.max.apply(null, rows.map(function(r){ return r.length; })); rows.forEach(function(r){ while(r.length<cols) r.push(""); }); var w=[]; for(var c2=0;c2<cols;c2++) w.push(Math.max.apply(null, rows.map(function(r){ return r[c2].length; }))); function line(r, fill){ return r.map(function(cell,i){ return " "+cell.padEnd(w[i])+" "; }).join("|"); } var out=[]; if(ctx.options.style==="md"){ out.push("|"+rows[0].map(function(cell,i){ return " "+cell.padEnd(w[i])+" "; }).join("|")+"|"); out.push("|"+w.map(function(x){ return "-".repeat(x+2); }).join("|")+"|"); rows.slice(ctx.options.header?1:0).forEach(function(r){ out.push("|"+r.map(function(cell,i){ return " "+cell.padEnd(w[i])+" "; }).join("|")+"|"); }); if(!ctx.options.header) out.splice(1,1); }
    else if(ctx.options.style==="plain"){ rows.forEach(function(r,i){ out.push(r.map(function(cell,j){ return cell.padEnd(w[j]); }).join("  ").replace(/\s+$/,"")); if(ctx.options.header&&i===0) out.push(w.map(function(x){ return "-".repeat(x); }).join("  ")); }); }
    else { var border="+"+w.map(function(x){ return "-".repeat(x+2); }).join("+")+"+"; out.push(border); rows.forEach(function(r,i){ out.push("|"+line(r)+"|"); if(ctx.options.header&&i===0) out.push(border); }); out.push(border); }
    return out.join("\n"); }}); };

BUILDERS["semver-parser"]=function(root){ textTool(root,{title:"Parse a semantic version", sample:"v2.11.4-beta.2+build.517", transform:function(txt){ var v=vParseSemver(txt); if(!v) return {text:"✗ Not a valid semantic version.\n\nSemver is MAJOR.MINOR.PATCH with optional -prerelease and +build,\ne.g. 1.4.2, 2.0.0-rc.1, 3.1.0+20261205.", msg:"Invalid semver.", msgKind:"err"}; return ["✓ Valid semantic version","", "Major:       "+v.major+"  (breaking changes)","Minor:       "+v.minor+"  (backwards-compatible features)","Patch:       "+v.patch+"  (backwards-compatible fixes)","Prerelease:  "+(v.pre||"—"),"Build:       "+(v.build||"—"),"","Normalised:  "+vFmtSemver(v)].join("\n"); }}); };

BUILDERS["semver-calculator"]=function(root){
  var p=panel("Bump a semantic version");
  var ver=textInput("e.g. 1.4.2","1.4.2");
  var preLabel=textInput("e.g. rc (optional)","");
  p.appendChild(field("Current version", ver)); p.appendChild(field("Prerelease label for pre* bumps", preLabel));
  p.appendChild(el("h3","","Every bump")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function run(){
    var v=vParseSemver(ver.value); if(!v){ out.textContent=""; msg(m,"err","Enter a valid version like 1.4.2 first."); return; } hideMsg(m);
    var lbl=preLabel.value.trim();
    function bump(kind){
      var r={major:v.major, minor:v.minor, patch:v.patch, pre:"", build:""};
      if(kind==="major"){ r.major++; r.minor=0; r.patch=0; }
      if(kind==="minor"){ r.minor++; r.patch=0; }
      if(kind==="patch"){ if(v.pre){ r.pre=""; return vFmtSemver(r); } r.patch++; }
      if(kind==="premajor"){ r.major++; r.minor=0; r.patch=0; r.pre=(lbl||"alpha")+".0"; }
      if(kind==="preminor"){ r.minor++; r.patch=0; r.pre=(lbl||"alpha")+".0"; }
      if(kind==="prepatch"){ r.patch++; r.pre=(lbl||"alpha")+".0"; }
      if(kind==="prerelease"){ if(!v.pre){ r.patch++; r.pre=(lbl||"alpha")+".0"; } else { var parts=v.pre.split("."); var last=parts[parts.length-1]; if(/^\d+$/.test(last)) parts[parts.length-1]=String(+last+1); else parts.push("1"); if(lbl&&parts[0]!==lbl) parts=[lbl,"0"]; r.pre=parts.join("."); r.major=v.major; r.minor=v.minor; r.patch=v.patch; } }
      return vFmtSemver(r);
    }
    out.textContent=["major      → "+bump("major")+"   (breaking change)","minor      → "+bump("minor")+"   (new feature, backwards-compatible)","patch      → "+bump("patch")+"   (bug fix)","premajor   → "+bump("premajor"),"preminor   → "+bump("preminor"),"prepatch   → "+bump("prepatch"),"prerelease → "+bump("prerelease")].join("\n");
  }
  var row=btnRow(); row.appendChild(btn("Copy results", false, function(){ if(out.textContent) copyText(out.textContent); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  [ver,preLabel].forEach(function(x){ x.addEventListener("input", run); }); run();
};

BUILDERS["cron-helper"]=function(root){
  var p=panel("Cron expressions, explained");
  var presets=[["Every minute","* * * * *"],["Every 15 minutes","*/15 * * * *"],["Hourly, on the hour","0 * * * *"],["Daily at 09:30","30 9 * * *"],["Weekdays at 08:00","0 8 * * 1-5"],["Weekly, Sunday midnight","0 0 * * 0"],["Monthly, 1st at midnight","0 0 1 * *"],["Yearly, Jan 1st","0 0 1 1 *"]];
  var chips=el("div","btn-row");
  var expr=textInput("e.g. */15 9-17 * * 1-5","30 9 * * 1-5");
  presets.forEach(function(pr){ chips.appendChild(btn(pr[0], false, function(){ expr.value=pr[1]; run(); })); });
  p.appendChild(chips);
  p.appendChild(field("Expression", expr));
  p.appendChild(el("h3","","What it means")); var out=outBox(); p.appendChild(out);
  p.appendChild(el("h3","","Next runs")); var next=outBox(); p.appendChild(next);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function run(){
    try{
      var c=vCronParse(expr.value); hideMsg(m);
      var f=c.raw;
      out.textContent=["Minutes:      "+vCronDescribeField(f[0],"minute"),"Hours:        "+vCronDescribeField(f[1],"hour"),"Day of month: "+vCronDescribeField(f[2],"day"),"Months:       "+vCronDescribeField(f[3],"month"),"Days of week: "+vCronDescribeField(f[4],"weekday")+"  (0/7 = Sunday)","","In plain English: runs at "+f[1].replace(/\*/g,"every hour")+":"+f[0].replace(/\*/g,"every minute")+" — see the fields above for the full rule."].join("\n");
      var runs=[], d=new Date(); d.setSeconds(0,0); d.setMinutes(d.getMinutes()+1);
      var guard=0;
      while(runs.length<5&&guard++<600000){ if(vCronMatches(c,d)) runs.push(new Date(d)); d.setMinutes(d.getMinutes()+1); }
      next.textContent=runs.length? runs.map(function(r,i){ return (i+1)+". "+r.toLocaleString()+"  ("+r.toUTCString()+")"; }).join("\n") : "No run found in the next ~400 days — check the expression (e.g. Feb 30 never happens).";
    }catch(e){ out.textContent=""; next.textContent=""; msg(m,"err",e.message); }
  }
  expr.addEventListener("input", run); run();
};


/* ---------- SQL & mock generators ---------- */
BUILDERS["sql-in-clause"]=function(root){ textTool(root,{title:"Build an IN (...) clause", sample:"apple\nbanana\ncherry", controls:function(c,ctx,r){ ctrlSelect(c,"Value type",[["str","Strings — quote & escape"],["num","Numbers — no quotes"]],"type",ctx,r,"str"); ctrlNum(c,"Values per line (0 = one line)","perLine",ctx,r,0); }, transform:function(txt,ctx){ var vals=txt.split(/[\n,]+/).map(function(x){ return x.trim(); }).filter(Boolean); if(!vals.length) throw new Error("Add some values first."); var fmt=vals.map(function(v){ if(ctx.options.type==="num"){ if(isNaN(Number(v))) throw new Error("“"+v+"” isn't a number — switch to Strings."); return v; } return "'"+v.replace(/'/g,"''")+"'"; }); var per=ctx.options.perLine||fmt.length; var lines=[]; for(var i=0;i<fmt.length;i+=per) lines.push(fmt.slice(i,i+per).join(", ")); return {text:"IN (\n  "+lines.join(",\n  ")+"\n)", stats:kvStats([[vals.length,"Values"]])}; }}); };

BUILDERS["sql-insert-generator"]=function(root){
  var p=panel("Generate INSERT statements");
  var table=textInput("e.g. users","users");
  var input=area("CSV data — first row = column names…"); input.value="id,name,email\n1,Ada Lovelace,ada@example.com\n2,Alan Turing,alan@example.com\n3,Grace Hopper,grace@example.com";
  var batch=numInput(1);
  p.appendChild(field("Table name", table)); p.appendChild(field("Data (CSV)", input)); p.appendChild(field("Rows per INSERT", batch));
  p.appendChild(el("h3","","SQL")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function sqlVal(v){ if(v===""||v==null) return "NULL"; if(/^-?\d+(\.\d+)?$/.test(v.trim())) return v.trim(); if(/^(true|false)$/i.test(v.trim())) return v.trim().toUpperCase(); return "'"+String(v).replace(/'/g,"''")+"'"; }
  function run(){
    try{
      var rows=parseCSV(input.value, ",");
      if(rows.length<2) throw new Error("Need a header row plus at least one data row.");
      var cols=rows[0], data=rows.slice(1).filter(function(r){ return r.length&&r.some(function(c){ return c!==""; }); });
      var per=Math.max(1, parseInt(batch.value,10)||1), stmts=[];
      for(var i=0;i<data.length;i+=per){
        var chunk=data.slice(i,i+per);
        stmts.push("INSERT INTO "+(table.value.trim()||"table")+" ("+cols.join(", ")+") VALUES\n"+chunk.map(function(r){ return "  ("+cols.map(function(c,j){ return sqlVal(r[j]); }).join(", ")+")"; }).join(",\n")+";");
      }
      out.textContent=stmts.join("\n\n"); hideMsg(m);
    }catch(e){ out.textContent=""; msg(m,"err",e.message); }
  }
  var row=btnRow(); row.appendChild(btn("Copy SQL", false, function(){ if(out.textContent) copyText(out.textContent); })); row.appendChild(btn("Download .sql", false, function(){ if(out.textContent) downloadText(out.textContent,"inserts.sql"); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  [table,input,batch].forEach(function(x){ x.addEventListener("input", run); }); run();
};

BUILDERS["mock-json"]=function(root){
  var p=panel("Generate mock JSON");
  var spec=area("One field per line: name:type…"); spec.value="id: int:1:1000\nname: name\nemail: email\ncompany: company\ncity: city\nscore: float:0:100\nactive: bool\njoined: date";
  var count=numInput(5);
  p.appendChild(field("Fields — types: name, first, last, email, company, city, word, sentence, int:min:max, float:min:max, bool, date, uuid, phone, url, color", spec));
  p.appendChild(field("Rows", count));
  p.appendChild(el("h3","","JSON")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function run(){
    var fields=spec.value.split("\n").map(function(l){ var i=l.indexOf(":"); if(i<1) return null; return {name:l.slice(0,i).trim(), type:l.slice(i+1).trim()}; }).filter(Boolean);
    if(!fields.length){ out.textContent=""; msg(m,"err","Add at least one field like  name: name"); return; }
    hideMsg(m);
    var n=Math.max(1, Math.min(500, parseInt(count.value,10)||5)), rows=[];
    for(var i=0;i<n;i++){ var o={}; fields.forEach(function(f){ o[f.name]=vMockVal(f.type); }); rows.push(o); }
    out.textContent=JSON.stringify(rows,null,2);
  }
  var row=btnRow(); row.appendChild(btn("Regenerate", true, run)); row.appendChild(btn("Copy JSON", false, function(){ if(out.textContent) copyText(out.textContent); })); row.appendChild(btn("Download .json", false, function(){ if(out.textContent) downloadText(out.textContent,"mock.json","application/json"); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  spec.addEventListener("input", run); count.addEventListener("input", run); run();
};

BUILDERS["curl-generator"]=function(root){ vReqPanel(root,"Build a cURL command", vGenCurl, V_REQ_SAMPLE); };

BUILDERS["fetch-generator"]=function(root){ vReqPanel(root,"Build a fetch() call", vGenFetch, V_REQ_SAMPLE); };

BUILDERS["axios-generator"]=function(root){ vReqPanel(root,"Build an Axios request", vGenAxios, V_REQ_SAMPLE); };

BUILDERS["httpie-generator"]=function(root){ vReqPanel(root,"Build an HTTPie command", vGenHttpie, V_REQ_SAMPLE); };

BUILDERS["http-request-generator"]=function(root, preset){
  var fmt0="curl";
  if(preset && preset.format==="fetch") fmt0="fetch";
  else if(preset && preset.format==="axios") fmt0="axios";
  else if(preset && preset.format==="httpie") fmt0="httpie";
  var reverse0=preset && preset.format==="reverse";
  var tabs=btnRow();
  var buildWrap=el("div"), revWrap=el("div");
  buildWrap.hidden=!!reverse0; revWrap.hidden=!reverse0;
  var tabBuild=btn("Build a request", !reverse0, function(){ showBuild(); });
  var tabRev=btn("Convert cURL → code", !!reverse0, function(){ showRev(); });
  function showBuild(){ buildWrap.hidden=false; revWrap.hidden=true; tabBuild.classList.add("primary"); tabRev.classList.remove("primary"); }
  function showRev(){ buildWrap.hidden=true; revWrap.hidden=false; tabRev.classList.add("primary"); tabBuild.classList.remove("primary"); }
  tabs.appendChild(tabBuild); tabs.appendChild(tabRev);
  root.appendChild(tabs); root.appendChild(buildWrap); root.appendChild(revWrap);
  /* --- Build tab: one request form, output format picker --- */
  var fmtSel=select([["curl","cURL"],["fetch","JavaScript fetch"],["axios","Axios"],["httpie","HTTPie"]], fmt0);
  function genFor(r){ return fmtSel.value==="fetch"? vGenFetch(r) : fmtSel.value==="axios"? vGenAxios(r) : fmtSel.value==="httpie"? vGenHttpie(r) : vGenCurl(r); }
  var reqPanel=vReqPanel(buildWrap,"Build a request", genFor, V_REQ_SAMPLE);
  var reqPanelEl=buildWrap.querySelector(".panel");
  if(reqPanelEl) reqPanelEl.insertBefore(field("Output format", fmtSel), reqPanelEl.children[1]||null);
  fmtSel.addEventListener("change", function(){ reqPanel.run(); });
  /* --- Reverse tab: paste a cURL command, get code back --- */
  var rp=panel("Convert a cURL command");
  var rInput=area("Paste a curl command…"); rInput.value="curl -X POST https://api.example.com/users -H \"Content-Type: application/json\" -H \"Authorization: Bearer <redacted>\" -d '{\"name\":\"Ada\"}'";
  var rFmt=select([["fetch","JavaScript fetch"],["axios","Axios"],["httpie","HTTPie"],["curl","cURL (normalised)"]],"fetch");
  rp.appendChild(field("cURL command", rInput)); rp.appendChild(field("Convert to", rFmt));
  var rStats=el("div","kv"); rStats.hidden=true; rp.appendChild(rStats);
  rp.appendChild(el("h3","","Converted")); var rOut=outBox(); rp.appendChild(rOut); var rM=msgBox();
  function rRun(){
    try{
      var r=vParseCurl(rInput.value); hideMsg(rM);
      rStats.hidden=false; rStats.innerHTML=kvStats([[r.method,"Method"],[r.headers.length,"Headers"],[r.body? r.body.length+" chars":"—","Body"]]);
      rOut.textContent= rFmt.value==="fetch"? vGenFetch(r) : rFmt.value==="axios"? vGenAxios(r) : rFmt.value==="httpie"? vGenHttpie(r) : vGenCurl(r);
    }catch(e){ rOut.textContent=""; rStats.hidden=true; msg(rM,"err",e.message); }
  }
  var rRow=btnRow(); rRow.appendChild(btn("Copy code", false, function(){ if(rOut.textContent) copyText(rOut.textContent); })); rp.appendChild(rRow); rp.appendChild(rM); revWrap.appendChild(rp);
  rInput.addEventListener("input", rRun); rFmt.addEventListener("change", rRun); rRun();
};

BUILDERS["curl-converter"]=function(root){
  var p=panel("Convert a cURL command");
  var input=area("Paste a curl command…"); input.value="curl -X POST https://api.example.com/users -H \"Content-Type: application/json\" -H \"Authorization: Bearer TOKEN\" -d '{\"name\":\"Ada\"}'";
  var fmt=select([["fetch","JavaScript fetch"],["axios","Axios"],["httpie","HTTPie"],["curl","cURL (normalised)"]],"fetch");
  p.appendChild(field("cURL command", input)); p.appendChild(field("Convert to", fmt));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Converted")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function run(){
    try{
      var r=vParseCurl(input.value); hideMsg(m);
      stats.hidden=false; stats.innerHTML=kvStats([[r.method,"Method"],[r.headers.length,"Headers"],[r.body? r.body.length+" chars":"—","Body"]]);
      out.textContent= fmt.value==="fetch"? vGenFetch(r) : fmt.value==="axios"? vGenAxios(r) : fmt.value==="httpie"? vGenHttpie(r) : vGenCurl(r);
    }catch(e){ out.textContent=""; stats.hidden=true; msg(m,"err",e.message); }
  }
  var row=btnRow(); row.appendChild(btn("Copy code", false, function(){ if(out.textContent) copyText(out.textContent); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  input.addEventListener("input", run); fmt.addEventListener("change", run); run();
};

BUILDERS["http-client"]=function(root){
  var p=panel("Send an HTTP request");
  p.appendChild(el("div","hint","This is the one tool that sends data: your request goes to the URL you enter. Everything else on Toolnest runs locally."));
  var method=select([["GET","GET"],["POST","POST"],["PUT","PUT"],["PATCH","PATCH"],["DELETE","DELETE"],["HEAD","HEAD"],["OPTIONS","OPTIONS"]],"GET");
  var url=textInput("https://…","https://jsonplaceholder.typicode.com/todos/1");
  var headers=area("One header per line: Name: value"); headers.value="Accept: application/json";
  var body=area("Request body (for POST / PUT / PATCH)"); body.value="";
  p.appendChild(field("Method", method)); p.appendChild(field("URL", url)); p.appendChild(field("Headers", headers)); p.appendChild(field("Body", body));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Response")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function send(){
    var hs={}; headers.value.split("\n").forEach(function(l){ var i=l.indexOf(":"); if(i>0) hs[l.slice(0,i).trim()]=l.slice(i+1).trim(); });
    var opts={method:method.value, headers:hs};
    if(["POST","PUT","PATCH"].indexOf(method.value)>-1&&body.value) opts.body=body.value;
    var t0=performance.now();
    msg(m,"info","Sending…");
    fetch(url.value.trim(), opts).then(function(res){
      return res.text().then(function(text){
        var ms=Math.round(performance.now()-t0);
        stats.hidden=false; stats.innerHTML=kvStats([[res.status+" "+res.statusText,"Status"],[ms+" ms","Time"],[fmtBytes(new Blob([text]).size),"Body size"]]);
        var hl=[]; res.headers.forEach(function(v,k){ hl.push(k+": "+v); });
        var pretty=text; try{ pretty=JSON.stringify(JSON.parse(text),null,2); }catch(e){}
        out.textContent="— Headers —\n"+hl.join("\n")+"\n\n— Body —\n"+pretty;
        msg(m,"ok","Request completed.");
      });
    }).catch(function(e){
      stats.hidden=true; out.textContent="";
      msg(m,"err","Request failed ("+e.message+"). Browsers block many APIs that don't send CORS headers — that's the most common cause. The request never touches Toolnest; it goes straight from your browser to the URL.");
    });
  }
  var row=btnRow(); row.appendChild(btn("Send request", true, send)); p.appendChild(row); p.appendChild(m); root.appendChild(p);
};

BUILDERS["subnet-calculator"]=function(root){
  var p=panel("IPv4 subnet calculator");
  var ip=textInput("e.g. 192.168.1.10","192.168.1.10");
  var pre=numInput(24);
  p.appendChild(field("IP address", ip)); p.appendChild(field("Prefix length (0–32)", pre));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Subnet")); var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function run(){
    var n=vParseIp(ip.value), prefix=Math.max(0,Math.min(32, parseInt(pre.value,10)||0));
    if(n==null){ out.textContent=""; stats.hidden=true; msg(m,"err","Enter a valid IPv4 address, e.g. 192.168.1.10"); return; }
    hideMsg(m);
    var mask=vMask(prefix), net=(n&mask)>>>0, bcast=(net|(~mask>>>0))>>>0;
    var hosts=Math.pow(2,32-prefix), usable=prefix>=31? (prefix===32?1:2) : hosts-2;
    var first=prefix>=31? net : (net+1)>>>0, last=prefix>=31? bcast : (bcast-1)>>>0;
    function bin(x){ return [(x>>>24)&255,(x>>>16)&255,(x>>>8)&255,x&255].map(function(o){ return o.toString(2).padStart(8,"0"); }).join("."); }
    out.textContent=["Network address:   "+vIpStr(net),"Broadcast address: "+vIpStr(bcast),"Subnet mask:       "+vIpStr(mask),"Wildcard mask:     "+vIpStr((~mask)>>>0),"First host:        "+vIpStr(first),"Last host:         "+vIpStr(last),"","IP (binary):       "+bin(n),"Mask (binary):     "+bin(mask)].join("\n");
    stats.hidden=false; stats.innerHTML=kvStats([[hosts.toLocaleString(),"Total addresses"],[usable.toLocaleString(),"Usable hosts"],["/"+prefix,"Prefix"],[vIpStr(net)+"/"+prefix,"CIDR"]]);
  }
  [ip,pre].forEach(function(x){ x.addEventListener("input", run); }); run();
};

BUILDERS["cidr-splitter"]=function(root){
  var p=panel("Split a network into subnets");
  var cidr=textInput("e.g. 192.168.0.0/24","192.168.0.0/24");
  var newPre=numInput(26);
  p.appendChild(field("Network (CIDR)", cidr)); p.appendChild(field("New prefix length", newPre));
  p.appendChild(el("h3","","Subnets")); var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function run(){
    var parts=cidr.value.trim().split("/"); var n=vParseIp(parts[0]||""); var oldPre=parseInt(parts[1],10);
    if(n==null||isNaN(oldPre)){ out.textContent=""; msg(m,"err","Enter a CIDR like 192.168.0.0/24"); return; }
    var np=parseInt(newPre.value,10);
    if(isNaN(np)||np<=oldPre||np>32){ out.textContent=""; msg(m,"err","New prefix must be bigger than /"+oldPre+" and at most /32."); return; }
    hideMsg(m);
    var net=(n&vMask(oldPre))>>>0, count=Math.pow(2,np-oldPre), size=Math.pow(2,32-np), lines=[];
    var show=Math.min(count, 512);
    for(var i=0;i<show;i++) lines.push(vIpStr((net+i*size)>>>0)+"/"+np);
    if(count>show) lines.push("… and "+(count-show).toLocaleString()+" more (list capped at 512)");
    out.textContent=count.toLocaleString()+" subnets of "+size.toLocaleString()+" addresses each:\n\n"+lines.join("\n");
  }
  [cidr,newPre].forEach(function(x){ x.addEventListener("input", run); }); run();
};

BUILDERS["ip-range-to-cidr"]=function(root){
  var p=panel("Convert an IP range to CIDR blocks");
  var start=textInput("Start IP","192.168.1.10"), end=textInput("End IP","192.168.1.77");
  p.appendChild(field("First address", start)); p.appendChild(field("Last address", end));
  p.appendChild(el("h3","","CIDR blocks")); var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function run(){
    var a=vParseIp(start.value), b=vParseIp(end.value);
    if(a==null||b==null){ out.textContent=""; msg(m,"err","Enter two valid IPv4 addresses."); return; }
    if(b<a){ var t=a; a=b; b=t; }
    hideMsg(m);
    var blocks=[], cur=a;
    while(cur<=b){
      var maxSize; if(cur===0) maxSize=Math.pow(2,32); else { var tz=0, x=cur; while((x&1)===0){ tz++; x>>>=1; } maxSize=Math.pow(2,tz); }
      var remaining=b-cur+1;
      while(maxSize>remaining) maxSize/=2;
      var prefix=32-Math.log2(maxSize);
      blocks.push(vIpStr(cur)+"/"+prefix);
      cur+=maxSize; if(cur>4294967295) break;
    }
    out.textContent=blocks.length+" block(s) covering "+(b-a+1).toLocaleString()+" addresses:\n\n"+blocks.join("\n");
  }
  [start,end].forEach(function(x){ x.addEventListener("input", run); }); run();
};

BUILDERS["ip-converter"]=function(root){
  var p=panel("Convert an IPv4 address");
  var ip=textInput("e.g. 192.168.1.1","192.168.1.1");
  var dec=textInput("e.g. 3232235777","");
  p.appendChild(field("IPv4 address", ip)); p.appendChild(field("…or a decimal integer", dec));
  p.appendChild(el("h3","","All forms")); var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function show(n){
    var octets=[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
    out.textContent=["Dotted decimal: "+vIpStr(n),"Integer:        "+n,"Hexadecimal:    0x"+n.toString(16).toUpperCase().padStart(8,"0"),"Octal:          "+octets.map(function(o){ return "0"+o.toString(8); }).join("."),"Binary:         "+octets.map(function(o){ return o.toString(2).padStart(8,"0"); }).join("."),"Dotted hex:     "+octets.map(function(o){ return "0x"+o.toString(16).toUpperCase(); }).join(".")].join("\n");
  }
  function runIp(){ var n=vParseIp(ip.value); if(n!=null){ hideMsg(m); show(n); dec.value=String(n); } }
  function runDec(){ var v=dec.value.trim(); if(/^\d+$/.test(v)&&+v<=4294967295){ hideMsg(m); show(+v); ip.value=vIpStr(+v); } }
  ip.addEventListener("input", runIp); dec.addEventListener("input", runDec); runIp();
};

BUILDERS["ipv6-calculator"]=function(root){ textTool(root,{title:"Expand, compress & validate IPv6", sample:"2001:db8::ff00:42:8329", transform:function(txt){
  var s=txt.trim().toLowerCase();
  function expand(addr){
    if(addr.indexOf(":::")>-1) throw new Error("Invalid: ::: is not allowed.");
    var halves=addr.split("::");
    if(halves.length>2) throw new Error("Invalid: only one :: is allowed.");
    var left=halves[0]? halves[0].split(":") : [], right=halves.length===2? (halves[1]? halves[1].split(":"):[]) : null;
    var groups;
    if(right===null){ groups=left; if(groups.length!==8) throw new Error("Without ::, an IPv6 address needs exactly 8 groups — this has "+groups.length+"."); }
    else { var missing=8-left.length-right.length; if(missing<1) throw new Error("Too many groups around ::."); groups=left.concat(Array(missing).fill("0"), right); }
    groups.forEach(function(g){ if(!/^[0-9a-f]{1,4}$/.test(g)) throw new Error("Invalid group: “"+g+"”"); });
    return groups.map(function(g){ return g.padStart(4,"0"); });
  }
  function compress(groups){
    var bestStart=-1, bestLen=0, curStart=-1, curLen=0;
    groups.forEach(function(g,i){ if(g==="0000"){ if(curStart<0) curStart=i; curLen++; if(curLen>bestLen){ bestLen=curLen; bestStart=curStart; } } else { curStart=-1; curLen=0; } });
    var short=groups.map(function(g){ return g.replace(/^0+/,"")||"0"; });
    if(bestLen<2) return short.join(":");
    var before=short.slice(0,bestStart), after=short.slice(bestStart+bestLen);
    return (before.join(":")+"::"+after.join(":")).replace(/^:::/,"::");
  }
  var groups=expand(s);
  var first=parseInt(groups[0],16);
  var kind="Global unicast";
  if(groups.every(function(g){ return g==="0000"; })) kind="Unspecified (::)";
  else if(groups.slice(0,7).every(function(g){ return g==="0000"; })&&groups[7]==="0001") kind="Loopback (::1)";
  else if(first>=0xfe80&&first<=0xfebf) kind="Link-local (fe80::/10)";
  else if(first>=0xfc00&&first<=0xfdff) kind="Unique local (fc00::/7)";
  else if(first>=0xff00) kind="Multicast (ff00::/8)";
  else if(first===0x2001&&parseInt(groups[1],16)===0x0db8) kind="Documentation (2001:db8::/32)";
  return {text:["Expanded:  "+groups.join(":"),"Compressed: "+compress(groups),"","Type: "+kind,"Groups: 8 × 16 bits = 128 bits"].join("\n"), msg:"Valid IPv6 address.", msgKind:"ok"};
}}); };

BUILDERS["chmod-calculator"]=function(root){
  var p=panel("Unix permissions builder");
  var groups=[["Owner","owner"],["Group","group"],["Others","others"]];
  var bits=[["r","Read",4],["w","Write",2],["x","Execute",1]];
  var state={owner:{r:1,w:1,x:1}, group:{r:1,w:0,x:1}, others:{r:1,w:0,x:1}, special:{suid:0,sgid:0,sticky:0}};
  var tbl=el("table","tbl"); var thead="<thead><tr><th></th><th>Read (4)</th><th>Write (2)</th><th>Execute (1)</th></tr></thead>";
  var tbody="<tbody>";
  groups.forEach(function(g){ tbody+="<tr><th>"+g[0]+"</th>"+bits.map(function(b){ return "<td><input type='checkbox' data-g='"+g[1]+"' data-b='"+b[0]+"'"+(state[g[1]][b[0]]?" checked":"")+" aria-label='"+g[0]+" "+b[1]+"'></td>"; }).join("")+"</tr>"; });
  tbody+="</tbody>"; tbl.innerHTML=thead+tbody;
  var tw=el("div","tbl-wrap"); tw.appendChild(tbl); p.appendChild(tw);
  var sp=el("div");
  [["suid","setuid (4000)"],["sgid","setgid (2000)"],["sticky","sticky bit (1000)"]].forEach(function(s){
    var cb=el("input"); cb.type="checkbox"; cb.setAttribute("data-sp", s[0]);
    var l=el("label","ck"); l.appendChild(cb); l.appendChild(document.createTextNode(" "+s[1])); sp.appendChild(l);
    cb.addEventListener("change", function(){ state.special[s[0]]=cb.checked?1:0; run(); });
  });
  p.appendChild(sp);
  var octIn=textInput("e.g. 755","");
  p.appendChild(field("…or type an octal value", octIn));
  p.appendChild(el("h3","","Result")); var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function run(){
    var digits=groups.map(function(g){ return bits.reduce(function(a,b){ return a+(state[g[1]][b[0]]? b[2]:0); },0); });
    var special=(state.special.suid?4:0)+(state.special.sgid?2:0)+(state.special.sticky?1:0);
    var oct=(special? String(special):"")+digits.join("");
    var sym=groups.map(function(g){ return bits.map(function(b){ return state[g[1]][b[0]]? b[0]:"-"; }).join(""); }).join("");
    if(state.special.suid) sym=sym.slice(0,2)+(state.owner.x? "s":"S")+sym.slice(3);
    if(state.special.sgid) sym=sym.slice(0,5)+(state.group.x? "s":"S")+sym.slice(6);
    if(state.special.sticky) sym=sym.slice(0,8)+(state.others.x? "t":"T");
    out.textContent="Octal:    "+oct+"\nSymbolic: "+sym+"\n\nchmod "+oct+" <file>\n\n"+groups.map(function(g,i){ return g[0]+": "+bits.filter(function(b){ return state[g[1]][b[0]]; }).map(function(b){ return b[1].toLowerCase(); }).join(", ")||"—"; }).join("\n").replace(/\n([^:]+): \n/g,"\n$1: —\n");
  }
  $all("input[data-g]", tbl).forEach(function(cb){ cb.addEventListener("change", function(){ state[cb.getAttribute("data-g")][cb.getAttribute("data-b")]=cb.checked?1:0; run(); }); });
  octIn.addEventListener("input", function(){
    var v=octIn.value.trim(); if(!/^[0-7]{3,4}$/.test(v)) return;
    var ds=v.split("").map(Number); if(ds.length===4){ state.special.suid=ds[0]&4?1:0; state.special.sgid=ds[0]&2?1:0; state.special.sticky=ds[0]&1?1:0; ds=ds.slice(1); }
    groups.forEach(function(g,i){ bits.forEach(function(b){ state[g[1]][b[0]]=ds[i]&b[2]?1:0; }); });
    $all("input[data-g]", tbl).forEach(function(cb){ cb.checked=!!state[cb.getAttribute("data-g")][cb.getAttribute("data-b")]; });
    $all("input[data-sp]", sp).forEach(function(cb){ cb.checked=!!state.special[cb.getAttribute("data-sp")]; });
    run();
  });
  run();
};

BUILDERS["key-pair-generator"]=function(root){
  var algoSel;
  vKeyTool(root,{title:"Generate a key pair", pubName:"public-key.pem", privName:"private-key.pem",
    controls:function(p){ algoSel=select([["ec256","ECDSA — NIST P-256"],["ec384","ECDSA — NIST P-384"],["rsa2048","RSA — 2048-bit"],["rsa4096","RSA — 4096-bit"]],"ec256"); p.appendChild(field("Algorithm", algoSel)); },
    generate:function(){
      var a=algoSel.value;
      var isRsa=a==="rsa2048"||a==="rsa4096";
      var alg= isRsa? {name:"RSASSA-PKCS1-v1_5", modulusLength: a==="rsa4096"?4096:2048, publicExponent:new Uint8Array([1,0,1]), hash:"SHA-256"} : {name:"ECDSA", namedCurve: a==="ec384"? "P-384":"P-256"};
      return crypto.subtle.generateKey(alg, true, ["sign","verify"]).then(function(pair){
        return Promise.all([crypto.subtle.exportKey("spki", pair.publicKey), crypto.subtle.exportKey("pkcs8", pair.privateKey), crypto.subtle.exportKey("jwk", pair.publicKey)]).then(function(r){
          return vSha("SHA-256", r[0]).then(function(fp){
            return {pub:vPem("PUBLIC KEY", r[0]), priv:vPem("PRIVATE KEY", r[1]), extra:"SHA-256 fingerprint of public key (DER):\n"+fp.match(/.{2}/g).join(":")+"\n\nPublic key JWK:\n"+JSON.stringify(r[2],null,2)};
          });
        });
      });
    }});
};

BUILDERS["rsa-key-generator"]=function(root){
  var bitsSel;
  vKeyTool(root,{title:"Generate an RSA key pair", pubName:"rsa-public.pem", privName:"rsa-private.pem",
    controls:function(p){ bitsSel=select([["2048","2048-bit (fast, standard)"],["4096","4096-bit (slower, stronger)"]],"2048"); p.appendChild(field("Key size", bitsSel)); },
    generate:function(){
      var bits=parseInt(bitsSel.value,10);
      return crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5", modulusLength:bits, publicExponent:new Uint8Array([1,0,1]), hash:"SHA-256"}, true, ["sign","verify"]).then(function(pair){
        return Promise.all([crypto.subtle.exportKey("spki", pair.publicKey), crypto.subtle.exportKey("pkcs8", pair.privateKey)]).then(function(r){
          return vSha("SHA-256", r[0]).then(function(fp){
            return {pub:vPem("PUBLIC KEY", r[0]), priv:vPem("PRIVATE KEY", r[1]), extra:"Size: "+bits+" bits\nSHA-256 fingerprint of public key (DER):\n"+fp.match(/.{2}/g).join(":")};
          });
        });
      });
    }});
};

BUILDERS["ssh-key-generator"]=function(root){
  var algoSel;
  vKeyTool(root,{title:"Generate an SSH key pair", pubName:"id_ssh.pub", privName:"id_ssh-private.pem",
    controls:function(p){ algoSel=select([["ed-ec","ECDSA P-256 (ecdsa-sha2-nistp256)"],["rsa","RSA 2048 (ssh-rsa)"]],"ed-ec"); p.appendChild(field("Algorithm", algoSel)); },
    generate:function(){
      if(algoSel.value==="rsa"){
        return crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5", modulusLength:2048, publicExponent:new Uint8Array([1,0,1]), hash:"SHA-256"}, true, ["sign","verify"]).then(function(pair){
          return Promise.all([crypto.subtle.exportKey("jwk", pair.publicKey), crypto.subtle.exportKey("pkcs8", pair.privateKey)]).then(function(r){
            var jwk=r[0];
            var blob=vConcatBytes([vSshString(vBytes("ssh-rsa")), vSshMpint(vBytesFromB64(jwk.e,true)), vSshMpint(vBytesFromB64(jwk.n,true))]);
            return crypto.subtle.digest("SHA-256", blob).then(function(h){
              return {pub:"ssh-rsa "+vB64FromBytes(blob)+" toolnest", priv:vPem("PRIVATE KEY", r[1]), extra:"Fingerprint: SHA256:"+vB64FromBytes(new Uint8Array(h)).replace(/=+$/,"")+"\n\nNote: the private key is in PKCS#8 PEM format. OpenSSH reads it directly; convert with ssh-keygen -p -m PEM if your setup insists on the OpenSSH format."};
            });
          });
        });
      }
      return crypto.subtle.generateKey({name:"ECDSA", namedCurve:"P-256"}, true, ["sign","verify"]).then(function(pair){
        return Promise.all([crypto.subtle.exportKey("jwk", pair.publicKey), crypto.subtle.exportKey("pkcs8", pair.privateKey)]).then(function(r){
          var jwk=r[0];
          var x=vBytesFromB64(jwk.x,true), y=vBytesFromB64(jwk.y,true);
          var point=new Uint8Array(65); point[0]=4; point.set(x,1); point.set(y,33);
          var blob=vConcatBytes([vSshString(vBytes("ecdsa-sha2-nistp256")), vSshString(vBytes("nistp256")), vSshString(point)]);
          return crypto.subtle.digest("SHA-256", blob).then(function(h){
            return {pub:"ecdsa-sha2-nistp256 "+vB64FromBytes(blob)+" toolnest", priv:vPem("PRIVATE KEY", r[1]), extra:"Fingerprint: SHA256:"+vB64FromBytes(new Uint8Array(h)).replace(/=+$/,"")+"\n\nNote: the private key is in PKCS#8 PEM format. OpenSSH reads it directly; convert with ssh-keygen -p -m PEM if your setup insists on the OpenSSH format."};
          });
        });
      });
    }});
};

BUILDERS["totp-generator"]=function(root){
  var p=panel("TOTP authenticator codes");
  var secret=textInput("Base32 secret, e.g. JBSWY3DPEHPK3PXP","JBSWY3DPEHPK3PXP");
  var digitsSel=select([["6","6 digits"],["7","7 digits"],["8","8 digits"]],"6");
  var periodSel=select([["30","30 seconds"],["60","60 seconds"]],"30");
  p.appendChild(field("Secret (Base32)", secret)); p.appendChild(field("Digits", digitsSel)); p.appendChild(field("Period", periodSel));
  var stats=el("div","kv"); p.appendChild(stats);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var timer=null;
  function code(){
    var keyBytes;
    try{ keyBytes=vB32Decode(secret.value); }catch(e){ msg(m,"err","Secret isn't valid Base32: "+e.message); stats.innerHTML=""; return; }
    hideMsg(m);
    var period=parseInt(periodSel.value,10), digits=parseInt(digitsSel.value,10);
    var counter=Math.floor(Date.now()/1000/period);
    var buf=new ArrayBuffer(8), dv=new DataView(buf);
    dv.setUint32(0, Math.floor(counter/4294967296)); dv.setUint32(4, counter>>>0);
    crypto.subtle.importKey("raw", keyBytes, {name:"HMAC", hash:"SHA-1"}, false, ["sign"]).then(function(key){
      return crypto.subtle.sign("HMAC", key, buf);
    }).then(function(sig){
      var h=new Uint8Array(sig), off=h[h.length-1]&15;
      var bin=((h[off]&0x7f)<<24)|((h[off+1]&0xff)<<16)|((h[off+2]&0xff)<<8)|(h[off+3]&0xff);
      var otp=String(bin%Math.pow(10,digits)).padStart(digits,"0");
      var remain=period-(Math.floor(Date.now()/1000)%period);
      if(!document.body.contains(p)){ if(timer) clearInterval(timer); return; }
      stats.innerHTML=kvStats([[otp.replace(/(\d{3})(\d+)/,"$1 $2").trim(),"Current code"],[remain+"s","Valid for"],[otp,"Raw"]]);
    }).catch(function(e){ msg(m,"err","TOTP failed: "+e.message); });
  }
  timer=setInterval(code, 1000);
  [secret,digitsSel,periodSel].forEach(function(x){ x.addEventListener("input", code); x.addEventListener("change", code); });
  code();
};

BUILDERS["user-agent"]=function(root){
  var p=panel("Parse a user agent");
  var input=area("User agent string…"); input.value=navigator.userAgent;
  p.appendChild(field("User agent", input));
  var stats=el("div","kv"); p.appendChild(stats);
  p.appendChild(el("h3","","Full string")); var out=outBox(); p.appendChild(out);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function run(){ var r=vParseUa(input.value); stats.innerHTML=kvStats([[r.browser,"Browser"],[r.os,"Operating system"],[r.device,"Device type"],[r.engine,"Engine"]]); out.textContent=input.value; }
  var row=btnRow(); row.appendChild(btn("Use my browser's UA", false, function(){ input.value=navigator.userAgent; run(); })); row.appendChild(btn("Copy UA", false, function(){ copyText(input.value); })); p.appendChild(row);
  input.addEventListener("input", run); run();
};

BUILDERS["browser-info"]=function(root){
  var p=panel("Your browser, live");
  var stats=el("div","kv"); p.appendChild(stats);
  var out=outBox(); p.appendChild(out);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var parsed=vParseUa(navigator.userAgent);
  function run(){
    var rows=[
      ["Browser", parsed.browser+" · engine "+parsed.engine],
      ["Operating system", parsed.os],
      ["User agent", navigator.userAgent],
      ["Platform", navigator.platform||"—"],
      ["Language", navigator.language+" (all: "+navigator.languages.join(", ")+")"],
      ["Timezone", Intl.DateTimeFormat().resolvedOptions().timeZone+" · UTC offset "+(-new Date().getTimezoneOffset()/60>=0? "+":"") + (-new Date().getTimezoneOffset()/60)],
      ["Screen", screen.width+" × "+screen.height+" px · colour depth "+screen.colorDepth],
      ["Window (inner)", window.innerWidth+" × "+window.innerHeight+" px"],
      ["Device pixel ratio", String(window.devicePixelRatio||1)],
      ["CPU cores", navigator.hardwareConcurrency? String(navigator.hardwareConcurrency):"not reported"],
      ["Device memory", navigator.deviceMemory? "~"+navigator.deviceMemory+" GB":"not reported"],
      ["Touch points", String(navigator.maxTouchPoints||0)],
      ["Cookies enabled", navigator.cookieEnabled? "Yes":"No"],
      ["Do Not Track", navigator.doNotTrack==null? "not set":String(navigator.doNotTrack)],
      ["Online", navigator.onLine? "Yes":"No"],
      ["Colour scheme", window.matchMedia("(prefers-color-scheme: dark)").matches? "Dark preferred":"Light preferred"]
    ];
    out.textContent=rows.map(function(r){ return r[0].padEnd(20)+r[1]; }).join("\n");
    stats.innerHTML=kvStats([[parsed.browser,"Browser"],[screen.width+"×"+screen.height,"Screen"],[window.innerWidth+"×"+window.innerHeight,"Window"]]);
  }
  var timer=setInterval(function(){ if(!document.body.contains(p)){ clearInterval(timer); return; } run(); }, 800);
  run();
};

BUILDERS["keyboard-tester"]=function(root){
  var p=panel("Keyboard tester");
  p.appendChild(el("div","hint","Click the capture box, then press any key — its event values appear below. Tab and browser shortcuts still work normally outside the box."));
  var cap=el("div","out"); cap.tabIndex=0; cap.textContent="Click here, then press a key…"; cap.style.textAlign="center"; cap.style.cursor="pointer"; cap.style.minHeight="70px";
  p.appendChild(cap);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","","Details")); var out=outBox(); p.appendChild(out);
  p.appendChild(el("h3","","History")); var hist=outBox(); hist.style.minHeight="60px"; p.appendChild(hist);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var history=[];
  cap.addEventListener("keydown", function(e){
    e.preventDefault();
    stats.hidden=false;
    stats.innerHTML=kvStats([[e.key===" "? "Space":e.key,"key"],[e.code,"code"],[e.keyCode,"keyCode (legacy)"],[e.location===0? "Standard":e.location===1? "Left":e.location===2? "Right":"Numpad","location"]]);
    out.textContent=["key:       "+JSON.stringify(e.key),"code:      "+e.code,"keyCode:   "+e.keyCode+" (deprecated, but still asked for)","which:     "+e.which,"","Modifiers: "+[e.ctrlKey&&"Ctrl",e.shiftKey&&"Shift",e.altKey&&"Alt",e.metaKey&&"Meta"].filter(Boolean).join(" + ")||"none","Repeat:    "+(e.repeat? "yes (held down)":"no")].join("\n").replace("Modifiers: \n","Modifiers: none\n");
    history.unshift(e.key===" "? "␣":e.key); if(history.length>40) history.pop();
    hist.textContent=history.join("  ");
    cap.textContent="Last key: "+(e.key===" "? "Space":e.key)+" ("+e.code+") — press another…";
  });
  cap.addEventListener("click", function(){ cap.focus(); });
};

BUILDERS["contrast-checker"]=function(root){
  var p=panel("WCAG contrast checker");
  function colorField(label, def){
    var wrap=el("div","field");
    var lab=el("label","",esc(label)); wrap.appendChild(lab);
    var row=el("div"); row.style.display="flex"; row.style.gap="8px";
    var picker=document.createElement("input"); picker.type="color"; picker.value=def; picker.style.width="56px"; picker.style.height="40px"; picker.style.padding="2px";
    var txt=textInput("#rrggbb", def); txt.style.flex="1";
    row.appendChild(picker); row.appendChild(txt); wrap.appendChild(row);
    return {wrap:wrap, picker:picker, txt:txt};
  }
  var fg=colorField("Text colour", "#1a1a2e"), bg=colorField("Background colour", "#f5c518");
  p.appendChild(fg.wrap); p.appendChild(bg.wrap);
  var stats=el("div","kv"); p.appendChild(stats);
  var custom=el("div"); custom.style.marginTop="12px"; p.appendChild(custom);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function sync(src, other){ if(src===fg.picker||src===bg.picker){ (src===fg.picker? fg:bg).txt.value=src.value; } else { var v=src.value.trim(); if(/^#?[0-9a-fA-F]{6}$/.test(v)){ if(v[0]!=="#") v="#"+v; (src===fg.txt? fg:bg).picker.value=v; } } }
  function run(){
    var f=fg.picker.value, b=bg.picker.value;
    var L1=vLuminance(f), L2=vLuminance(b);
    var ratio=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
    stats.innerHTML=kvStats([[ratio.toFixed(2)+" : 1","Contrast ratio"],[f.toUpperCase(),"Text"],[b.toUpperCase(),"Background"]]);
    function badge(ok){ return ok? "<span class='chip live'><span class='dot'></span>PASS</span>":"<span class='chip'>FAIL</span>"; }
    custom.innerHTML="<div style='border:1px solid var(--line);border-radius:12px;overflow:hidden'>"
      +"<div style='padding:18px;background:"+b+";color:"+f+"'><div style='font-size:22px;font-weight:700'>Large heading text</div><div style='font-size:14.5px;margin-top:4px'>Normal body text — the quick brown fox jumps over the lazy dog. Readability is the whole point of this check.</div></div>"
      +"<table class='tbl'><tbody>"
      +"<tr><td>AA — normal text (needs 4.5)</td><td>"+badge(ratio>=4.5)+"</td></tr>"
      +"<tr><td>AA — large text (needs 3.0)</td><td>"+badge(ratio>=3)+"</td></tr>"
      +"<tr><td>AAA — normal text (needs 7.0)</td><td>"+badge(ratio>=7)+"</td></tr>"
      +"<tr><td>AAA — large text (needs 4.5)</td><td>"+badge(ratio>=4.5)+"</td></tr>"
      +"</tbody></table></div>";
  }
  [fg.picker,bg.picker].forEach(function(x){ x.addEventListener("input", function(){ sync(x); run(); }); });
  [fg.txt,bg.txt].forEach(function(x){ x.addEventListener("input", function(){ sync(x); run(); }); });
  run();
};

BUILDERS["clamp-generator"]=function(root){
  var p=panel("Fluid sizes with clamp()");
  var minS=numInput(16), maxS=numInput(28), minV=numInput(360), maxV=numInput(1200);
  p.appendChild(field("Minimum size (px)", minS)); p.appendChild(field("Maximum size (px)", maxS)); p.appendChild(field("Smallest viewport (px)", minV)); p.appendChild(field("Largest viewport (px)", maxV));
  p.appendChild(el("h3","","CSS")); var out=outBox(); p.appendChild(out);
  p.appendChild(el("h3","","Preview — resize the window to feel it")); var prev=el("div"); prev.style.fontWeight="700"; prev.textContent="Fluid type, sized by clamp()"; p.appendChild(prev);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function fmt(n){ return String(Math.round(n*10000)/10000); }
  function run(){
    var a=parseFloat(minS.value)||16, b=parseFloat(maxS.value)||28, v1=parseFloat(minV.value)||360, v2=parseFloat(maxV.value)||1200;
    if(v2<=v1){ msg(m,"err","Largest viewport must exceed the smallest."); return; }
    hideMsg(m);
    var slope=(b-a)/(v2-v1), intercept=a-slope*v1;
    var css="font-size: clamp("+(a/16)+"rem, "+fmt(intercept/16)+"rem + "+fmt(slope*100)+"vw, "+(b/16)+"rem);";
    out.textContent=css+"\n\n/* "+a+"px at "+v1+"px viewport → "+b+"px at "+v2+"px, flat outside that range.\n   Slope: "+fmt(slope*100)+"vw · intercept: "+fmt(intercept)+"px */";
    prev.style.cssText="font-weight:700;font-size:clamp("+(a/16)+"rem, "+fmt(intercept/16)+"rem + "+fmt(slope*100)+"vw, "+(b/16)+"rem)";
  }
  [minS,maxS,minV,maxV].forEach(function(x){ x.addEventListener("input", run); }); run();
};

BUILDERS["px-to-rem"]=function(root){
  var p=panel("PX ⇄ REM");
  var base=numInput(16);
  var px=numInput(24), rem=textInput("","1.5");
  p.appendChild(field("Root font size (px)", base)); p.appendChild(field("Pixels", px)); p.appendChild(field("REM", rem));
  p.appendChild(el("h3","","Common sizes at this base")); var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function table(){ var b=parseFloat(base.value)||16; out.textContent=[8,10,12,14,16,18,20,24,28,32,40,48,56,64,72,96].map(function(v){ return String(v).padStart(4)+"px  =  "+(v/b)+"rem"; }).join("\n"); }
  px.addEventListener("input", function(){ var b=parseFloat(base.value)||16; rem.value=String((parseFloat(px.value)||0)/b); table(); });
  rem.addEventListener("input", function(){ var b=parseFloat(base.value)||16; px.value=String(Math.round((parseFloat(rem.value)||0)*b*100)/100); table(); });
  base.addEventListener("input", function(){ var b=parseFloat(base.value)||16; rem.value=String((parseFloat(px.value)||0)/b); table(); });
  table();
};

BUILDERS["viewport-calculator"]=function(root){
  var p=panel("Screen & viewport maths");
  var preset=select([["custom","Custom"],["iphone","iPhone 15 / 16 — 1179×2556 @3x"],["iphone-se","iPhone SE — 750×1334 @2x"],["pixel","Pixel 8 — 1080×2400 @2.625x"],["galaxy","Galaxy S24 — 1080×2340 @3x"],["ipad","iPad 10.9\" — 1640×2360 @2x"],["fhd","Desktop FHD — 1920×1080 @1x"],["qhd","Desktop QHD — 2560×1440 @1x"],["uhd","Desktop 4K — 3840×2160 @1x"]],"custom");
  var w=numInput(1920), h=numInput(1080), dpr=textInput("","1"), diag=textInput("e.g. 15.6 (optional)","");
  p.appendChild(field("Preset", preset)); p.appendChild(field("Device width (px)", w)); p.appendChild(field("Device height (px)", h)); p.appendChild(field("Device pixel ratio", dpr)); p.appendChild(field("Diagonal (inches, optional)", diag));
  var stats=el("div","kv"); p.appendChild(stats);
  p.appendChild(el("h3","","Details")); var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var presets={iphone:[1179,2556,"3"], "iphone-se":[750,1334,"2"], pixel:[1080,2400,"2.625"], galaxy:[1080,2340,"3"], ipad:[1640,2360,"2"], fhd:[1920,1080,"1"], qhd:[2560,1440,"1"], uhd:[3840,2160,"1"]};
  preset.addEventListener("change", function(){ var pr=presets[preset.value]; if(pr){ w.value=pr[0]; h.value=pr[1]; dpr.value=pr[2]; run(); } });
  function gcd(a,b){ return b? gcd(b,a%b):a; }
  function run(){
    var W=parseFloat(w.value)||0, H=parseFloat(h.value)||0, D=parseFloat(dpr.value)||1;
    if(!W||!H){ out.textContent=""; return; }
    var g=gcd(Math.round(W),Math.round(H));
    var lines=["CSS viewport:   "+Math.round(W/D)+" × "+Math.round(H/D)+" px","Aspect ratio:   "+(Math.round(W)/g)+":"+(Math.round(H)/g)+"  ("+(W/H).toFixed(3)+":1)","Orientation:    "+(W>H? "Landscape":W<H? "Portrait":"Square"),"Megapixels:     "+(W*H/1e6).toFixed(2)+" MP"];
    var dg=parseFloat(diag.value);
    if(dg>0) lines.push("Pixel density:  "+Math.round(Math.sqrt(W*W+H*H)/dg)+" PPI");
    out.textContent=lines.join("\n");
    stats.innerHTML=kvStats([[Math.round(W/D)+"×"+Math.round(H/D),"CSS pixels"],[(Math.round(W)/g)+":"+(Math.round(H)/g),"Aspect ratio"]]);
  }
  [w,h,dpr,diag].forEach(function(x){ x.addEventListener("input", run); }); run();
};

BUILDERS["grid-calculator"]=function(root){
  var p=panel("CSS grid tracks");
  var width=numInput(1200), cols=numInput(12), gap=numInput(24);
  var mode=select([["fr","Equal fractions (1fr each)"],["px","Fixed px tracks"]],"fr");
  p.appendChild(field("Container width (px)", width)); p.appendChild(field("Columns", cols)); p.appendChild(field("Gap (px)", gap)); p.appendChild(field("Track sizing", mode));
  var stats=el("div","kv"); p.appendChild(stats);
  var preview=el("div"); preview.style.display="flex"; preview.style.marginTop="12px"; p.appendChild(preview);
  p.appendChild(el("h3","","CSS")); var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function run(){
    var W=parseFloat(width.value)||1200, C=Math.max(1,Math.min(48, parseInt(cols.value,10)||12)), G=parseFloat(gap.value)||0;
    var track=(W-G*(C-1))/C;
    stats.innerHTML=kvStats([[Math.round(track*100)/100+"px","Track width"],[C,"Columns"],[G*(C-1)+"px","Total gap"]]);
    out.textContent=".grid {\n  display: grid;\n  grid-template-columns: "+(mode.value==="fr"? "repeat("+C+", 1fr)" : "repeat("+C+", "+Math.round(track*100)/100+"px)")+";\n  gap: "+G+"px;\n  max-width: "+W+"px;\n}";
    preview.innerHTML="";
    for(var i=0;i<C;i++){ var d=el("div"); d.style.flex="1"; d.style.height="44px"; d.style.background="var(--cat-developer)"; d.style.opacity=String(0.35+0.6*(i%3)/2); d.style.borderRadius="6px"; preview.appendChild(d); if(i<C-1){ var sp=el("div"); sp.style.width=(G/ (W/100))+"%"; sp.style.maxWidth="24px"; preview.appendChild(sp); } }
    preview.style.gap="0px";
  }
  [width,cols,gap,mode].forEach(function(x){ x.addEventListener("input", run); x.addEventListener("change", run); }); run();
};

BUILDERS["golden-ratio"]=function(root){ textTool(root,{title:"Golden ratio (φ = 1.618…)", sample:"16", inputLabel:"Starting number", controls:function(c,ctx,r){ ctrlSelect(c,"Show",[["both","Sequence up & down"],["type","Type scale from a base size (px)"]],"mode",ctx,r,"both"); }, transform:function(txt,ctx){ var base=parseFloat(txt); if(isNaN(base)) throw new Error("Enter a number, e.g. 16."); var PHI=1.618033988749895; if(ctx.options.mode==="type"){ var sizes={}; var names=["Caption (÷φ²)","Small (÷φ)","Body (base)","Lead (×φ)","H3 (×φ²)","H2 (×φ³)","H1 (×φ⁴)"]; var exps=[-2,-1,0,1,2,3,4]; return names.map(function(n,i){ var v=base*Math.pow(PHI,exps[i]); return n.padEnd(16)+Math.round(v*10)/10+"px  ("+(Math.round(v*10)/160)+"rem)"; }).join("\n"); } var up=[], down=[], v=base; for(var i=0;i<6;i++){ v*=PHI; up.push(Math.round(v*1000)/1000); } v=base; for(var j=0;j<6;j++){ v/=PHI; down.push(Math.round(v*1000)/1000); } return "Up (×φ):   "+up.join(",  ")+"\nDown (÷φ): "+down.join(",  ")+"\n\nCheck: "+base+" + "+Math.round(base*PHI*1000)/1000+" = "+Math.round(base*(1+PHI)*1000)/1000+" — the whole is to the larger part as the larger is to the smaller."; }}); };

BUILDERS["code-to-image"]=function(root){
  var p=panel("Code snippet → PNG");
  var input=area("Paste code…"); input.value="function greet(name) {\n  // A tiny example\n  return `Hello, ${name}!`;\n}\n\nconsole.log(greet('Ada'));";
  var theme=select([["dark","Dark"],["light","Light"],["midnight","Midnight blue"]],"dark");
  var scaleSel=select([["2","2× (retina)"],["1","1×"],["3","3×"]],"2");
  var lineNos=el("input"); lineNos.type="checkbox"; lineNos.checked=true;
  p.appendChild(field("Code", input)); p.appendChild(field("Theme", theme)); p.appendChild(field("Export scale", scaleSel));
  var l=el("label","ck"); l.appendChild(lineNos); l.appendChild(document.createTextNode(" Line numbers")); p.appendChild(l);
  var canvas=el("canvas","preview"); canvas.style.maxWidth="100%"; p.appendChild(canvas);
  var m=msgBox();
  var row=btnRow(); row.appendChild(btn("Download PNG", true, function(){ canvas.toBlob(function(b){ download(b,"code-snippet.png"); },"image/png"); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  var THEMES={dark:{bg:"#1e1e2e",fg:"#cdd6f4",muted:"#6c7086",chrome:"#313244"},light:{bg:"#ffffff",fg:"#24292f",muted:"#8b949e",chrome:"#eaeef2"},midnight:{bg:"#0b1220",fg:"#dbeafe",muted:"#64748b",chrome:"#16233d"}};
  function render(){
    var t=THEMES[theme.value], S=parseInt(scaleSel.value,10);
    var lines=input.value.replace(/\t/g,"  ").split("\n");
    var fs=15, lh=23, padX=22, padTop=46, padBot=22;
    var meas=document.createElement("canvas").getContext("2d");
    meas.font=fs+"px ui-monospace, Menlo, Consolas, monospace";
    var numW=lineNos.checked? meas.measureText(String(lines.length)).width+18 : 0;
    var maxW=0; lines.forEach(function(ln){ maxW=Math.max(maxW, meas.measureText(ln).width); });
    var W=Math.ceil(padX*2+numW+maxW)+4, H=padTop+lines.length*lh+padBot;
    canvas.width=W*S; canvas.height=H*S;
    var ctx=canvas.getContext("2d"); ctx.scale(S,S);
    ctx.fillStyle=t.bg; ctx.fillRect(0,0,W,H);
    ctx.fillStyle=t.chrome; ctx.fillRect(0,0,W,34);
    ["#ff5f57","#febc2e","#28c840"].forEach(function(c,i){ ctx.fillStyle=c; ctx.beginPath(); ctx.arc(18+i*20,17,6,0,Math.PI*2); ctx.fill(); });
    ctx.font=fs+"px ui-monospace, Menlo, Consolas, monospace"; ctx.textBaseline="top";
    lines.forEach(function(ln,i){
      var y=padTop+i*lh;
      if(lineNos.checked){ ctx.fillStyle=t.muted; ctx.textAlign="right"; ctx.fillText(String(i+1), padX+numW-12, y); ctx.textAlign="left"; }
      ctx.fillStyle=t.fg; ctx.fillText(ln, padX+numW, y);
    });
  }
  [input,theme,scaleSel].forEach(function(x){ x.addEventListener("input", render); x.addEventListener("change", render); }); lineNos.addEventListener("change", render);
  render();
};

BUILDERS["og-image-maker"]=function(root){
  var p=panel("Open Graph image — 1200 × 630");
  var title=textInput("Big headline","How the 375 tools get built");
  var sub=textInput("Supporting line","A phased, clean-room rebuild — everything runs in the browser.");
  var foot=textInput("Site / author line","toolnest.example");
  var bg=document.createElement("input"); bg.type="color"; bg.value="#111827";
  var bg2=document.createElement("input"); bg2.type="color"; bg2.value="#3730a3";
  var fg=document.createElement("input"); fg.type="color"; fg.value="#ffffff";
  var accent=document.createElement("input"); accent.type="color"; accent.value="#f5c518";
  p.appendChild(field("Title", title)); p.appendChild(field("Subtitle", sub)); p.appendChild(field("Footer", foot));
  [["Background start",bg],["Background end",bg2],["Text",fg],["Accent",accent]].forEach(function(f){ var wr=el("div","field"); wr.appendChild(el("label","",esc(f[0]))); f[1].style.width="100%"; f[1].style.height="40px"; wr.appendChild(f[1]); p.appendChild(wr); });
  var canvas=el("canvas","preview"); canvas.width=1200; canvas.height=630; canvas.style.maxWidth="100%"; p.appendChild(canvas);
  var m=msgBox();
  var row=btnRow(); row.appendChild(btn("Download PNG (1200×630)", true, function(){ canvas.toBlob(function(b){ download(b,"og-image.png"); },"image/png"); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function wrapText(ctx, text, maxW){ var words=text.split(/\s+/), lines=[], cur=""; words.forEach(function(w){ var t=cur? cur+" "+w : w; if(ctx.measureText(t).width>maxW&&cur){ lines.push(cur); cur=w; } else cur=t; }); if(cur) lines.push(cur); return lines; }
  function render(){
    var ctx=canvas.getContext("2d");
    var grad=ctx.createLinearGradient(0,0,1200,630); grad.addColorStop(0,bg.value); grad.addColorStop(1,bg2.value);
    ctx.fillStyle=grad; ctx.fillRect(0,0,1200,630);
    ctx.fillStyle=accent.value; ctx.fillRect(72,72,84,10);
    ctx.fillStyle=fg.value; ctx.textAlign="left"; ctx.textBaseline="top";
    ctx.font="800 66px system-ui, -apple-system, 'Segoe UI', sans-serif";
    var lines=wrapText(ctx, title.value||"Your title", 1056).slice(0,3);
    lines.forEach(function(ln,i){ ctx.fillText(ln, 72, 120+i*80); });
    ctx.font="400 30px system-ui, -apple-system, 'Segoe UI', sans-serif";
    ctx.globalAlpha=0.85;
    wrapText(ctx, sub.value||"", 1000).slice(0,2).forEach(function(ln,i){ ctx.fillText(ln, 72, 132+lines.length*80+i*42); });
    ctx.globalAlpha=1;
    ctx.font="600 24px system-ui, sans-serif"; ctx.fillStyle=accent.value;
    if(foot.value) ctx.fillText(foot.value, 72, 556);
  }
  [title,sub,foot,bg,bg2,fg,accent].forEach(function(x){ x.addEventListener("input", render); x.addEventListener("change", render); }); render();
};
