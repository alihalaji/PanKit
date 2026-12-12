/* Toolnest — Tool engines — shared helpers used by the tool builders
   (image canvas engine, PDF engine, audio/video engines, text/data helpers).
   Loaded before the per-category tool files.
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


/* ================= PHASE 2: TEXT SUITE ================= */
function splitWords(str){
  var m=String(str).replace(/([a-z0-9])([A-Z])/g,"$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g,"$1 $2").match(/[A-Za-z0-9]+/g);
  return m? m.map(function(w){return w.toLowerCase();}) : [];
}

function cap(w){ return w? w.charAt(0).toUpperCase()+w.slice(1) : w; }

function toCamel(s){ var w=splitWords(s); return w.map(function(x,i){ return i===0? x : cap(x); }).join(""); }

function toPascal(s){ return splitWords(s).map(cap).join(""); }

function toSnake(s){ return splitWords(s).join("_"); }

function toKebab(s){ return splitWords(s).join("-"); }

function toConstant(s){ return splitWords(s).join("_").toUpperCase(); }

function toDot(s){ return splitWords(s).join("."); }

function toPathCase(s){ return splitWords(s).join("/"); }

var SMALL_WORDS={a:1,an:1,the:1,and:1,but:1,or:1,nor:1,for:1,so:1,yet:1,at:1,by:1,in:1,of:1,on:1,to:1,up:1,via:1,with:1,from:1,into:1,over:1};

function toTitle(s){
  var words=String(s).toLowerCase().split(/(\s+)/);
  var real=words.filter(function(w){return w.trim();});
  return words.map(function(w,idx){
    if(!w.trim()) return w;
    var isFirst=words.slice(0,idx).join("").trim()==="";
    var isLast=words.slice(idx+1).join("").trim()==="";
    if(SMALL_WORDS[w] && !isFirst && !isLast) return w;
    return w.split("-").map(function(part){ return SMALL_WORDS[part] && !isFirst ? part : cap(part); }).join("-");
  }).join("");
}

function toSentenceCase(s){
  var t=String(s).toLowerCase();
  return t.replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, function(m){ return m.toUpperCase(); });
}

function slugify(s, sep){
  sep=sep||"-";
  var t=String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g, sep).replace(new RegExp("^"+(sep==="-"?"\\-":sep)+"|"+(sep==="-"?"\\-":sep)+"$","g"),"");
  return t.split(sep).filter(Boolean).join(sep);
}

function countSyllables(word){
  word=word.toLowerCase().replace(/[^a-z]/g,""); if(!word) return 0; if(word.length<=3) return 1;
  var v=word.replace(/e$/,"").match(/[aeiouy]+/g); return Math.max(1, v? v.length:1);
}

function inlineMd(s){
  s=esc(s);
  s=s.replace(/`([^`]+)`/g,"<code>$1</code>");
  s=s.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/__([^_]+)__/g,"<strong>$1</strong>");
  s=s.replace(/(^|[^*])\*([^*\n]+)\*/g,"$1<em>$2</em>").replace(/~~([^~]+)~~/g,"<del>$1</del>");
  s=s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return s;
}

function mdToHtml(md){
  var lines=String(md||"").split("\n"), out=[], inCode=false, codeBuf=[], inList=false, inOl=false;
  function closeList(){ if(inList){ out.push(inOl?"</ol>":"</ul>"); inList=false; } }
  for(var i=0;i<lines.length;i++){
    var line=lines[i];
    if(/^```/.test(line.trim())){ if(inCode){ out.push("<pre><code>"+esc(codeBuf.join("\n"))+"</code></pre>"); codeBuf=[]; inCode=false; } else { closeList(); inCode=true; } continue; }
    if(inCode){ codeBuf.push(line); continue; }
    var hm=line.match(/^(#{1,6})\s+(.*)$/);
    if(hm){ closeList(); var lvl=hm[1].length; out.push("<h"+lvl+">"+inlineMd(hm[2])+"</h"+lvl+">"); continue; }
    if(/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)){ closeList(); out.push("<hr/>"); continue; }
    if(/^>\s?/.test(line)){ closeList(); out.push("<blockquote>"+inlineMd(line.replace(/^>\s?/,""))+"</blockquote>"); continue; }
    var ul=line.match(/^\s*[-*+]\s+(.*)$/), ol=line.match(/^\s*\d+[.)]\s+(.*)$/);
    if(ul||ol){ var wantOl=!!ol; if(!inList||inOl!==wantOl){ closeList(); inList=true; inOl=wantOl; out.push(wantOl?"<ol>":"<ul>"); } out.push("<li>"+inlineMd((ul||ol)[1])+"</li>"); continue; }
    closeList();
    if(!line.trim()) continue;
    out.push("<p>"+inlineMd(line)+"</p>");
  }
  if(inCode) out.push("<pre><code>"+esc(codeBuf.join("\n"))+"</code></pre>");
  closeList();
  return out.join("\n");
}

function htmlToMd(html){
  var s=String(html||"");
  s=s.replace(/<br\s*\/?>/gi,"\n").replace(/<\/p>\s*<p[^>]*>/gi,"\n\n").replace(/<\/?p[^>]*>/gi,"\n\n");
  s=s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, function(m,lvl,txt){ return "\n\n"+"######".slice(0,+lvl)+" "+txt.replace(/<[^>]+>/g,"")+"\n\n"; });
  s=s.replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi,"**$1**").replace(/<b[^>]*>([\s\S]*?)<\/b>/gi,"**$1**");
  s=s.replace(/<em[^>]*>([\s\S]*?)<\/em>/gi,"*$1*").replace(/<i[^>]*>([\s\S]*?)<\/i>/gi,"*$1*");
  s=s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi,"`$1`");
  s=s.replace(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,"[$2]($1)");
  s=s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi,"- $1\n");
  s=s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, function(m,txt){ return "\n> "+txt.replace(/<[^>]+>/g,"")+"\n"; });
  s=s.replace(/<[^>]+>/g,"");
  var ta=document.createElement("textarea"); ta.innerHTML=s; s=ta.value;
  return s.replace(/\n{3,}/g,"\n\n").trim();
}

function ctrlSelect(container,label,opts,key,ctx,refresh,def){
  ctx.options[key]=def!=null?def:opts[0][0];
  var sel=select(opts, ctx.options[key]);
  sel.addEventListener("change", function(){ ctx.options[key]=sel.value; refresh(); });
  container.appendChild(field(label, sel)); return sel;
}

function ctrlCheck(container,label,key,ctx,refresh,def){
  ctx.options[key]=!!def;
  var cb=el("input"); cb.type="checkbox"; cb.checked=!!def;
  cb.addEventListener("change", function(){ ctx.options[key]=cb.checked; refresh(); });
  var l=el("label","ck"); l.appendChild(cb); l.appendChild(document.createTextNode(" "+label)); container.appendChild(l); return cb;
}

function ctrlText(container,label,key,ctx,refresh,def,ph){
  ctx.options[key]=def||"";
  var inp=textInput(ph||"", def||""); inp.addEventListener("input", function(){ ctx.options[key]=inp.value; refresh(); });
  container.appendChild(field(label, inp)); return inp;
}

function ctrlNum(container,label,key,ctx,refresh,def){
  ctx.options[key]=def;
  var inp=numInput(def); inp.addEventListener("input", function(){ ctx.options[key]=parseInt(inp.value,10)||def; refresh(); });
  container.appendChild(field(label, inp)); return inp;
}

function textTool(root,cfg){
  var p=panel(cfg.title||"Your text");
  var input=area(cfg.placeholder||"Paste or type your text…", true);
  if(cfg.sample!=null) input.value=cfg.sample;
  if(cfg.hideInput){ input.style.display="none"; }
  p.appendChild(field(cfg.inputLabel||"Input", input));
  var ctx={options:{}};
  var controlsWrap=el("div");
  p.appendChild(controlsWrap);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  if(cfg.outputLabel!==null) p.appendChild(el("h3","",esc(cfg.outputLabel||"Result")));
  var out=outBox(); p.appendChild(out);
  var previewDiv=null;
  if(cfg.preview){ p.appendChild(el("h3","","Rendered preview")); previewDiv=el("div","md-preview"); p.appendChild(previewDiv); }
  var m=msgBox();
  function run(){
    var txt=input.value;
    try{
      var result=cfg.transform(txt, ctx);
      var txtOut, htmlOut=null;
      if(result && typeof result==="object" && "text" in result){ txtOut=result.text; htmlOut=result.html; if(result.stats){ stats.hidden=false; stats.innerHTML=result.stats; } if(result.msg) msg(m,result.msgKind||"ok",result.msg); else hideMsg(m); }
      else { txtOut=String(result==null?"":result); stats.hidden=false; stats.innerHTML='<div class="k"><b>'+txt.length+'</b><span>Input characters</span></div><div class="k"><b>'+txtOut.length+'</b><span>Output characters</span></div><div class="k"><b>'+(txt.trim()?txt.trim().split(/\s+/).length:0)+'</b><span>Input words</span></div><div class="k"><b>'+(txtOut?txtOut.split("\n").length:0)+'</b><span>Output lines</span></div>'; hideMsg(m); }
      out.textContent=txtOut;
      if(previewDiv) previewDiv.innerHTML=htmlOut!=null?htmlOut:mdToHtml(txt);
    }catch(e){ msg(m,"err",e.message||String(e)); }
  }
  if(cfg.controls) cfg.controls(controlsWrap, ctx, run);
  var row=btnRow();
  if(cfg.manual) row.appendChild(btn(cfg.actionLabel||"Run", true, run));
  row.appendChild(btn("Copy result", false, function(){ if(out.textContent) copyText(out.textContent); }));
  row.appendChild(btn("Download .txt", false, function(){ if(out.textContent) downloadText(out.textContent,(currentTool?currentTool.slug:"text")+"-output.txt"); }));
  row.appendChild(btn("Use result as input", false, function(){ if(out.textContent){ input.value=out.textContent; run(); } }));
  row.appendChild(btn("Clear", false, function(){ input.value=""; run(); }));
  p.appendChild(row); p.appendChild(m);
  root.appendChild(p);
  if(!cfg.manual) input.addEventListener("input", run);
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; run(); toast("Loaded “"+f.name+"”"); }); };
  run();
  return {input:input,out:out,run:run,ctx:ctx};
}

function kvStats(pairs){ return pairs.map(function(pr){ return '<div class="k"><b>'+esc(String(pr[0]))+'</b><span>'+esc(pr[1])+'</span></div>'; }).join(""); }

function extractorTool(root, regexFn, sample, dedupeDefault){
  textTool(root,{title:"Extract from text", sample:sample, outputLabel:"Extracted — one per line",
    controls:function(c,ctx,refresh){ ctrlCheck(c,"Remove duplicates", "dedupe", ctx, refresh, dedupeDefault!==false); ctrlCheck(c,"Sort A–Z","sort",ctx,refresh,true); },
    transform:function(txt,ctx){
      var re=regexFn(); var matches=txt.match(re)||[];
      matches=matches.map(function(x){ return x.trim(); }).filter(Boolean);
      var total=matches.length;
      if(ctx.options.dedupe){ var seen={}; matches=matches.filter(function(x){ var k=x.toLowerCase(); if(seen[k]) return false; seen[k]=1; return true; }); }
      if(ctx.options.sort) matches.sort(function(a,b){return a.toLowerCase().localeCompare(b.toLowerCase());});
      return {text: matches.join("\n"), stats: kvStats([[total,"Found"],[matches.length,"After dedupe / sort"]]), msg: matches.length? total+" found · "+matches.length+" shown." : "Nothing found in that text." , msgKind: matches.length?"ok":"info"};
    }});
}

function caseTool(root, fn, sample){
  textTool(root,{title:"Convert case", sample:sample||"hello world from Toolnest — make this a variable name", transform:function(txt){ return fn(txt); }});
}

var SAMPLE_TEXT="The quick brown fox jumps over the lazy dog.\nPack my box with five dozen liquor jugs!\n\nHow vexingly quick daft zebras jump.";

var SAMPLE_LINES="banana\nApple\ncherry\napple\nBanana\n10 items\n2 items\nzebra";

var SAMPLE_CONTACT="Hi team, reach Ada at ada@example.com or bob.smith@company.co.uk. Visit https://example.com/docs and www.toolnest.example for details. Call +44 20 7946 0958 or 07700 900461. Follow #BuildInPublic and @ada_dev — order 42 costs £19.99 (20% off).";


/* ================= PHASE 2 (cont.): counters, markdown, fancy ================= */
function textStats(txt){
  var words=txt.trim()? txt.trim().split(/\s+/).filter(Boolean):[];
  var sentences=(txt.match(/[^.!?]+[.!?]+/g)||[]);
  var paras=txt.split(/\n\s*\n/).filter(function(x){return x.trim();});
  var lines=txt? txt.split("\n"):[];
  return {words:words, wordCount:words.length, sentences:sentences, sentenceCount:sentences.length, paras:paras, paraCount:paras.length, lines:lines, lineCount:lines.length, chars:txt.length, charsNoSpace:txt.replace(/\s/g,"").length, bytes:new TextEncoder().encode(txt).length};
}


/* Markdown suite */
var SAMPLE_MD="# My Document\n\nWelcome to **Toolnest**. This is *markdown* with a [link](https://example.com).\n\n## Shopping list\n\n- Coffee\n- Oat milk\n- `code beans`\n\n> A wise quote.\n\n1. First step\n2. Second step";


/* Diff builders (two inputs) */
function makeDiff(root, isMd){
  var p=panel(isMd?"Compare markdown documents":"Compare two texts");
  var grid=el("div","grid2"); var a=area("Original…",true); a.value=isMd?SAMPLE_MD:"# Title\n\nOriginal line."; var b=area("Changed…",true); b.value=isMd?SAMPLE_MD.replace("Coffee","Tea"):"# Title\n\nChanged line.\n\nNew paragraph."; var l=el("div"), r=el("div"); l.appendChild(field("Original",a)); r.appendChild(field("Changed",b)); grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var outWrap=el("div","out"); outWrap.style.padding="8px 0"; p.appendChild(outWrap);
  function diffLines(x,y){ var n=x.length, mm=y.length, dp=[]; for(var i=0;i<=n;i++) dp.push(new Array(mm+1).fill(0)); for(i=n-1;i>=0;i--) for(var j=mm-1;j>=0;j--) dp[i][j]=x[i]===y[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]); var res=[]; i=0; var j2=0; while(i<n&&j2<mm){ if(x[i]===y[j2]){res.push({t:" ",v:x[i]});i++;j2++;} else if(dp[i+1][j2]>=dp[i][j2+1]){res.push({t:"-",v:x[i]});i++;} else {res.push({t:"+",v:y[j2]});j2++;} } while(i<n) res.push({t:"-",v:x[i++]}); while(j2<mm) res.push({t:"+",v:y[j2++]}); return res; }
  function run(){ var res=diffLines(a.value.split("\n"), b.value.split("\n")); var added=res.filter(function(x){return x.t==="+";}).length, removed=res.filter(function(x){return x.t==="-";}).length; stats.hidden=false; stats.innerHTML=kvStats([[added,"Lines added"],[removed,"Lines removed"],[added+removed===0?"Identical":"Different","Verdict"]]); outWrap.innerHTML=res.map(function(x){ var cls=x.t==="+"?"diff-line diff-add":x.t==="-"?"diff-line diff-del":"diff-line"; return '<div class="'+cls+'">'+esc(x.t)+" "+esc(x.v)+"</div>"; }).join(""); }
  var row=btnRow(); row.appendChild(btn("Compare",true,run)); row.appendChild(btn("Swap sides",false,function(){ var t=a.value;a.value=b.value;b.value=t;run(); })); p.appendChild(row); root.appendChild(p); a.addEventListener("input",run); b.addEventListener("input",run); run();
}


/* Fancy text */
var BUBBLE="ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ⓪①②③④⑤⑥⑦⑧⑨";

var SCRIPT="𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵𝒶𝒷𝒸𝒹ℯ𝒻ℊ𝒽𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏";

var SMALLCAPS_MAP={a:"ᴀ",b:"ʙ",c:"ᴄ",d:"ᴅ",e:"ᴇ",f:"ꜰ",g:"ɢ",h:"ʜ",i:"ɪ",j:"ᴊ",k:"ᴋ",l:"ʟ",m:"ᴍ",n:"ɴ",o:"ᴏ",p:"ᴘ",q:"ǫ",r:"ʀ",s:"ꜱ",t:"ᴛ",u:"ᴜ",v:"ᴠ",w:"ᴡ",x:"x",y:"ʏ",z:"ᴢ"};

var UPSIDE_MAP={a:"ɐ",b:"q",c:"ɔ",d:"p",e:"ǝ",f:"ɟ",g:"ƃ",h:"ɥ",i:"ᴉ",j:"ɾ",k:"ʞ",l:"l",m:"ɯ",n:"u",o:"o",p:"d",q:"b",r:"ɹ",s:"s",t:"ʇ",u:"n",v:"ʌ",w:"ʍ",x:"x",y:"ʎ",z:"z","0":"0","1":"Ɩ","2":"ᄅ","3":"Ɛ","4":"ㄣ","5":"ϛ","6":"9","7":"ㄥ","8":"8","9":"6",".":"˙",",":"'","'":",","\"":",,","?":"¿","!":"¡","(" :")",")":"(","[":"]","]":"[","{":"}","}":"{","<":">",">":"<","&":"⅋","_":"‾"};

function mapRange(txt, capBase, lowBase, digBase){
  return txt.split("").map(function(ch){ var c=ch.charCodeAt(0); if(c>=65&&c<=90) return String.fromCodePoint(capBase+(c-65)); if(c>=97&&c<=122) return String.fromCodePoint(lowBase+(c-97)); if(digBase && c>=48&&c<=57) return String.fromCodePoint(digBase+(c-48)); return ch; }).join("");
}

function mapString(txt, table){
  var caps="ABCDEFGHIJKLMNOPQRSTUVWXYZ", lows="abcdefghijklmnopqrstuvwxyz", digs="0123456789"; var chars=table.split("");
  return txt.split("").map(function(ch){ var i=caps.indexOf(ch); if(i>-1) return chars[i]; i=lows.indexOf(ch); if(i>-1) return chars[26+i]; i=digs.indexOf(ch); if(i>-1 && chars[52+i]) return chars[52+i]; return ch; }).join("");
}

function toBold(s){ return mapRange(s,0x1D400,0x1D41A,0x1D7CE); }

function toItalic(s){ return s.split("").map(function(ch){ if(ch==="h") return "ℎ"; var c=ch.charCodeAt(0); if(c>=65&&c<=90) return String.fromCodePoint(0x1D434+(c-65)); if(c>=97&&c<=122) return String.fromCodePoint(0x1D44E+(c-97)); return ch; }).join(""); }

function toScript(s){ return mapString(s,SCRIPT); }

function toBubble(s){ return mapString(s,BUBBLE); }

function toSmallCaps(s){ return s.toLowerCase().split("").map(function(ch){ return SMALLCAPS_MAP[ch]||ch; }).join(""); }

function toStrike(s){ return s.split("").map(function(ch){ return ch==="\n"? ch : ch+"\u0336"; }).join(""); }

function toUpside(s){ return s.toLowerCase().split("").reverse().map(function(ch){ return UPSIDE_MAP[ch]||ch; }).join(""); }

function xorBytes(text,pwd){ var data=new TextEncoder().encode(text); var key=new TextEncoder().encode(pwd||"toolnest"); var out=new Uint8Array(data.length); for(var i=0;i<data.length;i++) out[i]=data[i]^key[i%key.length]^(i%251); return out; }

function bytesToB64(bytes){ var bin=""; bytes.forEach(function(b){bin+=String.fromCharCode(b);}); return btoa(bin); }

function b64ToBytes(b64){ var bin=atob(b64.trim()); var out=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i); return out; }

function wrapLines(text, max){
  var out=[]; String(text).split(/\n/).forEach(function(para){ if(!para.trim()){ out.push(""); return; } var words=para.split(/\s+/), line=""; words.forEach(function(w){ if((line+" "+w).trim().length>max){ out.push(line.trim()); line=w; } else line+=" "+w; }); if(line.trim()) out.push(line.trim()); }); return out;
}

async function makeTextPdf(root, isMd){
  var p=panel(isMd?"Markdown → PDF":"Text → PDF");
  var input=area(isMd?"Paste markdown…":"Paste plain text…", true); input.value=isMd?SAMPLE_MD:"Your text becomes a clean PDF.\n\nParagraphs are wrapped automatically, long documents flow onto new pages, and every page is numbered — all generated locally with pdf-lib.";
  p.appendChild(field(isMd?"Markdown":"Your text",input));
  var titleIn=textInput("Document title (optional)",""); p.appendChild(field("Title",titleIn));
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Create PDF & download",true,async function(){
    if(!libGuard("PDFLib","pdf-lib")) return;
    if(!input.value.trim()){ msg(m,"err","Add some text first."); return; }
    try{
      var doc=await PDFLib.PDFDocument.create(); var font=await doc.embedFont(PDFLib.StandardFonts.Helvetica); var bold=await doc.embedFont(PDFLib.StandardFonts.HelveticaBold); var mono=await doc.embedFont(PDFLib.StandardFonts.Courier);
      var W=612,H=792,M=54; var page=doc.addPage([W,H]); var y=H-M; var pageNo=1;
      function newPage(){ page.drawText("Page "+pageNo,{x:W/2-22,y:28,size:9,font:font,color:PDFLib.rgb(0.55,0.52,0.45)}); page=doc.addPage([W,H]); pageNo++; y=H-M; }
      function ensure(space){ if(y-space<M) newPage(); }
      function drawLine(txt,size,fnt,indent){ ensure(size+6); page.drawText(txt,{x:M+(indent||0),y:y-size,size:size,font:fnt,color:PDFLib.rgb(0.1,0.09,0.07)}); y-=(size+7); }
      if(titleIn.value.trim()){ drawLine(titleIn.value.trim().slice(0,80),20,bold,0); y-=8; }
      var rawLines=isMd? input.value.split("\n") : wrapLines(input.value,92);
      rawLines.forEach(function(line){
        if(isMd){
          var hm=line.match(/^(#{1,6})\s+(.*)$/);
          if(hm){ var lvl=hm[1].length; var clean=hm[2].replace(/[*_`]/g,""); y-=4; wrapLines(clean, lvl===1?52:62).forEach(function(wl){ drawLine(wl, lvl===1?18:lvl===2?15:13, bold,0); }); y-=2; return; }
          if(/^\s*[-*+]\s+/.test(line)){ wrapLines(line.replace(/^\s*[-*+]\s+/,""),84).forEach(function(wl,i){ drawLine((i===0?"•  ":"   ")+wl,11,font,12); }); return; }
          if(/^\s*\d+[.)]\s+/.test(line)){ wrapLines(line,84).forEach(function(wl){ drawLine(wl,11,font,12); }); return; }
          if(/^>\s?/.test(line)){ wrapLines(line.replace(/^>\s?/,""),84).forEach(function(wl){ drawLine(wl,11,font,18); }); return; }
          if(/^```/.test(line)) return;
          var clean2=line.replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1").replace(/`([^`]+)`/g,"$1").replace(/\[([^\]]+)\]\(([^)]+)\)/g,"$1 — $2");
          if(!clean2.trim()){ y-=7; ensure(10); return; }
          wrapLines(clean2,92).forEach(function(wl){ drawLine(wl,11,font,0); });
        } else {
          if(!line){ y-=7; ensure(10); return; }
          drawLine(line.slice(0,110),11,font,0);
        }
      });
      page.drawText("Page "+pageNo,{x:W/2-22,y:28,size:9,font:font,color:PDFLib.rgb(0.55,0.52,0.45)});
      var bytes=await doc.save(); download(new Blob([bytes],{type:"application/pdf"}), (isMd?"markdown":"text")+"-document.pdf"); msg(m,"ok","Created "+pageNo+"-page PDF — "+fmtBytes(bytes.length)+".");
    }catch(e){ msg(m,"err","PDF failed: "+e.message); }
  }));
  p.appendChild(row); root.appendChild(p);
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; toast("Loaded “"+f.name+"”"); }); };
}


/* ================= PHASE 3: DATA SUITE ================= */
function dSortDeep(o){ if(Array.isArray(o)) return o.map(dSortDeep); if(o && typeof o==="object"){ var r={}; Object.keys(o).sort().forEach(function(k){ r[k]=dSortDeep(o[k]); }); return r; } return o; }

function dType(v){ if(v===null) return "null"; if(Array.isArray(v)) return "array"; return typeof v; }

function dFmt(n){ if(n==null||typeof n!=="number"||isNaN(n)) return "—"; if(Number.isInteger(n)) return String(n); return String(Math.round(n*10000)/10000); }

function dFlattenInto(obj, prefix, sep, out){
  if(obj && typeof obj==="object"){
    if(Array.isArray(obj)){ if(!obj.length){ if(prefix) out[prefix]=[]; return; } obj.forEach(function(v,i){ dFlattenInto(v, prefix? prefix+sep+i : String(i), sep, out); }); return; }
    var keys=Object.keys(obj); if(!keys.length){ if(prefix) out[prefix]={}; return; }
    keys.forEach(function(k){ dFlattenInto(obj[k], prefix? prefix+sep+k : k, sep, out); });
  } else out[prefix]=obj;
}

function dUnflatten(flat, sep){
  var root={};
  Object.keys(flat).forEach(function(key){
    var parts=key.split(sep), cur=root;
    parts.forEach(function(part, i){
      var last=i===parts.length-1;
      if(last){ if(Array.isArray(cur)) cur[+part]=flat[key]; else cur[part]=flat[key]; }
      else {
        var existing=Array.isArray(cur)? cur[+part] : cur[part];
        if(existing==null || typeof existing!=="object"){ existing=/^\d+$/.test(parts[i+1])? [] : {}; if(Array.isArray(cur)) cur[+part]=existing; else cur[part]=existing; }
        cur=existing;
      }
    });
  });
  return root;
}

function dJsonStats(o){
  var keys=0, maxDepth=0, arrays=0, objects=0, strings=0, numbers=0, bools=0, nulls=0;
  (function walk(v,d){ maxDepth=Math.max(maxDepth,d);
    if(Array.isArray(v)){ arrays++; v.forEach(function(x){ walk(x,d+1); }); }
    else if(v && typeof v==="object"){ objects++; Object.keys(v).forEach(function(k){ keys++; walk(v[k],d+1); }); }
    else if(typeof v==="string") strings++; else if(typeof v==="number") numbers++; else if(typeof v==="boolean") bools++; else nulls++;
  })(o,1);
  return {keys:keys, depth:maxDepth, arrays:arrays, objects:objects, strings:strings, numbers:numbers, bools:bools, nulls:nulls};
}

function dTreeHtml(v){
  function node(val, label){
    var t=dType(val);
    if(t==="array"){
      var items=val.map(function(x,i){ return node(x, "["+i+"]"); }).join("");
      return '<details style="margin-left:16px"><summary style="cursor:pointer;padding:2px 0"><b>'+esc(label)+'</b> <span class="chip">array · '+val.length+'</span></summary>'+items+'</details>';
    }
    if(t==="object"){
      var keys=Object.keys(val);
      var items=keys.map(function(k){ return node(val[k], k); }).join("");
      return '<details style="margin-left:16px"><summary style="cursor:pointer;padding:2px 0"><b>'+esc(label)+'</b> <span class="chip">object · '+keys.length+' keys</span></summary>'+items+'</details>';
    }
    var disp= t==="string"? '"'+val+'"' : String(val);
    return '<div style="margin-left:16px;padding:2px 0"><b>'+esc(label)+'</b>: <span class="mono" style="font-size:13px">'+esc(disp)+'</span> <span class="chip">'+t+'</span></div>';
  }
  if(v && typeof v==="object") return node(v, "$");
  return '<div class="mono" style="font-size:13.5px">'+esc(JSON.stringify(v))+' <span class="chip">'+dType(v)+'</span></div>';
}

function dRenderResult(result, refs){
  var txtOut=null;
  if(typeof result==="string") txtOut=result;
  else if(result){
    txtOut=("text" in result)? result.text : null;
    if(result.stats){ refs.stats.hidden=false; refs.stats.innerHTML=result.stats; } else refs.stats.hidden=true;
    if(result.html!=null){ refs.custom.hidden=false; refs.custom.innerHTML=result.html; } else { refs.custom.hidden=true; refs.custom.innerHTML=""; }
    if(result.msg) msg(refs.m, result.msgKind||"ok", result.msg); else hideMsg(refs.m);
  }
  if(txtOut!=null){ refs.out.hidden=false; refs.out.textContent=txtOut; } else refs.out.hidden=true;
}

