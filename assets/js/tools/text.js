/* Toolnest — Text tools — 50 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


/* ---- Word Counter ---- */
BUILDERS["word-counter"]=function(root, preset){
  var p=panel("Count words & more");
  var fi=fileInput(".txt,.md,text/plain");
  var input=area("Paste or type your text…", true);
  input.value="The quick brown fox jumps over the lazy dog. Paste your own text here and watch the counts update as you type — words, characters, sentences, paragraphs and reading time, plus your most-used words.";
  p.appendChild(field("Open a text file", fi));
  p.appendChild(field("Your text", input));
  var stats=el("div","kv"); p.appendChild(stats);
  var tabNames=[["words","Words"],["sentences","Sentences"],["paragraphs","Paragraphs"],["lines","Lines"],["reading","Reading"]];
  var tabTitles={words:"Most-used words", sentences:"Sentences", paragraphs:"Paragraphs", lines:"Lines", reading:"Reading & speaking time"};
  var activeTab="words";
  var tabBtns={};
  var tabsRow=btnRow();
  tabNames.forEach(function(t){
    var b=btn(t[1], t[0]==="words", function(){ setTab(t[0]); });
    tabBtns[t[0]]=b; tabsRow.appendChild(b);
  });
  p.appendChild(tabsRow);
  var topTitle=el("h3","","Most-used words"); p.appendChild(topTitle);
  var top=outBox(); p.appendChild(top);
  root.appendChild(p);
  function setTab(name){
    if(!tabBtns[name]) name="words";
    activeTab=name;
    tabNames.forEach(function(t){ tabBtns[t[0]].classList.toggle("primary", t[0]===name); });
    topTitle.textContent=tabTitles[name];
    run();
  }
  function run(){
    var t=input.value;
    var words=t.trim()? t.trim().split(/\s+/).filter(Boolean) : [];
    var sentences=(t.match(/[.!?]+(\s|$)/g)||[]).length;
    var paras=t.split(/\n\s*\n/).filter(function(x){ return x.trim(); }).length;
    stats.innerHTML=
      '<div class="k"><b>'+words.length+'</b><span>Words</span></div>'+
      '<div class="k"><b>'+t.length+'</b><span>Characters</span></div>'+
      '<div class="k"><b>'+t.replace(/\s/g,"").length+'</b><span>Chars, no spaces</span></div>'+
      '<div class="k"><b>'+sentences+'</b><span>Sentences</span></div>'+
      '<div class="k"><b>'+paras+'</b><span>Paragraphs</span></div>'+
      '<div class="k"><b>'+Math.max(1, Math.round(words.length/200))+' min</b><span>Reading time · '+Math.max(1,Math.round(words.length/130))+' min speaking</span></div>';
    var s=textStats(t);
    if(activeTab==="sentences"){
      var lens=s.sentences.map(function(x){ return x.trim().split(/\s+/).filter(Boolean).length; });
      top.textContent=s.sentences.length? s.sentences.map(function(x,i){ return (i+1)+". ("+lens[i]+" words) "+x.trim(); }).join("\n") : "No sentences found — end sentences with . ! or ?";
    } else if(activeTab==="paragraphs"){
      top.textContent=s.paras.length? s.paras.map(function(pp,i){ var w=pp.trim().split(/\s+/).filter(Boolean).length; var sen=(pp.match(/[^.!?]+[.!?]+/g)||[]).length||1; return "Paragraph "+(i+1)+": "+w+" words · "+sen+" sentence"+(sen===1?"":"s")+"\n"+pp.trim(); }).join("\n\n") : "No paragraphs yet.";
    } else if(activeTab==="lines"){
      top.textContent=s.lines.length? s.lines.map(function(l,i){ return (i+1)+". ("+l.length+" chars) "+l; }).join("\n") : "No lines yet.";
    } else if(activeTab==="reading"){
      var s2=textStats(t);
      function fmt(wpm){ var mins=s2.wordCount/wpm; if(mins<1) return Math.max(1,Math.round(mins*60))+" sec"; return (Math.round(mins*10)/10)+" min"; }
      top.textContent="Words: "+s2.wordCount+"\n\nReading (silent):\n  Slow (150 wpm): "+fmt(150)+"\n  Average (200 wpm): "+fmt(200)+"\n  Fast (300 wpm): "+fmt(300)+"\n\nSpeaking aloud:\n  Slow (110 wpm): "+fmt(110)+"\n  Conversational (150 wpm): "+fmt(150)+"\n  Fast (180 wpm): "+fmt(180);
    } else {
      var freq={};
      words.forEach(function(w){ var k=w.toLowerCase().replace(/^[^\w]+|[^\w]+$/g,""); if(k.length>2) freq[k]=(freq[k]||0)+1; });
      var sorted=Object.keys(freq).sort(function(x,y){ return freq[y]-freq[x]; }).slice(0,10);
      top.textContent=sorted.length? sorted.map(function(k,i){ return (i+1)+". "+k+" — "+freq[k]+"×"; }).join("\n") : "Type at least a few words to see frequencies.";
    }
  }
  input.addEventListener("input", run);
  fi.addEventListener("change", function(){ var f=fi.files[0]; if(f) f.text().then(function(t){ input.value=t; run(); }); });
  window.__acceptDropped=function(f){ f.text().then(function(t){ input.value=t; run(); toast("Loaded “"+f.name+"”"); }); };
  if(preset && preset.tab && tabBtns[preset.tab]) setTab(preset.tab); else run();
};


/* Line tools */
BUILDERS["remove-duplicate-lines"]=function(root){ textTool(root,{title:"Remove duplicate lines", sample:SAMPLE_LINES, controls:function(c,ctx,r){ ctrlCheck(c,"Ignore case when comparing","icase",ctx,r,false); ctrlSelect(c,"Keep",[["first","First occurrence"],["last","Last occurrence"]],"keep",ctx,r,"first"); }, transform:function(txt,ctx){ var lines=txt.split("\n"); var seen={}, out=[]; if(ctx.options.keep==="last"){ lines=lines.slice().reverse(); } lines.forEach(function(l){ var k=ctx.options.icase? l.toLowerCase():l; if(!seen[k]){ seen[k]=1; out.push(l); } }); if(ctx.options.keep==="last") out.reverse(); return out.join("\n"); }}); };

