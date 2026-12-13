/* PanKit — Social tools — 16 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";

BUILDERS["social-image-maker"]=function(root, preset){
  var SIZES={"instagram-post":"1080x1080","instagram-story":"1080x1920","x-post":"1600x900","x-header":"1500x500","linkedin-post":"1200x627","linkedin-banner":"1584x396","youtube-thumbnail":"1280x720","youtube-banner":"2560x1440"};
  var initial=(preset&&typeof preset.size==="string"&&SIZES[preset.size])? SIZES[preset.size] : "1080x1080";
  var NOTES={
    "1080x1080":"Square 1:1 — works everywhere; Instagram crops portrait feed posts to 4:5, so keep key text centred.",
    "1080x1350":"Portrait 4:5 — the tallest Instagram feed format; fills more of the screen than square.",
    "1200x627":"Landscape 1.91:1 — the standard link-preview ratio for LinkedIn and X.",
    "1280x720":"Thumbnails are read at tiny sizes: short headlines (3–5 words) in the headline field work best.",
    "1080x1920":"Keep headlines away from the very top (profile row) and bottom (reply box) — the centred and bottom layouts here respect that.",
    "1600x900":"X post image — 16:9; X crops tall images in the timeline, so landscape is the safe choice.",
    "1500x500":"Your profile picture overlaps the bottom-left — keep key text to the right or centre.",
    "1584x396":"Your profile photo overlaps the left side on desktop — keep headlines centred or right-aligned in your source image.",
    "2560x1440":"Only the centre 1235×338 ‘TV safe area’ shows everywhere — this canvas centres your text there by design when you pick the centred layout."
  };
  var sizeSel=panel("Canvas size"); var sel=select([["1080x1080","Square — 1080×1080 (Instagram / general)"],["1080x1350","Portrait — 1080×1350"],["1200x627","Landscape — 1200×627 (LinkedIn / X)"],["1280x720","Video landscape — 1280×720 (YouTube)"],["1080x1920","Story — 1080×1920"],["1600x900","X post — 1600×900"],["1500x500","X header — 1500×500"],["1584x396","LinkedIn banner — 1584×396"],["2560x1440","YouTube banner — 2560×1440"]],initial); sizeSel.appendChild(field("Size",sel)); var note=el("div","hint"); sizeSel.appendChild(note); root.appendChild(sizeSel);
  var host=el("div"); root.appendChild(host);
  function build(){ host.innerHTML=""; var wh=sel.value.split("x"); note.textContent=NOTES[sel.value]||""; p8SocialCanvas(host, parseInt(wh[0],10), parseInt(wh[1],10), "Choose a background photo (optional)", "social-image-"+sel.value+".png"); }
  sel.addEventListener("change",build); build();
};

BUILDERS["instagram-post-image"]=function(root){ p8SocialCanvas(root,1080,1080,"Choose a photo for your Instagram post","instagram-post-1080.png"); var n=el("div","hint","Square 1080×1080. For portrait posts (1080×1350, more screen space) use the Social Image Maker."); root.appendChild(n); };

BUILDERS["instagram-story-image"]=function(root){ p8SocialCanvas(root,1080,1920,"Choose a photo for your story","instagram-story-1080x1920.png"); var n=el("div","hint","Keep headlines away from the very top (profile row) and bottom (reply box) — the centred and bottom layouts here respect that."); root.appendChild(n); };

BUILDERS["x-post-image"]=function(root){ p8SocialCanvas(root,1600,900,"Choose a photo for your X post","x-post-1600x900.png"); };

BUILDERS["x-header-image"]=function(root){ p8SocialCanvas(root,1500,500,"Choose a photo for your X header","x-header-1500x500.png"); var n=el("div","hint","Your profile picture overlaps the bottom-left — keep key text to the right or centre."); root.appendChild(n); };

BUILDERS["linkedin-post-image"]=function(root){ p8SocialCanvas(root,1200,627,"Choose a photo for your LinkedIn post","linkedin-post-1200x627.png"); };

BUILDERS["linkedin-banner-image"]=function(root){ p8SocialCanvas(root,1584,396,"Choose a photo for your LinkedIn banner","linkedin-banner-1584x396.png"); var n=el("div","hint","Your profile photo overlaps the left side on desktop — keep headlines centred or right-aligned in your source image."); root.appendChild(n); };

BUILDERS["youtube-thumbnail-image"]=function(root){ p8SocialCanvas(root,1280,720,"Choose a photo for your thumbnail","youtube-thumbnail-1280x720.png"); var n=el("div","hint","Thumbnails are read at tiny sizes: short headlines (3–5 words) in the headline field work best."); root.appendChild(n); };

BUILDERS["youtube-banner-image"]=function(root){ p8SocialCanvas(root,2560,1440,"Choose a photo for your channel banner","youtube-banner-2560x1440.png"); var n=el("div","hint","Only the centre 1235×338 ‘TV safe area’ shows everywhere — this canvas centres your text there by design when you pick the centred layout."); root.appendChild(n); };

BUILDERS["social-image-resizer"]=function(root){
  var shell=imageToolShell(root,{label:"Choose an image to resize for social"});
  var p=panel("Export sizes"); var stats=el("div","kv"); p.appendChild(stats); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var sizes=[["Instagram post",1080,1080],["Instagram portrait",1080,1350],["Instagram story",1080,1920],["X post",1600,900],["LinkedIn post",1200,627],["YouTube thumbnail",1280,720],["Facebook post",1200,630]];
  var list=el("div","file-list"); p.appendChild(list);
  function renderList(){ list.innerHTML=""; sizes.forEach(function(s){ var row=el("div","fl","<span><b>"+esc(s[0])+"</b> · "+s[1]+"×"+s[2]+"</span>"); var b=document.createElement("button"); b.type="button"; b.textContent="Download"; b.style.cssText="color:var(--ink);font-weight:700"; b.addEventListener("click",function(){ var img=shell.state.img; if(!img){ msg(m,"err","Choose an image first."); return; } var cv=el("canvas"); cv.width=s[1]; cv.height=s[2]; var ctx=cv.getContext("2d"); ctx.fillStyle="#111"; ctx.fillRect(0,0,cv.width,cv.height); var scale=Math.max(cv.width/img.naturalWidth, cv.height/img.naturalHeight); var dw=img.naturalWidth*scale, dh=img.naturalHeight*scale; ctx.drawImage(img,(cv.width-dw)/2,(cv.height-dh)/2,dw,dh); cv.toBlob(function(bl){ download(bl, s[0].toLowerCase().replace(/\s+/g,"-")+"-"+s[1]+"x"+s[2]+".png"); }, "image/png"); }); row.appendChild(b); list.appendChild(row); }); if(shell.state.img){ stats.hidden=false; stats.innerHTML=kvStats([[shell.state.img.naturalWidth+" × "+shell.state.img.naturalHeight,"Original"],[sizes.length,"Export sizes"]]); } }
  var lastImg=null; var chk=setInterval(function(){ if(shell.state.img!==lastImg){ lastImg=shell.state.img; renderList(); } if(!document.body.contains(root)) clearInterval(chk); }, 700); renderList();
};

BUILDERS["profile-picture-maker"]=function(root, preset){
  var initialShape=(preset&&typeof preset.shape==="string"&&(preset.shape==="circle"||preset.shape==="ellipse"))? preset.shape : "circle";
  var shell=imageToolShell(root,{label:"Choose a portrait photo"});
  var p=panel("Profile picture"); var bg=p8ColorInput("#ffd84d"); var ring=p8ColorInput("#1b1712"); var ringW=range(0,40,10); var zoom=range(100,220,120);
  var shape=select([["circle","Circle"],["ellipse","Ellipse"]], initialShape);
  var cxR=range(0,100,50), cyR=range(0,100,50);
  p.appendChild(field("Shape",shape)); p.appendChild(field("Background (shows in corners)",bg)); p.appendChild(field("Ring colour",ring)); p.appendChild(field("Ring width (px at 800px export)",ringW)); p.appendChild(field("Zoom %",zoom));
  p.appendChild(field("Centre — horizontal % (where the face sits)",cxR)); p.appendChild(field("Centre — vertical %",cyR));
  var m=msgBox(); p.appendChild(m); var row=btnRow(); row.appendChild(btn("Download profile picture (800×800 PNG)",true,function(){ if(!shell.state.img){ msg(m,"err","Choose a photo first."); return; } render(); shell.canvas.toBlob(function(b){ download(b,"profile-picture.png"); }, "image/png"); })); p.appendChild(row); root.appendChild(p);
  function render(){ var img=shell.state.img; if(!img) return; var S=800; shell.canvas.width=S; shell.canvas.height=S; shell.canvas.style.display="block"; var ctx=shell.canvas.getContext("2d"); ctx.fillStyle=bg.value; ctx.fillRect(0,0,S,S); var cx=S*parseInt(cxR.value,10)/100, cy=S*parseInt(cyR.value,10)/100, rw=parseInt(ringW.value,10); ctx.save(); ctx.beginPath(); if(shape.value==="ellipse"){ ctx.ellipse(cx,cy,S/2-rw,S*0.36-rw,0,0,Math.PI*2); } else { ctx.arc(cx,cy,S/2-rw,0,Math.PI*2); } ctx.clip(); var z=parseInt(zoom.value,10)/100; var scale=Math.max(S/img.naturalWidth, S/img.naturalHeight)*z; var dw=img.naturalWidth*scale, dh=img.naturalHeight*scale; ctx.drawImage(img,cx-dw/2,cy-dh/2,dw,dh); ctx.restore(); if(rw>0){ ctx.beginPath(); if(shape.value==="ellipse"){ ctx.ellipse(cx,cy,S/2-rw/2,S*0.36-rw/2,0,0,Math.PI*2); } else { ctx.arc(cx,cy,S/2-rw/2,0,Math.PI*2); } ctx.lineWidth=rw; ctx.strokeStyle=ring.value; ctx.stroke(); } }
  [bg,ring,ringW,zoom,shape,cxR,cyR].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); });
  var chk=setInterval(function(){ if(shell.state.img) render(); if(!document.body.contains(root)) clearInterval(chk); }, 600);
};

BUILDERS["social-character-counter"]=function(root){
  var limits=[["X (Twitter) post",280],["X long post (Premium)",25000],["Instagram caption",2200],["Instagram bio",150],["LinkedIn post",3000],["LinkedIn headline",220],["TikTok caption",2200],["YouTube title",100],["YouTube description",5000],["Facebook post",63206],["Threads post",500],["Bluesky post",300]];
  textTool(root,{title:"Count against every platform", sample:"Your draft post goes here. Paste it and watch every platform limit update live — no single ‘character count’ tells the whole story.", transform:function(txt){ var n=txt.length; var words=txt.trim()? txt.trim().split(/\s+/).length:0; var lines=limits.map(function(L){ var left=L[1]-n; return (left>=0? "✓ ":"✗ ")+L[0]+": "+n+" / "+L[1]+(left>=0? " ("+left+" left)" : " ("+Math.abs(left)+" OVER)"); }).join("\n"); return {text:lines, stats:kvStats([[n,"Characters"],[words,"Words"],[limits.filter(function(L){ return n<=L[1]; }).length+" / "+limits.length,"Platforms it fits"]])}; }});
};

BUILDERS["caption-formatter"]=function(root, preset){
  var presetGap=(preset&&preset.mode==="linebreaks")? "1" : "keep";
  textTool(root,{title:"Format a caption", sample:"  First line of my caption.   \n\n\n\nSecond paragraph with   extra spaces.\n.\n.\n#travel #food", controls:function(c,ctx,r){ ctrlCheck(c,"Collapse 3+ blank lines to one blank line","collapse",ctx,r,true); ctrlCheck(c,"Trim trailing spaces on every line","trim",ctx,r,true); ctrlCheck(c,"Move hashtags to their own final paragraph","moveTags",ctx,r,false); ctrlSelect(c,"Paragraph gap — normalise spacing between paragraphs",[["keep","Keep as typed"],["1","One blank line"],["2","Two blank lines"]],"gap",ctx,r,presetGap); }, transform:function(txt,ctx){ var t=txt; var tags=[]; if(ctx.options.moveTags){ t=t.replace(/#[\p{L}\p{N}_]+/gu,function(m){ tags.push(m); return ""; }); } var lines=t.split("\n").map(function(l){ return ctx.options.trim? l.replace(/\s+$/,"").replace(/\s{2,}/g," ") : l; }); t=lines.join("\n"); if(ctx.options.collapse) t=t.replace(/\n{3,}/g,"\n\n"); t=t.trim(); if(tags.length) t+="\n\n"+tags.join(" "); if(ctx.options.gap==="1"||ctx.options.gap==="2"){ var paras=t.split(/\n\s*\n/).map(function(x){ return x.trim(); }).filter(Boolean); t=paras.join(ctx.options.gap==="2"? "\n\n\n" : "\n\n"); } return t; }});
};

BUILDERS["line-break-formatter"]=function(root){
  textTool(root,{title:"Paragraph breaks that survive posting", sample:"Paragraph one.\nStill paragraph one.\n\nParagraph two starts here.\n\n\nParagraph three after too many blanks.", controls:function(c,ctx,r){ ctrlSelect(c,"Blank lines between paragraphs",[["1","One blank line (standard)"],["2","Two blank lines (extra airy)"]],"gap",ctx,r,"1"); ctrlCheck(c,"Remove ‘.’-only spacer lines","dots",ctx,r,true); }, transform:function(txt,ctx){ var t=txt; if(ctx.options.dots) t=t.split("\n").filter(function(l){ return l.trim()!=="."; }).join("\n"); var paras=t.split(/\n\s*\n/).map(function(x){ return x.trim(); }).filter(Boolean); var gap=ctx.options.gap==="2"? "\n\n\n":"\n\n"; return paras.join(gap); }});
};

BUILDERS["hashtag-formatter"]=function(root){
  textTool(root,{title:"Clean up hashtags", sample:"#travel #Food #travel, #sunset! #TRAVEL #photo_of_the_day #café", controls:function(c,ctx,r){ ctrlCheck(c,"Remove duplicates","dedupe",ctx,r,true); ctrlCheck(c,"Sort A–Z","sort",ctx,r,false); ctrlCheck(c,"CamelCase each tag (accessibility)","camel",ctx,r,true); ctrlSelect(c,"Case",[["keep","Keep as typed"],["lower","all lowercase"],["title","Title Case words"]],"caseMode",ctx,r,"keep"); }, transform:function(txt,ctx){ var raw=txt.match(/#[^\s#,!.;:]+/g)||[]; var tags=raw.map(function(t){ return t.replace(/^#/,""); }); if(ctx.options.dedupe){ var seen={}; tags=tags.filter(function(t){ var k=t.toLowerCase(); if(seen[k]) return false; seen[k]=1; return true; }); } function fmt(t){ var words=t.split("_").filter(Boolean); if(ctx.options.camel||ctx.options.caseMode==="title") return words.map(function(w){ return w.charAt(0).toUpperCase()+w.slice(1); }).join(""); if(ctx.options.caseMode==="lower") return t.toLowerCase(); return t; } tags=tags.map(fmt); if(ctx.options.sort) tags.sort(function(a,b){ return a.toLowerCase().localeCompare(b.toLowerCase()); }); var out=tags.map(function(t){ return "#"+t; }).join(" "); return {text:out||"No hashtags found — paste text containing #tags.", stats:kvStats([[raw.length,"Found"],[tags.length,"After cleaning"]])}; }});
};

BUILDERS["thread-splitter"]=function(root){
  textTool(root,{title:"Split into a numbered thread", sample:"Long-form thinking deserves a thread. Paste a few paragraphs here and this tool will split them into posts that each fit the limit, breaking on sentence boundaries wherever it can, and numbering every post like 1/4 so readers can follow along.", controls:function(c,ctx,r){ ctrlSelect(c,"Character limit per post",[["280","280 — X standard"],["500","500 — Threads"],["300","300 — Bluesky"]],"limit",ctx,r,"280"); ctrlCheck(c,"Number posts (1/n)","number",ctx,r,true); }, transform:function(txt,ctx){ var limit=parseInt(ctx.options.limit,10); var reserve=ctx.options.number? 6:0; var budget=limit-reserve; var sents=txt.replace(/\s+/g," ").trim().match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g)||[txt]; var posts=[], cur=""; sents.forEach(function(s){ s=s.trim(); if(!s) return; if(s.length>budget){ if(cur){ posts.push(cur); cur=""; } while(s.length>budget){ var cut=s.lastIndexOf(" ",budget); if(cut<40) cut=budget; posts.push(s.slice(0,cut).trim()); s=s.slice(cut).trim(); } cur=s; return; } if((cur+" "+s).trim().length>budget){ posts.push(cur); cur=s; } else cur=(cur+" "+s).trim(); }); if(cur) posts.push(cur); var n=posts.length; var out=posts.map(function(pst,i){ return (ctx.options.number? (i+1)+"/"+n+" ":"")+pst; }).join("\n\n"); return {text:out, stats:kvStats([[n,"Posts"],[txt.length,"Source characters"],[limit,"Limit per post"]])}; }});
};