function jsonWorkbench(root, cfg){
  var p=panel(cfg.title||"JSON");
  var fi=fileInput(".json,application/json");
  var input=area(cfg.placeholder||"Paste JSON here…");
  if(cfg.sample!=null) input.value=cfg.sample;
  if(cfg.file!==false) p.appendChild(field("Open a JSON file", fi));
  p.appendChild(field(cfg.inputLabel||"JSON input", input));
  var ctx={options:{}};
  var controlsWrap=el("div"); p.appendChild(controlsWrap);
  var refs={stats:el("div","kv"), out:outBox(), custom:el("div"), m:msgBox()};
  refs.stats.hidden=true; refs.custom.style.marginTop="12px"; refs.custom.hidden=true;
  p.appendChild(refs.stats);
  p.appendChild(el("h3","",esc(cfg.outputLabel||"Result")));
  p.appendChild(refs.out); p.appendChild(refs.custom);
  function run(){
    try{
      var result;
      if(cfg.raw) result=cfg.transform(input.value, ctx);
      else { var val; try{ val=JSON.parse(input.value); }catch(pe){ throw new Error("Invalid JSON: "+pe.message); } result=cfg.transform(val, ctx, input.value); }
      dRenderResult(result, refs);
    }catch(e){ refs.out.hidden=false; refs.out.textContent=""; refs.custom.hidden=true; refs.stats.hidden=true; msg(refs.m,"err", e.message||String(e)); }
  }
  if(cfg.controls) cfg.controls(controlsWrap, ctx, run);
  var row=btnRow();
  if(cfg.manual) row.appendChild(btn(cfg.actionLabel||"Run", true, run));
  row.appendChild(btn("Copy result", false, function(){ if(refs.out.textContent) copyText(refs.out.textContent); }));
  if(cfg.download!==false) row.appendChild(btn("Download", false, function(){ if(refs.out.textContent) downloadText(refs.out.textContent, cfg.downloadName||"output.json", cfg.downloadType||"application/json"); }));
  row.appendChild(btn("Use result as input", false, function(){ if(refs.out.textContent){ input.value=refs.out.textContent; run(); } }));
  row.appendChild(btn("Clear", false, function(){ input.value=""; run(); }));
  p.appendChild(row); p.appendChild(refs.m); root.appendChild(p);
  if(!cfg.manual) input.addEventListener("input", run);
  fi.addEventListener("change", function(){ var f=fi.files[0]; if(f) f.text().then(function(t){ input.value=t; run(); }); });
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; run(); toast("Loaded “"+f.name+"”"); }); };
  run();
  return {input:input, out:refs.out, run:run, ctx:ctx};
}

function dEmitCsv(rows, delim, quoting){
  return rows.map(function(r){ return r.map(function(c){
    var s=String(c==null?"":c);
    if(quoting==="all") return '"'+s.replace(/"/g,'""')+'"';
    if(quoting==="none") return s.replace(/"/g,"").split(delim).join(" ");
    return (s.indexOf('"')>-1 || s.indexOf("\n")>-1 || (delim && s.indexOf(delim)>-1))? '"'+s.replace(/"/g,'""')+'"' : s;
  }).join(delim); }).join("\n");
}

function csvWorkbench(root, cfg){
  var p=panel(cfg.title||"CSV");
  var fi=fileInput(".csv,.tsv,.txt,text/csv");
  var input=area(cfg.placeholder||"Paste CSV here, open a file, or use the sample…");
  input.value=cfg.sample!=null? cfg.sample : SAMPLE_CSV;
  p.appendChild(field("Open a file", fi));
  p.appendChild(field(cfg.inputLabel||"CSV data", input));
  var ctx={options:{}};
  var delimSel=null;
  if(cfg.delim!==false && !cfg.fixedDelim){
    delimSel=select([["auto","Auto-detect"],[",","Comma ,"],[";","Semicolon ;"],["\t","Tab"],["|","Pipe |"]],"auto");
    delimSel.addEventListener("change", function(){ run(); });
    p.appendChild(field("Input delimiter", delimSel));
  }
  var controlsWrap=el("div"); p.appendChild(controlsWrap);
  var refs={stats:el("div","kv"), out:outBox(), custom:el("div"), m:msgBox()};
  refs.stats.hidden=true; refs.custom.style.marginTop="12px"; refs.custom.hidden=true;
  p.appendChild(refs.stats);
  p.appendChild(el("h3","",esc(cfg.outputLabel||"Result")));
  p.appendChild(refs.out); p.appendChild(refs.custom);
  var colSelects=[], currentHeaders=[];
  var api={ctx:ctx,
    delim:function(){ if(cfg.fixedDelim) return cfg.fixedDelim; return (delimSel && delimSel.value!=="auto")? delimSel.value : detectDelim(input.value); },
    headers:function(){ return currentHeaders; },
    addColumnSelect:function(label, key, opts){
      opts=opts||{};
      var sel=select([["0","—"]],"0");
      sel.addEventListener("change", function(){ ctx.options[key]=sel.value; run(); });
      var rec={sel:sel, key:key, opts:opts}; colSelects.push(rec);
      controlsWrap.appendChild(field(label, sel));
      return sel;
    }
  };
  function syncColumns(rows){
    currentHeaders=rows.length? rows[0].slice() : [];
    colSelects.forEach(function(rec){
      var prev=ctx.options[rec.key], s=rec.sel;
      s.innerHTML="";
      if(rec.opts.allowNone){ var o0=document.createElement("option"); o0.value=""; o0.textContent="(none)"; s.appendChild(o0); }
      currentHeaders.forEach(function(h,i){ var o=document.createElement("option"); o.value=String(i); o.textContent=(h===""? "Column "+(i+1) : h)+" · col "+(i+1); s.appendChild(o); });
      var def=rec.opts.defIndex!=null? String(rec.opts.defIndex) : (rec.opts.allowNone? "" : "0");
      var val=(prev!=null && prev!=="" && currentHeaders[+prev]!==undefined)? prev : def;
      if(!currentHeaders.length) val=rec.opts.allowNone? "" : "0";
      s.value=val; ctx.options[rec.key]=val;
    });
  }
  function run(){
    var rows=parseCSV(input.value, api.delim());
    syncColumns(rows);
    try{ dRenderResult(cfg.transform(rows, api), refs); }
    catch(e){ refs.out.hidden=false; refs.out.textContent=""; refs.custom.hidden=true; refs.stats.hidden=true; msg(refs.m,"err", e.message||String(e)); }
  }
  api.run=run;
  if(cfg.controls) cfg.controls(controlsWrap, ctx, run, api);
  var row=btnRow();
  if(cfg.manual) row.appendChild(btn(cfg.actionLabel||"Run", true, run));
  row.appendChild(btn("Copy result", false, function(){ if(refs.out.textContent) copyText(refs.out.textContent); }));
  if(cfg.download!==false) row.appendChild(btn("Download", false, function(){ if(refs.out.textContent) downloadText(refs.out.textContent, cfg.downloadName||"output.csv", cfg.downloadType||"text/csv;charset=utf-8"); }));
  row.appendChild(btn("Clear", false, function(){ input.value=""; run(); }));
  p.appendChild(row); p.appendChild(refs.m); root.appendChild(p);
  if(!cfg.manual) input.addEventListener("input", run);
  fi.addEventListener("change", function(){ var f=fi.files[0]; if(f) f.text().then(function(t){ input.value=t; run(); }); });
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; run(); toast("Loaded “"+f.name+"”"); }); };
  run();
  return {input:input, out:refs.out, run:run, ctx:ctx, api:api};
}

function dTableHtml(headers, bodyRows, maxRows){
  maxRows=maxRows||200;
  var html='<div class="tbl-wrap"><table class="tbl"><thead><tr>'+headers.map(function(h){ return "<th>"+esc(h)+"</th>"; }).join("")+"</tr></thead><tbody>";
  bodyRows.slice(0,maxRows).forEach(function(r){ html+="<tr>"+headers.map(function(_,ci){ return "<td>"+esc(r[ci]==null?"":r[ci])+"</td>"; }).join("")+"</tr>"; });
  html+="</tbody></table></div>";
  if(bodyRows.length>maxRows) html+='<p style="color:var(--ink2);font-size:13px;margin:8px 0 0">Showing first '+maxRows+' of '+bodyRows.length+' rows — downloads and exports include all of them.</p>';
  return html;
}

var SAMPLE_JSON='[{"name":"Ada Lovelace","team":"Engineering","score":98,"active":true},{"name":"Grace Hopper","team":"Engineering","score":95,"active":true},{"name":"Alan Turing","team":"Research","score":99,"active":false}]';

var SAMPLE_JSON_NESTED='{"user":{"name":"Ada","address":{"city":"London","postcode":"N1"}},"tags":["math","code"],"orders":[{"id":1,"total":42.5},{"id":2,"total":17}]}';

var SAMPLE_NUMBERS="12, 15, 15, 18, 21, 21, 21, 24, 27, 30, 33, 36, 42, 48, 55, 61, 72, 84, 96, 120";

function dSqlIdent(name, dialect){ if(dialect==="mysql") return "`"+String(name).replace(/`/g,"``")+"`"; return '"'+String(name).replace(/"/g,'""')+'"'; }

function dSqlValue(v, type){
  if(v==null || v==="") return "NULL";
  if(type==="number") return String(v);
  if(type==="boolean") return (v===true||v==="true")? "1":"0";
  return "'"+String(v).replace(/'/g,"''")+"'";
}

function dSqlScript(headers, types, rowsValues, tableName, dialect, withCreate){
  var lines=[];
  if(withCreate){
    lines.push("CREATE TABLE "+dSqlIdent(tableName,dialect)+" (");
    lines.push(headers.map(function(h,i){ var t=types[i]==="number"? (rowsValues.some(function(r){ return r[i]!=null && r[i]!=="" && !Number.isInteger(Number(r[i])); })? "REAL":"INTEGER") : types[i]==="boolean"? "BOOLEAN" : "TEXT"; return "  "+dSqlIdent(h||("col_"+(i+1)),dialect)+" "+t; }).join(",\n"));
    lines.push(");");
    lines.push("");
  }
  var CH=100;
  for(var s=0;s<rowsValues.length;s+=CH){
    var chunk=rowsValues.slice(s,s+CH);
    lines.push("INSERT INTO "+dSqlIdent(tableName,dialect)+" ("+headers.map(function(h){ return dSqlIdent(h,dialect); }).join(", ")+") VALUES");
    lines.push(chunk.map(function(r){ return "  ("+r.map(function(v,i){ return dSqlValue(v, types[i]); }).join(", ")+")"; }).join(",\n")+";");
  }
  return lines.join("\n");
}


/* ---------- CSV tools ---------- */
function dIsMissing(v, loose){ if(v==null) return true; var s=String(v).trim(); if(s==="") return true; if(loose && /^(na|null|n\/a|-|--)$/i.test(s)) return true; return false; }

function dColType(vals){
  var present=vals.filter(function(v){ return !dIsMissing(v); });
  if(!present.length) return "empty";
  var num=present.filter(function(v){ return !isNaN(Number(String(v).replace(/,/g,""))); }).length;
  if(num/present.length>=0.8) return "number";
  var bool=present.filter(function(v){ return /^(true|false|yes|no)$/i.test(String(v).trim()); }).length;
  if(bool===present.length) return "boolean";
  var date=present.filter(function(v){ return /^\d{4}-\d{2}-\d{2}/.test(String(v)) || /^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(String(v)); }).length;
  if(date/present.length>=0.8) return "date";
  return "text";
}


/* ---------- Mock data ---------- */
var MOCK_FIRST=["Ada","Grace","Alan","Edsger","Barbara","Donald","Radia","Linus","Margaret","Dennis","Ken","Bjarne","Guido","James","Yukihiro","Brendan","Anders","Katherine","Anita","Frances","Mary","Claude","Dana","Robin","Sam"];

var MOCK_LAST=["Lovelace","Hopper","Turing","Dijkstra","Liskov","Knuth","Perlman","Torvalds","Hamilton","Ritchie","Thompson","Stroustrup","van Rossum","Gosling","Matsumoto","Eich","Hejlsberg","Johnson","Borg","Allen","Shannon","Kim","Patel","Garcia","Novak"];

var MOCK_COMPANY=["Northwind","Acme","Globex","Initech","Umbrella","Stark","Wayne","Cyberdyne","Hooli","Pied Piper","Aperture","Wonka","Gekko","Tyrell","Oceanic","Dunder Mifflin"];

var MOCK_SUFFIX=["Labs","Systems","Ltd","Inc","Group","Works","Studio","Partners"];

var MOCK_JOB=["Engineer","Designer","Manager","Analyst","Developer","Consultant","Writer","Teacher","Scientist","Producer"];

var MOCK_PLACE=[["London","UK"],["New York","USA"],["Berlin","Germany"],["Toronto","Canada"],["Sydney","Australia"],["Tokyo","Japan"],["Paris","France"],["Austin","USA"],["Dublin","Ireland"],["Oslo","Norway"],["Lisbon","Portugal"],["Auckland","New Zealand"]];

var MOCK_FIELDS=[
 ["id","ID"],["first_name","First name"],["last_name","Last name"],["full_name","Full name"],["email","Email"],["phone","Phone"],["company","Company"],["job","Job title"],["city","City"],["country","Country"],["signup_date","Signup date"],["amount","Amount"],["active","Active (true/false)"]
];

function dRng(seed){ var a=(seed>>>0)||12345; return function(){ a|=0; a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }

function dMockRows(count, fields, seed){
  var rnd=dRng(seed);
  function pick(arr){ return arr[Math.floor(rnd()*arr.length)]; }
  var rows=[];
  for(var i=0;i<count;i++){
    var first=pick(MOCK_FIRST), last=pick(MOCK_LAST), place=pick(MOCK_PLACE), o={};
    fields.forEach(function(f){
      switch(f){
        case "id": o.id=i+1; break;
        case "first_name": o.first_name=first; break;
        case "last_name": o.last_name=last; break;
        case "full_name": o.full_name=first+" "+last; break;
        case "email": o.email=(first+"."+last.replace(/\s+/g,"")).toLowerCase()+"@example.com"; break;
        case "phone": o.phone="+1 555-01"+String(10+Math.floor(rnd()*89)); break;
        case "company": o.company=pick(MOCK_COMPANY)+" "+pick(MOCK_SUFFIX); break;
        case "job": o.job=pick(MOCK_JOB); break;
        case "city": o.city=place[0]; break;
        case "country": o.country=place[1]; break;
        case "signup_date": var d=new Date(Date.UTC(2023,0,1)+Math.floor(rnd()*1095)*86400000); o.signup_date=d.toISOString().slice(0,10); break;
        case "amount": o.amount=Math.round((10+rnd()*990)*100)/100; break;
        case "active": o.active=rnd()>0.3; break;
      }
    });
    rows.push(o);
  }
  return rows;
}

function mockTool(root, fixedFormat){
  var p=panel(fixedFormat==="csv"? "Generate mock CSV data" : "Build a mock dataset");
  var checks={};
  var grid=el("div");
  MOCK_FIELDS.forEach(function(f){
    var cb=el("input"); cb.type="checkbox";
    cb.checked=["id","full_name","email","company","city","amount"].indexOf(f[0])>-1;
    checks[f[0]]=cb;
    var l=el("label","ck"); l.appendChild(cb); l.appendChild(document.createTextNode(" "+f[1])); grid.appendChild(l);
  });
  p.appendChild(field("Fields to include", grid));
  var count=numInput(10), seedIn=numInput(42);
  var fmtSel=fixedFormat? null : select([["csv","CSV"],["json","JSON"]],"csv");
  var g2=el("div","grid2"); var gl=el("div"), gr=el("div");
  gl.appendChild(field("Rows (1–1000)", count)); gr.appendChild(field("Seed — same seed, same data", seedIn));
  g2.appendChild(gl); g2.appendChild(gr); p.appendChild(g2);
  if(fmtSel) p.appendChild(field("Format", fmtSel));
  var out=outBox(); p.appendChild(out);
  var m=msgBox(); p.appendChild(m);
  function chosen(){ return MOCK_FIELDS.map(function(f){ return f[0]; }).filter(function(k){ return checks[k].checked; }); }
  function gen(){
    var fields=chosen();
    if(!fields.length){ msg(m,"err","Tick at least one field."); return; }
    var n=Math.max(1, Math.min(1000, parseInt(count.value,10)||10));
    var rows=dMockRows(n, fields, parseInt(seedIn.value,10)||42);
    var format=fixedFormat||fmtSel.value;
    if(format==="csv"){
      var table=[fields].concat(rows.map(function(o){ return fields.map(function(k){ return o[k]; }); }));
      out.textContent=dEmitCsv(table, ",", "minimal");
    } else out.textContent=JSON.stringify(rows, null, 2);
    hideMsg(m);
    toast("Generated "+n+" rows");
  }
  var row=btnRow();
  row.appendChild(btn("Generate data", true, gen));
  row.appendChild(btn("Copy", false, function(){ if(out.textContent) copyText(out.textContent); }));
  row.appendChild(btn("Download", false, function(){ if(!out.textContent) return; var format=fixedFormat||fmtSel.value; if(format==="csv") downloadText(out.textContent, "mock-data.csv", "text/csv;charset=utf-8"); else downloadText(out.textContent, "mock-data.json", "application/json"); }));
  p.appendChild(row); root.appendChild(p);
  gen();
}


/* ---------- YAML ⇄ JSON ---------- */
function dYamlScalar(s){
  s=String(s).trim();
  if(s==="") return null;
  if(s.length>=2 && s.charAt(0)==='"' && s.charAt(s.length-1)==='"'){ try{ return JSON.parse(s); }catch(e){ return s.slice(1,-1); } }
  if(s.length>=2 && s.charAt(0)==="'" && s.charAt(s.length-1)==="'") return s.slice(1,-1).replace(/''/g,"'");
  if(s==="true"||s==="True"||s==="TRUE") return true;
  if(s==="false"||s==="False"||s==="FALSE") return false;
  if(s==="null"||s==="Null"||s==="~") return null;
  if(/^-?\d+$/.test(s)) return parseInt(s,10);
  if(/^-?\d*\.\d+$/.test(s)) return parseFloat(s);
  if(s.charAt(0)==="[" && s.charAt(s.length-1)==="]"){ var inner=s.slice(1,-1).trim(); if(!inner) return []; return inner.split(",").map(function(x){ return dYamlScalar(x); }); }
  if(s.charAt(0)==="{" && s.charAt(s.length-1)==="}"){ var inner2=s.slice(1,-1).trim(), o={}; if(inner2) inner2.split(",").forEach(function(pair){ var ix=pair.indexOf(":"); if(ix>-1) o[pair.slice(0,ix).trim()]=dYamlScalar(pair.slice(ix+1)); }); return o; }
  return s;
}

function dParseYaml(text){
  var lines=[];
  String(text).split("\n").forEach(function(raw){
    if(!raw.trim()) return;
    var noTrail=raw.replace(/\s+$/,"");
    var indent=noTrail.match(/^ */)[0].length;
    var content=noTrail.slice(indent);
    if(content.charAt(0)==="#") return;
    lines.push({indent:indent, content:content});
  });
  if(!lines.length) return null;
  var pos={i:0};
  function isItem(c){ return c.charAt(0)==="-" && (c.length===1 || c.charAt(1)===" "); }
  function parseBlock(indent){
    var first=lines[pos.i]; if(!first) return null;
    if(isItem(first.content)){
      var arr=[];
      while(pos.i<lines.length){
        var ln=lines[pos.i];
        if(ln.indent!==indent || !isItem(ln.content)) break;
        var rest=ln.content.slice(1).replace(/^ /,"");
        if(!rest){ pos.i++; var nxt=lines[pos.i]; arr.push(nxt? parseBlock(nxt.indent) : null); }
        else { lines[pos.i]={indent:indent+2, content:rest}; arr.push(parseBlock(indent+2)); }
      }
      return arr;
    }
    var obj={}, any=false;
    while(pos.i<lines.length){
      var l2=lines[pos.i];
      if(l2.indent!==indent || isItem(l2.content)) break;
      var m=l2.content.match(/^([^:]+):\s*(.*)$/);
      if(!m) break;
      any=true;
      var key=m[1].trim(), valStr=m[2];
      pos.i++;
      if(valStr) obj[key]=dYamlScalar(valStr);
      else {
        var nx=lines[pos.i];
        if(nx && nx.indent>indent) obj[key]=parseBlock(nx.indent);
        else if(nx && nx.indent===indent && isItem(nx.content)) obj[key]=parseBlock(indent);
        else obj[key]=null;
      }
    }
    if(any) return obj;
    var single=lines[pos.i]; pos.i++;
    return dYamlScalar(single.content);
  }
  return parseBlock(lines[0].indent);
}

function dYamlScalarOut(v){
  if(v===null) return "null";
  if(typeof v==="number"||typeof v==="boolean") return String(v);
  var s=String(v);
  if(s==="") return '""';
  if(/[:#\[\]{}&*!|>'"%@`,]/.test(s) || /^\s|\s$/.test(s) || /^(true|false|null|~)$/i.test(s) || /^-?\d/.test(s) || s.indexOf(" - ")>-1 || s.charAt(0)==="-") return JSON.stringify(s);
  return s;
}

function dEmitYaml(v, indent){
  var pad=""; for(var i=0;i<indent;i++) pad+=" ";
  if(Array.isArray(v)){
    if(!v.length) return pad+"[]";
    return v.map(function(item){
      if(item && typeof item==="object"){
        var inner=dEmitYaml(item, indent+2).split("\n");
        inner[0]=pad+"- "+inner[0].slice(indent+2);
        return inner.join("\n");
      }
      return pad+"- "+dYamlScalarOut(item);
    }).join("\n");
  }
  if(v && typeof v==="object"){
    var keys=Object.keys(v);
    if(!keys.length) return pad+"{}";
    return keys.map(function(k){
      var val=v[k];
      if(val && typeof val==="object"){
        if(Array.isArray(val) && val.length && typeof val[0]!=="object") return pad+k+": ["+val.map(dYamlScalarOut).join(", ")+"]";
        if(Array.isArray(val) && !val.length) return pad+k+": []";
        return pad+k+":\n"+dEmitYaml(val, indent+2);
      }
      return pad+k+": "+dYamlScalarOut(val);
    }).join("\n");
  }
  return pad+dYamlScalarOut(v);
}


/* ---------- Statistics tools ---------- */
function dParseNumbers(text){
  var toks=String(text).split(/[\s,;]+/).filter(function(t){ return t!==""; });
  var nums=[], bad=0;
  toks.forEach(function(t){ var n=Number(t); if(isNaN(n)) bad++; else nums.push(n); });
  return {nums:nums, bad:bad, total:toks.length};
}

function dPercentile(sorted, p){
  if(!sorted.length) return NaN;
  if(sorted.length===1) return sorted[0];
  var rank=(p/100)*(sorted.length-1), lo=Math.floor(rank), hi=Math.ceil(rank);
  return lo===hi? sorted[lo] : sorted[lo]+(sorted[hi]-sorted[lo])*(rank-lo);
}

function dNearestRank(sorted, p){
  if(!sorted.length) return NaN;
  if(p<=0) return sorted[0];
  var i=Math.ceil(p/100*sorted.length);
  return sorted[Math.max(0, Math.min(sorted.length-1, i-1))];
}

function dStatsCalc(nums){
  var sorted=nums.slice().sort(function(a,b){ return a-b; });
  var n=nums.length, sum=nums.reduce(function(a,b){ return a+b; },0), mean=sum/n;
  var freq={}, modes=[], maxF=0;
  nums.forEach(function(x){ freq[x]=(freq[x]||0)+1; if(freq[x]>maxF) maxF=freq[x]; });
  Object.keys(freq).forEach(function(k){ if(freq[k]===maxF && maxF>1) modes.push(Number(k)); });
  var ss=nums.reduce(function(a,x){ return a+(x-mean)*(x-mean); },0);
  return {n:n, sum:sum, mean:mean, sorted:sorted, median:dPercentile(sorted,50), modes:modes, min:sorted[0], max:sorted[n-1], range:sorted[n-1]-sorted[0],
    q1:dPercentile(sorted,25), q3:dPercentile(sorted,75), varPop:ss/n, varSample:n>1? ss/(n-1):NaN, ss:ss};
}

function numTool(root, cfg){
  var p=panel(cfg.title||"Numbers");
  var input=area(cfg.placeholder||"Type or paste numbers — separated by commas, spaces or new lines…", true);
  input.value=cfg.sample!=null? cfg.sample : SAMPLE_NUMBERS;
  p.appendChild(field("Your numbers", input));
  var ctx={options:{}};
  var controlsWrap=el("div"); p.appendChild(controlsWrap);
  var refs={stats:el("div","kv"), out:outBox(), custom:el("div"), m:msgBox()};
  refs.stats.hidden=true; refs.custom.hidden=true; refs.custom.style.marginTop="12px";
  p.appendChild(refs.stats); p.appendChild(el("h3","","Result")); p.appendChild(refs.out); p.appendChild(refs.custom);
  function run(){
    var parsed=dParseNumbers(input.value);
    try{
      if(parsed.nums.length<1) throw new Error("No numbers found — type values like 12, 15, 21 separated by commas, spaces or lines.");
      var result=cfg.transform(parsed.nums, ctx, parsed);
      dRenderResult(result, refs);
      if(parsed.bad) msg(refs.m,"info", parsed.bad+" token(s) weren't numbers and were ignored.");
    }catch(e){ refs.out.textContent=""; refs.stats.hidden=true; msg(refs.m,"err", e.message||String(e)); }
  }
  if(cfg.controls) cfg.controls(controlsWrap, ctx, run);
  var row=btnRow();
  row.appendChild(btn("Copy result", false, function(){ if(refs.out.textContent) copyText(refs.out.textContent); }));
  row.appendChild(btn("Download .txt", false, function(){ if(refs.out.textContent) downloadText(refs.out.textContent, (currentTool?currentTool.slug:"statistics")+"-result.txt"); }));
  p.appendChild(row); p.appendChild(refs.m); root.appendChild(p);
  input.addEventListener("input", run);
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; run(); toast("Loaded “"+f.name+"”"); }); };
  run();
}


/* ================= PHASE 4: DEVELOPER SUITE ================= */
function vBytes(s){ return new TextEncoder().encode(String(s)); }

function vText(bytes){ return new TextDecoder().decode(bytes); }

function vHex(bytes, sep, upper){ var parts=[]; for(var i=0;i<bytes.length;i++){ var h=bytes[i].toString(16); if(h.length<2) h="0"+h; parts.push(upper? h.toUpperCase():h); } return parts.join(sep==null?" ":sep); }

function vParseHex(str){
  var s=String(str).replace(/0x/gi,"").replace(/[^0-9a-fA-F]/g,"");
  if(!s.length) throw new Error("No hex digits found.");
  if(s.length%2) throw new Error("Odd number of hex digits ("+s.length+") — hex needs pairs of digits.");
  var out=new Uint8Array(s.length/2);
  for(var i=0;i<out.length;i++) out[i]=parseInt(s.substr(i*2,2),16);
  return out;
}

function vB64FromBytes(bytes){ var bin="", CH=8192; for(var i=0;i<bytes.length;i+=CH){ bin+=String.fromCharCode.apply(null, bytes.subarray(i,i+CH)); } return btoa(bin); }

function vBytesFromB64(s, urlSafe){
  var t=String(s).replace(/\s/g,"");
  if(urlSafe||/[-_]/.test(t)) t=t.replace(/-/g,"+").replace(/_/g,"/");
  t=t.replace(/[^A-Za-z0-9+/=]/g,"");
  while(t.length%4) t+="=";
  var bin; try{ bin=atob(t); }catch(e){ throw new Error("That isn't valid Base64."); }
  var out=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i);
  return out;
}

function vB64UrlFromBytes(bytes){ return vB64FromBytes(bytes).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""); }

function vRandBelow(max){ var arr=new Uint32Array(1); var limit=Math.floor(4294967296/max)*max; do{ crypto.getRandomValues(arr); }while(arr[0]>=limit); return arr[0]%max; }

function vRandString(len, alphabet){ var s=""; for(var i=0;i<len;i++) s+=alphabet[vRandBelow(alphabet.length)]; return s; }

function vSha(algo, data){ return crypto.subtle.digest(algo, data).then(function(h){ return vHex(new Uint8Array(h),"",false); }); }

function vMd5(bytes){
  function rl(v,b){ return (v<<b)|(v>>>(32-b)); }
  var S=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  var K=[], i; for(i=0;i<64;i++) K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296);
  var origLen=bytes.length, padded=new Uint8Array(((origLen+8)>>6<<6)+64);
  padded.set(bytes); padded[origLen]=0x80;
  var dv=new DataView(padded.buffer), bitLen=origLen*8;
  dv.setUint32(padded.length-8, bitLen>>>0, true); dv.setUint32(padded.length-4, Math.floor(bitLen/4294967296), true);
  var a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476, M=new Uint32Array(16);
  for(var off=0;off<padded.length;off+=64){
    for(var j=0;j<16;j++) M[j]=dv.getUint32(off+j*4,true);
    var A=a0,B=b0,C=c0,D=d0;
    for(var k=0;k<64;k++){
      var F,g;
      if(k<16){ F=(B&C)|(~B&D); g=k; } else if(k<32){ F=(D&B)|(~D&C); g=(5*k+1)%16; }
      else if(k<48){ F=B^C^D; g=(3*k+5)%16; } else { F=C^(B|~D); g=(7*k)%16; }
      var tmp=D; D=C; C=B; B=(B+rl((A+F+K[k]+M[g]),S[k]))>>>0; A=tmp;
    }
    a0=(a0+A)>>>0; b0=(b0+B)>>>0; c0=(c0+C)>>>0; d0=(d0+D)>>>0;
  }
  var out=new Uint8Array(16), odv=new DataView(out.buffer);
  odv.setUint32(0,a0,true); odv.setUint32(4,b0,true); odv.setUint32(8,c0,true); odv.setUint32(12,d0,true);
  return vHex(out,"",false);
}