BUILDERS["sort-lines"]=function(root){ textTool(root,{title:"Sort lines", sample:SAMPLE_LINES, controls:function(c,ctx,r){ ctrlSelect(c,"Order",[["az","A → Z"],["za","Z → A"],["len","Shortest → longest"],["lenDesc","Longest → shortest"],["num","Numeric ascending"],["numDesc","Numeric descending"]],"mode",ctx,r,"az"); ctrlCheck(c,"Ignore case","icase",ctx,r,true); ctrlCheck(c,"Remove blank lines","noblank",ctx,r,false); }, transform:function(txt,ctx){ var lines=txt.split("\n"); if(ctx.options.noblank) lines=lines.filter(function(l){return l.trim();}); var ic=ctx.options.icase; function key(s){ return ic? s.toLowerCase():s; } if(ctx.options.mode==="az") lines.sort(function(a,b){return key(a).localeCompare(key(b),undefined,{numeric:true});}); else if(ctx.options.mode==="za") lines.sort(function(a,b){return key(b).localeCompare(key(a),undefined,{numeric:true});}); else if(ctx.options.mode==="len") lines.sort(function(a,b){return a.length-b.length;}); else if(ctx.options.mode==="lenDesc") lines.sort(function(a,b){return b.length-a.length;}); else if(ctx.options.mode==="num") lines.sort(function(a,b){return (parseFloat(a)||0)-(parseFloat(b)||0);}); else if(ctx.options.mode==="numDesc") lines.sort(function(a,b){return (parseFloat(b)||0)-(parseFloat(a)||0);}); return lines.join("\n"); }}); };

BUILDERS["reverse-lines"]=function(root){ textTool(root,{title:"Reverse lines", sample:SAMPLE_LINES, controls:function(c,ctx,r){ ctrlSelect(c,"Reverse",[["order","Line order only"],["each","Each line's characters"],["all","Everything (order + characters)"],["words","Word order in each line"]],"mode",ctx,r,"order"); }, transform:function(txt,ctx){ var lines=txt.split("\n"); if(ctx.options.mode==="order") return lines.reverse().join("\n"); if(ctx.options.mode==="each") return lines.map(function(l){return l.split("").reverse().join("");}).join("\n"); if(ctx.options.mode==="all") return txt.split("").reverse().join(""); return lines.map(function(l){return l.split(/\s+/).reverse().join(" ");}).join("\n"); }}); };

BUILDERS["remove-empty-lines"]=function(root){ textTool(root,{title:"Remove empty lines", sample:"First line\n\n\nSecond line\n   \nThird line\n\n", controls:function(c,ctx,r){ ctrlSelect(c,"Mode",[["all","Remove all blank lines"],["collapse","Collapse multiple blanks to one"]],"mode",ctx,r,"all"); }, transform:function(txt,ctx){ if(ctx.options.mode==="collapse") return txt.replace(/\n{3,}/g,"\n\n"); return txt.split("\n").filter(function(l){return l.trim()!=="";}).join("\n"); }}); };

BUILDERS["shuffle-lines"]=function(root){ textTool(root,{title:"Shuffle lines", sample:SAMPLE_LINES, manual:true, actionLabel:"Shuffle lines", transform:function(txt){ var a=txt.split("\n"); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a.join("\n"); }}); };

BUILDERS["trim-whitespace"]=function(root){ textTool(root,{title:"Trim whitespace", sample:"   hello world   \n\t  second line\t \n", controls:function(c,ctx,r){ ctrlSelect(c,"Trim",[["lines","Start & end of every line"],["whole","Start & end of whole text"],["tabs","Convert tabs to 4 spaces, then trim lines"]],"mode",ctx,r,"lines"); }, transform:function(txt,ctx){ if(ctx.options.mode==="whole") return txt.trim(); if(ctx.options.mode==="tabs") txt=txt.replace(/\t/g,"    "); return txt.split("\n").map(function(l){return l.trim();}).join("\n"); }}); };

BUILDERS["remove-extra-spaces"]=function(root){ textTool(root,{title:"Remove extra spaces", sample:"This    has     far   too\t\tmany spaces.", transform:function(txt){ return txt.split("\n").map(function(l){ return l.replace(/[ \t]+/g," ").replace(/\s+([,.!?;:])/g,"$1"); }).join("\n"); }}); };

BUILDERS["line-numbers"]=function(root){ textTool(root,{title:"Add or remove line numbers", sample:"First line\nSecond line\nThird line", controls:function(c,ctx,r){ ctrlSelect(c,"Mode",[["add","Add numbers"],["remove","Remove numbers"]],"mode",ctx,r,"add"); ctrlNum(c,"Start at","start",ctx,r,1); ctrlText(c,"Separator (after number)","sep",ctx,r,") "); }, transform:function(txt,ctx){ var lines=txt.split("\n"); if(ctx.options.mode==="remove") return lines.map(function(l){ return l.replace(/^\s*\d+\s*[.):\]-]?\s+/,""); }).join("\n"); var start=ctx.options.start||1, sep=ctx.options.sep!=null?ctx.options.sep:") "; var width=String(start+lines.length-1).length; return lines.map(function(l,i){ return String(start+i).padStart(width,"0")+sep+l; }).join("\n"); }}); };