var V_B32A="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function vB32Encode(bytes, pad){
  var out="", i, buffer=0, bits=0;
  for(i=0;i<bytes.length;i++){ buffer=(buffer<<8)|bytes[i]; bits+=8; while(bits>=5){ out+=V_B32A[(buffer>>>(bits-5))&31]; bits-=5; } }
  if(bits>0) out+=V_B32A[(buffer<<(5-bits))&31];
  if(pad!==false){ while(out.length%8) out+="="; }
  return out;
}

function vB32Decode(str){
  var s=String(str).toUpperCase().replace(/[\s=]/g,""), buffer=0, bits=0, out=[];
  for(var i=0;i<s.length;i++){
    var v=V_B32A.indexOf(s[i]); if(v<0) throw new Error("Invalid Base32 character: "+s[i]);
    buffer=(buffer<<5)|v; bits+=5;
    if(bits>=8){ out.push((buffer>>>(bits-8))&255); bits-=8; }
  }
  return new Uint8Array(out);
}

var V_MORSE={A:".-",B:"-...",C:"-.-.",D:"-..",E:".",F:"..-.",G:"--.",H:"....",I:"..",J:".---",K:"-.-",L:".-..",M:"--",N:"-.",O:"---",P:".--.",Q:"--.-",R:".-.",S:"...",T:"-",U:"..-",V:"...-",W:".--",X:"-..-",Y:"-.--",Z:"--..","0":"-----","1":".----","2":"..---","3":"...--","4":"....-","5":".....","6":"-....","7":"--...","8":"---..","9":"----.",".":".-.-.-",",":"--..--","?":"..--..","'":".----.","!":"-.-.--","/":"-..-.","(":"-.--.",")":"-.--.-","&":".-...",":":"---...",";":"-.-.-.","=":"-...-","+":".-.-.","-":"-....-","_":"..--.-",'"':".-..-.","$":"...-..-","@":".--.-."," ":"/"};

var V_MORSE_REV={};
 Object.keys(V_MORSE).forEach(function(k){ if(k!==" ") V_MORSE_REV[V_MORSE[k]]=k; });

var V_ENTITIES={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"," ":"&nbsp;","©":"&copy;","®":"&reg;","™":"&trade;","€":"&euro;","£":"&pound;","¥":"&yen;","¢":"&cent;","§":"&sect;","°":"&deg;","±":"&plusmn;","×":"&times;","÷":"&divide;","½":"&frac12;","¼":"&frac14;","¾":"&frac34;","¡":"&iexcl;","¿":"&iquest;","–":"&ndash;","—":"&mdash;","‘":"&lsquo;","’":"&rsquo;","“":"&ldquo;","”":"&rdquo;","•":"&bull;","…":"&hellip;","←":"&larr;","→":"&rarr;","↑":"&uarr;","↓":"&darr;","✓":"&#10003;","★":"&#9733;","♥":"&#10084;"};

/* ---------- Formatters & minifiers ---------- */
var V_SQL_KW=/\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|JOIN|LEFT JOIN|RIGHT JOIN|INNER JOIN|FULL JOIN|CROSS JOIN|ON|AND|OR|NOT|IN|IS|NULL|AS|DISTINCT|UNION|UNION ALL|INSERT INTO|VALUES|UPDATE|SET|DELETE|CREATE TABLE|ALTER TABLE|DROP TABLE|CASE|WHEN|THEN|ELSE|END|BETWEEN|LIKE|EXISTS|COUNT|SUM|AVG|MIN|MAX)\b/gi;

function vFormatSql(sql){
  var s=String(sql).replace(/--.*$/gm,"").replace(/\/\*[\s\S]*?\*\//g," ").replace(/\s+/g," ").trim();
  s=s.replace(V_SQL_KW, function(m){ return m.toUpperCase(); });
  s=s.replace(/\s*(FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|UNION ALL|UNION|VALUES|SET)\b/g, "\n$1");
  s=s.replace(/\s*(LEFT JOIN|RIGHT JOIN|INNER JOIN|FULL JOIN|CROSS JOIN|JOIN)\b/g, "\n  $1");
  s=s.replace(/,/g, ",\n  ").replace(/\(\s+/g,"(").replace(/\s+\)/g,")");
  s=s.replace(/;$/, ";\n");
  return s.split("\n").map(function(l){ return l.replace(/\s+$/,""); }).join("\n").replace(/^\s+/, "  ").replace(/^/, "");
}

function vXmlPretty(node, indent, out){
  var pad=""; for(var i=0;i<indent;i++) pad+="  ";
  for(var n=0;n<node.childNodes.length;n++){
    var ch=node.childNodes[n];
    if(ch.nodeType===3){ var t=ch.nodeValue.trim(); if(t) out.push(pad+esc(t)===t? pad+t : pad+t); }
    else if(ch.nodeType===8){ out.push(pad+"<!--"+ch.nodeValue+"-->"); }
    else if(ch.nodeType===1){
      var attrs=""; for(var a=0;a<ch.attributes.length;a++) attrs+=" "+ch.attributes[a].name+'="'+ch.attributes[a].value.replace(/"/g,"&quot;")+'"';
      var kids=[]; for(var k=0;k<ch.childNodes.length;k++){ if(ch.childNodes[k].nodeType===1||(ch.childNodes[k].nodeType===3&&ch.childNodes[k].nodeValue.trim())) kids.push(ch.childNodes[k]); }
      if(!kids.length) out.push(pad+"<"+ch.tagName+attrs+"/>");
      else if(kids.length===1&&kids[0].nodeType===3) out.push(pad+"<"+ch.tagName+attrs+">"+kids[0].nodeValue.trim()+"</"+ch.tagName+">");
      else { out.push(pad+"<"+ch.tagName+attrs+">"); vXmlPretty(ch, indent+1, out); out.push(pad+"</"+ch.tagName+">"); }
    }
  }
}

function vParseXml(txt){ var doc=new DOMParser().parseFromString(txt,"application/xml"); var err=doc.querySelector("parsererror"); return {doc:doc, err:err? err.textContent.replace(/\s+/g," ").trim() : null}; }

function vFormatHtml(html, indentSize){
  var voidEls={area:1,base:1,br:1,col:1,embed:1,hr:1,img:1,input:1,link:1,meta:1,param:1,source:1,track:1,wbr:1};
  var tokens=String(html).replace(/<!--[\s\S]*?-->/g,function(m){ return "\u0001"+m+"\u0002"; }).split(/(<[^>]+>)/g).filter(function(t){ return t!==""; });
  var out=[], depth=0;
  function pad(){ var s=""; for(var i=0;i<depth*indentSize;i++) s+=" "; return s; }
  tokens.forEach(function(tok){
    var isTag=/^</.test(tok);
    if(!isTag){ var t=tok.trim().replace(/\s+/g," "); if(t) out.push(pad()+t.replace(/\u0001/g,"").replace(/\u0002/g,"")); return; }
    var comment=tok.indexOf("\u0001<!--")===0||tok.indexOf("<!--")===0;
    var close=/^<\//.test(tok), selfClose=/\/>$/.test(tok), decl=/^<!/.test(tok)||/^<\?/.test(tok);
    var nameM=tok.match(/^<\/?\s*([a-zA-Z0-9-]+)/); var name=nameM? nameM[1].toLowerCase():"";
    if(close) depth=Math.max(0,depth-1);
    out.push(pad()+tok.replace(/\u0001/g,"").replace(/\u0002/g,""));
    if(!close&&!selfClose&&!decl&&!comment&&!voidEls[name]) depth++;
  });
  return out.join("\n");
}

function vCssBlocks(css){ return String(css).replace(/\/\*[\s\S]*?\*\//g,"").split("}").map(function(b){ return b.trim(); }).filter(Boolean).map(function(b){ var parts=b.split("{"); return {sel:parts[0].trim().replace(/\s+/g," "), body:(parts[1]||"").split(";").map(function(d){ return d.trim(); }).filter(Boolean)}; }); }


/* ---------- Playgrounds ---------- */
function vPlayground(root, cfg){
  var p=panel(cfg.title);
  var input=area(cfg.placeholder||"Write code…"); input.value=cfg.sample; input.style.minHeight="220px"; input.className="ta";
  p.appendChild(field(cfg.inputLabel||"Code", input));
  if(cfg.extra) cfg.extra(p);
  var frame=document.createElement("iframe"); frame.className="preview"; frame.style.width="100%"; frame.style.height=(cfg.height||320)+"px"; frame.style.border="1px solid var(--line)"; frame.style.borderRadius="12px"; frame.style.background="#fff";
  frame.setAttribute("sandbox", cfg.sandbox||"allow-scripts");
  frame.title=cfg.title+" preview";
  p.appendChild(el("h3","","Live preview")); p.appendChild(frame);
  var consoleOut=null;
  if(cfg.console){ p.appendChild(el("h3","","Console")); consoleOut=outBox(); consoleOut.style.minHeight="90px"; p.appendChild(consoleOut); }
  var m=msgBox(); p.appendChild(m);
  function run(){ try{ frame.srcdoc=cfg.doc(input.value); if(consoleOut) consoleOut.textContent=""; }catch(e){ msg(m,"err",e.message); } }
  var row=btnRow(); row.appendChild(btn("Run", true, run));
  row.appendChild(btn("Copy code", false, function(){ copyText(input.value); }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  input.addEventListener("input", function(){ if(cfg.live) run(); });
  if(cfg.listen && consoleOut){
    window.addEventListener("message", function(ev){ if(ev.source===frame.contentWindow && ev.data && ev.data.__pglog){ consoleOut.textContent+=ev.data.__pglog+"\n"; } });
  }
  run();
  return {input:input, frame:frame, run:run};
}


/* ---------- JWT ---------- */
function vB64UrlJson(obj){ return vB64UrlFromBytes(vBytes(JSON.stringify(obj))); }


/* ---------- URL tools ---------- */
var V_TRACKERS=["fbclid","gclid","dclid","gclsrc","msclkid","mc_cid","mc_eid","igshid","_ga","_gl","spm","ref_src","twclid","li_fat_id","wickedid","oly_anon_id","oly_enc_id","rb_clickid","s_cid","vero_id","yclid","__tn__","mibextid"];

function vCleanUrl(raw, onlyUtm){
  var u; try{ u=new URL(raw); }catch(e){ throw new Error("That doesn't parse as a URL — include the https:// part."); }
  var removed=[];
  var keys=[]; u.searchParams.forEach(function(v,k){ keys.push(k); });
  keys.forEach(function(k){ var lk=k.toLowerCase(); if(lk.indexOf("utm_")===0 || (!onlyUtm && V_TRACKERS.indexOf(lk)>-1)){ removed.push(k+"="+u.searchParams.get(k)); u.searchParams.delete(k); } });
  return {url:u.toString(), removed:removed};
}

function vFileHashTool(root, cfg){
  var p=panel(cfg.title);
  var fi=fileInput("");
  p.appendChild(field("Choose a file", fi));
  p.appendChild(el("div","hint","The file is read into this tab's memory and hashed locally — it is never uploaded."));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  p.appendChild(el("h3","",esc(cfg.outLabel||"Result"))); var out=outBox(); p.appendChild(out);
  var custom=el("div"); custom.style.marginTop="12px"; custom.hidden=true; p.appendChild(custom);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function handle(f){
    if(!f) return;
    f.arrayBuffer().then(function(buf){ cfg.onFile(f, new Uint8Array(buf), {out:out, stats:stats, custom:custom, m:m}); }).catch(function(e){ msg(m,"err","Couldn't read that file: "+e.message); });
  }
  fi.addEventListener("change", function(){ handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); toast("Loaded “"+f.name+"”"); };
}

/* ---------- Reference tools ---------- */
function vRefTool(root, cfg){
  var p=panel(cfg.title);
  var search=textInput(cfg.searchPh||"Search…","");
  p.appendChild(field("Search", search));
  var count=el("div","hint"); p.appendChild(count);
  var list=el("div"); list.style.marginTop="10px"; p.appendChild(list);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function render(){
    var q=search.value.trim().toLowerCase();
    var items=cfg.items.filter(function(it){ return !q || (it[0]+" "+it[1]+" "+(it[3]||"")).toLowerCase().indexOf(q)>-1; });
    count.textContent=items.length+" of "+cfg.items.length+" entries";
    list.innerHTML="";
    items.slice(0,200).forEach(function(it){
      var row=el("div"); row.style.display="flex"; row.style.gap="12px"; row.style.alignItems="flex-start"; row.style.padding="10px 2px"; row.style.borderBottom="1px solid var(--line)";
      var main=el("div"); main.style.flex="1";
      main.innerHTML="<b class='mono' style='font-size:14px'>"+esc(it[0])+"</b>"+(it[2]? " <span class='chip'>"+esc(it[2])+"</span>":"")+"<div style='color:var(--ink2);font-size:13.5px;margin-top:2px'>"+esc(it[1])+"</div>";
      row.appendChild(main);
      row.appendChild(btn("Copy", false, function(){ copyText(it[4]!=null? it[4]:it[0]); }));
      list.appendChild(row);
    });
    if(!items.length) list.innerHTML="<p style='color:var(--ink2)'>Nothing matches that search.</p>";
  }
  search.addEventListener("input", render); render();
}

var V_HTTP_STATUS=[["100","Continue","Informational","The server received the request headers; send the body."],["101","Switching Protocols","Informational","The server agrees to switch protocols (e.g. to WebSocket)."],["200","OK","Success","The request succeeded. The default good-news code."],["201","Created","Success","A new resource was created (typical POST response)."],["202","Accepted","Success","Accepted for processing, but not finished yet."],["204","No Content","Success","Success, with no body to return."],["301","Moved Permanently","Redirection","This URL has permanently moved — update bookmarks and links."],["302","Found","Redirection","Temporary redirect to another URL."],["304","Not Modified","Redirection","Cached copy is still fresh; no body sent."],["307","Temporary Redirect","Redirection","Temporary redirect that keeps the method and body."],["308","Permanent Redirect","Redirection","Permanent redirect that keeps the method and body."],["400","Bad Request","Client error","The server can't parse or won't accept the request as sent."],["401","Unauthorized","Client error","Authentication is required or failed — despite the name, it's about identity."],["402","Payment Required","Client error","Reserved / used by some APIs for billing walls."],["403","Forbidden","Client error","You're authenticated (or not) but not allowed to access this."],["404","Not Found","Client error","The resource doesn't exist at this URL."],["405","Method Not Allowed","Client error","The URL exists but not for this HTTP method."],["406","Not Acceptable","Client error","No representation matches the request's Accept headers."],["408","Request Timeout","Client error","The client took too long to send the request."],["409","Conflict","Client error","The request conflicts with current state (e.g. edit conflicts)."],["410","Gone","Client error","The resource was deliberately removed, permanently."],["412","Precondition Failed","Client error","An If-* precondition header evaluated false."],["413","Content Too Large","Client error","The request body exceeds the server's limit."],["415","Unsupported Media Type","Client error","The body format isn't supported (check Content-Type)."],["418","I'm a teapot","Client error","April Fools' code (RFC 2324) — some APIs use it as a playful refusal."],["422","Unprocessable Content","Client error","Well-formed request, but semantically invalid (common for validation errors)."],["425","Too Early","Client error","Server unwilling to process a request that might be replayed."],["429","Too Many Requests","Client error","Rate limit hit — slow down, ideally honour Retry-After."],["431","Request Header Fields Too Large","Client error","Headers (often cookies) are too big for the server."],["451","Unavailable For Legal Reasons","Client error","Blocked for legal reasons."],["500","Internal Server Error","Server error","Generic server-side failure — check the server logs."],["501","Not Implemented","Server error","The server doesn't support the functionality required."],["502","Bad Gateway","Server error","A proxy got an invalid response from the upstream server."],["503","Service Unavailable","Server error","Down, overloaded or in maintenance — often temporary."],["504","Gateway Timeout","Server error","A proxy didn't hear back from upstream in time."],["505","HTTP Version Not Supported","Server error","The request's HTTP version isn't supported."]];

var V_HTTP_HEADERS=[["Accept","Request","Content types the client can handle, e.g. application/json."],["Accept-Encoding","Request","Encodings the client accepts: gzip, br, deflate."],["Accept-Language","Request","Preferred languages, e.g. en-GB, en;q=0.9."],["Authorization","Request","Credentials — Bearer tokens, Basic auth."],["Cache-Control","Both","Caching directives: no-cache, max-age=3600, immutable."],["Content-Encoding","Response","How the body is compressed (gzip, br)."],["Content-Length","Both","Body size in bytes."],["Content-Type","Both","The body's media type, e.g. application/json; charset=utf-8."],["Cookie","Request","Cookies sent back to the server."],["Set-Cookie","Response","Asks the browser to store a cookie."],["Date","Both","When the message was sent."],["ETag","Response","A version fingerprint for cache validation."],["Expires","Response","When the response becomes stale."],["Host","Request","The target host (and port) — required in HTTP/1.1."],["If-Modified-Since","Request","Only send the resource if it changed after this date."],["If-None-Match","Request","Only send the resource if its ETag differs."],["Last-Modified","Response","When the resource last changed."],["Location","Response","Where to redirect, or the URL of a created resource."],["Origin","Request","The scheme + host that initiated the request (CORS, POSTs)."],["Referer","Request","The page that linked here (famously misspelled)."],["Retry-After","Response","How long to wait before retrying (429 / 503)."],["Server","Response","Software banner of the server (often best hidden)."],["Strict-Transport-Security","Response","Force HTTPS for future visits (HSTS)."],["User-Agent","Request","Browser / client identification string."],["Vary","Response","Which request headers affect the response (cache key)."],["WWW-Authenticate","Response","How to authenticate (sent with 401)."],["X-Content-Type-Options","Response","nosniff — stop MIME sniffing."],["X-Frame-Options","Response","Clickjacking defence: DENY or SAMEORIGIN."],["Access-Control-Allow-Origin","Response","Which origins may read this response (CORS)."],["Access-Control-Allow-Methods","Response","Methods allowed for cross-origin requests (CORS)."],["Content-Security-Policy","Response","Whitelist of allowed content sources (CSP)."],["Cross-Origin-Opener-Policy","Response","Isolates the browsing context group (COOP)."],["Accept-Ranges","Response","Whether range requests are supported (bytes)."],["Range","Request","Ask for part of a resource: bytes=0-1023."],["Connection","Both","Control options for this connection, e.g. keep-alive."],["Transfer-Encoding","Both","How the body is framed on the wire (chunked)."],["Upgrade","Both","Ask to switch protocols, e.g. to WebSocket."],["X-Forwarded-For","Request","Original client IP behind proxies."],["X-Request-ID","Both","Correlation ID for tracing a request."]];

var V_GIT=[["git init","Create a new repository in the current folder."],["git clone <url>","Copy a remote repository to your machine."],["git status","Show changed, staged and untracked files."],["git add <file>","Stage a file for the next commit."],["git add .","Stage everything in the current directory."],["git commit -m \"msg\"","Commit staged changes with a message."],["git commit --amend","Rewrite the most recent commit."],["git push","Send your commits to the remote."],["git push -u origin <branch>","Push and set the upstream branch."],["git pull","Fetch and merge remote changes."],["git fetch","Download remote changes without merging."],["git branch","List local branches."],["git branch <name>","Create a new branch."],["git switch <branch>","Move to another branch (modern checkout)."],["git switch -c <name>","Create and switch to a new branch."],["git merge <branch>","Merge a branch into the current one."],["git rebase <branch>","Replay your commits on top of another branch."],["git log --oneline","Compact one-line history."],["git log --graph --all","Visual branch graph of all history."],["git diff","Show unstaged changes."],["git diff --staged","Show staged changes."],["git restore <file>","Discard working-tree changes to a file."],["git restore --staged <file>","Unstage a file, keeping the changes."],["git reset --soft HEAD~1","Undo the last commit, keep changes staged."],["git reset --hard HEAD~1","Undo the last commit and discard its changes. Careful. "],["git stash","Shelve uncommitted changes for later."],["git stash pop","Re-apply the most recent stash."],["git remote -v","List remotes and their URLs."],["git tag v1.0.0","Tag the current commit."],["git cherry-pick <sha>","Apply one commit onto the current branch."],["git blame <file>","Who last changed each line, and when."],["git bisect start","Binary-search history for the commit that broke things."],["git clean -fd","Delete untracked files and folders. Careful."],["git revert <sha>","Undo a commit with a new, safe inverse commit."],["git show <sha>","Inspect a commit in detail."],["git config --global user.name \"Ada\"","Set your commit author name."]];

var V_MIME=[["html","text/html"],["htm","text/html"],["css","text/css"],["js","text/javascript"],["mjs","text/javascript"],["json","application/json"],["xml","application/xml"],["txt","text/plain"],["csv","text/csv"],["md","text/markdown"],["png","image/png"],["jpg","image/jpeg"],["jpeg","image/jpeg"],["gif","image/gif"],["webp","image/webp"],["avif","image/avif"],["svg","image/svg+xml"],["ico","image/x-icon"],["bmp","image/bmp"],["tif","image/tiff"],["pdf","application/pdf"],["zip","application/zip"],["gz","application/gzip"],["tar","application/x-tar"],["7z","application/x-7z-compressed"],["rar","application/vnd.rar"],["mp3","audio/mpeg"],["wav","audio/wav"],["ogg","audio/ogg"],["flac","audio/flac"],["mp4","video/mp4"],["webm","video/webm"],["mov","video/quicktime"],["avi","video/x-msvideo"],["mkv","video/x-matroska"],["doc","application/msword"],["docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document"],["xls","application/vnd.ms-excel"],["xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],["ppt","application/vnd.ms-powerpoint"],["pptx","application/vnd.openxmlformats-officedocument.presentationml.presentation"],["odt","application/vnd.oasis.opendocument.text"],["ods","application/vnd.oasis.opendocument.spreadsheet"],["wasm","application/wasm"],["woff","font/woff"],["woff2","font/woff2"],["ttf","font/ttf"],["otf","font/otf"],["eot","application/vnd.ms-fontobject"],["exe","application/octet-stream"],["bin","application/octet-stream"],["dmg","application/x-apple-diskimage"],["iso","application/x-iso9660-image"],["apk","application/vnd.android.package-archive"],["ics","text/calendar"],["vcf","text/vcard"],["rss","application/rss+xml"],["atom","application/atom+xml"],["yaml","application/yaml"],["yml","application/yaml"],["toml","application/toml"],["sh","application/x-sh"],["py","text/x-python"],["rb","text/x-ruby"],["php","application/x-httpd-php"],["sql","application/sql"],["ts","video/mp2t (also TypeScript source, text/typescript in some tools)"],["tsx","text/typescript"],["jsx","text/javascript"],["env","text/plain"],["log","text/plain"],["rtf","application/rtf"],["epub","application/epub+zip"],["mobi","application/x-mobipocket-ebook"],["webmanifest","application/manifest+json"],["map","application/json (source maps)"],["avif","image/avif"],["heic","image/heic"],["weba","audio/webm"],["m4a","audio/mp4"],["aac","audio/aac"],["opus","audio/opus"],["3gp","video/3gpp"],["srt","text/plain (subtitles)"],["vtt","text/vtt (subtitles)"]];

var V_REGEX_LIB=[["Email address","^[\\w.+-]+@[\\w-]+\\.[\\w.]+$","Matches most practical email addresses."],["URL (http/https)","https?:\\/\\/[\\w.-]+(?:\\.[a-z]{2,})(?:[^\\s]*)?","Web addresses with optional path/query."],["IPv4 address","^(?:\\d{1,3}\\.){3}\\d{1,3}$","Dotted-quad shape (doesn't range-check 0–255)."],["IPv6 (loose)","^[0-9a-fA-F:]+$","Loose IPv6 character check only."],["ISO date (YYYY-MM-DD)","^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$","Calendar date shape with month/day ranges."],["Time (24h HH:MM)","^([01]\\d|2[0-3]):[0-5]\\d$","24-hour clock times."],["Hex colour","^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$","#RGB, #RRGGBB or #RRGGBBAA."],["Slug","^[a-z0-9]+(?:-[a-z0-9]+)*$","Lowercase URL slugs with single hyphens."],["UK postcode","^[A-Za-z]{1,2}\\d[A-Za-z\\d]?\\s*\\d[A-Za-z]{2}$","UK postcode shape."],["US ZIP code","^\\d{5}(?:-\\d{4})?$","5-digit ZIP, optional +4."],["Credit card (loose)","^(?:\\d[ -]?){13,19}$","13–19 digits with optional spaces/dashes — validate with Luhn too."],["UUID","^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$","Any-version UUID shape."],["Semantic version","^\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?(?:\\+[0-9A-Za-z.-]+)?$","Semver with optional prerelease/build."],["Username (social)","^[A-Za-z0-9_]{3,16}$","3–16 letters, digits or underscores."],["Strong password","^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,}$","8+ chars with lower, upper, digit and symbol."],["Hashtag","#[A-Za-z0-9_]+","Find hashtags in text (use with /g)."],["Mention","@[A-Za-z0-9_]+","Find @mentions in text (use with /g)."],["HTML tag","<\\/?[a-zA-Z][^>]*>","Matches opening and closing tags (not for parsing!)."],["Whitespace run","\\s+","One or more whitespace characters."],["Words","\\b[\\w']+\\b","Word-ish tokens including apostrophes."],["Numbers (int/decimal)","-?\\d+(?:\\.\\d+)?","Integers and decimals, optional minus."],["Currency amount","\\$?\\d{1,3}(?:,\\d{3})*(?:\\.\\d{2})?","Money amounts with thousand separators."],["File extension","\\.([a-zA-Z0-9]+)$","Captures the extension at the end of a filename."],["Camel → words boundary","(?<=[a-z])(?=[A-Z])","Zero-width split point before capitals (lookahead/behind)."]];


/* ---------- Git & commit helpers ---------- */
var V_GITIGNORE_TEMPLATES={
 "Node":["node_modules/","npm-debug.log*","yarn-error.log",".pnpm-debug.log","dist/","build/",".env",".env.local",".cache/","coverage/",".DS_Store"],
 "Python":["__pycache__/","*.py[cod]","*.egg-info/",".venv/","venv/",".env","dist/","build/",".pytest_cache/",".mypy_cache/",".tox/",".DS_Store"],
 "Go":["/bin/","/dist/","*.test","*.out","go.work.sum",".env"],
 "Rust":["/target/","**/*.rs.bk","Cargo.lock.orig",".env"],
 "Java":["*.class","*.jar","*.war","/target/","/.gradle/","/build/",".idea/","*.iml"],
 "PHP":["/vendor/",".env",".phpunit.result.cache","/storage/*.key",".DS_Store"],
 "Ruby":["/.bundle/","/vendor/bundle","*.gem",".env","/tmp/","/log/",".DS_Store"],
 "macOS":[".DS_Store",".AppleDouble",".LSOverride","Icon\r\r","._*",".Spotlight-V100",".Trashes"],
 "Windows":["Thumbs.db","ehthumbs.db","Desktop.ini","$RECYCLE.BIN/","*.lnk"],
 "Editors":[".idea/",".vscode/","*.swp","*.swo","*~",".project",".classpath",".settings/"],
 "Terraform":["*.tfstate","*.tfstate.*",".terraform/","*.tfvars","override.tf","crash.log"]
};


/* ---------- Semver ---------- */
var V_SEMVER_RE=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

function vParseSemver(s){ var m=String(s).trim().replace(/^v/,"").match(V_SEMVER_RE); if(!m) return null; return {major:+m[1], minor:+m[2], patch:+m[3], pre:m[4]||"", build:m[5]||""}; }

function vFmtSemver(v){ return v.major+"."+v.minor+"."+v.patch+(v.pre? "-"+v.pre:"")+(v.build? "+"+v.build:""); }


/* ---------- Cron ---------- */
function vCronField(str, min, max, names){
  var values={};
  str.split(",").forEach(function(part){
    var step=1, range=part;
    var si=part.indexOf("/"); if(si>-1){ step=parseInt(part.slice(si+1),10); range=part.slice(0,si); if(isNaN(step)||step<1) throw new Error("Bad step in “"+part+"”"); }
    var lo, hi;
    if(range==="*"){ lo=min; hi=max; }
    else if(range.indexOf("-")>-1){ var rp=range.split("-"); lo=vCronVal(rp[0],names); hi=vCronVal(rp[1],names); }
    else { lo=vCronVal(range,names); hi=si>-1? max : lo; }
    if(isNaN(lo)||isNaN(hi)||lo<min||hi>max||lo>hi) throw new Error("Value out of range in “"+part+"” ("+min+"–"+max+")");
    for(var v=lo;v<=hi;v+=step) values[v]=1;
  });
  return values;
}

function vCronVal(s, names){ if(names&&names[s.toLowerCase().slice(0,3)]!=null) return names[s.toLowerCase().slice(0,3)]; return parseInt(s,10); }

var V_MONTHS={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};

var V_DOWS={sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6};

function vCronParse(expr){
  var f=String(expr).trim().split(/\s+/);
  if(f.length!==5) throw new Error("A cron expression has 5 fields: minute hour day-of-month month day-of-week. This has "+f.length+".");
  return {min:vCronField(f[0],0,59), hour:vCronField(f[1],0,23), dom:vCronField(f[2],1,31), mon:vCronField(f[3],1,12,V_MONTHS), dow:vCronField(f[4],0,7,V_DOWS), raw:f, domStar:f[2]==="*", dowStar:f[4]==="*"};
}

function vCronMatches(c, d){
  if(!c.min[d.getMinutes()]||!c.hour[d.getHours()]||!c.mon[d.getMonth()+1]) return false;
  var domOk=!!c.dom[d.getDate()], dowOk=!!c.dow[d.getDay()%7]||(d.getDay()===0&&!!c.dow[7]);
  if(c.domStar&&c.dowStar) return true;
  if(c.domStar) return dowOk;
  if(c.dowStar) return domOk;
  return domOk||dowOk;
}

function vCronDescribeField(str, unit, names){
  if(str==="*") return "every "+unit;
  if(str.indexOf("/")>-1&&str.indexOf("*")===0) return "every "+str.split("/")[1]+" "+unit+"s";
  return unit+" "+str;
}

var V_FIRST=["Ada","Alan","Grace","Edsger","Barbara","Donald","Radia","Linus","Margaret","Dennis","Ken","Frances","Tim","Vint","Radia","Katherine","Mary","John","Anita","Claude"];

var V_LAST=["Lovelace","Turing","Hopper","Dijkstra","Liskov","Knuth","Perlman","Torvalds","Hamilton","Ritchie","Thompson","Allen","Berners-Lee","Cerf","Johnson","Jackson","von Neumann","Borg","Shannon","Wilkes"];

var V_COMP=["Northwind Labs","Helios Health","Craftline","Datawise","Fjord Systems","Bluepeak","Kernel & Co","Ostrov","Meadow Analytics","Pixel Foundry"];

var V_CITY=["London","Berlin","Toronto","Austin","Oslo","Lisbon","Melbourne","Nairobi","Gdańsk","Austin"];

var V_WORDS=["alpha","bridge","cobalt","delta","ember","fjord","granite","harbor","ion","juniper","keel","lumen","meadow","north","onyx","prairie","quartz","ridge","solar","tundra"];

function vMockVal(type){
  function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
  function ri(a,b){ return a+Math.floor(Math.random()*(b-a+1)); }
  if(type==="name") return pick(V_FIRST)+" "+pick(V_LAST);
  if(type==="first") return pick(V_FIRST);
  if(type==="last") return pick(V_LAST);
  if(type==="email"){ var f=pick(V_FIRST), l=pick(V_LAST); return (f+"."+l+"@example.com").toLowerCase().replace(/[^a-z.@]/g,""); }
  if(type==="company") return pick(V_COMP);
  if(type==="city") return pick(V_CITY);
  if(type==="word") return pick(V_WORDS);
  if(type==="bool") return Math.random()<0.5;
  if(type==="uuid"){ var b=new Uint8Array(16); crypto.getRandomValues(b); b[6]=(b[6]&15)|64; b[8]=(b[8]&63)|128; var h=vHex(b,"",false); return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20); }
  if(type==="date"){ var d=new Date(Date.now()-Math.floor(Math.random()*730)*86400000); return d.toISOString().slice(0,10); }
  if(type==="phone") return "+44 7"+ri(100,999)+" "+ri(100000,999999);
  if(type==="url") return "https://"+pick(V_WORDS)+".example.com/"+pick(V_WORDS);
  if(type==="color") return "#"+vHex(new Uint8Array([ri(0,255),ri(0,255),ri(0,255)]),"",false);
  var im=type.match(/^int:(-?\d+):(-?\d+)$/); if(im) return ri(+im[1],+im[2]);
  var fm=type.match(/^float:(-?[\d.]+):(-?[\d.]+)$/); if(fm) return Math.round((+fm[1]+Math.random()*(+fm[2]-+fm[1]))*100)/100;
  if(type==="sentence") return pick(V_WORDS)+" "+pick(V_WORDS)+" "+pick(V_WORDS)+" "+pick(V_WORDS)+".";
  return pick(V_WORDS);
}

/* ---------- HTTP request tools ---------- */
function vReqPanel(root, title, genFn, sample){
  var p=panel(title);
  var method=select([["GET","GET"],["POST","POST"],["PUT","PUT"],["PATCH","PATCH"],["DELETE","DELETE"],["HEAD","HEAD"]], sample&&sample.method||"GET");
  var url=textInput("https://…", sample&&sample.url||"https://api.example.com/users");
  var headers=area("One header per line: Name: value"); headers.value=sample&&sample.headers||"Accept: application/json";
  var body=area("Request body (JSON, form data…)"); body.value=sample&&sample.body||"";
  p.appendChild(field("Method", method)); p.appendChild(field("URL", url)); p.appendChild(field("Headers", headers)); p.appendChild(field("Body", body));
  p.appendChild(el("h3","","Generated code")); var out=outBox(); p.appendChild(out); var m=msgBox();
  function req(){ var hs=[]; headers.value.split("\n").forEach(function(l){ var i=l.indexOf(":"); if(i>0) hs.push([l.slice(0,i).trim(), l.slice(i+1).trim()]); }); return {method:method.value, url:url.value.trim(), headers:hs, body:body.value}; }
  function run(){ try{ out.textContent=genFn(req()); hideMsg(m); }catch(e){ msg(m,"err",e.message); } }
  var row=btnRow(); row.appendChild(btn("Copy code", false, function(){ if(out.textContent) copyText(out.textContent); })); p.appendChild(row); p.appendChild(m); root.appendChild(p);
  [method,url,headers,body].forEach(function(x){ x.addEventListener("input", run); x.addEventListener("change", run); }); run();
  return {run:run};
}

function vShellQuote(s){ return "'"+String(s).replace(/'/g,"'\\''")+"'"; }

function vGenCurl(r){
  var parts=["curl -X "+r.method+" "+vShellQuote(r.url||"https://…")];
  r.headers.forEach(function(h){ parts.push("  -H "+vShellQuote(h[0]+": "+h[1])); });
  if(r.body) parts.push("  -d "+vShellQuote(r.body));
  return parts.join(" \\\n");
}

function vGenFetch(r){
  var opts={method:r.method};
  if(r.headers.length){ opts.headers={}; r.headers.forEach(function(h){ opts.headers[h[0]]=h[1]; }); }
  if(r.body) opts.body=r.body;
  var hasOpts=r.method!=="GET"||opts.headers||opts.body;
  return "const response = await fetch("+JSON.stringify(r.url||"https://…")+(hasOpts? ", "+JSON.stringify(opts,null,2):"")+");\nconst data = await response.json();\nconsole.log(data);";
}

function vGenAxios(r){
  var cfg={method:r.method.toLowerCase(), url:r.url||"https://…"};
  if(r.headers.length){ cfg.headers={}; r.headers.forEach(function(h){ cfg.headers[h[0]]=h[1]; }); }
  if(r.body){ try{ cfg.data=JSON.parse(r.body); }catch(e){ cfg.data=r.body; } }
  return "import axios from \"axios\";\n\nconst { data } = await axios("+JSON.stringify(cfg,null,2)+");\nconsole.log(data);";
}

function vGenHttpie(r){
  var parts=["http "+r.method+" "+vShellQuote(r.url||"https://…")];
  r.headers.forEach(function(h){ parts.push("  "+vShellQuote(h[0]+":"+h[1])); });
  if(r.body){ try{ var obj=JSON.parse(r.body); Object.keys(obj).forEach(function(k){ parts.push("  "+k+"="+vShellQuote(typeof obj[k]==="string"? obj[k] : JSON.stringify(obj[k]))); }); }catch(e){ parts.push("  --raw "+vShellQuote(r.body)); } }
  return parts.join(" \\\n");
}

var V_REQ_SAMPLE={method:"POST", url:"https://api.example.com/users", headers:"Content-Type: application/json\nAccept: application/json", body:'{\n  "name": "Ada Lovelace",\n  "role": "engineer"\n}'};

function vParseCurl(text){
  var s=String(text).replace(/\\\n/g," ");
  var tokens=[], cur="", quote=null, i, ch;
  for(i=0;i<s.length;i++){ ch=s[i];
    if(quote){ if(ch===quote) quote=null; else if(ch==="\\"&&quote==='"'&&i+1<s.length){ cur+=s[++i]; } else cur+=ch; }
    else if(ch==="'"||ch==='"') quote=ch;
    else if(/\s/.test(ch)){ if(cur){ tokens.push(cur); cur=""; } }
    else if(ch==="\\"&&i+1<s.length){ cur+=s[++i]; }
    else cur+=ch;
  }
  if(cur) tokens.push(cur);
  if(tokens[0]==="curl") tokens.shift();
  var req={method:"GET", url:"", headers:[], body:""};
  for(i=0;i<tokens.length;i++){
    var t=tokens[i];
    if(t==="-X"||t==="--request") req.method=(tokens[++i]||"GET").toUpperCase();
    else if(t==="-H"||t==="--header"){ var hv=tokens[++i]||""; var ci=hv.indexOf(":"); if(ci>0) req.headers.push([hv.slice(0,ci).trim(), hv.slice(ci+1).trim()]); }
    else if(t==="-d"||t==="--data"||t==="--data-raw"||t==="--data-binary"||t==="--data-ascii"){ req.body=tokens[++i]||""; if(req.method==="GET") req.method="POST"; }
    else if(t==="--json"){ req.headers.push(["Content-Type","application/json"]); req.headers.push(["Accept","application/json"]); if(req.method==="GET") req.method="POST"; }
    else if(t==="-u"||t==="--user"){ var cred=tokens[++i]||""; req.headers.push(["Authorization","Basic "+vB64FromBytes(vBytes(cred))]); }
    else if(t==="--url") req.url=tokens[++i]||"";
    else if(t.charAt(0)!=="-"&&!req.url) req.url=t;
  }
  if(!req.url) throw new Error("No URL found in that command.");
  return req;
}


/* ---------- IP & network tools ---------- */
function vParseIp(str){ var p=String(str).trim().split("."); if(p.length!==4) return null; var n=0; for(var i=0;i<4;i++){ if(!/^\d+$/.test(p[i])) return null; var o=+p[i]; if(o>255) return null; n=n*256+o; } return n>>>0; }

function vIpStr(n){ return [(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255].join("."); }

function vMask(prefix){ return prefix===0? 0 : (0xFFFFFFFF<<(32-prefix))>>>0; }

/* ---------- Keys & TOTP ---------- */
function vPem(label, buf){
  var b64=vB64FromBytes(new Uint8Array(buf)), lines=[];
  for(var i=0;i<b64.length;i+=64) lines.push(b64.slice(i,i+64));
  return "-----BEGIN "+label+"-----\n"+lines.join("\n")+"\n-----END "+label+"-----";
}

function vSshString(bytes){ var out=new Uint8Array(4+bytes.length); new DataView(out.buffer).setUint32(0, bytes.length); out.set(bytes,4); return out; }

function vSshMpint(bytes){
  var b=bytes; var i=0; while(i<b.length-1&&b[i]===0) i++; b=b.slice(i);
  if(b[0]&0x80){ var nb=new Uint8Array(b.length+1); nb.set(b,1); b=nb; }
  return vSshString(b);
}

function vConcatBytes(list){ var len=0; list.forEach(function(a){ len+=a.length; }); var out=new Uint8Array(len), off=0; list.forEach(function(a){ out.set(a,off); off+=a.length; }); return out; }

function vKeyTool(root, cfg){
  var p=panel(cfg.title);
  if(cfg.controls) cfg.controls(p);
  p.appendChild(el("div","hint","Keys are generated by your browser's Web Crypto API and shown only here — nothing is uploaded or stored. Save the private key somewhere safe; it can't be recovered."));
  var outPub=outBox(), outPriv=outBox(), outExtra=outBox();
  p.appendChild(el("h3","","Public key")); p.appendChild(outPub);
  p.appendChild(el("h3","","Private key — keep secret")); p.appendChild(outPriv);
  var extraWrap=el("div"); extraWrap.hidden=true; extraWrap.appendChild(el("h3","","Details")); extraWrap.appendChild(outExtra); p.appendChild(extraWrap);
  var m=msgBox();
  var row=btnRow();
  row.appendChild(btn("Generate new key pair", true, function(){
    msg(m,"info","Generating…");
    cfg.generate().then(function(r){
      outPub.textContent=r.pub; outPriv.textContent=r.priv;
      if(r.extra){ extraWrap.hidden=false; outExtra.textContent=r.extra; } else extraWrap.hidden=true;
      msg(m,"ok","New key pair generated.");
    }).catch(function(e){ msg(m,"err","Generation failed: "+e.message); });
  }));
  row.appendChild(btn("Copy public", false, function(){ if(outPub.textContent) copyText(outPub.textContent, "Public key copied"); }));
  row.appendChild(btn("Copy private", false, function(){ if(outPriv.textContent) copyText(outPriv.textContent, "Private key copied"); }));
  row.appendChild(btn("Download public (.pem/.pub)", false, function(){ if(outPub.textContent) downloadText(outPub.textContent, cfg.pubName||"public-key.txt"); }));
  row.appendChild(btn("Download private (.pem)", false, function(){ if(outPriv.textContent) downloadText(outPriv.textContent, cfg.privName||"private-key.pem"); }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  row.querySelector("button").click();
}


/* ---------- Browser & keyboard ---------- */
function vParseUa(ua){
  var browser="Unknown", bver="";
  var m;
  if(m=ua.match(/Edg\/([\d.]+)/)){ browser="Microsoft Edge"; bver=m[1]; }
  else if(m=ua.match(/OPR\/([\d.]+)/)){ browser="Opera"; bver=m[1]; }
  else if(m=ua.match(/Chrome\/([\d.]+)/)&&!/Chromium/.test(ua)){ browser="Chrome"; bver=m[1]; }
  else if(m=ua.match(/Chromium\/([\d.]+)/)){ browser="Chromium"; bver=m[1]; }
  else if(m=ua.match(/Firefox\/([\d.]+)/)){ browser="Firefox"; bver=m[1]; }
  else if(m=ua.match(/Version\/([\d.]+).*Safari/)){ browser="Safari"; bver=m[1]; }
  else if(/Safari/.test(ua)){ browser="Safari"; }
  var os="Unknown";
  if(/Windows NT 10/.test(ua)) os="Windows 10 / 11";
  else if(/Windows NT 6.3/.test(ua)) os="Windows 8.1";
  else if(/Windows/.test(ua)) os="Windows";
  else if(m=ua.match(/Mac OS X ([\d_]+)/)) os="macOS "+m[1].replace(/_/g,".");
  else if(m=ua.match(/Android ([\d.]+)/)) os="Android "+m[1];
  else if(/Android/.test(ua)) os="Android";
  else if(m=ua.match(/CPU (?:iPhone )?OS ([\d_]+)/)) os="iOS "+m[1].replace(/_/g,".");
  else if(/iPhone|iPad|iPod/.test(ua)) os="iOS";
  else if(/Linux/.test(ua)) os="Linux";
  var device=/Mobi|Android.*Mobile|iPhone/.test(ua)? "Phone" : /Tablet|iPad/.test(ua)? "Tablet" : "Desktop / laptop";
  var engine=/AppleWebKit/.test(ua)? (/Chrome|Chromium|Edg|OPR/.test(ua)? "Blink (WebKit lineage)":"WebKit") : /Gecko\//.test(ua)? "Gecko" : "Unknown";
  return {browser:browser+(bver? " "+bver:""), os:os, device:device, engine:engine};
}

/* ---------- CSS & design calculators ---------- */
function vLuminance(hex){
  var h=hex.replace("#",""); if(h.length===3) h=h.split("").map(function(c){ return c+c; }).join("");
  var rgb=[0,2,4].map(function(i){ return parseInt(h.substr(i,2),16)/255; }).map(function(v){ return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); });
  return 0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2];
}


/* ---------- Canvas generators ---------- */
function vDrawMark(ctx, size, opts){
  ctx.clearRect(0,0,size,size);
  var grad=ctx.createLinearGradient(0,0,size,size); grad.addColorStop(0, opts.bg); grad.addColorStop(1, opts.bg2||opts.bg);
  ctx.fillStyle=grad;
  var r= opts.shape==="circle"? size/2 : opts.shape==="square"? 0 : size*0.22;
  ctx.beginPath();
  if(opts.shape==="circle"){ ctx.arc(size/2,size/2,size/2,0,Math.PI*2); }
  else if(r>0){ ctx.moveTo(r,0); ctx.lineTo(size-r,0); ctx.arcTo(size,0,size,size,r); ctx.lineTo(size,size-r); ctx.arcTo(size,size,size-r,size,r); ctx.lineTo(r,size); ctx.arcTo(0,size,0,size-r,r); ctx.lineTo(0,r); ctx.arcTo(0,0,r,0,r); ctx.closePath(); }
  else ctx.rect(0,0,size,size);
  ctx.fill();
  ctx.fillStyle=opts.fg; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="700 "+(size*(opts.text.length>1? 0.42:0.58))+"px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.fillText(opts.text, size/2, size/2+size*0.03);
}

function vMarkControls(p, defaults){
  var letter=textInput("1–2 characters","T"); letter.value=defaults.text;
  var bg=document.createElement("input"); bg.type="color"; bg.value=defaults.bg;
  var bg2=document.createElement("input"); bg2.type="color"; bg2.value=defaults.bg2||defaults.bg;
  var fg=document.createElement("input"); fg.type="color"; fg.value=defaults.fg;
  var shape=select([["rounded","Rounded square"],["square","Square"],["circle","Circle"]], defaults.shape||"rounded");
  function colorField(label, inp){ var w=el("div","field"); w.appendChild(el("label","",esc(label))); inp.style.width="100%"; inp.style.height="40px"; w.appendChild(inp); return w; }
  p.appendChild(field("Letter(s)", letter)); p.appendChild(colorField("Background", bg)); p.appendChild(colorField("Background gradient end", bg2)); p.appendChild(colorField("Letter colour", fg)); p.appendChild(field("Shape", shape));
  return {get:function(){ return {text:(letter.value||"T").slice(0,2), bg:bg.value, bg2:bg2.value, fg:fg.value, shape:shape.value}; }, inputs:[letter,bg,bg2,fg,shape]};
}

function vRenderMarkCanvas(size, opts){ var c=document.createElement("canvas"); c.width=size; c.height=size; vDrawMark(c.getContext("2d"), size, opts); return c; }


/* ================= PHASE 5: UTILITIES SUITE (81 tools) ================= */
function uFmt(n, dec){
  if(n==null||isNaN(n)||!isFinite(n)) return "—";
  if(Math.abs(n)>=1e21||(Math.abs(n)<1e-9&&n!==0)) return n.toExponential(5);
  var d= dec==null? (Math.abs(n)>=1000?2:Math.abs(n)>=100?2:Math.abs(n)>=1?4:6) : dec;
  var s=Number(n).toFixed(d);
  if(s.indexOf(".")>-1) s=s.replace(/0+$/,"").replace(/\.$/,"");
  var neg=s.charAt(0)==="-"; if(neg) s=s.slice(1);
  var parts=s.split("."); parts[0]=parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,",");
  return (neg?"-":"")+parts.join(".");
}

function uMoney(n){ return uFmt(n,2); }

function uTodayStr(){ var d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }

function uDateVal(s){ if(!s) return null; var d=new Date(s+"T00:00:00"); return isNaN(d.getTime())? null:d; }

function uDateStr(d){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }

function uDateLong(d){ return d.toLocaleDateString(undefined,{weekday:"long", year:"numeric", month:"long", day:"numeric"}); }

function uGcd(a,b){ a=Math.abs(a); b=Math.abs(b); while(b){ var t=a%b; a=b; b=t; } return a||1; }

function uGcdAll(arr){ return arr.reduce(function(g,x){ return uGcd(g,x); },0); }

function uLcm(a,b){ return a===0||b===0? 0 : Math.abs(a*b)/uGcd(a,b); }

/* Generic calculator shell: labelled fields -> headline + stats + detail lines, live on input */
function uCalc(root, cfg){
  var p=panel(cfg.title);
  var vals={}, inputs={};
  var grid=el("div","grid2"); var colA=el("div"), colB=el("div"); grid.appendChild(colA); grid.appendChild(colB);
  cfg.fields.forEach(function(f,i){
    var inp;
    if(f.type==="select"){ inp=select(f.opts, f.def); }
    else if(f.type==="date"){ inp=el("input","ti"); inp.type="date"; if(f.def) inp.value=f.def; }
    else if(f.type==="datetime"){ inp=el("input","ti"); inp.type="datetime-local"; if(f.def) inp.value=f.def; }
    else if(f.type==="time"){ inp=el("input","ti"); inp.type="time"; if(f.def) inp.value=f.def; }
    else if(f.type==="text"){ inp=textInput(f.ph||"", f.def); }
    else { inp=numInput(f.def); if(f.step) inp.step=f.step; }
    inputs[f.k]=inp;
    vals[f.k]= f.num? parseFloat(f.def) : (f.type==null? parseFloat(f.def) : f.def);
    (i%2===0?colA:colB).appendChild(field(f.label, inp, f.hint));
    function upd(){ vals[f.k]= (f.num||f.type==null)? parseFloat(inp.value) : inp.value; run(); }
    inp.addEventListener("input", upd); inp.addEventListener("change", upd);
  });
  p.appendChild(grid);
  var head=el("div","pw-out"); p.appendChild(head);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var out=outBox(); p.appendChild(out);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Copy result", false, function(){ var t=((head.textContent||"")+"\n"+out.textContent).trim(); if(t) copyText(t); }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function run(){
    try{
      var r=cfg.compute(vals, inputs);
      if(typeof r==="string") r={headline:r};
      head.textContent=r.headline||""; head.style.display=r.headline? "":"none";
      if(r.stats){ stats.hidden=false; stats.innerHTML=kvStats(r.stats); } else { stats.hidden=true; stats.innerHTML=""; }
      out.textContent=r.text||""; out.style.display=r.text? "":"none";
      hideMsg(m);
    }catch(e){ head.textContent=""; out.textContent=""; stats.hidden=true; msg(m,"err",e.message||String(e)); }
  }
  run();
  return {run:run, vals:vals, inputs:inputs, panel:p};
}

/* Unit converter shell: value + from/to + swap + value in every unit */
function uConv(root, cfg){
  var p=panel(cfg.title);
  var val=numInput(cfg.def!=null? cfg.def:1);
  var opts=cfg.units.map(function(u){ return [u[0], u[0]]; });
  var from=select(opts, cfg.from||cfg.units[0][0]), to=select(opts, cfg.to||cfg.units[1][0]);
  var grid=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Value", val)); l.appendChild(field("From", from));
  r.appendChild(field("To", to)); grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var out=el("div","pw-out"); p.appendChild(out);
  var table=outBox(); p.appendChild(table);
  var row=btnRow();
  row.appendChild(btn("⇄ Swap", false, function(){ var t=from.value; from.value=to.value; to.value=t; run(); }));
  row.appendChild(btn("Copy result", false, function(){ if(out.textContent) copyText(out.textContent); }));
  p.appendChild(row); root.appendChild(p);
  function factor(name){ for(var i=0;i<cfg.units.length;i++) if(cfg.units[i][0]===name) return cfg.units[i][1]; return 1; }
  function run(){
    var v=parseFloat(val.value);
    if(isNaN(v)){ out.textContent="Enter a value"; table.textContent=""; return; }
    var res=v*factor(from.value)/factor(to.value);
    out.textContent=uFmt(v)+" "+from.value+"  =  "+uFmt(res)+" "+to.value;
    table.textContent=cfg.units.map(function(u){ return (u[0]+":").padEnd(22)+uFmt(v*factor(from.value)/u[1]); }).join("\n");
  }
  [val,from,to].forEach(function(i){ i.addEventListener("input", run); i.addEventListener("change", run); });
  run();
}

/* Safe expression evaluator (recursive descent — no eval): + - * / ^ % ! ( ) functions & constants */
function uEvalExpr(src, deg, ans){
  var s=String(src).replace(/\s+/g,"").replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/π/g,"pi");
  if(!s) throw new Error("Type an expression, e.g. 2 + 3 × (4 − 1).");
  var pos=0;
  function peek(){ return s.charAt(pos); }
  function eat(c){ if(s.charAt(pos)===c){ pos++; return true; } return false; }
  function expect(c){ if(!eat(c)) throw new Error("Expected “"+c+"” at position "+(pos+1)+"."); }
  function fact(n){ if(n<0||Math.round(n)!==n) throw new Error("Factorial needs a whole number ≥ 0."); if(n>170) throw new Error("Factorial overflows above 170!."); var r=1; for(var i=2;i<=n;i++) r*=i; return r; }
  function toRad(x){ return deg? x*Math.PI/180 : x; }
  function toDeg(x){ return deg? x*180/Math.PI : x; }
  var FUNCS={
    sin:function(x){ return Math.sin(toRad(x)); }, cos:function(x){ return Math.cos(toRad(x)); }, tan:function(x){ return Math.tan(toRad(x)); },
    asin:function(x){ return toDeg(Math.asin(x)); }, acos:function(x){ return toDeg(Math.acos(x)); }, atan:function(x){ return toDeg(Math.atan(x)); },
    sinh:Math.sinh, cosh:Math.cosh, tanh:Math.tanh,
    sqrt:Math.sqrt, cbrt:Math.cbrt, log:Math.log10, ln:Math.log, log2:Math.log2, log10:Math.log10,
    exp:Math.exp, abs:Math.abs, floor:Math.floor, ceil:Math.ceil, round:Math.round,
    mod:function(a,b){ return a%b; }, pow:Math.pow,
    ncr:function(a,b){ return fact(a)/(fact(b)*fact(a-b)); }, npr:function(a,b){ return fact(a)/fact(a-b); }
  };
  var CONSTS={pi:Math.PI, e:Math.E, tau:Math.PI*2, phi:(1+Math.sqrt(5))/2, ans:ans||0};
  function parseExpr(){ var v=parseTerm(); while(true){ if(eat("+")) v+=parseTerm(); else if(eat("-")) v-=parseTerm(); else return v; } }
  function parseTerm(){ var v=parseFactor(); while(true){ if(eat("*")) v*=parseFactor(); else if(eat("/")) v/=parseFactor(); else return v; } }
  function parseFactor(){ if(eat("-")) return -parseFactor(); if(eat("+")) return parseFactor(); return parsePower(); }
  function parsePower(){ var base=parsePostfix(); if(eat("^")){ var ex=parseFactor(); return Math.pow(base, ex); } return base; }
  function parsePostfix(){ var v=parsePrimary(); while(true){ if(eat("!")) v=fact(v); else if(eat("%")) v=v/100; else return v; } }
  function parsePrimary(){
    var c=peek();
    if(eat("(")){ var v=parseExpr(); expect(")"); return v; }
    if(/[0-9.]/.test(c)){
      var m=/^[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?/.exec(s.slice(pos));
      if(!m) throw new Error("Bad number at position "+(pos+1)+".");
      pos+=m[0].length; return parseFloat(m[0]);
    }
    if(/[a-zA-Z]/.test(c)){
      var id=/^[a-zA-Z]+[0-9]*/.exec(s.slice(pos))[0]; pos+=id.length; id=id.toLowerCase();
      if(Object.prototype.hasOwnProperty.call(CONSTS,id)) return CONSTS[id];
      if(FUNCS[id]){
        expect("("); var args=[parseExpr()];
        while(eat(",")) args.push(parseExpr());
        expect(")");
        return FUNCS[id].apply(null, args);
      }
      throw new Error("Unknown name “"+id+"”.");
    }
    throw new Error(c? "Unexpected “"+c+"” at position "+(pos+1)+"." : "Expression ended early.");
  }
  var v=parseExpr();
  if(pos<s.length) throw new Error("Unexpected “"+s.charAt(pos)+"” at position "+(pos+1)+".");
  return v;
}

function uSciCalc(root, pro){
  var p=panel(pro? "Scientific calculator — pro" : "Scientific calculator");
  var expr=textInput("Type an expression — e.g. sin(30) + 2^10 / sqrt(16)", "2 + 3 * (4 - 1) ^ 2");
  expr.classList.add("mono");
  p.appendChild(field("Expression", expr, "Functions: sin cos tan asin acos atan sinh cosh tanh sqrt cbrt log ln log2 exp abs floor ceil round · Constants: pi, e, tau, phi"+(pro? ", ans · Combinations: ncr(10,3), npr(10,3), mod(17,5)" : "")+" · Postfix: 5! factorial, 50% percent"));
  var modeWrap=el("div"); var modeSel=select([["deg","Degrees (DEG)"],["rad","Radians (RAD)"]],"deg");
  modeWrap.appendChild(field("Angle mode", modeSel)); p.appendChild(modeWrap);
  var out=el("div","pw-out"); p.appendChild(out);
  var ans=0, memory=0;
  var histBox=outBox(); if(pro){ p.appendChild(el("h3","","History")); p.appendChild(histBox); }
  var m=msgBox(); p.appendChild(m);
  var pad=el("div"); pad.style.display="grid"; pad.style.gridTemplateColumns="repeat(5, 1fr)"; pad.style.gap="6px"; pad.style.marginTop="10px";
  var keys=["7","8","9","⌫","C","4","5","6","(",")","1","2","3","×","÷","0",".","+","−","^","sin(","cos(","tan(","sqrt(","log(","pi","e","!","%","="];
  if(pro) keys=keys.concat(["ln(","cbrt(","abs(","ncr(","npr(","Ans","MC","MR","M+","M−"]);
  keys.forEach(function(k){
    var b=btn(k, k==="=", null);
    b.style.minHeight="44px";
    b.addEventListener("click", function(){
      if(k==="="){ evaluate(true); return; }
      if(k==="C"){ expr.value=""; out.textContent=""; hideMsg(m); expr.focus(); return; }
      if(k==="⌫"){ expr.value=expr.value.slice(0,-1); evaluate(false); return; }
      if(k==="Ans"){ expr.value+="ans"; evaluate(false); return; }
      if(k==="MC"){ memory=0; toast("Memory cleared"); return; }
      if(k==="MR"){ expr.value+=String(memory); evaluate(false); return; }
      if(k==="M+"){ try{ memory+=uEvalExpr(expr.value||"0", modeSel.value==="deg", ans); toast("Added to memory — now "+uFmt(memory)); }catch(e){ msg(m,"err",e.message); } return; }
      if(k==="M−"){ try{ memory-=uEvalExpr(expr.value||"0", modeSel.value==="deg", ans); toast("Subtracted from memory — now "+uFmt(memory)); }catch(e){ msg(m,"err",e.message); } return; }
      expr.value+=k; evaluate(false);
    });
    pad.appendChild(b);
  });
  p.appendChild(pad);
  if(pro){ var memLine=el("div","hint","Memory starts at 0. MC clears · MR inserts · M+ / M− add or subtract the current expression's value."); p.appendChild(memLine); }
  var row=btnRow();
  row.appendChild(btn("Copy result", false, function(){ if(out.textContent) copyText(out.textContent.replace(/^= /,"")); }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function evaluate(record){
    try{
      var v=uEvalExpr(expr.value, modeSel.value==="deg", ans);
      ans=v; out.textContent="= "+uFmt(v,10);
      hideMsg(m);
      if(record&&pro){ var line=expr.value+"  =  "+uFmt(v,10); histBox.textContent=(line+(histBox.textContent? "\n"+histBox.textContent : "")).split("\n").slice(0,12).join("\n"); }
    }catch(e){ if(record) msg(m,"err",e.message); out.textContent=""; }
  }
  expr.addEventListener("input", function(){ evaluate(false); });
  expr.addEventListener("keydown", function(e){ if(e.key==="Enter"){ e.preventDefault(); evaluate(true); } });
  modeSel.addEventListener("change", function(){ evaluate(false); });
  evaluate(false);
}


/* ---------- Finance ---------- */
function uAmortYearly(P, annualRatePct, years, pay){
  var r=annualRatePct/100/12, bal=P, rows=[], totalInt=0;
  for(var y=1;y<=years;y++){
    var yi=0;
    for(var mm=0;mm<12;mm++){ var i=bal*r; yi+=i; totalInt+=i; bal-=(pay-i); if(bal<0) bal=0; }
    rows.push("Year "+String(y).padEnd(3)+" interest "+uMoney(yi).padStart(12)+"   balance "+uMoney(bal));
    if(bal<=0) break;
  }
  return {rows:rows, totalInt:totalInt};
}

function uLoanCompute(P, annualRatePct, months){
  var r=annualRatePct/100/12;
  var pay= r===0? P/months : P*r/(1-Math.pow(1+r,-months));
  return {pay:pay, total:pay*months, interest:pay*months-P};
}


/* ---------- Dates & time ---------- */
function uIsoWeek(d){
  var t=new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  var day=(t.getUTCDay()+6)%7;
  t.setUTCDate(t.getUTCDate()-day+3);
  var firstThu=new Date(Date.UTC(t.getUTCFullYear(),0,4));
  var fd=(firstThu.getUTCDay()+6)%7;
  firstThu.setUTCDate(firstThu.getUTCDate()-fd+3);
  return {year:t.getUTCFullYear(), week:1+Math.round((t-firstThu)/(7*864e5)), day:day+1};
}

function uRelText(target, now){
  var diff=target-now, past=diff<0, s=Math.floor(Math.abs(diff)/1000);
  var units=[["year",31557600],["month",2629800],["week",604800],["day",86400],["hour",3600],["minute",60],["second",1]];
  var parts=[];
  for(var i=0;i<units.length&&parts.length<2;i++){ var n=Math.floor(s/units[i][1]); if(n>0){ parts.push(n+" "+units[i][0]+(n===1?"":"s")); s-=n*units[i][1]; } }
  if(!parts.length) return "right now";
  return past? parts.join(", ")+" ago" : "in "+parts.join(", ");
}

var UZONES=[["UTC","UTC"],["Europe/London","London"],["Europe/Berlin","Berlin · Paris · Rome"],["Europe/Moscow","Moscow"],["Africa/Lagos","Lagos"],["Africa/Johannesburg","Johannesburg"],["Asia/Dubai","Dubai"],["Asia/Jerusalem","Jerusalem"],["Asia/Karachi","Karachi"],["Asia/Kolkata","Mumbai · Delhi"],["Asia/Dhaka","Dhaka"],["Asia/Bangkok","Bangkok"],["Asia/Singapore","Singapore · Kuala Lumpur"],["Asia/Shanghai","Beijing · Shanghai"],["Asia/Tokyo","Tokyo"],["Australia/Sydney","Sydney"],["Pacific/Auckland","Auckland"],["America/New_York","New York · Toronto"],["America/Chicago","Chicago"],["America/Denver","Denver"],["America/Los_Angeles","Los Angeles"],["America/Sao_Paulo","São Paulo"],["Pacific/Honolulu","Honolulu"]];

function uZonedToUtc(y, mo, d, h, mi, zone){
  var target=Date.UTC(y, mo, d, h, mi, 0), guess=target;
  var fmt=new Intl.DateTimeFormat("en-US",{timeZone:zone, hour12:false, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit"});
  for(var i=0;i<3;i++){
    var o={}; fmt.formatToParts(new Date(guess)).forEach(function(pt){ o[pt.type]=pt.value; });
    var wall=Date.UTC(+o.year, +o.month-1, +o.day, (+o.hour)%24, +o.minute, +o.second);
    var diff=target-wall; guess+=diff; if(diff===0) break;
  }
  return new Date(guess);
}

function uFmtInZone(date, zone){
  return new Intl.DateTimeFormat(undefined,{timeZone:zone, weekday:"short", year:"numeric", month:"short", day:"numeric", hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:false}).format(date);
}

/* ---------- Timers ---------- */
var uAC=null;

function uAudio(){ try{ if(!uAC) uAC=new (window.AudioContext||window.webkitAudioContext)(); if(uAC.state==="suspended") uAC.resume(); }catch(e){} return uAC; }

function uBeep(freq, durMs, delayMs, vol, type){
  var ac=uAudio(); if(!ac) return;
  var t0=ac.currentTime+(delayMs||0)/1000;
  var o=ac.createOscillator(), g=ac.createGain();
  o.type=type||"sine"; o.frequency.value=freq||880;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol||0.22, t0+0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0+durMs/1000);
  o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0+durMs/1000+0.05);
}

function uFmtClock(ms){
  var neg=ms<0; ms=Math.abs(ms);
  var t=Math.floor(ms/1000), h=Math.floor(t/3600), mi=Math.floor(t%3600/60), s=t%60, cs=Math.floor(ms%1000/10);
  return (neg?"−":"")+((h? String(h).padStart(2,"0")+":" : "")+String(mi).padStart(2,"0")+":"+String(s).padStart(2,"0")+"."+String(cs).padStart(2,"0"));
}


/* ---------- QR & barcodes ---------- */
function uQrTool(root, cfg){
  var p=panel(cfg.title);
  var vals={};
  cfg.fields.forEach(function(f){
    var inp= f.type==="select"? select(f.opts, f.def) : textInput(f.ph||"", f.def);
    vals[f.k]=f.def;
    p.appendChild(field(f.label, inp, f.hint));
    function upd(){ vals[f.k]=inp.value; render(); }
    inp.addEventListener("input", upd); inp.addEventListener("change", upd);
  });
  var canvas=document.createElement("canvas"); canvas.className="preview"; canvas.style.background="#fff"; p.appendChild(canvas);
  p.appendChild(el("h3","","Encoded text"));
  var payloadBox=outBox(); p.appendChild(payloadBox);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Download PNG", true, function(){ canvas.toBlob(function(b){ if(b) download(b, cfg.file||"qr-code.png"); }); }));
  row.appendChild(btn("Copy encoded text", false, function(){ if(payloadBox.textContent) copyText(payloadBox.textContent); }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function render(){
    if(!libGuard("QRCode","QR code")) return;
    var payload;
    try{ payload=cfg.payload(vals); }catch(e){ msg(m,"err",e.message); return; }
    payloadBox.textContent=payload;
    QRCode.toCanvas(canvas, payload||" ", {width:512, margin:2, errorCorrectionLevel:"M"}, function(err){ if(err) msg(m,"err","Too much content for one QR code — shorten it."); else hideMsg(m); });
    canvas.style.width="256px"; canvas.style.height="auto";
  }
  render();
}

function uWifiEsc(s){ return String(s||"").replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/:/g,"\\:").replace(/"/g,'\\"'); }

function uCheckDigit(digits, firstWeight){
  var sum=0;
  for(var i=0;i<digits.length;i++){ var w=(i%2===0)? firstWeight : (firstWeight===3? 1:3); sum+=(+digits[i])*w; }
  return String((10-(sum%10))%10);
}

function uBarcodeTool(root, cfg){
  var p=panel(cfg.title);
  var input=textInput(cfg.ph||"Code content", cfg.def);
  input.classList.add("mono");
  p.appendChild(field(cfg.inputLabel||"Content", input, cfg.hint));
  var fmtSel=null;
  if(cfg.formats){ fmtSel=select(cfg.formats, cfg.formats[0][0]); p.appendChild(field("Barcode format", fmtSel)); }
  var canvas=document.createElement("canvas"); canvas.className="preview"; canvas.style.background="#fff"; p.appendChild(canvas);
  var codeLine=el("div","pw-out"); p.appendChild(codeLine);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Download PNG", true, function(){ canvas.toBlob(function(b){ if(b) download(b, "barcode.png"); }); }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function fullCode(fmt, raw){
    raw=String(raw||"").trim();
    if(fmt==="EAN13"){
      if(!/^\d{12,13}$/.test(raw)) throw new Error("EAN-13 needs 12 digits (check digit added for you) or the full 13.");
      var c13=raw.slice(0,12)+uCheckDigit(raw.slice(0,12),1);
      if(raw.length===13&&raw!==c13) throw new Error("That check digit is wrong — the correct code is "+c13+".");
      return c13;
    }
    if(fmt==="EAN8"){
      if(!/^\d{7,8}$/.test(raw)) throw new Error("EAN-8 needs 7 digits (check digit added) or the full 8.");
      var c8=raw.slice(0,7)+uCheckDigit(raw.slice(0,7),3);
      if(raw.length===8&&raw!==c8) throw new Error("That check digit is wrong — the correct code is "+c8+".");
      return c8;
    }
    if(fmt==="UPC"){
      if(!/^\d{11,12}$/.test(raw)) throw new Error("UPC-A needs 11 digits (check digit added) or the full 12.");
      var cu=raw.slice(0,11)+uCheckDigit(raw.slice(0,11),3);
      if(raw.length===12&&raw!==cu) throw new Error("That check digit is wrong — the correct code is "+cu+".");
      return cu;
    }
    if(!raw) throw new Error("Enter the code content.");
    return raw;
  }
  function render(){
    if(!libGuard("JsBarcode","Barcode")) return;
    var fmt= cfg.format || (fmtSel? fmtSel.value : "CODE128");
    try{
      var code=fullCode(fmt, input.value);
      JsBarcode(canvas, code, {format:fmt, displayValue:true, width:2, height:90, margin:12, fontSize:18});
      canvas.style.width=Math.min(canvas.width, 520)+"px"; canvas.style.height="auto";
      codeLine.textContent=fmt+": "+code;
      hideMsg(m);
    }catch(e){ msg(m,"err",e.message||"That content isn't valid for this barcode format."); }
  }
  input.addEventListener("input", render);
  if(fmtSel) fmtSel.addEventListener("change", render);
  render();
}

/* ---------- Random ---------- */
function uRandInt(min, max){
  var range=max-min+1;
  if(range<=0) return min;
  var limit=Math.floor(4294967296/range)*range, arr=new Uint32Array(1);
  do{ crypto.getRandomValues(arr); }while(arr[0]>=limit);
  return min+(arr[0]%range);
}

var U_FIRST=["Alex","Sam","Jordan","Taylor","Casey","Jamie","Robin","Avery","Morgan","Riley","Quinn","Skyler","Priya","Arjun","Mei","Kenji","Yuki","Fatima","Omar","Layla","Mateo","Lucia","Diego","Sofia","Liam","Emma","Noah","Ava","Mia","Lucas","Amara","Kwame","Zainab","Nils","Freya","Anders","Ingrid","Tomas","Elena","Yusuf"];

var U_LAST=["Morgan","Sharma","Chen","Tanaka","Haddad","Garcia","Novak","Kim","Park","Singh","Patel","Muller","Rossi","Dubois","Silva","Costa","Novikova","Hansen","Larsen","Okafor","Mensah","Ali","Khan","Weber","Fischer","Moreau","Ricci","Santos","Berg","Lindqvist","Kowalski","Nagy","Horvat","Smith","Johnson","Brown","Taylor","Wilson","Davies","Evans"];

/* ---------- Words & numbers ---------- */
var U_ONES=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];

var U_TENS=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];

function uBelow1000(n){
  var parts=[];
  if(n>=100){ parts.push(U_ONES[Math.floor(n/100)]+" hundred"); n%=100; }
  if(n>=20){ parts.push(U_TENS[Math.floor(n/10)]+(n%10? "-"+U_ONES[n%10] : "")); }
  else if(n>0||!parts.length){ parts.push(U_ONES[n]); }
  return parts.join(" ");
}

function uNumWords(n){
  if(n===0) return "zero";
  if(n<0) return "minus "+uNumWords(-n);
  var scales=[[1e12,"trillion"],[1e9,"billion"],[1e6,"million"],[1e3,"thousand"]];
  var parts=[];
  for(var i=0;i<scales.length;i++){ if(n>=scales[i][0]){ parts.push(uBelow1000(Math.floor(n/scales[i][0]))+" "+scales[i][1]); n%=scales[i][0]; } }
  if(n>0) parts.push(uBelow1000(n));
  return parts.join(" ");
}


/* ================= PHASE 6: IMAGES SUITE (88 tools) ================= */
/* Shared helpers: every tool runs on canvas, locally. */
function p6Load(file){ return new Promise(function(res, rej){ var url=URL.createObjectURL(file); var img=new Image(); img.onload=function(){ res(img); }; img.onerror=function(){ URL.revokeObjectURL(url); rej(new Error("Could not read “"+file.name+"”")); }; img.src=url; }); }

function p6Hex(r,g,b){ function h(x){ var s=Math.max(0,Math.min(255,Math.round(x))).toString(16); return s.length<2?"0"+s:s; } return "#"+h(r)+h(g)+h(b); }

function p6Rgb(hex){ var n=parseInt(String(hex).replace("#",""),16); return [n>>16&255, n>>8&255, n&255]; }

function p6Lum(r,g,b){ return 0.2126*r+0.7152*g+0.0722*b; }

function p6Canvas(w,h){ var c=document.createElement("canvas"); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h)); return c; }

function p6Src(img, maxDim){
  var W=img.naturalWidth, H=img.naturalHeight, sc=1;
  if(maxDim && Math.max(W,H)>maxDim) sc=maxDim/Math.max(W,H);
  var c=p6Canvas(W*sc, H*sc), x=c.getContext("2d"); x.drawImage(img,0,0,c.width,c.height); return c;
}

function p6Pixels(canvas, img){ canvas.width=img.naturalWidth; canvas.height=img.naturalHeight; var x=canvas.getContext("2d"); x.drawImage(img,0,0); return x; }

function p6Apply(canvas, img, fn){
  var x=p6Pixels(canvas, img), W=canvas.width, H=canvas.height;
  var id=x.getImageData(0,0,W,H), d=id.data;
  for(var i=0;i<d.length;i+=4){ var px=i/4, r=fn(d[i],d[i+1],d[i+2],d[i+3], px%W, (px/W)|0, W, H); if(r){ d[i]=r[0]; d[i+1]=r[1]; d[i+2]=r[2]; if(r.length>3) d[i+3]=r[3]; } }
  x.putImageData(id,0,0);
}

function p6Filter(canvas, img, filter){ canvas.width=img.naturalWidth; canvas.height=img.naturalHeight; var x=canvas.getContext("2d"); x.filter=filter||"none"; x.drawImage(img,0,0); x.filter="none"; }

function p6Conv(canvas, img, kernel, div, offset){
  var src=p6Src(img, 2400), W=src.width, H=src.height, sx=src.getContext("2d");
  var sd=sx.getImageData(0,0,W,H).data;
  canvas.width=W; canvas.height=H; var x=canvas.getContext("2d"), out=x.createImageData(W,H), od=out.data;
  var ks=Math.round(Math.sqrt(kernel.length)), kh=ks>>1; div=div||1; offset=offset||0;
  for(var yy=0;yy<H;yy++) for(var xx=0;xx<W;xx++){
    var r=0,g=0,b=0;
    for(var ky=0;ky<ks;ky++) for(var kx=0;kx<ks;kx++){
      var px=Math.min(W-1,Math.max(0,xx+kx-kh)), py=Math.min(H-1,Math.max(0,yy+ky-kh)), idx=(py*W+px)*4, kv=kernel[ky*ks+kx];
      r+=sd[idx]*kv; g+=sd[idx+1]*kv; b+=sd[idx+2]*kv;
    }
    var o=(yy*W+xx)*4; od[o]=r/div+offset; od[o+1]=g/div+offset; od[o+2]=b/div+offset; od[o+3]=sd[o+3];
  }
  x.putImageData(out,0,0);
}

function p6Download(canvas, name, mime, q, m){
  canvas.toBlob(function(b){ if(b){ download(b, name); if(m) msg(m,"ok","Downloaded "+name+" — "+fmtBytes(b.size)+", made entirely on your device."); } else if(m) msg(m,"err","Export failed for this image."); }, mime||"image/png", q==null?0.92:q);
}

function fxSlider(p, label, min, max, val, step, unit, state, key, draw){
  state[key]=val;
  var r=range(min,max,val,step), v=el("span","mono",""); v.style.fontWeight="700";
  var f=field(label+" — ", r); f.querySelector("label").appendChild(v); v.textContent=val+(unit||"");
  r.addEventListener("input", function(){ state[key]=parseFloat(r.value); v.textContent=r.value+(unit||""); draw(); });
  p.appendChild(f); return r;
}

function fxColor(p, label, val, state, key, draw){
  state[key]=val; var i=el("input","ti"); i.type="color"; i.value=val;
  i.addEventListener("input", function(){ state[key]=i.value; draw(); });
  p.appendChild(field(label, i)); return i;
}

function fxSelect(p, label, opts, val, state, key, draw){
  state[key]=val; var s=select(opts, val);
  s.addEventListener("change", function(){ state[key]=s.value; draw(); });
  p.appendChild(field(label, s)); return s;
}

function fxCheck(p, label, val, state, key, draw){
  state[key]=val; var c=document.createElement("input"); c.type="checkbox"; c.checked=val;
  var l=el("label","ck"); l.appendChild(c); l.appendChild(document.createTextNode(" "+label));
  c.addEventListener("change", function(){ state[key]=c.checked; draw(); });
  p.appendChild(l); return c;
}

function fxText(p, label, val, state, key, draw, ph){
  state[key]=val; var i=textInput(ph||"", val);
  i.addEventListener("input", function(){ state[key]=i.value; draw(); });
  p.appendChild(field(label, i)); return i;
}

/* Single-image effect tool: file in -> canvas transform -> download. cfg.draw(canvas, img, state) */
function fxTool(root, cfg){
  var shell, state={}, m=msgBox(), fmtSel=null;
  function draw(){ if(!shell || !shell.state.img) return; try{ cfg.draw(shell.canvas, shell.state.img, state); }catch(e){ msg(m,"err","Couldn't process that image: "+e.message); } }
  shell=imageToolShell(root,{label:cfg.label||"Choose an image", onImage:function(){ draw(); }});
  var p=panel(cfg.title||"Adjust");
  if(cfg.controls) cfg.controls(p, state, draw);
  if(cfg.note) p.appendChild(el("div","hint",esc(cfg.note)));
  if(cfg.format!==false && !cfg.formatFixed){ fmtSel=select([["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WebP"]], cfg.format||"image/png"); state.__fmt=fmtSel.value; fmtSel.addEventListener("change", function(){ state.__fmt=fmtSel.value; draw(); }); p.appendChild(field("Download format", fmtSel)); }
  var row=btnRow();
  row.appendChild(btn(cfg.actionLabel||"Download result", true, function(){
    if(!shell.state.img){ msg(m,"err","Choose an image first."); return; }
    draw();
    var mime=fmtSel?fmtSel.value:(cfg.format||"image/png"), ext=mime.split("/")[1].replace("jpeg","jpg");
    p6Download(shell.canvas, (cfg.outName||"image")+"."+ext, mime, cfg.quality?cfg.quality(state):0.92, m);
  }));
  if(cfg.extra) cfg.extra(row, state, function(){ return shell; }, draw, m);
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  return {shell:shell, state:state, draw:draw};
}

/* Batch tool: many files -> per-file canvas transform -> ZIP */
function p6Batch(root, cfg){
  var p=panel(cfg.title), state={}, files=[];
  var fi=fileInput(cfg.accept||"image/*", true);
  p.appendChild(field(cfg.label||"Choose images (you can pick many)", fi));
  var list=el("div","file-list"); p.appendChild(list);
  if(cfg.controls) cfg.controls(p, state);
  var m=msgBox(); p.appendChild(m);
  function renderList(){ list.innerHTML=""; files.forEach(function(f,i){ var row=el("div","fl","<span>"+(i+1)+". <b>"+esc(f.name)+"</b> · "+fmtBytes(f.size)+"</span>"); var rm=document.createElement("button"); rm.type="button"; rm.textContent="Remove"; rm.addEventListener("click", function(){ files.splice(i,1); renderList(); }); row.appendChild(rm); list.appendChild(row); }); }
  fi.addEventListener("change", function(){ Array.prototype.forEach.call(fi.files, function(f){ files.push(f); }); fi.value=""; renderList(); });
  window.__acceptDropped=function(f){ files.push(f); renderList(); toast("Added “"+f.name+"”"); };
  var row=btnRow();
  row.appendChild(btn(cfg.actionLabel||"Process all & download ZIP", true, async function(){
    if(!files.length){ msg(m,"err","Choose at least one image."); return; }
    if(!libGuard("JSZip","JSZip")) return;
    try{
      msg(m,"info","Processing "+files.length+" image"+(files.length===1?"":"s")+"…");
      var zip=new JSZip(), done=0;
      for(var i=0;i<files.length;i++){
        var img=await p6Load(files[i]);
        var c=cfg.draw(img, state, files[i]);
        var mime=cfg.mime?cfg.mime(state):"image/png", ext=mime.split("/")[1].replace("jpeg","jpg");
        var qv=typeof cfg.quality==="function"?cfg.quality(state):(state.q!=null?state.q/100:(cfg.quality==null?0.92:cfg.quality));
        var blob=await new Promise(function(res){ c.toBlob(res, mime, qv); });
        if(blob){ zip.file(files[i].name.replace(/\.[^.]+$/,"")+"-"+(cfg.suffix||"out")+"."+ext, blob); done++; }
      }
      var zb=await zip.generateAsync({type:"blob"});
      download(zb, (cfg.outName||"images")+".zip");
      msg(m,"ok","Done — "+done+" image"+(done===1?"":"s")+" zipped ("+fmtBytes(zb.size)+").");
    }catch(e){ msg(m,"err","Batch failed: "+e.message); }
  }));
  p.appendChild(row); root.appendChild(p);
}

/* Dominant-colour extraction (bucket + average) shared by palette tools */
function p6Palette(img, count){
  var c=p6Src(img, 220), x=c.getContext("2d"), d=x.getImageData(0,0,c.width,c.height).data, buckets={};
  for(var i=0;i<d.length;i+=16){
    if(d[i+3]<200) continue;
    var key=((d[i]>>5)<<6)|((d[i+1]>>5)<<3)|(d[i+2]>>5);
    var b=buckets[key]||(buckets[key]={n:0,r:0,g:0,bl:0});
    b.n++; b.r+=d[i]; b.g+=d[i+1]; b.bl+=d[i+2];
  }
  var arr=Object.keys(buckets).map(function(k){ var b=buckets[k]; return {n:b.n, r:b.r/b.n, g:b.g/b.n, b:b.bl/b.n}; });
  arr.sort(function(a,b){ return b.n-a.n; });
  var total=arr.reduce(function(a,x){ return a+x.n; },0)||1, out=[];
  for(var j=0;j<arr.length && out.length<count;j++){
    var cand=arr[j], tooClose=false;
    for(var k=0;k<out.length;k++){ var dr=cand.r-out[k].r, dg=cand.g-out[k].g, db=cand.b-out[k].b; if(dr*dr+dg*dg+db*db<28*28){ tooClose=true; break; } }
    if(!tooClose) out.push({r:Math.round(cand.r), g:Math.round(cand.g), b:Math.round(cand.b), share:cand.n/total});
  }
  return out;
}

function p6Swatches(container, colors){
  container.innerHTML="";
  var grid=el("div"); grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px;margin-top:12px";
  colors.forEach(function(col){
    var hex=p6Hex(col.r,col.g,col.b);
    var card=el("button"); card.type="button"; card.title="Copy "+hex;
    card.style.cssText="border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--surface);padding:0;text-align:left;cursor:pointer";
    card.innerHTML='<span style="display:block;height:52px;background:'+hex+'"></span><span style="display:block;padding:7px 9px;font-size:12px"><b class="mono">'+hex+"</b><br/>"+col.r+", "+col.g+", "+col.b+(col.share!=null?"<br/>"+Math.round(col.share*100)+"% of image":"")+"</span>";
    card.addEventListener("click", function(){ copyText(hex); });
    grid.appendChild(card);
  });
  container.appendChild(grid);
}

/* Build a real multi-size .ico from PNG blobs */
function p6Ico(entries){
  /* entries: [{size, png:ArrayBuffer}] */
  var head=6+entries.length*16, off=head, total=head;
  entries.forEach(function(e){ total+=e.png.byteLength; });
  var buf=new ArrayBuffer(total), dv=new DataView(buf), u8=new Uint8Array(buf);
  dv.setUint16(0,0,true); dv.setUint16(2,1,true); dv.setUint16(4,entries.length,true);
  entries.forEach(function(e,i){
    var p=6+i*16;
    dv.setUint8(p, e.size>=256?0:e.size); dv.setUint8(p+1, e.size>=256?0:e.size);
    dv.setUint8(p+2,0); dv.setUint8(p+3,0); dv.setUint16(p+4,1,true); dv.setUint16(p+6,32,true);
    dv.setUint32(p+8, e.png.byteLength, true); dv.setUint32(p+12, off, true);
    u8.set(new Uint8Array(e.png), off); off+=e.png.byteLength;
  });
  return new Blob([buf],{type:"image/x-icon"});
}

async function p6MakeIco(img, sizes){
  var entries=[];
  for(var i=0;i<sizes.length;i++){
    var c=p6Canvas(sizes[i],sizes[i]), x=c.getContext("2d");
    var sc=Math.min(sizes[i]/img.naturalWidth, sizes[i]/img.naturalHeight);
    var w=img.naturalWidth*sc, h=img.naturalHeight*sc;
    x.drawImage(img,(sizes[i]-w)/2,(sizes[i]-h)/2,w,h);
    var blob=await new Promise(function(res){ c.toBlob(res,"image/png"); });
    entries.push({size:sizes[i], png:await blob.arrayBuffer()});
  }
  return p6Ico(entries);
}


/* ---------- Format converters (10) ---------- */
function p6Convert(root, fromName, mime, ext, opts){
  opts=opts||{};
  fxTool(root,{label:opts.label||("Choose a "+fromName+" image"), title:"Convert to "+ext.toUpperCase(), format:mime, formatFixed:true, outName:"converted", quality:function(state){ return state.q? state.q/100 : 0.92; },
    controls:function(p, state, draw){
      if(mime==="image/jpeg"){ fxColor(p,"Background (for transparent areas)","#ffffff",state,"bg",draw); fxSlider(p,"JPEG quality",10,100,90,1,"%",state,"q",draw); }
      if(mime==="image/webp"){ fxSlider(p,"WebP quality",10,100,90,1,"%",state,"q",draw); }
      if(opts.note) p.appendChild(el("div","hint",esc(opts.note)));
    },
    draw:function(canvas, img, state){
      var x=p6Pixels(canvas, img);
      if(mime==="image/jpeg"){ var tmp=p6Canvas(canvas.width,canvas.height), tx=tmp.getContext("2d"); tx.fillStyle=state.bg||"#ffffff"; tx.fillRect(0,0,tmp.width,tmp.height); tx.drawImage(canvas,0,0); x.clearRect(0,0,canvas.width,canvas.height); x.drawImage(tmp,0,0); }
    }});
}

/* ---------- Filter presets & effects ---------- */
var P6_FILTERS=[
 ["none","Original","none"],["vivid","Vivid","saturate(160%) contrast(108%)"],["noir","Noir","grayscale(100%) contrast(125%) brightness(96%)"],
 ["vintage","Vintage","sepia(45%) contrast(92%) brightness(104%) saturate(82%)"],["fade","Fade","contrast(86%) brightness(110%) saturate(74%)"],
 ["warm","Warm","sepia(28%) saturate(118%) brightness(103%)"],["cool","Cool","saturate(88%) hue-rotate(-12deg) brightness(104%)"],
 ["chrome","Chrome","contrast(118%) saturate(132%)"],["mono-blue","Blueprint","grayscale(100%) sepia(60%) hue-rotate(180deg) saturate(220%)"],
 ["rose","Rose","sepia(30%) hue-rotate(-18deg) saturate(140%) brightness(105%)"],["dusk","Dusk","brightness(88%) contrast(112%) saturate(120%) hue-rotate(-8deg)"],
 ["crisp","Crisp","contrast(110%) brightness(102%) saturate(106%)"]
];

/* ---------- Colour blindness ---------- */
var P6_CB={
 protanopia:[0.567,0.433,0, 0.558,0.442,0, 0,0.242,0.758],
 deuteranopia:[0.625,0.375,0, 0.7,0.3,0, 0,0.3,0.7],
 tritanopia:[0.95,0.05,0, 0,0.433,0.567, 0,0.475,0.525],
 protanomaly:[0.817,0.183,0, 0.333,0.667,0, 0,0.125,0.875],
 deuteranomaly:[0.8,0.2,0, 0.258,0.742,0, 0,0.142,0.858],
 tritanomaly:[0.967,0.033,0, 0,0.733,0.267, 0,0.183,0.817],
 achromatopsia:[0.299,0.587,0.114, 0.299,0.587,0.114, 0.299,0.587,0.114],
 achromatomaly:[0.618,0.320,0.062, 0.163,0.775,0.062, 0.163,0.320,0.516]
};

var P6_CB_NAMES={protanopia:"Protanopia (no red)",deuteranopia:"Deuteranopia (no green)",tritanopia:"Tritanopia (no blue)",protanomaly:"Protanomaly (weak red)",deuteranomaly:"Deuteranomaly (weak green)",tritanomaly:"Tritanomaly (weak blue)",achromatopsia:"Achromatopsia (no colour)",achromatomaly:"Achromatomaly (weak colour)"};

function p6CbApply(canvas, img, key, maxDim){
  var src=p6Src(img, maxDim||0), W=src.width, H=src.height, sx=src.getContext("2d"), id=sx.getImageData(0,0,W,H), d=id.data, Mx=P6_CB[key];
  for(var i=0;i<d.length;i+=4){ var r=d[i],g=d[i+1],b=d[i+2]; d[i]=r*Mx[0]+g*Mx[1]+b*Mx[2]; d[i+1]=r*Mx[3]+g*Mx[4]+b*Mx[5]; d[i+2]=r*Mx[6]+g*Mx[7]+b*Mx[8]; }
  canvas.width=W; canvas.height=H; canvas.getContext("2d").putImageData(id,0,0);
}

/* ---------- Multi-image tools ---------- */
function p6Multi(root, cfg){
  var p=panel(cfg.title), state={}, files=[], imgs=[];
  var fi=fileInput("image/*", true); p.appendChild(field(cfg.label||"Choose images (2 or more)", fi));
  var list=el("div","file-list"); p.appendChild(list);
  if(cfg.controls) cfg.controls(p, state, function(){ draw(); });
  var canvas=el("canvas","preview"); canvas.style.display="none"; p.appendChild(canvas);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Download result (PNG)", true, function(){ if(canvas.style.display==="none"){ msg(m,"err","Add at least two images first."); return; } p6Download(canvas, cfg.outName+".png", "image/png", 0.92, m); }));
  p.appendChild(row); root.appendChild(p);
  function draw(){ if(imgs.length<2){ canvas.style.display="none"; return; } try{ cfg.draw(canvas, imgs, state); canvas.style.display="block"; }catch(e){ msg(m,"err",e.message); } }
  function renderList(){ list.innerHTML=""; files.forEach(function(f,i){ var r=el("div","fl","<span>"+(i+1)+". <b>"+esc(f.name)+"</b> · "+fmtBytes(f.size)+"</span>"); var rm=document.createElement("button"); rm.type="button"; rm.textContent="Remove"; rm.addEventListener("click", function(){ files.splice(i,1); imgs.splice(i,1); renderList(); draw(); }); r.appendChild(rm); list.appendChild(r); }); }
  async function add(fs){ for(var i=0;i<fs.length;i++){ try{ var im=await p6Load(fs[i]); im.__name=fs[i].name; files.push(fs[i]); imgs.push(im); }catch(e){ toast(e.message); } } renderList(); draw(); }
  fi.addEventListener("change", function(){ add(Array.prototype.slice.call(fi.files)); fi.value=""; });
  window.__acceptDropped=function(f){ add([f]); };
  return {state:state, draw:draw};
}

/* ---------- Mockups & frames ---------- */
function p6FrameTool(root, cfg){
  fxTool(root,{label:"Choose a screenshot", title:cfg.title, outName:cfg.outName, controls:cfg.controls||null, draw:cfg.draw});
}


/* ---------- Metadata & info ---------- */
function p6Tiff(dv, base, little){
  function u16(o){ return dv.getUint16(base+o, little); }
  function u32(o){ return dv.getUint32(base+o, little); }
  function i32(o){ return dv.getInt32(base+o, little); }
  if(u16(2)!==42) return null;
  function val(e){
    var type=u16(e+2), count=u32(e+4), sizes={1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8}, sz=(sizes[type]||1)*count;
    var vo=sz<=4? e+8 : u32(e+8);
    try{
      if(type===2){ var s=""; for(var i=0;i<count;i++){ var ch=dv.getUint8(base+vo+i); if(!ch) break; s+=String.fromCharCode(ch); } return s; }
      if(type===3){ var a=[]; for(var i=0;i<count;i++) a.push(u16(vo+i*2)); return count===1?a[0]:a; }
      if(type===4){ var a=[]; for(var i=0;i<count;i++) a.push(u32(vo+i*4)); return count===1?a[0]:a; }
      if(type===5){ var a=[]; for(var i=0;i<count;i++){ var n=u32(vo+i*8), dn=u32(vo+i*8+4); a.push(dn?Math.round(n/dn*1000)/1000:0); } return count===1?a[0]:a; }
      if(type===10){ var a=[]; for(var i=0;i<count;i++){ var n=i32(vo+i*8), dn=i32(vo+i*8+4); a.push(dn?Math.round(n/dn*1000)/1000:0); } return count===1?a[0]:a; }
      if(type===1||type===7){ var a=[]; for(var i=0;i<count;i++) a.push(dv.getUint8(base+vo+i)); return count===1?a[0]:a; }
      if(type===9){ var a=[]; for(var i=0;i<count;i++) a.push(i32(vo+i*4)); return count===1?a[0]:a; }
    }catch(err){ return null; }
    return null;
  }
  function readIFD(off, into){
    if(!off || base+off+2>dv.byteLength) return;
    var n=u16(off);
    for(var i=0;i<n;i++){ var e=off+2+i*12; if(base+e+12>dv.byteLength) break; var tag=u16(e);
      if(tag===0x8769){ readIFD(u32(e+8), into); }
      else if(tag===0x8825){ var gps={}; readIFD(u32(e+8), gps); into.__gps=gps; }
      else into[tag]=val(e);
    }
  }
  var out={}; readIFD(u32(4), out); return out;
}

function p6Exif(buf){
  var dv=new DataView(buf);
  if(dv.byteLength<4 || dv.getUint16(0)!==0xFFD8) return null;
  var off=2;
  while(off+4<dv.byteLength){
    var marker=dv.getUint16(off); off+=2;
    if((marker&0xFF00)!==0xFF00) break;
    if(marker===0xFFDA) break;
    var len=dv.getUint16(off);
    if(marker===0xFFE1 && len>8 && dv.getUint32(off+2)===0x45786966 && dv.getUint16(off+6)===0){
      var base=off+8, little=dv.getUint16(base)===0x4949;
      return p6Tiff(dv, base, little);
    }
    off+=len;
  }
  return null;
}

function p6PngChunks(buf){
  var dv=new DataView(buf), u8=new Uint8Array(buf);
  if(dv.byteLength<8 || dv.getUint32(0)!==0x89504E47) return null;
  var pos=8, out=[];
  while(pos+12<=dv.byteLength){
    var len=dv.getUint32(pos), type=""; for(var i=0;i<4;i++) type+=String.fromCharCode(u8[pos+4+i]);
    var info=type+" · "+len+" bytes";
    if(type==="tEXt" || type==="iTXt"){ var txt=""; for(var j=0;j<Math.min(len,300);j++){ var ch=u8[pos+8+j]; txt+= ch===0?": ":String.fromCharCode(ch); } info+=" · "+txt; }
    if(type==="pHYs" && len>=9){ var px=dv.getUint32(pos+8), py=dv.getUint32(pos+12); if(dv.getUint8(pos+16)===1) info+=" · "+Math.round(px*0.0254)+" × "+Math.round(py*0.0254)+" DPI"; }
    out.push(info);
    if(type==="IEND") break;
    pos+=12+len;
  }
  return out;
}

/* Site base for local vendor paths (Phase 3, fix 6): the site lives at
   /Toolnest/ on GitHub Pages and at / on a local root dev server, so a
   relative "assets/…" URL breaks on prerendered pages at depth. Derive
   the base from the first path segment, mirroring the SW registration
   in app.js. On file:// fall back to a relative base. */
function siteBase(){
  if(location.protocol==="file:") return ".";
  var seg=(location.pathname||"/").split("/").filter(Boolean);
  return (seg.length && seg[0]==="Toolnest") ? "/Toolnest" : "";
}

function p6LoadPdfJs(cb){
  /* pdf.js is self-hosted (assets/vendor/pdf.min.js + pdf.worker.min.js,
     populated at build time by scripts/fetch-vendor.js) and lazy-loaded
     on first use only — no CDN fetch at tool-use time. */
  if(window.pdfjsLib){ cb(window.pdfjsLib); return; }
  var s=document.createElement("script");
  s.src=siteBase()+"/assets/vendor/pdf.min.js";
  s.onload=function(){ try{ window.pdfjsLib.GlobalWorkerOptions.workerSrc=siteBase()+"/assets/vendor/pdf.worker.min.js"; }catch(e){} cb(window.pdfjsLib); };
  s.onerror=function(){ cb(null); };
  document.head.appendChild(s);
}

/* ---------- Generators (no input image) ---------- */
function p6Gen(root, cfg){
  var p=panel(cfg.title), state={};
  var canvas=el("canvas","preview"); canvas.style.width="100%";
  if(cfg.controls) cfg.controls(p, state, function(){ draw(); });
  p.appendChild(canvas);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  if(cfg.regen) row.appendChild(btn("↻ Regenerate", false, function(){ draw(true); }));
  row.appendChild(btn("Download PNG", true, function(){ draw(); p6Download(canvas, cfg.outName+".png", "image/png", 0.92, m); }));
  if(cfg.extra) cfg.extra(row, state, canvas, m);
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function draw(regen){ try{ cfg.draw(canvas, state, regen); }catch(e){ msg(m,"err",e.message); } }
  draw();
  return {canvas:canvas, state:state, draw:draw};
}

function p6PatternTile(shape, size, fg, bg, lw){
  var t=p6Canvas(size,size), x=t.getContext("2d");
  x.fillStyle=bg; x.fillRect(0,0,size,size); x.strokeStyle=fg; x.fillStyle=fg; x.lineWidth=lw||2;
  var s=size;
  if(shape==="dots"){ x.beginPath(); x.arc(s/2,s/2, s*0.14, 0, 6.2832); x.fill(); x.beginPath(); x.arc(0,0,s*0.14,0,6.2832); x.arc(s,0,s*0.14,0,6.2832); x.arc(0,s,s*0.14,0,6.2832); x.arc(s,s,s*0.14,0,6.2832); x.fill(); }
  else if(shape==="grid"){ x.beginPath(); x.moveTo(0,0.5); x.lineTo(s,0.5); x.moveTo(0.5,0); x.lineTo(0.5,s); x.stroke(); }
  else if(shape==="diag"){ x.beginPath(); x.moveTo(-s*0.1,s*0.6); x.lineTo(s*0.6,-s*0.1); x.moveTo(s*0.4,s*1.1); x.lineTo(s*1.1,s*0.4); x.moveTo(-s*0.1,s*1.1); x.lineTo(s*1.1,-s*0.1); x.stroke(); }
  else if(shape==="cross"){ x.beginPath(); x.moveTo(s/2,s*0.22); x.lineTo(s/2,s*0.78); x.moveTo(s*0.22,s/2); x.lineTo(s*0.78,s/2); x.stroke(); }
  else if(shape==="zigzag"){ x.beginPath(); x.moveTo(0,s*0.75); x.lineTo(s/2,s*0.25); x.lineTo(s,s*0.75); x.stroke(); }
  else if(shape==="tri"){ x.beginPath(); x.moveTo(s/2,s*0.15); x.lineTo(s*0.85,s*0.85); x.lineTo(s*0.15,s*0.85); x.closePath(); x.stroke(); }
  else if(shape==="check"){ x.fillRect(0,0,s/2,s/2); x.fillRect(s/2,s/2,s/2,s/2); }
  return t;
}


/* ---------- GIF: encoder, decoder, maker, frame extractor ---------- */
function p6LzwEncode(indices, minCode){
  var clear=1<<minCode, eoi=clear+1;
  var codeSize=minCode+1, maxCode=(1<<codeSize)-1, free=eoi+1;
  var dict=new Map(), out=[], cur=0, curBits=0;
  function emit(code){ cur|=code<<curBits; curBits+=codeSize; while(curBits>=8){ out.push(cur&255); cur>>=8; curBits-=8; } }
  emit(clear);
  var prefix=indices[0];
  for(var i=1;i<indices.length;i++){
    var b=indices[i], k=prefix*256+b;
    if(dict.has(k)){ prefix=dict.get(k); }
    else {
      emit(prefix);
      if(free<4096){
        dict.set(k, free); free++;
        if(free-1>maxCode && codeSize<12){ codeSize++; maxCode=(1<<codeSize)-1; }
      } else { emit(clear); dict.clear(); free=eoi+1; codeSize=minCode+1; maxCode=(1<<codeSize)-1; }
      prefix=b;
    }
  }
  emit(prefix); emit(eoi);
  if(curBits>0) out.push(cur&255);
  return out;
}

function p6GifEncode(frames, w, h, delayCs, loop){
  var bytes=[];
  function pushS(s){ for(var i=0;i<s.length;i++) bytes.push(s.charCodeAt(i)); }
  function push16(v){ bytes.push(v&255, (v>>8)&255); }
  pushS("GIF89a"); push16(w); push16(h); bytes.push(0xF7, 0, 0);
  for(var i=0;i<256;i++){ bytes.push(Math.round(((i>>5)&7)*255/7), Math.round(((i>>2)&7)*255/7), Math.round((i&3)*255/3)); }
  if(loop){ bytes.push(0x21,0xFF,11); pushS("NETSCAPE2.0"); bytes.push(3,1,0,0,0); }
  frames.forEach(function(id){
    bytes.push(0x21,0xF9,4,0); push16(delayCs); bytes.push(0,0);
    bytes.push(0x2C); push16(0); push16(0); push16(w); push16(h); bytes.push(0);
    var d=id.data, idx=new Uint8Array(w*h);
    for(var j=0;j<w*h;j++){ var o=j*4; idx[j]=(((d[o]>>5)&7)<<5)|(((d[o+1]>>5)&7)<<2)|((d[o+2]>>6)&3); }
    var comp=p6LzwEncode(idx, 8);
    bytes.push(8);
    for(var k=0;k<comp.length;k+=255){ var n=Math.min(255, comp.length-k); bytes.push(n); for(var m=0;m<n;m++) bytes.push(comp[k+m]); }
    bytes.push(0);
  });
  bytes.push(0x3B);
  return new Blob([new Uint8Array(bytes)], {type:"image/gif"});
}

function p6LzwDecode(bytes, minCode){
  var clear=1<<minCode, eoi=clear+1;
  var dict, codeSize, avail;
  function reset(){ dict=[]; for(var i=0;i<clear;i++) dict.push([i]); dict.push(null); dict.push(null); avail=eoi+1; codeSize=minCode+1; }
  reset();
  var out=[], prev=null, bitPos=0, totalBits=bytes.length*8;
  function readCode(){
    var v=0, bits=0, bp=bitPos;
    while(bits<codeSize){
      var byteIdx=(bp/8)|0; if(byteIdx>=bytes.length) return eoi;
      var take=Math.min(8-(bp%8), codeSize-bits);
      v|=((bytes[byteIdx]>>(bp%8))&((1<<take)-1))<<bits;
      bits+=take; bp+=take;
    }
    bitPos+=codeSize; return v;
  }
  while(bitPos+codeSize<=totalBits){
    var code=readCode();
    if(code===clear){ reset(); prev=null; continue; }
    if(code===eoi) break;
    var entry;
    if(code<avail && dict[code]) entry=dict[code];
    else if(code===avail && prev) entry=prev.concat(prev[0]);
    else break;
    for(var i=0;i<entry.length;i++) out.push(entry[i]);
    if(prev){ dict[avail]=prev.concat(entry[0]); avail++; if(avail===(1<<codeSize) && codeSize<12) codeSize++; }
    prev=entry;
  }
  return out;
}

function p6ParseGif(buf){
  var u8=new Uint8Array(buf), dv=new DataView(buf);
  if(dv.byteLength<13 || String.fromCharCode(u8[0],u8[1],u8[2])!=="GIF") throw new Error("That file doesn't start with a GIF header.");
  var w=dv.getUint16(6,true), h=dv.getUint16(8,true), packed=dv.getUint8(10);
  var pos=13, gct=[];
  if(packed&0x80){ var gs=3*(1<<((packed&7)+1)); for(var i=0;i<gs;i+=3) gct.push([u8[pos+i],u8[pos+i+1],u8[pos+i+2]]); pos+=gs; }
  var frames=[], comp=null, gce={delay:10, disposal:0, trans:-1};
  function skipBlocks(){ var sz; while(pos<u8.length && (sz=u8[pos++])!==0){ pos+=sz; } }
  while(pos<u8.length){
    var b=u8[pos++];
    if(b===0x3B) break;
    if(b===0x21){
      var label=u8[pos++];
      if(label===0xF9){ var sz2=u8[pos++]; var pk=u8[pos]; gce.disposal=(pk>>2)&7; gce.trans=(pk&1)?u8[pos+3]:-1; gce.delay=dv.getUint16(pos+1,true); pos+=sz2; if(u8[pos]===0) pos++; }
      else if(label===0xFF){ var bl=u8[pos++]; pos+=bl; skipBlocks(); }
      else skipBlocks();
      continue;
    }
    if(b===0x2C){
      var fx=dv.getUint16(pos,true), fy=dv.getUint16(pos+2,true), fw=dv.getUint16(pos+4,true), fh=dv.getUint16(pos+6,true), fp=dv.getUint8(pos+8); pos+=9;
      var pal=gct;
      if(fp&0x80){ var ls=3*(1<<((fp&7)+1)); pal=[]; for(var i=0;i<ls;i+=3) pal.push([u8[pos+i],u8[pos+i+1],u8[pos+i+2]]); pos+=ls; }
      var minCode=u8[pos++], data=[], sz3;
      while(pos<u8.length && (sz3=u8[pos++])!==0){ for(var i=0;i<sz3;i++) data.push(u8[pos+i]); pos+=sz3; }
      var indices=p6LzwDecode(data, minCode);
      if(fp&0x40){ /* de-interlace */
        var order=[], passes=[[0,8],[4,8],[2,4],[1,2]];
        passes.forEach(function(ps){ for(var r=ps[0]; r<fh; r+=ps[1]) order.push(r); });
        var re=new Array(indices.length);
        for(var srcRow=0; srcRow<fh; srcRow++){ var dstRow=order[srcRow]; for(var xx=0; xx<fw; xx++) re[dstRow*fw+xx]=indices[srcRow*fw+xx]; }
        indices=re;
      }
      if(!comp) comp=new Uint8ClampedArray(w*h*4);
      var snapshot=gce.disposal===3? comp.slice() : null;
      for(var yy=0; yy<fh; yy++) for(var xx=0; xx<fw; xx++){
        var idx=indices[yy*fw+xx]; if(idx==null || idx===gce.trans) continue;
        var col=pal[idx]; if(!col) continue;
        var o=((fy+yy)*w+(fx+xx))*4; comp[o]=col[0]; comp[o+1]=col[1]; comp[o+2]=col[2]; comp[o+3]=255;
      }
      frames.push({data:comp.slice(), delay:gce.delay});
      if(gce.disposal===2){ for(var yy2=0; yy2<fh; yy2++) for(var xx2=0; xx2<fw; xx2++){ var o2=((fy+yy2)*w+(fx+xx2))*4; comp[o2]=comp[o2+1]=comp[o2+2]=0; comp[o2+3]=0; } }
      else if(gce.disposal===3 && snapshot){ comp=snapshot; }
      gce={delay:10, disposal:0, trans:-1};
      continue;
    }
    break;
  }
  return {width:w, height:h, frames:frames};
}


/* ================= PHASE 7: PDF & FILES — shared engine ================= */
function p7Base(name){ return String(name||"file").replace(/\.[^.]+$/, ""); }

function p7Safe(s){
  var OK="€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ¡¢£¤¥¦§¨©ª«¬®¯°±²³´µ¶·¸¹º»¼½¾¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ";
  return String(s==null?"":s).split("").map(function(ch){
    var c=ch.charCodeAt(0);
    if(c===10||c===13||c===9) return " ";
    if(c>=32 && c<127) return ch;
    if(OK.indexOf(ch)>-1) return ch;
    return "";
  }).join("");
}

function p7Ranges(str, max){
  var out=[], seen={};
  String(str||"").split(",").forEach(function(part){
    part=part.trim(); if(!part) return;
    var mm=part.match(/^(\d+)\s*-\s*(\d+)$/);
    if(mm){ var a=+mm[1], b=+mm[2]; if(a>b){ var t=a; a=b; b=t; } for(var i=a;i<=b;i++) push(i); }
    else if(/^\d+$/.test(part)) push(+part);
  });
  function push(n){ if(n>=1 && n<=max && !seen[n]){ seen[n]=1; out.push(n-1); } }
  return out;
}

function p7Check(parent, label, def){
  var cb=el("input"); cb.type="checkbox"; cb.checked=!!def;
  var l=el("label","ck"); l.appendChild(cb); l.appendChild(document.createTextNode(" "+label));
  parent.appendChild(l); return cb;
}

function p7HexColor(hex, fallback){
  var h=String(hex||"").replace("#",""); if(h.length===3) h=h.split("").map(function(c){ return c+c; }).join("");
  var n=parseInt(h,16); if(isNaN(n)) return fallback||PDFLib.rgb(0.08,0.07,0.05);
  return PDFLib.rgb(((n>>16)&255)/255, ((n>>8)&255)/255, (n&255)/255);
}

function p7Pos(pos, W, H, tw, size, margin){
  margin=margin||36;
  switch(pos){
    case "tl": return {x:margin, y:H-margin-size};
    case "tc": return {x:(W-tw)/2, y:H-margin-size};
    case "tr": return {x:W-margin-tw, y:H-margin-size};
    case "bl": return {x:margin, y:margin};
    case "bc": return {x:(W-tw)/2, y:margin};
    case "br": return {x:W-margin-tw, y:margin};
    case "center": return {x:(W-tw)/2, y:(H-size)/2};
  }
  return {x:margin, y:margin};
}

var P7_POS6=[["tl","Top left"],["tc","Top centre"],["tr","Top right"],["bl","Bottom left"],["bc","Bottom centre"],["br","Bottom right"]];

async function p7Fresh(S){ return await PDFLib.PDFDocument.load(S.bufs[0].slice(0), {ignoreEncryption:true}); }

async function p7CopyOut(src, indices){
  var out=await PDFLib.PDFDocument.create();
  if(indices.length){ var pgs=await out.copyPages(src, indices); pgs.forEach(function(pg){ out.addPage(pg); }); }
  return out;
}

async function p7SaveDoc(doc, name, m, okText){
  var b=await doc.save();
  download(new Blob([b],{type:"application/pdf"}), name);
  if(m) msg(m,"ok",(okText||"Downloaded")+" — "+fmtBytes(b.length)+".");
  return b;
}

function p7JsDoc(buf){
  return new Promise(function(res, rej){
    p6LoadPdfJs(function(pdfjs){
      if(!pdfjs){ rej(new Error("The PDF engine (pdf.js) couldn't load — check your connection and try again.")); return; }
      pdfjs.getDocument({data:buf.slice(0)}).promise.then(res, rej);
    });
  });
}

async function p7TextPages(buf){
  var pdf=await p7JsDoc(buf), pages=[];
  for(var i=1;i<=pdf.numPages;i++){
    var pg=await pdf.getPage(i), tc=await pg.getTextContent(), lines=[], curY=null, cur="";
    tc.items.forEach(function(it){
      var y=Math.round(it.transform[5]);
      if(curY===null || Math.abs(y-curY)>2){ if(cur) lines.push(cur); cur=it.str; curY=y; }
      else cur+=(cur && it.str && !/\s$/.test(cur) && !/^\s/.test(it.str) ? " " : "")+it.str;
      if(it.hasEOL){ lines.push(cur); cur=""; curY=null; }
    });
    if(cur) lines.push(cur);
    pages.push(lines.join("\n"));
  }
  return {pdf:pdf, pages:pages};
}

async function p7RenderPage(pdf, pageNum, scale){
  var pg=await pdf.getPage(pageNum), vp=pg.getViewport({scale:scale});
  var cv=p6Canvas(vp.width, vp.height), ctx=cv.getContext("2d");
  ctx.fillStyle="#ffffff"; ctx.fillRect(0,0,cv.width,cv.height);
  await pg.render({canvasContext:ctx, viewport:vp}).promise;
  return cv;
}

function p7PageSelect(sel, n, cur){
  sel.innerHTML="";
  for(var i=1;i<=n;i++){ var o=document.createElement("option"); o.value=i; o.textContent="Page "+i; sel.appendChild(o); }
  if(cur && cur<=n) sel.value=cur;
}

/* Generic single/multi PDF shell. cfg: {title, fileLabel, hint, multiple, noLib, out, controls(ctrl,S,R), onLoad(S,R), infoCells(S), runLabel, run(S,R), extra:[{label,fn}]} */
function p7Pdf(root, cfg){
  var p=panel(cfg.title);
  var fi=fileInput(cfg.accept||"application/pdf,.pdf", !!cfg.multiple);
  p.appendChild(field(cfg.fileLabel||(cfg.multiple?"Choose PDFs":"Choose a PDF"), fi));
  if(cfg.hint) p.appendChild(el("div","hint",cfg.hint));
  var info=el("div","kv"); info.hidden=true; p.appendChild(info);
  var ctrl=el("div"); p.appendChild(ctrl);
  var prev=el("div"); p.appendChild(prev);
  var out=outBox(); out.style.marginTop="12px"; if(cfg.out===false) out.style.display="none"; p.appendChild(out);
  var m=msgBox(); p.appendChild(m);
  var S={files:[], docs:[], bufs:[]};
  var R={p:p, fi:fi, info:info, ctrl:ctrl, prev:prev, out:out, m:m, S:S};
  /* The controls callback was never invoked: every p7Pdf tool that builds its
     UI via controls: rendered with no controls at all. Invoke it here, once. */
  if(cfg.controls){ try{ cfg.controls(ctrl, S, R); }catch(e){ msg(m,"err",e.message||String(e)); } }
  function showInfo(){
    if(!S.files.length){ info.hidden=true; return; }
    var tot=0, pages=0;
    S.files.forEach(function(f){ tot+=f.size; });
    S.docs.forEach(function(d){ if(d) pages+=d.getPageCount(); });
    var cells=[[S.files.length===1?S.files[0].name:S.files.length+" files","File"],[fmtBytes(tot),"Size"]];
    if(S.docs.length && S.docs[0]) cells.push([S.docs.length===1?S.docs[0].getPageCount():pages, S.docs.length===1?"Pages":"Pages in total"]);
    if(cfg.infoCells){ var extra=cfg.infoCells(S); if(extra) cells=cells.concat(extra); }
    info.hidden=false;
    info.innerHTML=cells.map(function(c){ return '<div class="k"><b>'+esc(String(c[0]))+'</b><span>'+esc(String(c[1]))+'</span></div>'; }).join("");
  }
  R.showInfo=showInfo;
  async function load(files){
    if(!cfg.noLib && !libGuard("PDFLib","pdf-lib")) return;
    for(var i=0;i<files.length;i++){
      var f=files[i];
      if(!cfg.multiple){ S.files=[]; S.docs=[]; S.bufs=[]; }
      try{
        var buf=await f.arrayBuffer(), doc=null;
        if(!cfg.noLib) doc=await PDFLib.PDFDocument.load(buf.slice(0), {ignoreEncryption:true});
        S.files.push(f); S.bufs.push(buf); S.docs.push(doc);
      }catch(e){ msg(m,"err","Couldn't read “"+f.name+"”: "+e.message); }
    }
    showInfo();
    if(cfg.onLoad){ try{ cfg.onLoad(S,R); }catch(e){} }
    if(S.files.length) msg(m,"ok", cfg.multiple? S.files.length+" file(s) loaded." : "Loaded “"+S.files[0].name+"”.");
  }
  R.load=load;
  fi.addEventListener("change", function(){ var fs=Array.prototype.slice.call(fi.files||[]); fi.value=""; if(fs.length) load(fs); });
  window.__acceptDropped=function(f){ load([f]); };
  if(cfg.runLabel){
    var row=btnRow();
    var runBtn=btn(cfg.runLabel, true, async function(){
      if(!S.files.length){ msg(m,"err","Choose a PDF first."); return; }
      runBtn.disabled=true;
      try{ await cfg.run(S,R); }catch(e){ msg(m,"err","Failed: "+e.message); }
      runBtn.disabled=false;
    });
    row.appendChild(runBtn);
    (cfg.extra||[]).forEach(function(x){
      row.appendChild(btn(x.label, false, function(){
        if(!S.files.length){ msg(m,"err","Choose a PDF first."); return; }
        try{ var r=x.fn(S,R); if(r && r.catch) r.catch(function(e){ msg(m,"err","Failed: "+e.message); }); }
        catch(e){ msg(m,"err","Failed: "+e.message); }
      }));
    });
    p.appendChild(row);
  }
  root.appendChild(p);
  return R;
}

/* Stamp helper: fresh doc + fonts, fn(page, i, total, fonts) per page, then save */
async function p7Stamp(S, R, suffix, fn){
  var doc=await p7Fresh(S);
  var fonts={ reg:await doc.embedFont(PDFLib.StandardFonts.Helvetica), bold:await doc.embedFont(PDFLib.StandardFonts.HelveticaBold), italic:await doc.embedFont(PDFLib.StandardFonts.TimesRomanItalic), mono:await doc.embedFont(PDFLib.StandardFonts.Courier) };
  var pages=doc.getPages();
  pages.forEach(function(pg, i){ fn(pg, i, pages.length, fonts, doc); });
  await p7SaveDoc(doc, p7Base(S.files[0].name)+suffix+".pdf", R.m, "Downloaded");
}

/* ---------- metadata & analysis ---------- */
function p7MetaLines(doc){
  function d(x){ return x? new Date(x).toLocaleString() : "—"; }
  return [
    ["Title", doc.getTitle()||"—"],["Author", doc.getAuthor()||"—"],["Subject", doc.getSubject()||"—"],
    ["Keywords", doc.getKeywords()||"—"],["Creator", doc.getCreator()||"—"],["Producer", doc.getProducer()||"—"],
    ["Created", d(doc.getCreationDate())],["Modified", d(doc.getModificationDate())]
  ];
}

function p7ImgTool(root, mime, ext, label){
  var scaleSel, qIn;
  var isLossy=(mime!=="image/png");
  p7Pdf(root,{ title:"Render PDF pages to "+label, noLib:true, out:false,
    hint: ext==="png"? "Lossless PNGs — the sharpest option, and the largest files." : "One page downloads as a single "+label+"; several pages arrive as a ZIP.",
    controls:function(c){
      var g=el("div","grid2"), a=el("div"), b=el("div");
      scaleSel=select([["1","1× — screen"],["1.5","1.5×"],["2","2× — print-ready"],["3","3× — maximum detail"]],"2");
      a.appendChild(field("Render scale", scaleSel));
      if(isLossy){ qIn=range(30, 100, 88); var qv=el("span","mono","88"); qv.style.fontWeight="700"; var f=field("Quality — ", qIn); f.querySelector("label").appendChild(qv); b.appendChild(f); qIn.addEventListener("input", function(){ qv.textContent=qIn.value; }); }
      g.appendChild(a); g.appendChild(b); c.appendChild(g);
    },
    runLabel:"Convert & download",
    run:async function(S,R){
      var pdf=await p7JsDoc(S.bufs[0]), scale=parseFloat(scaleSel.value), q=isLossy? (parseInt(qIn.value,10)||88)/100 : 1;
      var base=p7Base(S.files[0].name);
      if(pdf.numPages===1){
        var cv=await p7RenderPage(pdf, 1, scale);
        var blob=await new Promise(function(res){ cv.toBlob(res, mime, q); });
        download(blob, base+"."+ext);
        msg(R.m,"ok","Downloaded "+base+"."+ext+" ("+cv.width+" × "+cv.height+").");
        return;
      }
      if(!libGuard("JSZip","JSZip")) return;
      var zip=new JSZip();
      for(var i=1;i<=pdf.numPages;i++){
        msg(R.m,"info","Rendering page "+i+" of "+pdf.numPages+"…");
        var c2=await p7RenderPage(pdf, i, scale);
        var b2=await new Promise(function(res){ c2.toBlob(res, mime, q); });
        zip.file(base+"-page-"+i+"."+ext, b2);
      }
      var zb=await zip.generateAsync({type:"blob"});
      download(zb, base+"-"+ext+".zip");
      msg(R.m,"ok",pdf.numPages+" pages rendered to "+label+" and zipped ("+fmtBytes(zb.size)+").");
    }});
}

/* ---------- DOCX / PPTX to PDF ---------- */
async function p7Typeset(blocks, pageSize){
  var doc=await PDFLib.PDFDocument.create();
  var fonts={ reg:await doc.embedFont(PDFLib.StandardFonts.Helvetica), bold:await doc.embedFont(PDFLib.StandardFonts.HelveticaBold), italic:await doc.embedFont(PDFLib.StandardFonts.HelveticaOblique), both:await doc.embedFont(PDFLib.StandardFonts.HelveticaBoldOblique) };
  var W=pageSize[0], H=pageSize[1], M=54, page=doc.addPage(pageSize), y=H-M, pageNo=1;
  function newPage(){ page.drawText("Page "+pageNo, {x:W/2-20, y:28, size:9, font:fonts.reg, color:PDFLib.rgb(0.55,0.52,0.45)}); page=doc.addPage(pageSize); pageNo++; y=H-M; }
  function ensure(h){ if(y-h<M) newPage(); }
  blocks.forEach(function(b){
    var font=b.bold&&b.italic? fonts.both : b.bold? fonts.bold : b.italic? fonts.italic : fonts.reg;
    var size=b.size||11, indent=b.bullet? 18 : 0, maxW=W-M*2-indent;
    var words=p7Safe(b.text).split(/\s+/).filter(Boolean), lines=[], cur="";
    words.forEach(function(w){
      var test=cur? cur+" "+w : w;
      if(font.widthOfTextAtSize(test, size)>maxW && cur){ lines.push(cur); cur=w; } else cur=test;
    });
    if(cur) lines.push(cur);
    if(!lines.length) lines=[""];
    if(b.spaceBefore) y-=b.spaceBefore;
    lines.forEach(function(line, li){
      ensure(size+5);
      var txt=(b.bullet && li===0)? "•  "+line : line;
      page.drawText(txt, {x:M+indent, y:y-size, size:size, font:font, color:PDFLib.rgb(0.1,0.09,0.07)});
      y-=(size+6);
    });
    if(b.spaceAfter) y-=b.spaceAfter;
  });
  page.drawText("Page "+pageNo, {x:W/2-20, y:28, size:9, font:fonts.reg, color:PDFLib.rgb(0.55,0.52,0.45)});
  return doc;
}

function p7ZipText(zip, name){ var f=zip.file(name); return f? f.async("text") : Promise.resolve(null); }

/* ---------- password protection (AES-256-GCM containers) ---------- */
function p7PwPanel(root, title, hint){
  var p=panel(title);
  if(hint) p.appendChild(el("div","hint",hint));
  root.appendChild(p); return p;
}


/* ================= PHASE 7: file engine — detection + encryption ================= */
function p7Detect(bytes, name){
  function at(off, arr){ if(bytes.length<off+arr.length) return false; for(var i=0;i<arr.length;i++) if(bytes[off+i]!==arr[i]) return false; return true; }
  function str(off, len){ var s=""; for(var i=0;i<len && off+i<bytes.length;i++) s+=String.fromCharCode(bytes[off+i]); return s; }
  var ext=(String(name||"").match(/\.([A-Za-z0-9]+)$/)||[])[1]||"";
  ext=ext.toLowerCase();
  if(at(0,[0x25,0x50,0x44,0x46,0x2D])) return {type:"PDF document", ext:"pdf"};
  if(at(0,[0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A])) return {type:"PNG image", ext:"png"};
  if(at(0,[0xFF,0xD8,0xFF])) return {type:"JPEG image", ext:"jpg"};
  if(str(0,4)==="GIF8") return {type:"GIF image", ext:"gif"};
  if(str(0,4)==="RIFF" && str(8,4)==="WEBP") return {type:"WebP image", ext:"webp"};
  if(str(0,4)==="RIFF" && str(8,4)==="WAVE") return {type:"WAV audio", ext:"wav"};
  if(str(0,4)==="RIFF" && str(8,4)==="AVI ") return {type:"AVI video", ext:"avi"};
  if(at(0,[0x42,0x4D])) return {type:"BMP image", ext:"bmp"};
  if(at(0,[0x49,0x49,0x2A,0x00]) || at(0,[0x4D,0x4D,0x00,0x2A])) return {type:"TIFF image", ext:"tif"};
  if(at(0,[0x00,0x00,0x01,0x00])) return {type:"Windows icon", ext:"ico"};
  if(str(0,4)==="8BPS") return {type:"Photoshop document", ext:"psd"};
  if(at(0,[0x50,0x4B,0x03,0x04])){
    if(ext==="docx") return {type:"Word document (OOXML / ZIP)", ext:"docx"};
    if(ext==="xlsx") return {type:"Excel workbook (OOXML / ZIP)", ext:"xlsx"};
    if(ext==="pptx") return {type:"PowerPoint deck (OOXML / ZIP)", ext:"pptx"};
    if(ext==="odt"||ext==="ods"||ext==="odp") return {type:"OpenDocument (ZIP)", ext:ext};
    if(ext==="apk") return {type:"Android package (ZIP)", ext:"apk"};
    if(ext==="jar") return {type:"Java archive (ZIP)", ext:"jar"};
    return {type:"ZIP archive", ext:"zip"};
  }
  if(str(0,4)==="Rar!") return {type:"RAR archive", ext:"rar"};
  if(at(0,[0x37,0x7A,0xBC,0xAF,0x27,0x1C])) return {type:"7-Zip archive", ext:"7z"};
  if(at(0,[0x1F,0x8B])) return {type:"gzip archive", ext:"gz"};
  if(str(257,5)==="ustar") return {type:"tar archive", ext:"tar"};
  if(str(4,4)==="ftyp"){ var brand=str(8,4); return {type:/qt/.test(brand)? "QuickTime movie":"MP4 video ("+brand.trim()+")", ext:/qt/.test(brand)? "mov":"mp4"}; }
  if(str(0,3)==="ID3" || at(0,[0xFF,0xFB]) || at(0,[0xFF,0xF3])) return {type:"MP3 audio", ext:"mp3"};
  if(str(0,4)==="fLaC") return {type:"FLAC audio", ext:"flac"};
  if(str(0,4)==="OggS") return {type:"Ogg media", ext:"ogg"};
  if(at(0,[0x1A,0x45,0xDF,0xA3])) return {type:"Matroska / WebM media", ext:"mkv"};
  if(at(0,[0x4D,0x5A])) return {type:"Windows executable (PE)", ext:"exe"};
  if(at(0,[0x7F,0x45,0x4C,0x46])) return {type:"ELF executable (Linux)", ext:""};
  if(str(0,15)==="SQLite format 3") return {type:"SQLite database", ext:"db"};
  if(str(0,6)==="TNENC1") return {type:"Toolnest encrypted file", ext:"enc"};
  var head=str(0, Math.min(512, bytes.length)).trim().toLowerCase();
  if(head.indexOf("<svg")>-1 && head.indexOf("<svg")<200) return {type:"SVG image (text)", ext:"svg"};
  if(head.indexOf("<!doctype html")===0 || head.indexOf("<html")===0) return {type:"HTML document (text)", ext:"html"};
  var sample=bytes.subarray(0, Math.min(2048, bytes.length)), printable=0;
  for(var i=0;i<sample.length;i++){ var b=sample[i]; if(b===9||b===10||b===13||(b>=32&&b<127)) printable++; }
  if(sample.length && printable/sample.length>0.92){
    var t=str(0, Math.min(256, bytes.length)).trim();
    if(t.charAt(0)==="{" || t.charAt(0)==="[") return {type:"JSON (text)", ext:"json"};
    return {type:"Plain text", ext:"txt"};
  }
  return null;
}

function p7ExtOf(name){ var m=String(name||"").match(/\.([A-Za-z0-9]+)$/); return m? m[1].toLowerCase() : ""; }

/* AES-256-GCM container: "TNENC1" + uint32 header length + header JSON + salt(16) + iv(12) + ciphertext */
async function p7EncryptBytes(data, name, type, password, perms){
  var header={tool:"Toolnest", v:1, name:name, type:type||"", size:data.length, created:new Date().toISOString()};
  if(perms) header.perms=perms;
  var hj=new TextEncoder().encode(JSON.stringify(header));
  var salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
  var base=await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  var key=await crypto.subtle.deriveKey({name:"PBKDF2", salt:salt, iterations:150000, hash:"SHA-256"}, base, {name:"AES-GCM", length:256}, false, ["encrypt"]);
  var ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM", iv:iv}, key, data));
  var out=new Uint8Array(6+4+hj.length+16+12+ct.length), dv=new DataView(out.buffer), o=0;
  [84,78,69,78,67,49].forEach(function(b){ out[o++]=b; });
  dv.setUint32(o, hj.length); o+=4;
  out.set(hj, o); o+=hj.length;
  out.set(salt, o); o+=16;
  out.set(iv, o); o+=12;
  out.set(ct, o);
  return out;
}

async function p7DecryptBytes(bytes, password){
  if(!(bytes[0]===84&&bytes[1]===78&&bytes[2]===69&&bytes[3]===78&&bytes[4]===67&&bytes[5]===49))
    throw new Error("That isn't a Toolnest .enc file — it doesn't start with the TNENC1 marker.");
  var dv=new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  var hlen=dv.getUint32(6), o=10;
  var header;
  try{ header=JSON.parse(new TextDecoder().decode(bytes.subarray(o, o+hlen))); }catch(e){ throw new Error("The .enc header is damaged."); }
  o+=hlen;
  var salt=bytes.subarray(o, o+16); o+=16;
  var iv=bytes.subarray(o, o+12); o+=12;
  var ct=bytes.subarray(o);
  var base=await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  var key=await crypto.subtle.deriveKey({name:"PBKDF2", salt:salt, iterations:150000, hash:"SHA-256"}, base, {name:"AES-GCM", length:256}, false, ["decrypt"]);
  var plain;
  try{ plain=await crypto.subtle.decrypt({name:"AES-GCM", iv:iv}, key, ct); }
  catch(e){ throw new Error("Decryption failed — wrong password, or the file is corrupted."); }
  return {header:header, data:new Uint8Array(plain)};
}

/* Multi-file shell for the Files suite */
function p7Files(root, cfg){
  var p=panel(cfg.title);
  if(cfg.hint) p.appendChild(el("div","hint",cfg.hint));
  var fi=fileInput(cfg.accept||"", true);
  if(cfg.directory){ fi.setAttribute("webkitdirectory",""); fi.setAttribute("directory",""); }
  p.appendChild(field(cfg.fileLabel||"Choose files", fi));
  var list=el("div","file-list"); p.appendChild(list);
  var ctrl=el("div"); p.appendChild(ctrl);
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var prev=el("div"); p.appendChild(prev);
  var out=outBox(); out.style.marginTop="12px"; if(cfg.out===false) out.style.display="none"; p.appendChild(out);
  var m=msgBox(); p.appendChild(m);
  var S={files:[]};
  var R={p:p, fi:fi, list:list, ctrl:ctrl, stats:stats, prev:prev, out:out, m:m, S:S};
  function renderList(){
    list.innerHTML="";
    S.files.forEach(function(f, i){
      var row=el("div","fl","<span>"+(i+1)+". <b>"+esc(f.webkitRelativePath||f.name)+"</b> · "+fmtBytes(f.size)+"</span>");
      var rm=document.createElement("button"); rm.type="button"; rm.textContent="Remove";
      rm.addEventListener("click", function(){ S.files.splice(i,1); renderList(); if(cfg.onChange) cfg.onChange(S,R); });
      row.appendChild(rm); list.appendChild(row);
    });
  }
  R.renderList=renderList;
  fi.addEventListener("change", function(){
    if(cfg.single && fi.files.length) S.files=[];
    Array.prototype.forEach.call(fi.files, function(f){ S.files.push(f); });
    if(cfg.single) S.files=S.files.slice(0,1);
    fi.value=""; renderList();
    if(cfg.onChange) cfg.onChange(S,R);
  });
  window.__acceptDropped=function(f){ if(cfg.single) S.files=[]; S.files.push(f); renderList(); if(cfg.onChange) cfg.onChange(S,R); toast("Added “"+f.name+"”"); };
  if(cfg.controls) cfg.controls(ctrl, S, R);
  if(cfg.runLabel){
    var row=btnRow();
    var rb=btn(cfg.runLabel, true, async function(){
      if(!S.files.length){ msg(m,"err","Add at least one file first."); return; }
      rb.disabled=true;
      try{ await cfg.run(S,R); }catch(e){ msg(m,"err","Failed: "+e.message); }
      rb.disabled=false;
    });
    row.appendChild(rb);
    (cfg.extra||[]).forEach(function(x){ row.appendChild(btn(x.label, false, function(){ try{ var r=x.fn(S,R); if(r&&r.catch) r.catch(function(e){ msg(m,"err","Failed: "+e.message); }); }catch(e){ msg(m,"err","Failed: "+e.message); } })); });
    p.appendChild(row);
  }
  root.appendChild(p);
  return R;
}



/* ================= PHASE 8: DESIGN / BUSINESS / SOCIAL ================= */
function p8HexRgb(h){ h=String(h||"").replace("#",""); if(h.length===3) h=h.split("").map(function(c){return c+c;}).join(""); var n=parseInt(h,16); if(isNaN(n)) return {r:77,g:111,b:255}; return {r:(n>>16)&255,g:(n>>8)&255,b:n&255}; }

function p8RgbHex(r,g,b){ return "#"+[r,g,b].map(function(x){ return Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,"0"); }).join("").toUpperCase(); }

function p8RgbToHsl(r,g,b){ r/=255; g/=255; b/=255; var mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn, h=0, s=0, l=(mx+mn)/2; if(d){ s=l>0.5? d/(2-mx-mn):d/(mx+mn); if(mx===r) h=((g-b)/d+(g<b?6:0)); else if(mx===g) h=(b-r)/d+2; else h=(r-g)/d+4; h*=60; } return {h:Math.round(h),s:Math.round(s*100),l:Math.round(l*100)}; }

function p8HslToHex(h,s,l){ s/=100; l/=100; var k=function(n){ return (n+h/30)%12; }; var a=s*Math.min(l,1-l); var f=function(n){ return l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1))); }; return p8RgbHex(f(0)*255,f(8)*255,f(4)*255); }

function p8ColorInput(def){ var i=el("input","ti"); i.type="color"; i.value=def; return i; }

function p8Money(n, cur){ var sym={USD:"$",EUR:"€",GBP:"£",INR:"₹",JPY:"¥"}[cur]||"$"; return sym+Number(n||0).toFixed(2); }

function p8Num(v, d){ var n=parseFloat(v); return isNaN(n)? (d||0) : n; }

function p8SvgShell(root, title, onReady){
  var p=panel(title); var ta=area("Paste SVG markup here…"); ta.value='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#4D6FFF"/><text x="50" y="56" text-anchor="middle" fill="#fff" font-size="22" font-family="sans-serif">Tn</text></svg>';
  p.appendChild(field("SVG markup",ta)); var fi=fileInput(".svg,image/svg+xml"); p.appendChild(field("…or load an .svg file",fi));
  var prev=el("div"); prev.style.cssText="background:repeating-conic-gradient(var(--surface2) 0% 25%,var(--surface) 0% 50%) 0 0/22px 22px;border:1px solid var(--line);border-radius:12px;padding:18px;display:grid;place-items:center;min-height:130px"; p.appendChild(prev);
  var stats=el("div","kv"); p.appendChild(stats); var out=outBox(); p.appendChild(el("h3","","Result")); p.appendChild(out); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  fi.addEventListener("change",function(){ if(fi.files[0]) fi.files[0].text().then(function(t){ ta.value=t; render(); }); });
  window.__acceptDropped=function(f){ f.text().then(function(t){ ta.value=t; render(); toast("Loaded "+f.name); }); };
  function render(){ var svg=ta.value.trim(); prev.innerHTML=svg||'<span style="color:var(--ink3)">Preview appears here</span>'; var info={bytes:new Blob([svg]).size, elements:(svg.match(/<[a-zA-Z]/g)||[]).length}; stats.hidden=false; stats.innerHTML=kvStats([[info.bytes+" B","Size"],[info.elements,"Elements (approx.)"]]); if(onReady) onReady(svg, out, m, stats, prev); }
  ta.addEventListener("input",render); render(); return {ta:ta, render:render};
}


/* ---------- BUSINESS: documents ---------- */
function p8ParseItems(text){
  return String(text||"").split("\n").map(function(l){ return l.trim(); }).filter(Boolean).map(function(l){
    var parts=l.split("|").map(function(x){ return x.trim(); });
    return {desc:parts[0]||"Item", qty:p8Num(parts[1],1), price:p8Num(parts[2],0)};
  });
}

function p8Doc(root, cfg){
  var p=panel(cfg.title);
  var fromIn=area("",true); fromIn.value=cfg.fromDef; fromIn.style.minHeight="74px";
  var toIn=area("",true); toIn.value=cfg.toDef; toIn.style.minHeight="74px";
  var g0=el("div","grid2"); var ga=el("div"),gb=el("div"); ga.appendChild(field(cfg.fromLabel||"From",fromIn)); gb.appendChild(field(cfg.toLabel||"Billed to",toIn)); g0.appendChild(ga); g0.appendChild(gb); p.appendChild(g0);
  var numIn=textInput("",cfg.numDef); var dateIn=el("input","ti"); dateIn.type="date"; dateIn.value=new Date().toISOString().slice(0,10);
  var extraIn=cfg.extraLabel? textInput("",cfg.extraDef||"") : null;
  var g1=el("div","grid2"); var gc=el("div"),gd=el("div"); gc.appendChild(field(cfg.numLabel||"Number",numIn)); gd.appendChild(field("Date",dateIn)); g1.appendChild(gc); g1.appendChild(gd); p.appendChild(g1);
  if(extraIn) p.appendChild(field(cfg.extraLabel, extraIn));
  var items=area("",true); items.value=cfg.itemsDef; items.style.minHeight="110px"; p.appendChild(field("Line items — one per line: Description | Qty | Unit price", items));
  var cur=select([["USD","USD $"],["EUR","EUR €"],["GBP","GBP £"],["INR","INR ₹"],["JPY","JPY ¥"]],"USD");
  var tax=numInput(cfg.taxDef!=null?cfg.taxDef:20); var disc=numInput(0); var ship=numInput(0);
  var g2=el("div","grid2"); var ge=el("div"),gf=el("div"); ge.appendChild(field("Currency",cur)); ge.appendChild(field("Tax / VAT %",tax)); gf.appendChild(field("Discount",disc)); if(cfg.shipping) gf.appendChild(field("Shipping / delivery",ship)); g2.appendChild(ge); g2.appendChild(gf); p.appendChild(g2);
  var notes=area("",true); notes.value=cfg.notesDef||""; notes.style.minHeight="60px"; p.appendChild(field("Notes / terms",notes));
  var stats=el("div","kv"); p.appendChild(stats);
  p.appendChild(el("h3","","Preview"));
  var prev=el("div"); prev.style.cssText="background:#fff;color:#1b1712;border:1px solid var(--line2);border-radius:12px;padding:26px;font-family:ui-sans-system,system-ui,sans-serif"; p.appendChild(prev);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function totals(){ var it=p8ParseItems(items.value); var sub=it.reduce(function(a,x){ return a+x.qty*x.price; },0); var d=p8Num(disc.value,0); var sh=cfg.shipping? p8Num(ship.value,0):0; var taxable=Math.max(0,sub-d); var taxAmt=taxable*(p8Num(tax.value,0)/100); return {items:it, sub:sub, disc:d, ship:sh, tax:taxAmt, total:taxable+taxAmt+sh}; }
  function docHtml(t){
    var rows=t.items.map(function(x){ return "<tr><td style='padding:7px 8px;border-bottom:1px solid #e5e0d0'>"+esc(x.desc)+"</td><td style='padding:7px 8px;border-bottom:1px solid #e5e0d0;text-align:right'>"+x.qty+"</td><td style='padding:7px 8px;border-bottom:1px solid #e5e0d0;text-align:right'>"+p8Money(x.price,cur.value)+"</td><td style='padding:7px 8px;border-bottom:1px solid #e5e0d0;text-align:right'>"+p8Money(x.qty*x.price,cur.value)+"</td></tr>"; }).join("");
    var html="<div style='display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap'><div><div style='font-size:26px;font-weight:800;font-family:Sora,sans-serif'>"+esc(cfg.docName)+"</div><div style='color:#666'>"+esc(cfg.numLabel||"Number")+": "+esc(numIn.value)+"<br/>Date: "+esc(dateIn.value)+(extraIn&&extraIn.value? "<br/>"+esc(cfg.extraLabel)+": "+esc(extraIn.value):"")+"</div></div><div style='text-align:right;white-space:pre-line'>"+esc(fromIn.value)+"</div></div>"
      +"<div style='margin-top:18px'><b>"+esc(cfg.toLabel||"Billed to")+"</b><div style='white-space:pre-line'>"+esc(toIn.value)+"</div></div>"
      +"<table style='width:100%;border-collapse:collapse;margin-top:18px;font-size:14px'><tr><th style='text-align:left;padding:7px 8px;border-bottom:2px solid #1b1712'>Description</th><th style='text-align:right;padding:7px 8px;border-bottom:2px solid #1b1712'>Qty</th><th style='text-align:right;padding:7px 8px;border-bottom:2px solid #1b1712'>Unit</th><th style='text-align:right;padding:7px 8px;border-bottom:2px solid #1b1712'>Amount</th></tr>"+rows+"</table>"
      +"<div style='text-align:right;margin-top:14px;font-size:14px'>Subtotal: "+p8Money(t.sub,cur.value)+"<br/>"+(t.disc? "Discount: −"+p8Money(t.disc,cur.value)+"<br/>":"")+"Tax ("+esc(tax.value)+"%): "+p8Money(t.tax,cur.value)+"<br/>"+(cfg.shipping? "Shipping: "+p8Money(t.ship,cur.value)+"<br/>":"")+"<b style='font-size:18px'>Total: "+p8Money(t.total,cur.value)+"</b></div>"
      +(notes.value.trim()? "<div style='margin-top:18px;color:#555;font-size:13px;white-space:pre-line'>"+esc(notes.value)+"</div>":"")
      +(cfg.footerNote? "<div style='margin-top:14px;font-size:12px;color:#888'>"+esc(cfg.footerNote)+"</div>":"");
    return html;
  }
  function render(){ var t=totals(); stats.hidden=false; stats.innerHTML=kvStats([[p8Money(t.sub,cur.value),"Subtotal"],[p8Money(t.tax,cur.value),"Tax"],[p8Money(t.total,cur.value),"Total due"],[t.items.length,"Line items"]]); prev.innerHTML=docHtml(t); }
  [fromIn,toIn,numIn,dateIn,items,cur,tax,disc,ship,notes].concat(extraIn?[extraIn]:[]).forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); });
  var row=btnRow();
  row.appendChild(btn("Download document (HTML)",true,function(){ var t=totals(); var full="<!doctype html><html><head><meta charset='utf-8'><title>"+esc(cfg.docName)+" "+esc(numIn.value)+"</title></head><body style='max-width:760px;margin:32px auto;padding:0 20px;font-family:system-ui,sans-serif;color:#1b1712'>"+docHtml(t)+"<p style='color:#999;font-size:12px;margin-top:28px'>Created with Toolnest — open in a browser and print / save as PDF.</p></body></html>"; downloadText(full, (cfg.slugName||"document")+"-"+(numIn.value||"1")+".html","text/html;charset=utf-8"); msg(m,"ok","Downloaded — open it and print or save as PDF from your browser."); }));
  row.appendChild(btn("Copy totals summary",false,function(){ var t=totals(); copyText(cfg.docName+" "+numIn.value+" — Total "+p8Money(t.total,cur.value)+" (subtotal "+p8Money(t.sub,cur.value)+", tax "+p8Money(t.tax,cur.value)+")"); }));
  p.appendChild(row); render();
  return {render:render};
}


/* ---------- BUSINESS: calculators ---------- */
function p8Calc(root, cfg){
  var p=panel(cfg.title); var inputs={};
  cfg.fields.forEach(function(f){ var inp=numInput(f.def); inputs[f.id]=inp; p.appendChild(field(f.label, inp)); inp.addEventListener("input", render); });
  var stats=el("div","kv"); p.appendChild(stats); var out=outBox(); p.appendChild(out); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function vals(){ var v={}; Object.keys(inputs).forEach(function(k){ v[k]=p8Num(inputs[k].value,0); }); return v; }
  function render(){ try{ var r=cfg.compute(vals()); stats.hidden=false; stats.innerHTML=kvStats(r.stats); out.textContent=r.text; hideMsg(m); }catch(e){ msg(m,"err",e.message); } }
  render(); return {render:render};
}

function p8Pct(n){ return (Math.round(n*100)/100).toLocaleString()+"%"; }

function p8Fmt(n){ return Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2}); }