BUILDERS["find-replace"]=function(root){ textTool(root,{title:"Find & replace", sample:"the cat sat on the mat. The cat was happy.", controls:function(c,ctx,r){ ctrlText(c,"Find","find",ctx,r,"the"); ctrlText(c,"Replace with","repl",ctx,r,"dog"); ctrlCheck(c,"Use regular expression","regex",ctx,r,false); ctrlCheck(c,"Case sensitive","cs",ctx,r,false); ctrlCheck(c,"Whole words only","whole",ctx,r,false); }, transform:function(txt,ctx){ var find=ctx.options.find; if(!find) return {text:txt, msg:"Enter something to find.", msgKind:"info"}; var count=0; var out; if(ctx.options.regex){ var re; try{ re=new RegExp(find, ctx.options.cs?"g":"gi"); }catch(e){ return {text:txt, msg:"Invalid regex: "+e.message, msgKind:"err"}; } out=txt.replace(re, function(){ count++; return ctx.options.repl||""; }); } else { var needle=ctx.options.whole? "\\b"+find.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\b" : find.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); var re2=new RegExp(needle, ctx.options.cs?"g":"gi"); out=txt.replace(re2, function(){ count++; return ctx.options.repl||""; }); } return {text:out, stats:kvStats([[count,"Replacements made"]]), msg: count+" replacement"+(count===1?"":"s")+" made."}; }}); };


/* Case tools */
var CASE_FNS={
  upper:function(t){ return t.toUpperCase(); },
  lower:function(t){ return t.toLowerCase(); },
  title:function(t){ return toTitle(t); },
  sentence:function(t){ return toSentenceCase(t); },
  camel:function(t){ return toCamel(t); },
  pascal:function(t){ return toPascal(t); },
  snake:function(t){ return toSnake(t); },
  kebab:function(t){ return toKebab(t); },
  constant:function(t){ return toConstant(t); },
  dot:function(t){ return toDot(t); },
  path:function(t){ return toPathCase(t); },
  alternating:function(t){ return t.split("").map(function(ch,i){ return i%2? ch.toUpperCase():ch.toLowerCase(); }).join(""); }
};
var CASE_LABELS=[["upper","UPPER"],["lower","lower"],["title","Title"],["sentence","Sentence"],["camel","camel"],["pascal","Pascal"],["snake","snake"],["kebab","kebab"],["constant","CONSTANT"],["dot","dot"],["path","path"],["alternating","alternating"]];

BUILDERS["case-converter"]=function(root, preset){
  var api=textTool(root,{title:"All cases at once", sample:"hello world from toolnest", transform:function(txt){ return "UPPERCASE:       "+txt.toUpperCase()+"\nlowercase:       "+txt.toLowerCase()+"\nTitle Case:      "+toTitle(txt)+"\nSentence case:   "+toSentenceCase(txt)+"\ncamelCase:       "+toCamel(txt)+"\nPascalCase:      "+toPascal(txt)+"\nsnake_case:      "+toSnake(txt)+"\nkebab-case:      "+toKebab(txt)+"\nCONSTANT_CASE:   "+toConstant(txt)+"\ndot.case:        "+toDot(txt)+"\npath/case:       "+toPathCase(txt)+"\naLtErNaTiNg:     "+txt.split("").map(function(ch,i){return i%2? ch.toUpperCase():ch.toLowerCase();}).join(""); }});
  var wrap=el("div");
  wrap.appendChild(el("h3","","Copy one case"));
  var row=btnRow(); wrap.appendChild(row);
  var btns={};
  CASE_LABELS.forEach(function(pair){
    var key=pair[0], label=pair[1];
    var b=btn("Copy "+label, false, function(){ var v=CASE_FNS[key](api.input.value); if(v) copyText(v); else toast("Nothing to copy yet"); });
    btns[key]=b; row.appendChild(b);
  });
  api.out.parentNode.insertBefore(wrap, api.out.nextSibling);
  if(preset && preset.case && btns[preset.case]){
    btns[preset.case].classList.add("primary");
    var target=btns[preset.case];
    setTimeout(function(){ target.scrollIntoView({block:"nearest"}); }, 30);
  }
};


/* Extractors */
BUILDERS["extract-urls"]=function(root){ extractorTool(root,function(){return /\b(?:https?:\/\/|www\.)[^\s<>"')]+/gi;}, SAMPLE_CONTACT); };

BUILDERS["extract-emails"]=function(root){ extractorTool(root,function(){return /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;}, SAMPLE_CONTACT); };

BUILDERS["extract-hashtags"]=function(root){ extractorTool(root,function(){return /#[\p{L}\p{N}_]+/gu;}, SAMPLE_CONTACT); };

BUILDERS["extract-mentions"]=function(root){ extractorTool(root,function(){return /@[A-Za-z0-9_.]+/g;}, SAMPLE_CONTACT); };

BUILDERS["extract-numbers"]=function(root){ extractorTool(root,function(){return /-?[$£€]?\d[\d,]*(?:\.\d+)?%?/g;}, SAMPLE_CONTACT); };

BUILDERS["extract-phone-numbers"]=function(root){ textTool(root,{title:"Extract phone numbers", sample:SAMPLE_CONTACT, transform:function(txt){ var m=txt.match(/\+?\(?\d[\d\s().-]{6,}\d/g)||[]; m=m.filter(function(x){ return (x.replace(/\D/g,"").length>=7); }).map(function(x){return x.trim();}); var seen={}, out=[]; m.forEach(function(x){ if(!seen[x]){seen[x]=1; out.push(x);} }); return {text:out.join("\n"), stats:kvStats([[out.length,"Phone numbers found"]])}; }}); };

/* Extract any type — workbench for the six single-type extractors */
BUILDERS["extract-text"]=function(root, preset){
  var TYPES=[
    ["urls","URLs",function(){ return /\b(?:https?:\/\/|www\.)[^\s<>"')]+/gi; }],
    ["emails","Emails",function(){ return /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g; }],
    ["hashtags","Hashtags",function(){ return /#[\p{L}\p{N}_]+/gu; }],
    ["mentions","Mentions",function(){ return /@[A-Za-z0-9_.]+/g; }],
    ["numbers","Numbers",function(){ return /-?[$£€]?\d[\d,]*(?:\.\d+)?%?/g; }],
    ["phones","Phone numbers",null]
  ];
  var typeMap={}; TYPES.forEach(function(t){ typeMap[t[0]]=t; });
  var startType=(preset && preset.type && typeMap[preset.type])? preset.type : "urls";
  textTool(root,{title:"Extract from text", sample:SAMPLE_CONTACT, outputLabel:"Extracted — one per line",
    controls:function(c,ctx,refresh){
      ctrlSelect(c,"What to extract",TYPES.map(function(t){ return [t[0],t[1]]; }),"type",ctx,refresh,startType);
      ctrlCheck(c,"Remove duplicates","dedupe",ctx,refresh,true);
      ctrlCheck(c,"Sort A–Z","sort",ctx,refresh,true);
    },
    transform:function(txt,ctx){
      var kind=ctx.options.type||"urls";
      var matches;
      if(kind==="phones"){
        matches=(txt.match(/\+?\(?\d[\d\s().-]{6,}\d/g)||[]).filter(function(x){ return (x.replace(/\D/g,"").length>=7); }).map(function(x){ return x.trim(); });
      } else {
        var re=typeMap[kind][2]();
        matches=(txt.match(re)||[]).map(function(x){ return x.trim(); }).filter(Boolean);
      }
      var total=matches.length;
      if(ctx.options.dedupe){ var seen={}; matches=matches.filter(function(x){ var k=x.toLowerCase(); if(seen[k]) return false; seen[k]=1; return true; }); }
      if(ctx.options.sort) matches.sort(function(a,b){ return a.toLowerCase().localeCompare(b.toLowerCase()); });
      return {text:matches.join("\n"), stats:kvStats([[total,"Found"],[matches.length,"After dedupe / sort"]]), msg:matches.length? total+" found · "+matches.length+" shown." : "Nothing found in that text.", msgKind:matches.length?"ok":"info"};
    }});
};

BUILDERS["character-counter"]=function(root){ textTool(root,{title:"Character counter", sample:SAMPLE_TEXT, transform:function(txt){ var s=textStats(txt); var summary="Characters: "+s.chars+"\nCharacters (no spaces): "+s.charsNoSpace+"\nBytes (UTF-8): "+s.bytes+"\nWords: "+s.wordCount+"\nLines: "+s.lineCount+"\n\nPlatform headroom:\nX / Twitter post: "+(280-s.chars>=0? (280-s.chars)+" left":""+(s.chars-280)+" over")+" (280)\nInstagram caption: "+(2200-s.chars)+" left (2,200)\nLinkedIn post: "+(3000-s.chars)+" left (3,000)\nMeta description: "+(160-s.chars>=0? (160-s.chars)+" left":(s.chars-160)+" over — aim for ≤160")+" (160)"; return {text:summary, stats:kvStats([[s.chars,"Characters"],[s.charsNoSpace,"No spaces"],[s.bytes,"Bytes UTF-8"],[s.wordCount,"Words"]])}; }}); };

BUILDERS["reading-time"]=function(root){ textTool(root,{title:"Reading time", sample:SAMPLE_TEXT, transform:function(txt){ var s=textStats(txt); function fmt(wpm){ var mins=s.wordCount/wpm; if(mins<1) return Math.max(1,Math.round(mins*60))+" sec"; return (Math.round(mins*10)/10)+" min"; } var out="Words: "+s.wordCount+"\n\nReading (silent):\n  Slow (150 wpm): "+fmt(150)+"\n  Average (200 wpm): "+fmt(200)+"\n  Fast (300 wpm): "+fmt(300)+"\n\nSpeaking aloud:\n  Slow (110 wpm): "+fmt(110)+"\n  Conversational (150 wpm): "+fmt(150)+"\n  Fast (180 wpm): "+fmt(180); return {text:out, stats:kvStats([[fmt(200),"Reading · avg"],[fmt(150),"Speaking · avg"],[s.wordCount,"Words"]])}; }}); };

BUILDERS["sentence-counter"]=function(root){ textTool(root,{title:"Sentence counter", sample:SAMPLE_TEXT, transform:function(txt){ var s=textStats(txt); var lens=s.sentences.map(function(x){ return x.trim().split(/\s+/).filter(Boolean).length; }); var avg=lens.length? (lens.reduce(function(a,b){return a+b;},0)/lens.length):0; var out=s.sentences.map(function(x,i){ return (i+1)+". ("+lens[i]+" words) "+x.trim(); }).join("\n"); return {text:out||"No sentences found — end sentences with . ! or ?", stats:kvStats([[s.sentenceCount,"Sentences"],[(Math.round(avg*10)/10),"Avg words / sentence"],[lens.length?Math.max.apply(null,lens):0,"Longest (words)"],[lens.length?Math.min.apply(null,lens):0,"Shortest (words)"]])}; }}); };

BUILDERS["paragraph-counter"]=function(root){ textTool(root,{title:"Paragraph counter", sample:SAMPLE_TEXT+"\n\nA second paragraph lives here. It has two sentences.\n\nAnd a third one.", transform:function(txt){ var s=textStats(txt); var out=s.paras.map(function(p,i){ var w=p.trim().split(/\s+/).filter(Boolean).length; var sen=(p.match(/[^.!?]+[.!?]+/g)||[]).length||1; return "Paragraph "+(i+1)+": "+w+" words · "+sen+" sentence"+(sen===1?"":"s")+"\n"+p.trim(); }).join("\n\n"); return {text:out||"No paragraphs yet.", stats:kvStats([[s.paraCount,"Paragraphs"],[s.wordCount,"Words"],[s.paraCount?Math.round(s.wordCount/s.paraCount):0,"Avg words / paragraph"]])}; }}); };

BUILDERS["line-counter"]=function(root){ textTool(root,{title:"Line counter", sample:SAMPLE_LINES, transform:function(txt){ var s=textStats(txt); var nonEmpty=s.lines.filter(function(l){return l.trim();}); var longest=s.lines.reduce(function(a,l){return l.length>a.length?l:a;},""); var avg=s.lineCount? Math.round(s.lines.reduce(function(a,l){return a+l.length;},0)/s.lineCount):0; return {text:"Longest line ("+longest.length+" chars):\n"+longest+"\n\nAll lines: "+s.lineCount+" · Non-empty: "+nonEmpty.length+" · Empty: "+(s.lineCount-nonEmpty.length), stats:kvStats([[s.lineCount,"Lines"],[nonEmpty.length,"Non-empty"],[longest.length,"Longest line"],[avg,"Avg length"]])}; }}); };

BUILDERS["text-analyzer"]=function(root){ textTool(root,{title:"Text analyzer", sample:SAMPLE_TEXT, transform:function(txt){ var s=textStats(txt); var syll=s.words.reduce(function(a,w){return a+countSyllables(w);},0); var flesch=s.sentenceCount&&s.wordCount? 206.835-1.015*(s.wordCount/s.sentenceCount)-84.6*(syll/ s.wordCount):0; flesch=Math.max(0,Math.min(100,Math.round(flesch))); var grade=flesch>=90?"Very easy — age 11":flesch>=70?"Easy — age 12–13":flesch>=60?"Standard — age 14–15":flesch>=50?"Fairly difficult — age 16–18":flesch>=30?"Difficult — university":"Very difficult — graduate"; var avgLen=s.wordCount? (s.words.join("").length/s.wordCount):0; var longest=s.words.slice().sort(function(a,b){return b.length-a.length;}).slice(0,5); var out="Flesch reading ease: "+flesch+" / 100 — "+grade+"\nAverage word length: "+(Math.round(avgLen*10)/10)+" characters\nAverage sentence length: "+(s.sentenceCount?Math.round(s.wordCount/s.sentenceCount):0)+" words\nSyllables: "+syll+"\n\nLongest words:\n"+longest.map(function(w){return "• "+w+" ("+w.length+")";}).join("\n"); return {text:out, stats:kvStats([[s.wordCount,"Words"],[s.sentenceCount,"Sentences"],[s.paraCount,"Paragraphs"],[flesch,"Flesch score"]])}; }}); };

BUILDERS["text-cleaner"]=function(root){ textTool(root,{title:"Text cleaner", sample:"  This   text  has   extra spaces.  \n\n\nAnd blank lines.\nDuplicate line\nDuplicate line\n", controls:function(c,ctx,r){ ctrlCheck(c,"Collapse extra spaces","spaces",ctx,r,true); ctrlCheck(c,"Trim each line","trim",ctx,r,true); ctrlCheck(c,"Remove blank lines","blank",ctx,r,true); ctrlCheck(c,"Remove duplicate lines","dup",ctx,r,false); ctrlCheck(c,"Fix spaces before punctuation","punct",ctx,r,true); }, transform:function(txt,ctx){ var lines=txt.split("\n"); if(ctx.options.trim) lines=lines.map(function(l){return l.trim();}); if(ctx.options.spaces) lines=lines.map(function(l){return l.replace(/[ \t]+/g," ");}); if(ctx.options.punct) lines=lines.map(function(l){return l.replace(/\s+([,.!?;:])/g,"$1");}); var out=lines.join("\n"); if(ctx.options.blank) out=out.split("\n").filter(function(l){return l.trim()!=="";}).join("\n"); if(ctx.options.dup){ var seen={}; out=out.split("\n").filter(function(l){ if(seen[l]) return false; seen[l]=1; return true; }).join("\n"); } return out.trim(); }}); };

BUILDERS["strip-html-tags"]=function(root){ textTool(root,{title:"Strip HTML tags", sample:"<h1>Hello</h1><p>Some <strong>bold</strong> text &amp; a <a href='https://example.com'>link</a>.</p><p>Second paragraph.</p>", transform:function(txt){ var s=txt.replace(/<br\s*\/?>/gi,"\n").replace(/<\/p>/gi,"\n\n").replace(/<\/h[1-6]>/gi,"\n\n").replace(/<\/li>/gi,"\n"); s=s.replace(/<[^>]+>/g,""); var ta=document.createElement("textarea"); ta.innerHTML=s; return ta.value.replace(/\n{3,}/g,"\n\n").trim(); }}); };

BUILDERS["smart-quotes"]=function(root){ textTool(root,{title:"Smart quotes", sample:"\"Hello,\" she said. 'It's a test -- really...' -- and it worked.", transform:function(txt){ var s=txt; s=s.replace(/\.\.\./g,"…"); s=s.replace(/--/g,"—"); s=s.replace(/"([^"]*)"/g,"“$1”"); s=s.replace(/'([^']*)'/g,"‘$1’"); s=s.replace(/(\w)'(\w)/g,"$1’$2"); s=s.replace(/(^|\s)"/g,"$1“").replace(/"/g,"”"); s=s.replace(/(^|\s)'/g,"$1‘").replace(/'/g,"’"); return s; }}); };

BUILDERS["duplicate-word-finder"]=function(root){ textTool(root,{title:"Duplicate words", sample:"the cat and the dog went to the park and the cat ran and ran", transform:function(txt){ var words=(txt.toLowerCase().match(/[a-z0-9']+/g)||[]); var freq={}; words.forEach(function(w){freq[w]=(freq[w]||0)+1;}); var dups=Object.keys(freq).filter(function(w){return freq[w]>1;}).sort(function(a,b){return freq[b]-freq[a];}); var doubled=[]; var re=/\b(\w+)\s+\1\b/gi, m; while((m=re.exec(txt))!==null) doubled.push(m[0]); var out="Repeated words (more than once):\n"+(dups.length? dups.map(function(w){return w+" — "+freq[w]+"×";}).join("\n"):"None found.")+"\n\nDoubled words side-by-side (like 'the the'):\n"+(doubled.length? doubled.join("\n"):"None found."); return {text:out, stats:kvStats([[dups.length,"Words repeated"],[doubled.length,"Doubled pairs"],[words.length,"Total words"]])}; }}); };

BUILDERS["repeated-phrase-finder"]=function(root){ textTool(root,{title:"Repeated phrases", sample:"the quick brown fox jumps. The quick brown fox runs. A quick brown fox sleeps.", controls:function(c,ctx,r){ ctrlSelect(c,"Phrase length",[["2","2 words"],["3","3 words"],["4","4 words"]],"n",ctx,r,"3"); }, transform:function(txt,ctx){ var n=parseInt(ctx.options.n||"3",10); var words=(txt.toLowerCase().match(/[a-z0-9']+/g)||[]); var freq={}; for(var i=0;i+n<=words.length;i++){ var ph=words.slice(i,i+n).join(" "); freq[ph]=(freq[ph]||0)+1; } var reps=Object.keys(freq).filter(function(k){return freq[k]>1;}).sort(function(a,b){return freq[b]-freq[a];}); return {text: reps.length? reps.map(function(k){return '"'+k+'" — '+freq[k]+"×";}).join("\n"):"No repeated "+n+"-word phrases found.", stats:kvStats([[reps.length,"Repeated phrases"]])}; }}); };

/* Repetition finder — words (n = 1) and phrases (n = 2–4) in one tool */
BUILDERS["repetition-finder"]=function(root, preset){
  var pn=preset && preset.n!=null? parseInt(preset.n,10) : NaN;
  var startN=(pn>=1 && pn<=4)? String(pn) : "1";
  textTool(root,{title:"Repetition finder", sample:"the cat and the dog went to the park and the cat ran and ran. The quick brown fox jumps. The quick brown fox runs. A quick brown fox sleeps.", controls:function(c,ctx,r){ ctrlSelect(c,"Repeat unit",[["1","Single words (n = 1)"],["2","2-word phrases"],["3","3-word phrases"],["4","4-word phrases"]],"n",ctx,r,startN); }, transform:function(txt,ctx){
    var n=parseInt(ctx.options.n||"1",10);
    var words=(txt.toLowerCase().match(/[a-z0-9']+/g)||[]);
    if(n===1){
      var freq={}; words.forEach(function(w){ freq[w]=(freq[w]||0)+1; });
      var dups=Object.keys(freq).filter(function(w){ return freq[w]>1; }).sort(function(a,b){ return freq[b]-freq[a]; });
      var doubled=[]; var re=/\b(\w+)\s+\1\b/gi, m; while((m=re.exec(txt))!==null) doubled.push(m[0]);
      var out="Repeated words (more than once):\n"+(dups.length? dups.map(function(w){ return w+" — "+freq[w]+"×"; }).join("\n"):"None found.")+"\n\nDoubled words side-by-side (like 'the the'):\n"+(doubled.length? doubled.join("\n"):"None found.");
      return {text:out, stats:kvStats([[dups.length,"Words repeated"],[doubled.length,"Doubled pairs"],[words.length,"Total words"]])};
    }
    var freq2={}; for(var i=0;i+n<=words.length;i++){ var ph=words.slice(i,i+n).join(" "); freq2[ph]=(freq2[ph]||0)+1; }
    var reps=Object.keys(freq2).filter(function(k){ return freq2[k]>1; }).sort(function(a,b){ return freq2[b]-freq2[a]; });
    return {text: reps.length? reps.map(function(k){ return '"'+k+'" — '+freq2[k]+"×"; }).join("\n"):"No repeated "+n+"-word phrases found.", stats:kvStats([[reps.length,"Repeated phrases"]])};
  }});
};

BUILDERS["markdown-editor"]=function(root){ textTool(root,{title:"Markdown editor", sample:SAMPLE_MD, preview:true, outputLabel:"HTML output", transform:function(txt){ return {text:mdToHtml(txt), html:mdToHtml(txt)}; }}); };

BUILDERS["markdown-preview"]=function(root){ textTool(root,{title:"Markdown preview", sample:SAMPLE_MD, preview:true, outputLabel:"HTML output", transform:function(txt){ return {text:mdToHtml(txt), html:mdToHtml(txt)}; }}); };

BUILDERS["markdown-to-html"]=function(root){ textTool(root,{title:"Markdown to HTML", sample:SAMPLE_MD, preview:true, outputLabel:"HTML", transform:function(txt){ return {text:mdToHtml(txt), html:mdToHtml(txt)}; }}); };

BUILDERS["html-to-markdown"]=function(root){ textTool(root,{title:"HTML to Markdown", sample:"<h1>My Document</h1><p>Welcome to <strong>Toolnest</strong>. A <a href=\"https://example.com\">link</a>.</p><ul><li>Coffee</li><li>Oat milk</li></ul>", transform:function(txt){ return htmlToMd(txt); }}); };

BUILDERS["markdown-toc"]=function(root){ textTool(root,{title:"Table of contents from headings", sample:SAMPLE_MD+"\n\n### Deep heading\n\n## Another section", transform:function(txt){ var lines=txt.split("\n"), toc=[]; lines.forEach(function(l){ var m=l.match(/^(#{1,6})\s+(.*)$/); if(m){ var lvl=m[1].length, title=m[2].trim(); toc.push("  ".repeat(lvl-1)+"- ["+title+"](#"+slugify(title)+")"); } }); return toc.length? toc.join("\n"):"No headings found — add lines starting with #."; }}); };

BUILDERS["markdown-link-extractor"]=function(root){ textTool(root,{title:"Markdown links", sample:SAMPLE_MD, transform:function(txt){ var out=[], re=/\[([^\]]*)\]\(([^)\s]+)(?:\s+\"([^\"]*)\")?\)/g, m, i=1; while((m=re.exec(txt))!==null){ out.push((i++)+". "+(m[1]||"(no text)")+" → "+m[2]+(m[3]?" — \""+m[3]+"\"":"")); } var imgs=txt.match(/!\[[^\]]*\]\([^)]+\)/g)||[]; return {text: out.length? out.join("\n"):"No markdown links found.", stats:kvStats([[out.length,"Links"],[imgs.length,"Images"]])}; }}); };

BUILDERS["markdown-formatter"]=function(root){ textTool(root,{title:"Format markdown", sample:"#Title\n\n\nSome   text.\n* item one\n* item two\n##Section", transform:function(txt){ var s=txt.replace(/[ \t]+$/gm,""); s=s.replace(/^(#{1,6})([^\s#])/gm,"$1 $2"); s=s.replace(/^\*\s+/gm,"- "); s=s.replace(/\n{3,}/g,"\n\n"); var lines=s.split("\n"), out=[]; lines.forEach(function(l,i){ if(/^#{1,6}\s/.test(l)){ if(out.length && out[out.length-1]!=="") out.push(""); out.push(l); out.push(""); } else out.push(l); }); return out.join("\n").replace(/\n{3,}/g,"\n\n").trim()+"\n"; }}); };

BUILDERS["text-diff"]=function(root){ makeDiff(root,false); };

BUILDERS["markdown-diff"]=function(root){ makeDiff(root,true); };


/* Lorem ipsum */
BUILDERS["lorem-ipsum"]=function(root){
  var p=panel("Generate placeholder text");
  var count=numInput(3); var typeSel=select([["paragraphs","Paragraphs"],["sentences","Sentences"],["words","Words"]],"paragraphs"); var startCb=el("input"); startCb.type="checkbox"; startCb.checked=true; var sl=el("label","ck"); sl.appendChild(startCb); sl.appendChild(document.createTextNode(" Start with “Lorem ipsum dolor sit amet…”"));
  p.appendChild(field("How many",count)); p.appendChild(field("Unit",typeSel)); p.appendChild(sl);
  var out=outBox(); p.appendChild(out);
  var sentences=["Lorem ipsum dolor sit amet, consectetur adipiscing elit","Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua","Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris","Duis aute irure dolor in reprehenderit in voluptate velit esse cillum","Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia","Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit","Neque porro quisquam est, qui dolorem ipsum quia dolor sit amet","Quis autem vel eum iure reprehenderit qui in ea voluptate velit esse"];
  function gen(){ var n=Math.max(1,Math.min(100,parseInt(count.value,10)||3)); var result=""; if(typeSel.value==="words"){ var words=[]; var all=sentences.join(" ").replace(/[.,]/g,"").split(/\s+/); for(var i=0;i<n;i++) words.push(all[i%all.length]); result=words.join(" "); if(startCb.checked) result="Lorem ipsum "+result.split(/\s+/).slice(2).join(" "); result=result.charAt(0).toUpperCase()+result.slice(1)+"."; } else if(typeSel.value==="sentences"){ var arr=[]; for(var j=0;j<n;j++) arr.push(sentences[j%sentences.length]+"."); if(!startCb.checked) arr[0]=sentences[(j+2)%sentences.length]+"."; result=arr.join(" "); } else { var paras=[]; for(var k=0;k<n;k++){ var ps=[]; var c=4+(k%3); for(var t=0;t<c;t++) ps.push(sentences[(k*3+t)%sentences.length]+"."); paras.push(ps.join(" ")); } result=paras.join("\n\n"); } out.textContent=result; }
  var row=btnRow(); row.appendChild(btn("Generate",true,gen)); row.appendChild(btn("Copy",false,function(){ if(out.textContent) copyText(out.textContent); })); row.appendChild(btn("Download .txt",false,function(){ if(out.textContent) downloadText(out.textContent,"lorem-ipsum.txt"); })); p.appendChild(row); root.appendChild(p); gen();
};

BUILDERS["bold-text-generator"]=function(root){ textTool(root,{title:"Bold Unicode text", sample:"Hello from Toolnest", transform:function(t){return toBold(t);}}); };

BUILDERS["italic-text-generator"]=function(root){ textTool(root,{title:"Italic Unicode text", sample:"Hello from Toolnest", transform:function(t){return toItalic(t);}}); };

BUILDERS["cursive-text-generator"]=function(root){ textTool(root,{title:"Cursive Unicode text", sample:"Hello from Toolnest", transform:function(t){return toScript(t);}}); };

BUILDERS["strikethrough-text"]=function(root){ textTool(root,{title:"Strikethrough text", sample:"Hello from Toolnest", transform:function(t){return toStrike(t);}}); };

BUILDERS["upside-down-text"]=function(root){ textTool(root,{title:"Upside down text", sample:"Hello from Toolnest", transform:function(t){return toUpside(t);}}); };

BUILDERS["small-caps-text"]=function(root){ textTool(root,{title:"Small caps text", sample:"Hello from Toolnest", transform:function(t){return toSmallCaps(t);}}); };

BUILDERS["bubble-text"]=function(root){ textTool(root,{title:"Bubble text", sample:"Hello 123", transform:function(t){return toBubble(t);}}); };

var FANCY_STYLES=[
  ["bold","Bold",function(t){ return toBold(t); }],
  ["italic","Italic",function(t){ return toItalic(t); }],
  ["bold-italic","Bold italic",function(t){ return mapRange(t,0x1D468,0x1D482,null); }],
  ["script","Script",function(t){ return toScript(t); }],
  ["bubble","Bubble",function(t){ return toBubble(t); }],
  ["smallcaps","Small caps",function(t){ return toSmallCaps(t); }],
  ["strike","Strike",function(t){ return toStrike(t); }],
  ["upside-down","Upside down",function(t){ return toUpside(t); }],
  ["monospace","Monospace",function(t){ return mapRange(t,0x1D670,0x1D68A,0x1D7F6); }],
  ["double-struck","Double-struck",function(t){ return mapRange(t,0x1D538,0x1D552,0x1D7D8); }]
];

BUILDERS["fancy-text-generator"]=function(root, preset){
  var api=textTool(root,{title:"Fancy text — all styles", sample:"Hello from Toolnest", transform:function(t){ return "Bold:        "+toBold(t)+"\nItalic:      "+toItalic(t)+"\nBold italic: "+mapRange(t,0x1D468,0x1D482,null)+"\nScript:      "+toScript(t)+"\nBubble:      "+toBubble(t)+"\nSmall caps:  "+toSmallCaps(t)+"\nStrike:      "+toStrike(t)+"\nUpside down: "+toUpside(t)+"\nMonospace:   "+mapRange(t,0x1D670,0x1D68A,0x1D7F6)+"\nDouble-struck: "+mapRange(t,0x1D538,0x1D552,0x1D7D8); }});
  var wrap=el("div");
  wrap.appendChild(el("h3","","Copy one style"));
  var row=btnRow(); wrap.appendChild(row);
  var btns={};
  FANCY_STYLES.forEach(function(st){
    var key=st[0], label=st[1], fn=st[2];
    var b=btn("Copy "+label, false, function(){ var v=fn(api.input.value); if(v) copyText(v); else toast("Nothing to copy yet"); });
    btns[key]=b; row.appendChild(b);
  });
  api.out.parentNode.insertBefore(wrap, api.out.nextSibling);
  if(preset && preset.style && btns[preset.style]){
    btns[preset.style].classList.add("primary");
    var target=btns[preset.style];
    setTimeout(function(){ target.scrollIntoView({block:"nearest"}); }, 30);
  }
};

BUILDERS["fancy-to-plain-text"]=function(root){ textTool(root,{title:"Fancy to plain", sample:"𝗛𝗲𝗹𝗹𝗼 Ⓑⓤⓑⓑⓛⓔ ꜱᴍᴀʟʟ", transform:function(t){ var s=t.normalize("NFKD").replace(/[\u0336]/g,""); var rev={}; Object.keys(SMALLCAPS_MAP).forEach(function(k){ rev[SMALLCAPS_MAP[k]]=k.toUpperCase(); }); var bCaps="ABCDEFGHIJKLMNOPQRSTUVWXYZ", bLows="abcdefghijklmnopqrstuvwxyz", bDigs="0123456789", bChars=BUBBLE.split(""); var bubbleRev={}; bChars.forEach(function(ch,i){ if(i<26) bubbleRev[ch]=bCaps[i]; else if(i<52) bubbleRev[ch]=bLows[i-26]; else if(i<62) bubbleRev[ch]=bDigs[i-52]; }); s=s.split("").map(function(ch){ if(rev[ch]) return rev[ch]; if(bubbleRev[ch]) return bubbleRev[ch]; return ch; }).join(""); s=s.replace(/[^\x00-\x7F]/g,function(ch){ var n=ch.normalize("NFKD").replace(/[\u0300-\u036f]/g,""); return n!==ch? n: ch; }); return s; }}); };


/* Redactor + crypto */
BUILDERS["text-redactor"]=function(root){ textTool(root,{title:"Redact sensitive info", sample:SAMPLE_CONTACT+" Card: 4242 4242 4242 4242", controls:function(c,ctx,r){ ctrlSelect(c,"Replace matches with",[["block","█████"],["tag","[REDACTED]"],["stars","*****"]],"style",ctx,r,"block"); }, transform:function(txt,ctx){ var rep=ctx.options.style==="tag"?"[REDACTED]":ctx.options.style==="stars"?"*****":"█████"; var counts={email:0,card:0,phone:0,url:0}; var s=txt; s=s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,function(){counts.email++;return rep;}); s=s.replace(/\b(?:\d[ -]?){13,16}\d\b/g,function(){counts.card++;return rep;}); s=s.replace(/\b(?:https?:\/\/|www\.)[^\s]+/gi,function(){counts.url++;return rep;}); s=s.replace(/\+?\(?\d[\d\s().-]{6,}\d/g,function(m){ if(m.replace(/\D/g,"").length>=7){counts.phone++;return rep;} return m; }); return {text:s, stats:kvStats([[counts.email,"Emails"],[counts.phone,"Phones"],[counts.card,"Cards"],[counts.url,"URLs"]]), msg:"Redaction is pattern-based — always re-read before sharing." , msgKind:"info"}; }}); };

BUILDERS["encrypt-text"]=function(root){ textTool(root,{title:"Encrypt text with a password", sample:"This is a secret message.", controls:function(c,ctx,r){ c.appendChild(el("div","hint","Simple obfuscation (XOR + Base64), not real encryption — do not use it for anything sensitive. For real protection use Encrypt File (AES-256).")); ctrlText(c,"Password (remember it — you need it to decrypt)","pwd",ctx,r,""); }, transform:function(txt,ctx){ if(!ctx.options.pwd) return {text:"", msg:"Enter a password above first.", msgKind:"info"}; if(!txt) return ""; return bytesToB64(xorBytes(txt,ctx.options.pwd)); }}); };

BUILDERS["decrypt-text"]=function(root){ textTool(root,{title:"Decrypt Toolnest-encrypted text", sample:"", placeholder:"Paste the Base64 ciphertext from Encrypt Text…", controls:function(c,ctx,r){ c.appendChild(el("div","hint","Simple obfuscation (XOR + Base64), not real encryption — do not use it for anything sensitive. For real protection use Encrypt File (AES-256).")); ctrlText(c,"Password used to encrypt","pwd",ctx,r,""); }, transform:function(txt,ctx){ if(!ctx.options.pwd) return {text:"", msg:"Enter the password above first.", msgKind:"info"}; if(!txt.trim()) return ""; try{ var bytes=b64ToBytes(txt); var key=new TextEncoder().encode(ctx.options.pwd); var out=new Uint8Array(bytes.length); for(var i=0;i<bytes.length;i++) out[i]=bytes[i]^key[i%key.length]^(i%251); return new TextDecoder().decode(out); }catch(e){ return {text:"", msg:"Could not decrypt — check the password and that the full ciphertext was pasted.", msgKind:"err"}; } }}); };