/* ---------- SOCIAL ---------- */
function p8SocialCanvas(root, W, H, label, fname){
  var shell=imageToolShell(root,{label:label||"Choose a background photo (optional — you can design without one)"});
  var p=panel("Design — "+W+" × "+H);
  var head=textInput("","Your headline here"); var sub=textInput("","Supporting line (optional)");
  var bg=p8ColorInput("#1b1712"), fg=p8ColorInput("#ffffff"), accent=select([["bottom","Text at bottom"],["top","Text at top"],["center","Text centred"],["none","No text — image only"]],"bottom");
  p.appendChild(field("Headline",head)); p.appendChild(field("Supporting line",sub)); p.appendChild(field("Background / overlay colour",bg)); p.appendChild(field("Text colour",fg)); p.appendChild(field("Layout",accent));
  var m=msgBox(); p.appendChild(m);
  var row=btnRow(); row.appendChild(btn("Download PNG ("+W+"×"+H+")",true,function(){ shell.canvas.toBlob(function(b){ if(b) download(b, fname||"social-image.png"); msg(m,"ok","Downloaded at exactly "+W+"×"+H+"."); }, "image/png"); }));
  p.appendChild(row); root.appendChild(p);
  function render(){
    var cv=shell.canvas; cv.width=W; cv.height=H; cv.style.display="block";
    var ctx=cv.getContext("2d"); var c=p8HexRgb(bg.value); ctx.fillStyle=bg.value; ctx.fillRect(0,0,W,H);
    var img=shell.state.img;
    if(img){ var scale=Math.max(W/img.naturalWidth, H/img.naturalHeight); var dw=img.naturalWidth*scale, dh=img.naturalHeight*scale; ctx.drawImage(img,(W-dw)/2,(H-dh)/2,dw,dh); ctx.fillStyle="rgba("+c.r+", "+c.g+", "+c.b+", 0.38)"; ctx.fillRect(0,0,W,H); }
    if(accent.value!=="none" && (head.value.trim()||sub.value.trim())){
      var pad=Math.round(W*0.06); var fs=Math.max(28, Math.round(W*0.058)); ctx.fillStyle=fg.value; ctx.textAlign="left";
      var lines=[]; var words=(head.value||"").split(/\s+/); var line=""; ctx.font="800 "+fs+"px Sora, sans-serif";
      words.forEach(function(w){ var test=line? line+" "+w : w; if(ctx.measureText(test).width>W-pad*2 && line){ lines.push(line); line=w; } else line=test; }); if(line) lines.push(line);
      var lineH=fs*1.18; var blockH=lines.length*lineH+(sub.value.trim()? fs*0.62 : 0);
      var y0= accent.value==="top"? pad : accent.value==="center"? (H-blockH)/2 : H-pad-blockH;
      lines.forEach(function(l,i){ ctx.fillText(l, pad, y0+fs+(i*lineH)); });
      if(sub.value.trim()){ ctx.font="500 "+Math.round(fs*0.52)+"px ui-sans-system, sans-serif"; ctx.globalAlpha=0.88; ctx.fillText(sub.value, pad, y0+blockH+fs*0.1); ctx.globalAlpha=1; }
    }
  }
  [head,sub,bg,fg,accent].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); });
  var chk=setInterval(function(){ render(); if(!document.body.contains(root)) clearInterval(chk); }, 600);
  render(); return {shell:shell, render:render};
}


/* ================= PHASE 9: SECURITY & MEDIA SUITE (42 tools) ================= */
/* Engines: crypto-random generators, byte-level metadata stripping, a WAV codec,
   sample-level DSP (gain, fades, resampling, SOLA time-stretch, FFT spectrogram),
   and a canvas + MediaRecorder video pipeline. Everything stays on-device. */

/* ---------- WAV codec ---------- */
function p9Wav(channels, sampleRate){
  var nCh=Math.max(1, channels.length), len=channels[0].length;
  var bytes=44+len*nCh*2, buf=new ArrayBuffer(bytes), dv=new DataView(buf);
  function ws(off, s){ for(var i=0;i<s.length;i++) dv.setUint8(off+i, s.charCodeAt(i)); }
  ws(0,"RIFF"); dv.setUint32(4, bytes-8, true); ws(8,"WAVE"); ws(12,"fmt ");
  dv.setUint32(16,16,true); dv.setUint16(20,1,true); dv.setUint16(22,nCh,true);
  dv.setUint32(24,sampleRate,true); dv.setUint32(28,sampleRate*nCh*2,true);
  dv.setUint16(32,nCh*2,true); dv.setUint16(34,16,true); ws(36,"data"); dv.setUint32(40,len*nCh*2,true);
  var off=44;
  for(var i=0;i<len;i++) for(var c=0;c<nCh;c++){
    var v=Math.max(-1, Math.min(1, channels[c][i]||0));
    dv.setInt16(off, v<0? Math.round(v*0x8000) : Math.round(v*0x7FFF), true); off+=2;
  }
  return new Blob([buf], {type:"audio/wav"});
}

function p9BufferChannels(buffer){
  var ch=[]; for(var i=0;i<buffer.numberOfChannels;i++) ch.push(buffer.getChannelData(i).slice(0));
  return {channels:ch, sampleRate:buffer.sampleRate, duration:buffer.duration};
}

function p9Decode(file){
  return file.arrayBuffer().then(function(buf){
    return new Promise(function(res, rej){
      var ctx=null;
      try{ var OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext; if(OAC) ctx=new OAC(2, 44100, 44100); }catch(e){ ctx=null; }
      if(!ctx) ctx=uAudio();
      if(!ctx){ rej(new Error("Web Audio isn't available in this browser.")); return; }
      var done=false;
      function ok(b){ if(!done){ done=true; res(b); } }
      function bad(e){ if(!done){ done=true; rej(new Error("Couldn't decode that file — the browser may not support its codec. WAV, MP3, OGG, M4A/AAC and FLAC work in most browsers.")); } }
      var pr;
      try{ pr=ctx.decodeAudioData(buf, ok, bad); }catch(e){ bad(e); return; }
      if(pr && pr.then) pr.then(ok, bad);
    });
  }).then(p9BufferChannels);
}

function p9Clone(channels){ return channels.map(function(c){ return c.slice(0); }); }

function p9Peak(channels){ var pk=0; channels.forEach(function(c){ for(var i=0;i<c.length;i++){ var a=Math.abs(c[i]); if(a>pk) pk=a; } }); return pk; }

function p9Rms(channels){ var s=0, n=0; channels.forEach(function(c){ for(var i=0;i<c.length;i++){ s+=c[i]*c[i]; n++; } }); return n? Math.sqrt(s/n) : 0; }

function p9Db(v){ return v>0? (20*Math.log10(v)).toFixed(1)+" dBFS" : "−∞ dBFS"; }

function p9ResampleChan(x, step){
  if(Math.abs(step-1)<1e-9) return x.slice(0);
  var n=Math.max(1, Math.floor(x.length/step)), out=new Float32Array(n);
  for(var i=0;i<n;i++){ var pos=i*step, i0=Math.floor(pos), fr=pos-i0, a=x[i0]||0, b=(i0+1<x.length)? x[i0+1] : a; out[i]=a+(b-a)*fr; }
  return out;
}

function p9Resample(channels, step){ return channels.map(function(c){ return p9ResampleChan(c, step); }); }

/* SOLA time-stretch: factor > 1 = longer (slower), < 1 = shorter. Offsets found on
   channel 0 and replayed on the rest so stereo stays coherent. Pitch is preserved. */
function p9Stretch(channels, factor){
  if(Math.abs(factor-1)<0.001 || !channels.length) return p9Clone(channels);
  var W=1024, Hs=384, Ha=Math.max(16, Math.round(Hs/factor)), SEARCH=64, overlap=W-Hs;
  var win=new Float32Array(W), i;
  for(i=0;i<W;i++) win[i]=0.5-0.5*Math.cos(2*Math.PI*i/(W-1));
  var n0=channels[0].length, outLen=Math.max(1, Math.floor(n0*factor));
  var srcs=[], ip=0, op=0;
  var out0=new Float32Array(outLen+W), sum0=new Float32Array(outLen+W);
  while(ip+W<=n0){
    var off=0;
    if(op>0){
      var best=-Infinity;
      for(var d=-SEARCH; d<=SEARCH; d+=2){
        var s=ip+d; if(s<0 || s+overlap>n0) continue;
        var corr=0; for(var k=0;k<overlap;k+=8) corr+=out0[op+k]*channels[0][s+k];
        if(corr>best){ best=corr; off=d; }
      }
    }
    var src=ip+off; srcs.push(src);
    for(var j=0;j<W;j++){ out0[op+j]+=channels[0][src+j]*win[j]; sum0[op+j]+=win[j]; }
    op+=Hs; ip+=Ha;
  }
  function norm(out, sum){ for(var i2=0;i2<out.length;i2++) if(sum[i2]>1e-4) out[i2]/=sum[i2]; return out.subarray(0, outLen); }
  var res=[norm(out0, sum0)];
  for(var c=1;c<channels.length;c++){
    var out=new Float32Array(outLen+W), sum=new Float32Array(outLen+W), ch=channels[c], o=0;
    for(var f=0;f<srcs.length;f++){ var s2=srcs[f]; for(var j2=0;j2<W;j2++){ out[o+j2]+=((s2+j2<ch.length)? ch[s2+j2]:0)*win[j2]; sum[o+j2]+=win[j2]; } o+=Hs; }
    res.push(norm(out, sum));
  }
  return res;
}

/* Iterative radix-2 FFT (in place, length must be a power of two) */
function p9Fft(re, im){
  var n=re.length, j=0, i, bit, len;
  for(i=1;i<n;i++){ bit=n>>1; for(; j&bit; bit>>=1) j^=bit; j^=bit;
    if(i<j){ var t=re[i]; re[i]=re[j]; re[j]=t; t=im[i]; im[i]=im[j]; im[j]=t; } }
  for(len=2; len<=n; len<<=1){
    var ang=2*Math.PI/len, wr=Math.cos(ang), wi=-Math.sin(ang);
    for(i=0;i<n;i+=len){ var cwr=1, cwi=0;
      for(var k=0;k<len/2;k++){
        var ur=re[i+k], ui=im[i+k], xr=re[i+k+len/2], xi=im[i+k+len/2];
        var vr=xr*cwr-xi*cwi, vi=xr*cwi+xi*cwr;
        re[i+k]=ur+vr; im[i+k]=ui+vi; re[i+k+len/2]=ur-vr; im[i+k+len/2]=ui-vi;
        var nwr=cwr*wr-cwi*wi; cwi=cwr*wi+cwi*wr; cwr=nwr;
      } }
  }
}

function p9FmtTime(sec){
  if(!isFinite(sec) || sec==null) return "—";
  sec=Math.max(0, sec); var m=Math.floor(sec/60), s=sec-m*60;
  return m+":"+(s<10?"0":"")+s.toFixed(s%1? 1 : 0);
}


/* ---------- Byte-level metadata stripping (pixels untouched) ---------- */
function p9StripJpeg(u8){
  if(u8.length<4 || u8[0]!==0xFF || u8[1]!==0xD8) return null;
  var parts=[[u8[0], u8[1]]], removed=[], pos=2;
  var names={0xE1:"APP1 — EXIF / XMP", 0xED:"APP13 — Photoshop data", 0xFE:"Comment"};
  while(pos+4<=u8.length){
    if(u8[pos]!==0xFF) break;
    var marker=u8[pos+1];
    if(marker===0xDA){ var rest=[]; for(var i=pos;i<u8.length;i++) rest.push(u8[i]); parts.push(rest); pos=u8.length; break; }
    if(marker===0xD9){ parts.push([0xFF,0xD9]); pos+=2; break; }
    if(marker===0x01 || (marker>=0xD0 && marker<=0xD7)){ parts.push([0xFF, marker]); pos+=2; continue; }
    var len=(u8[pos+2]<<8)|u8[pos+3];
    if(len<2 || pos+2+len>u8.length) break;
    if(names[marker]) removed.push(names[marker]);
    else { var seg=[]; for(var j=0;j<2+len;j++) seg.push(u8[pos+j]); parts.push(seg); }
    pos+=2+len;
  }
  if(pos<u8.length){ var tail=[]; for(var k=pos;k<u8.length;k++) tail.push(u8[k]); parts.push(tail); }
  var total=0; parts.forEach(function(p){ total+=p.length; });
  var out=new Uint8Array(total), o=0;
  parts.forEach(function(p){ out.set(p, o); o+=p.length; });
  return {out:out, removed:removed};
}

function p9StripPng(u8){
  if(u8.length<8 || u8[0]!==0x89 || u8[1]!==0x50) return null;
  var drop={"tEXt":1,"zTXt":1,"iTXt":1,"eXIf":1}, parts=[[137,80,78,71,13,10,26,10]], removed=[], pos=8;
  while(pos+12<=u8.length){
    var len=((u8[pos]<<24)|(u8[pos+1]<<16)|(u8[pos+2]<<8)|u8[pos+3])>>>0;
    var type=String.fromCharCode(u8[pos+4],u8[pos+5],u8[pos+6],u8[pos+7]);
    if(pos+12+len>u8.length) break;
    if(drop[type]) removed.push(type+" chunk");
    else { var seg=[]; for(var j=0;j<12+len;j++) seg.push(u8[pos+j]); parts.push(seg); }
    pos+=12+len;
    if(type==="IEND") break;
  }
  var total=0; parts.forEach(function(p){ total+=p.length; });
  var out=new Uint8Array(total), o=0;
  parts.forEach(function(p){ out.set(p, o); o+=p.length; });
  return {out:out, removed:removed};
}

function p9StripGif(u8){
  if(u8.length<13 || String.fromCharCode(u8[0],u8[1],u8[2])!=="GIF") return null;
  var packed=u8[10], pos=13;
  if(packed&0x80) pos+=3*(1<<((packed&7)+1));
  var parts=[], head=[]; for(var i=0;i<pos;i++) head.push(u8[i]); parts.push(head);
  var removed=[];
  function blocks(from){ var p=from, segs=[]; while(p<u8.length){ var sz=u8[p]; segs.push(u8.subarray(p, p+1+sz)); p+=1+sz; if(sz===0) break; } return {segs:segs, next:p}; }
  while(pos<u8.length){
    var b=u8[pos];
    if(b===0x3B){ parts.push([0x3B]); pos++; break; }
    if(b===0x21){
      var label=u8[pos+1];
      if(label===0xF9){ parts.push(Array.prototype.slice.call(u8.subarray(pos, pos+8))); pos+=8; continue; }
      var bl=blocks(pos+2);
      if(label===0xFE) removed.push("Comment extension");
      else if(label===0xFF) removed.push("Application extension");
      else if(label===0x01) removed.push("Plain-text extension");
      else { parts.push(Array.prototype.slice.call(u8.subarray(pos, pos+2))); bl.segs.forEach(function(s){ parts.push(Array.prototype.slice.call(s)); }); }
      pos=bl.next; continue;
    }
    if(b===0x2C){
      var fp=u8[pos+9], p2=pos+10;
      if(fp&0x80) p2+=3*(1<<((fp&7)+1));
      var segEnd=p2+1, dataBl=blocks(p2+1);
      parts.push(Array.prototype.slice.call(u8.subarray(pos, p2+1)));
      dataBl.segs.forEach(function(s){ parts.push(Array.prototype.slice.call(s)); });
      pos=dataBl.next; continue;
    }
    break;
  }
  var total=0; parts.forEach(function(p){ total+=p.length; });
  var out=new Uint8Array(total), o=0;
  parts.forEach(function(p){ out.set(p, o); o+=p.length; });
  return {out:out, removed:removed};
}


/* ---------- Shared audio tool shell ---------- */
function p9AudioShell(root, title, acceptLabel){
  var p=panel(title);
  var fi=fileInput("audio/*");
  p.appendChild(field(acceptLabel||"Choose an audio file", fi));
  var player=el("audio"); player.controls=true; player.style.cssText="width:100%;margin:6px 0"; player.hidden=true; p.appendChild(player);
  var kv=el("div","kv"); kv.hidden=true; p.appendChild(kv);
  var m=msgBox(); p.appendChild(m);
  root.appendChild(p);
  var state={file:null, data:null, cbs:[]};
  function handle(file){
    if(!file) return;
    state.file=file;
    msg(m,"info","Decoding “"+file.name+"”…");
    p9Decode(file).then(function(data){
      state.data=data;
      player.src=URL.createObjectURL(file); player.hidden=false;
      kv.hidden=false;
      kv.innerHTML=kvStats([[p9FmtTime(data.duration),"Duration"],[data.sampleRate.toLocaleString()+" Hz","Sample rate"],[data.channels.length===1?"Mono":data.channels.length+" channels","Channels"],[fmtBytes(file.size),"File size"]]);
      hideMsg(m);
      state.cbs.forEach(function(fn){ fn(data); });
    }).catch(function(e){ msg(m,"err",e.message); });
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); toast("Loaded “"+f.name+"”"); };
  return {panel:p, state:state, player:player, kv:kv, msg:m, onLoad:function(fn){ state.cbs.push(fn); }, handle:handle};
}

function p9OutBox(panel){
  var box=panel._p9out;
  if(!box){ box=el("div"); box.style.marginTop="14px"; panel.appendChild(box); panel._p9out=box; }
  box.innerHTML=""; return box;
}

function p9ShowAudio(panel, blob, name, note){
  var box=p9OutBox(panel);
  var au=el("audio"); au.controls=true; au.src=URL.createObjectURL(blob); au.style.cssText="width:100%"; box.appendChild(au);
  var row=btnRow(); row.appendChild(btn("Download "+name+" ("+fmtBytes(blob.size)+")", true, function(){ download(blob, name); })); box.appendChild(row);
  if(note) box.appendChild(el("div","hint",esc(note)));
}

function p9ShowVideo(panel, blob, name, note){
  var box=p9OutBox(panel);
  var v=el("video"); v.controls=true; v.src=URL.createObjectURL(blob); v.style.cssText="width:100%;border-radius:12px;background:#000"; box.appendChild(v);
  var row=btnRow(); row.appendChild(btn("Download "+name+" ("+fmtBytes(blob.size)+")", true, function(){ download(blob, name); })); box.appendChild(row);
  if(note) box.appendChild(el("div","hint",esc(note)));
}

/* Process-button helper for the sample-editing audio tools */
function p9Process(panel, label, fn){
  var m=msgBox(); panel.appendChild(m);
  var row=btnRow();
  row.appendChild(btn(label, true, function(){
    msg(m,"info","Processing — long files can take a few seconds…");
    setTimeout(function(){
      try{ var r=fn(); if(r && r.then) r.then(function(){ hideMsg(m); }, function(e){ msg(m,"err",e.message); }); else hideMsg(m); }
      catch(e){ msg(m,"err",e.message); }
    }, 30);
  }));
  panel.appendChild(row);
  return m;
}


/* ---------- SECURITY ---------- */
var P9_WORDS="apple river mountain tiger lemon rocket garden silver bridge candle forest harbour island jacket kitten ladder marble needle ocean piano queen rabbit saddle temple umbrella valley wallet yellow zebra anchor basket castle desert engine feather glacier hammer igloo jungle kettle lantern magnet napkin orchard pepper quilt ribbon sunset tractor unicorn velvet window zipper arrow bacon camera dolphin eagle falcon guitar helmet jewel koala mango otter panda radar sax busy cabin dagger ember fjord grove heron ivory jolly karma lotus melon noble onyx pearl quest rodeo solar tundra urban vapor walnut xenon yeast zephyr acorn birch cobra daisy elm flint garnet hazel iris jasmine kiwi lilac maple nutmeg olive poppy rowan sorrel thyme vervain willow alder beech cedar cypress juniper laurel myrtle poplar spruce storm cloud frost flame stone pebble brook creek cliff dune meadow canyon lagoon reef shore tide breeze thunder comet meteor orbit eclipse harvest autumn winter summer blossom petal pollen honey amber copper bronze iron steel timber bamboo cotton linen silk denim leather crystal diamond ruby emerald sapphire opal topaz coral ebony chestnut almond cashew peanut bagel basil bingo bonus brave brick calm swift bright gentle happy lucky merry proud quiet rapid steady sunny vivid witty eager fancy meadowlark sparrow heron2 falcon2 osprey badger beaver bison camel cobra2 condor donkey ferret gecko gerbil heron3 hornet hyena jackal jaguar lemur lizard lynx marmot marten mink mole monkey moose mouse mule newt octopus opossum ostrich owl ox parrot pelican penguin pigeon platypus pony porcupine possum puffin puma quail raccoon raven reindeer rhino robin salmon scorpion seal shark sheep shrew skunk sloth snail snake spider squid squirrel stork swan tapir termite thrush toad tortoise toucan turkey turtle viper vulture wallaby walrus weasel whale wolf wombat woodpecker yak zebra2".split(" ");

P9_WORDS=P9_WORDS.map(function(w){ return w.replace(/[^a-z]/g,""); }).filter(function(w,i,a){ return w && a.indexOf(w)===i; });


/* ---------- MEDIA: AUDIO ---------- */
function p9DrawWave(canvas, channels, color, bars){
  var W=canvas.width=1100, H=canvas.height=220;
  var ctx=canvas.getContext("2d");
  ctx.clearRect(0,0,W,H);
  var mid=H/2;
  ctx.strokeStyle=color; ctx.fillStyle=color;
  var n=channels[0].length, cols=bars? Math.min(W, 550) : W;
  var per=Math.max(1, Math.floor(n/cols));
  for(var x=0;x<cols;x++){
    var mn=1, mx=-1;
    for(var i=x*per;i<Math.min(n,(x+1)*per);i+=Math.max(1, per>>6)){
      for(var c=0;c<channels.length;c++){ var v=channels[c][i]; if(v<mn) mn=v; if(v>mx) mx=v; }
    }
    if(mx<mn){ mn=0; mx=0; }
    var px=bars? x*(W/cols) : x;
    var wdt=bars? Math.max(1, W/cols-1) : 1;
    ctx.fillRect(px, mid-mx*(mid-4), wdt, Math.max(1,(mx-mn)*(mid-4)));
  }
}


/* ---------- MEDIA: GENERATED SOUND ---------- */
function p9Offline(nCh, dur, sr, build){
  var oc=new OfflineAudioContext(nCh, Math.max(1, Math.ceil(dur*sr)), sr);
  build(oc, oc.destination);
  return oc.startRendering().then(p9BufferChannels);
}


/* ---------- MEDIA: VIDEO ENGINE ---------- */
function p9PickMime(){
  if(!window.MediaRecorder) return "";
  var opts=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"];
  for(var i=0;i<opts.length;i++){ try{ if(MediaRecorder.isTypeSupported(opts[i])) return opts[i]; }catch(e){} }
  return "";
}

function p9MimeExt(mime){ return mime && mime.indexOf("mp4")>-1? "mp4" : "webm"; }

function p9Seek(video, t){
  return new Promise(function(res){
    var done=false;
    function on(){ if(done) return; done=true; video.removeEventListener("seeked", on); res(); }
    video.addEventListener("seeked", on);
    try{ video.currentTime=t; }catch(e){ on(); return; }
    setTimeout(on, 1600);
    if(video.readyState>=2 && Math.abs(video.currentTime-t)<0.03) on();
  });
}

function p9VideoShell(root, title, label){
  var p=panel(title);
  var fi=fileInput("video/*");
  p.appendChild(field(label||"Choose a video file", fi));
  var v=el("video"); v.controls=true; v.playsInline=true; v.style.cssText="width:100%;border-radius:12px;background:#000"; v.hidden=true; p.appendChild(v);
  var kv=el("div","kv"); kv.hidden=true; p.appendChild(kv);
  var m=msgBox(); p.appendChild(m);
  root.appendChild(p);
  var state={file:null, cbs:[]};
  function handle(file){
    if(!file) return;
    state.file=file;
    v.src=URL.createObjectURL(file); v.hidden=false;
  }
  v.addEventListener("loadedmetadata", function(){
    if(!state.file) return;
    kv.hidden=false;
    var ar=v.videoHeight? (v.videoWidth/v.videoHeight) : 0;
    kv.innerHTML=kvStats([[p9FmtTime(v.duration),"Duration"],[v.videoWidth+" × "+v.videoHeight,"Dimensions"],[ar? ar.toFixed(2)+" : 1":"—","Aspect ratio"],[fmtBytes(state.file.size),"File size"]]);
    state.cbs.forEach(function(fn){ fn(v); });
  });
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); toast("Loaded “"+f.name+"”"); };
  return {panel:p, video:v, state:state, msg:m, onReady:function(fn){ state.cbs.push(fn); }, handle:handle};
}

/* Re-encode a clip by playing it through a canvas into MediaRecorder. Runs in real time. */
function p9RecordClip(video, opts){
  return new Promise(function(res, rej){
    if(!window.MediaRecorder){ rej(new Error("MediaRecorder isn't supported in this browser — try Chrome, Edge, Firefox or Safari 14.1+.")); return; }
    var canvas=document.createElement("canvas");
    canvas.width=Math.max(2, Math.round(opts.width/2)*2); canvas.height=Math.max(2, Math.round(opts.height/2)*2);
    var ctx=canvas.getContext("2d");
    ctx.fillStyle="#000"; ctx.fillRect(0,0,canvas.width,canvas.height);
    var stream;
    try{ stream=canvas.captureStream(30); }catch(e){ rej(new Error("Canvas capture isn't supported in this browser.")); return; }
    if(opts.keepAudio){
      try{
        var vs=video.captureStream? video.captureStream() : (video.mozCaptureStream? video.mozCaptureStream() : null);
        if(vs) vs.getAudioTracks().forEach(function(t){ try{ stream.addTrack(t); }catch(e){} });
      }catch(e){}
    }
    var mime=p9PickMime(), rec;
    try{ rec=new MediaRecorder(stream, {mimeType:mime||undefined, videoBitsPerSecond:opts.bps||9000000}); }
    catch(e){ try{ rec=new MediaRecorder(stream); }catch(e2){ rej(new Error("MediaRecorder couldn't start in this browser.")); return; } }
    var chunks=[], done=false, raf=null;
    rec.ondataavailable=function(e){ if(e.data && e.data.size) chunks.push(e.data); };
    rec.onstop=function(){ res(new Blob(chunks, {type:rec.mimeType||mime||"video/webm"})); };
    function finish(){
      if(done) return; done=true;
      if(raf) cancelAnimationFrame(raf);
      try{ video.pause(); }catch(e){}
      if(rec.state!=="inactive") rec.stop();
    }
    var start=opts.start||0, end=(opts.end==null? video.duration : opts.end);
    video.pause();
    p9Seek(video, start).then(function(){
      video.playbackRate=opts.rate||1;
      function draw(){
        if(done) return;
        try{ opts.draw(ctx, canvas.width, canvas.height); }catch(e){}
        if(opts.onTick) opts.onTick(video.currentTime);
        if(video.currentTime>=end-0.04 || video.ended) { finish(); return; }
        raf=requestAnimationFrame(draw);
      }
      var pr=video.play();
      function go(){ try{ rec.start(250); }catch(e){} draw(); }
      if(pr && pr.then) pr.then(go).catch(function(e){ rej(new Error("The browser blocked playback: "+e.message)); });
      else go();
      setTimeout(finish, ((end-start)/(opts.rate||1))*1000+8000);
    }).catch(rej);
  });
}

function p9RecordBtn(sh, label, optsFn){
  var m=msgBox(); sh.panel.appendChild(m);
  var row=btnRow();
  var b=btn(label, true, async function(){
    if(!sh.state.file){ msg(m,"err","Choose a video first."); return; }
    var opts;
    try{ opts=optsFn(); }catch(e){ msg(m,"err",e.message); return; }
    b.disabled=true; b.textContent="● Recording in real time…";
    msg(m,"info","Recording — the clip plays through once. Keep this tab visible.");
    try{
      var blob=await p9RecordClip(sh.video, opts);
      p9ShowVideo(sh.panel, blob, opts.name||("video."+p9MimeExt(blob.type)), opts.note||"");
      msg(m,"ok","Done — "+fmtBytes(blob.size)+".");
    }catch(e){ msg(m,"err",e.message); }
    b.disabled=false; b.textContent=label;
  });
  row.appendChild(b); sh.panel.appendChild(row);
  return m;
}


/* ---------- MEDIA: RECORDERS ---------- */
function p9Timer(label){
  var t0=Date.now();
  var iv=setInterval(function(){ label.textContent=p9FmtTime((Date.now()-t0)/1000); }, 250);
  return function(){ clearInterval(iv); };
}
