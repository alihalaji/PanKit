/* PanKit — Files tools — 12 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


/* ---- ZIP Creator ---- */
BUILDERS["zip-create"]=function(root){
  var p=panel("Bundle files into a ZIP");
  var fi=fileInput("", true);
  p.appendChild(field("Choose files", fi));
  var list=el("div","file-list"); p.appendChild(list);
  var nameIn=textInput("Archive name", "pankit-files");
  p.appendChild(field("Archive name (.zip added for you)", nameIn));
  var m=msgBox(); p.appendChild(m);
  var files=[];
  function renderList(){
    list.innerHTML="";
    files.forEach(function(f,i){
      var row=el("div","fl","<span><b>"+esc(f.name)+"</b> · "+fmtBytes(f.size)+"</span>");
      var rm=el("button","","Remove"); rm.type="button"; rm.addEventListener("click", function(){ files.splice(i,1); renderList(); });
      row.appendChild(rm); list.appendChild(row);
    });
  }
  fi.addEventListener("change", function(){ Array.prototype.forEach.call(fi.files, function(f){ files.push(f); }); fi.value=""; renderList(); });
  window.__acceptDropped=function(f){ files.push(f); renderList(); toast("Added “"+f.name+"”"); };
  var row=btnRow();
  row.appendChild(btn("Create ZIP & download", true, async function(){
    if(!libGuard("JSZip","JSZip")) return;
    if(!files.length){ msg(m,"err","Add at least one file."); return; }
    try{
      msg(m,"info","Zipping "+files.length+" files…");
      var zip=new JSZip();
      files.forEach(function(f){ zip.file(f.name, f); });
      var blob=await zip.generateAsync({type:"blob", compression:"DEFLATE"});
      download(blob, (nameIn.value.trim()||"pankit-files")+".zip");
      msg(m,"ok","Created ZIP — "+files.length+" files, "+fmtBytes(blob.size)+".");
    }catch(e){ msg(m,"err","ZIP failed: "+e.message); }
  }));
  p.appendChild(row); root.appendChild(p);
};

/* ---------- the Files suite ---------- */
BUILDERS["encrypt-file"]=function(root, preset){
  var isPdf=!!(preset && preset.preset==="pdf");
  var showPerms=!!(preset && preset.permissions===true);
  var pwIn, pw2In, allowPrint, allowCopy, allowEdit;
  p7Files(root,{ title:"Encrypt a file with a password", single:true,
    hint:"AES-256-GCM with a key derived from your password (PBKDF2, 150,000 rounds). The result is a .enc file only PanKit's Decrypt File can open — lose the password and the file is gone for good.",
    fileLabel:"Choose the file to encrypt",
    controls:function(c, S, R){
      pwIn=el("input","ti"); pwIn.type="password"; pwIn.autocomplete="new-password";
      pw2In=el("input","ti"); pw2In.type="password"; pw2In.autocomplete="new-password";
      var g=el("div","grid2"), a=el("div"), b=el("div");
      a.appendChild(field("Password", pwIn)); b.appendChild(field("Repeat password", pw2In));
      g.appendChild(a); g.appendChild(b); c.appendChild(g);
      if(isPdf){
        c.appendChild(el("div","hint","PDF preset: the encrypted file records the PDF type (application/pdf), so Decrypt File restores it as a PDF."));
        if(R && R.fi) R.fi.accept="application/pdf,.pdf";
      }
      if(showPerms){
        var pw=el("div");
        pw.appendChild(el("div","hint","Permissions are recorded inside the encrypted file and shown by Decrypt File to whoever opens it with the password."));
        allowPrint=p7Check(pw, "Allow printing", true);
        allowCopy=p7Check(pw, "Allow copying text", false);
        allowEdit=p7Check(pw, "Allow editing / modifying", false);
        c.appendChild(pw);
      }
    },
    runLabel:"Encrypt & download .enc",
    run:async function(S,R){
      if(!pwIn.value || pwIn.value.length<6){ msg(R.m,"err","Use a password of at least 6 characters."); return; }
      if(pwIn.value!==pw2In.value){ msg(R.m,"err","The passwords don't match."); return; }
      var f=S.files[0], data=new Uint8Array(await f.arrayBuffer());
      var perms=showPerms? {print:allowPrint.checked, copy:allowCopy.checked, edit:allowEdit.checked} : null;
      var enc=await p7EncryptBytes(data, f.name, f.type||(isPdf? "application/pdf" : ""), pwIn.value, perms);
      download(new Blob([enc]), f.name+".enc");
      uiSetText(R.out, "Encrypted “"+f.name+"” ("+fmtBytes(f.size)+") → “"+f.name+".enc” ("+fmtBytes(enc.length)+").\nAlgorithm: AES-256-GCM · Key: PBKDF2-SHA256, 150,000 iterations, random salt & IV.\nOpen it with PanKit → Decrypt File."+(perms? "\nPermissions recorded: printing "+(perms.print?"allowed":"not allowed")+" · copying "+(perms.copy?"allowed":"not allowed")+" · editing "+(perms.edit?"allowed":"not allowed") : ""));
      msg(R.m,"ok","Encrypted and downloaded.");
    }});
};

BUILDERS["decrypt-file"]=function(root, preset){
  var changeMode=!!(preset && preset.mode==="change-password");
  var pwIn, modeSel, newPwWrap, newPwIn, newPw2In;
  p7Files(root,{ title:"Decrypt a PanKit .enc file",
    hint:"Enter the password used to encrypt it. AES-GCM checks the password as it decrypts — a wrong one fails cleanly instead of producing garbage.",
    fileLabel:"Choose the .enc file",
    controls:function(c){
      pwIn=el("input","ti"); pwIn.type="password"; pwIn.autocomplete="current-password";
      c.appendChild(field("Password", pwIn));
      modeSel=select([["decrypt","Decrypt & download the original"],["change-password","Change password — decrypt, then re-encrypt with a new password"]], changeMode? "change-password":"decrypt");
      c.appendChild(field("Mode", modeSel));
      newPwWrap=el("div");
      newPwIn=el("input","ti"); newPwIn.type="password"; newPwIn.autocomplete="new-password";
      newPw2In=el("input","ti"); newPw2In.type="password"; newPw2In.autocomplete="new-password";
      var g=el("div","grid2"), a=el("div"), b=el("div");
      a.appendChild(field("New password", newPwIn)); b.appendChild(field("Repeat new password", newPw2In));
      g.appendChild(a); g.appendChild(b); newPwWrap.appendChild(g);
      newPwWrap.style.display=changeMode? "" : "none";
      c.appendChild(newPwWrap);
      modeSel.addEventListener("change", function(){ newPwWrap.style.display=modeSel.value==="change-password"? "" : "none"; });
    },
    extra:[{label:"Change password & download .enc", fn:async function(S,R){
      if(!S.files.length){ msg(R.m,"err","Choose the .enc file first."); return; }
      if(!pwIn.value){ msg(R.m,"err","Enter the current password."); return; }
      if(!newPwIn.value || newPwIn.value.length<6){ msg(R.m,"err","Enter a new password of at least 6 characters."); return; }
      if(newPwIn.value!==newPw2In.value){ msg(R.m,"err","The new passwords don't match."); return; }
      var bytes=new Uint8Array(await S.files[0].arrayBuffer());
      var dec=await p7DecryptBytes(bytes, pwIn.value);
      var enc=await p7EncryptBytes(dec.data, dec.header.name, dec.header.type||"application/octet-stream", newPwIn.value, dec.header.perms||null);
      download(new Blob([enc]), (dec.header.name||"file")+".enc");
      uiSetText(R.out, "Password changed for “"+(dec.header.name||"file")+"” — the new .enc is downloaded.\nThe old password no longer opens it.");
      msg(R.m,"ok","Password changed — the new .enc is downloaded.");
    }}],
    runLabel:"Decrypt & download original",
    run:async function(S,R){
      if(!pwIn.value){ msg(R.m,"err","Enter the password."); return; }
      var bytes=new Uint8Array(await S.files[0].arrayBuffer());
      var dec=await p7DecryptBytes(bytes, pwIn.value);
      download(new Blob([dec.data], {type:dec.header.type||"application/octet-stream"}), dec.header.name||"decrypted-file");
      var lines=["Restored: "+(dec.header.name||"file")+" ("+fmtBytes(dec.data.length)+")", "Encrypted: "+(dec.header.created? new Date(dec.header.created).toLocaleString() : "—")];
      if(dec.header.perms) lines.push("Restrictions recorded by the sender: printing "+(dec.header.perms.print?"allowed":"not allowed")+" · copying "+(dec.header.perms.copy?"allowed":"not allowed")+" · editing "+(dec.header.perms.edit?"allowed":"not allowed"));
      R.out.textContent=lines.join("\n");
      msg(R.m,"ok","Decrypted — the original file is downloading.");
    }});
};

BUILDERS["file-inspector"]=function(root, preset){
  var multiMode=!!(preset && preset.mode==="multi");
  var modeSel;
  p7Files(root,{ title:"Inspect any file",
    hint:"The real type is read from the file's first bytes (its magic numbers), not its name — renamed files give themselves away here.",
    fileLabel:"Choose a file",
    controls:function(c, S, R){
      modeSel=select([["single","One file — full inspection (checksums & hex)"],["multi","Many files — type verdict per file"]], multiMode? "multi":"single");
      c.appendChild(field("Mode", modeSel));
      modeSel.addEventListener("change", function(){
        if(modeSel.value==="multi" && S.files.length) renderMulti(S,R);
        else { R.prev.innerHTML=""; }
      });
    },
    onChange:function(S,R){ if(modeSel.value==="multi") renderMulti(S,R); },
    runLabel:"Inspect",
    run:async function(S,R){
      if(modeSel.value==="multi"){ renderMulti(S,R); return; }
      R.prev.innerHTML="";
      var f=S.files[0], bytes=new Uint8Array(await f.arrayBuffer());
      var det=p7Detect(bytes, f.name), ext=p7ExtOf(f.name);
      R.stats.hidden=false;
      R.stats.innerHTML=kvStats([[f.name,"Name"],[fmtBytes(f.size),"Size"],[det? det.type : "Unknown","Detected type"],[f.type||"—","Browser-declared type"],[ext||"—","Extension"],[f.lastModified? new Date(f.lastModified).toLocaleString() : "—","Last modified"]]);
      var head=Array.prototype.map.call(bytes.subarray(0, 48), function(b){ var h=b.toString(16); return h.length<2? "0"+h : h; }).join(" ");
      R.out.textContent="First bytes (hex):\n"+head+"\n\nComputing checksums…";
      var sha=await vSha("SHA-256", bytes);
      R.out.textContent="First bytes (hex):\n"+head+"\n\nMD5:      "+vMd5(bytes)+"\nSHA-256:  "+sha+(det&&ext&&det.ext&&ext!==det.ext&&!(ext==="jpeg"&&det.ext==="jpg")&&!(ext==="tiff"&&det.ext==="tif")? "\n\nNote: the extension says “."+ext+"” but the bytes say “"+det.type+"”." : "");
      msg(R.m,"ok","Inspected “"+f.name+"”.");
    }});
  function renderMulti(S,R){
    R.prev.innerHTML="";
    R.stats.hidden=true; R.out.textContent="";
    if(!S.files.length) return;
    var wrap=el("div","tbl-wrap"), table=el("table","tbl");
    table.innerHTML="<thead><tr><th>File</th><th>Extension</th><th>Detected type</th><th>Verdict</th></tr></thead>";
    var tb=document.createElement("tbody");
    var pending=S.files.length;
    S.files.forEach(function(f){
      f.slice(0, 512).arrayBuffer().then(function(buf){
        var det=p7Detect(new Uint8Array(buf), f.name), ext=p7ExtOf(f.name);
        var match=det&&det.ext? (ext===det.ext || (ext==="jpeg"&&det.ext==="jpg") || (ext==="tiff"&&det.ext==="tif") || (ext==="htm"&&det.ext==="html")) : null;
        var tr=document.createElement("tr");
        tr.innerHTML="<td><b>"+esc(f.name)+"</b></td><td>"+(ext? "."+esc(ext):"—")+"</td><td>"+esc(det? det.type : "Unknown")+"</td><td>"+(det? (match? "✓ Matches" : det.ext? "⚠ Extension says otherwise" : "Detected (no standard extension)") : "Could not detect")+"</td>";
        tb.appendChild(tr);
        if(--pending===0) msg(R.m,"ok","Checked "+S.files.length+" file(s).");
      });
    });
    table.appendChild(tb); wrap.appendChild(table); R.prev.appendChild(wrap);
  }
};

BUILDERS["file-type-detector"]=function(root){
  p7Files(root,{ title:"Detect real file types", out:false,
    hint:"Detection uses magic bytes — the signature at the start of the file — across 25+ formats. A mismatch usually means the file was renamed, or saved in a different format than its name claims.",
    fileLabel:"Choose files to identify",
    onChange:function(S,R){ render(S,R); },
    runLabel:"Re-check",
    run:async function(S,R){ render(S,R); }});
  function render(S,R){
    R.prev.innerHTML="";
    if(!S.files.length) return;
    var wrap=el("div","tbl-wrap"), table=el("table","tbl");
    table.innerHTML="<thead><tr><th>File</th><th>Extension</th><th>Detected type</th><th>Verdict</th></tr></thead>";
    var tb=document.createElement("tbody");
    var pending=S.files.length;
    S.files.forEach(function(f){
      f.slice(0, 512).arrayBuffer().then(function(buf){
        var det=p7Detect(new Uint8Array(buf), f.name), ext=p7ExtOf(f.name);
        var match=det&&det.ext? (ext===det.ext || (ext==="jpeg"&&det.ext==="jpg") || (ext==="tiff"&&det.ext==="tif") || (ext==="htm"&&det.ext==="html")) : null;
        var tr=document.createElement("tr");
        tr.innerHTML="<td><b>"+esc(f.name)+"</b></td><td>"+(ext? "."+esc(ext):"—")+"</td><td>"+esc(det? det.type : "Unknown")+"</td><td>"+(det? (match? "✓ Matches" : det.ext? "⚠ Extension says otherwise" : "Detected (no standard extension)") : "Could not detect")+"</td>";
        tb.appendChild(tr);
        if(--pending===0) msg(R.m,"ok","Checked "+S.files.length+" file(s).");
      });
    });
    table.appendChild(tb); wrap.appendChild(table); R.prev.appendChild(wrap);
  }
};

BUILDERS["file-size-analyzer"]=function(root, preset){
  var folderFirst=!!(preset && preset.input==="folder");
  var folderIn;
  p7Files(root,{ title:"Analyse file sizes", out:false,
    fileLabel:"Choose a batch of files",
    controls:function(c, S, R){
      folderIn=fileInput("", true);
      folderIn.setAttribute("webkitdirectory","");
      folderIn.setAttribute("directory","");
      c.appendChild(field("…or choose a whole folder", folderIn, "The folder's files are added to the batch — contents stay on your device."));
      folderIn.addEventListener("change", function(){
        var added=folderIn.files.length;
        Array.prototype.forEach.call(folderIn.files, function(f){ S.files.push(f); });
        folderIn.value=""; R.renderList();
        msg(R.m,"info","Added "+added+" file(s) from the folder — press “Analyse sizes”.");
      });
      if(folderFirst){
        msg(R.m,"info","Folder input ready — choose a folder to analyse its sizes.");
        setTimeout(function(){ try{ folderIn.focus(); folderIn.scrollIntoView({block:"center"}); }catch(e){} }, 0);
      }
    },
    runLabel:"Analyse sizes",
    run:async function(S,R){
      var files=S.files.slice().sort(function(a,b){ return b.size-a.size; });
      var total=files.reduce(function(a,f){ return a+f.size; }, 0);
      R.stats.hidden=false;
      R.stats.innerHTML=kvStats([[files.length,"Files"],[fmtBytes(total),"Total size"],[fmtBytes(Math.round(total/files.length)),"Average"],[files[0].name,"Largest — "+fmtBytes(files[0].size)]]);
      var wrap=el("div","tbl-wrap"), table=el("table","tbl");
      table.innerHTML="<thead><tr><th>File</th><th>Size</th><th>Share</th><th></th></tr></thead>";
      var tb=document.createElement("tbody");
      files.slice(0, 60).forEach(function(f){
        var pct=total? (f.size/total*100) : 0;
        var tr=document.createElement("tr");
        tr.innerHTML="<td><b>"+esc(f.name)+"</b></td><td>"+fmtBytes(f.size)+"</td><td>"+pct.toFixed(1)+"%</td><td style='min-width:110px'><div style='height:10px;border-radius:99px;background:var(--surface2);border:1px solid var(--line)'><div style='height:100%;width:"+Math.max(2, pct)+"%;background:var(--cat-files);border-radius:99px'></div></div></td>";
        tb.appendChild(tr);
      });
      table.appendChild(tb); wrap.appendChild(table); R.prev.innerHTML=""; R.prev.appendChild(wrap);
      var byExt={};
      files.forEach(function(f){ var e=p7ExtOf(f.name)||"(none)"; byExt[e]=byExt[e]||{n:0, s:0}; byExt[e].n++; byExt[e].s+=f.size; });
      var lines=["By extension:"];
      Object.keys(byExt).sort(function(a,b){ return byExt[b].s-byExt[a].s; }).forEach(function(e){ lines.push("  ."+e+": "+byExt[e].n+" file(s), "+fmtBytes(byExt[e].s)); });
      if(files.length>60) lines.push("", "Table shows the 60 largest of "+files.length+" files.");
      R.out.style.display=""; R.out.textContent=lines.join("\n");
      msg(R.m,"ok","Analysed "+files.length+" files — "+fmtBytes(total)+" in total.");
    }});
};

BUILDERS["folder-inspector"]=function(root){
  p7Files(root,{ title:"Inspect a whole folder", directory:true, out:false,
    hint:"Your browser hands over the folder's file list (names, sizes, paths) — contents are only read when you run the analysis. Nothing leaves the device.",
    fileLabel:"Choose a folder",
    runLabel:"Analyse folder",
    run:async function(S,R){
      if(!S.files.length){ msg(R.m,"err","Choose a folder first."); return; }
      var files=S.files, total=files.reduce(function(a,f){ return a+f.size; }, 0);
      var byExt={}, byTop={}, maxDepth=0;
      files.forEach(function(f){
        var path=f.webkitRelativePath||f.name, parts=path.split("/");
        maxDepth=Math.max(maxDepth, parts.length-1);
        var top=parts.length>1? parts[1] : "(root)";
        byTop[top]=(byTop[top]||0)+1;
        var e=p7ExtOf(f.name)||"(none)"; byExt[e]=byExt[e]||{n:0,s:0}; byExt[e].n++; byExt[e].s+=f.size;
      });
      R.stats.hidden=false;
      R.stats.innerHTML=kvStats([[files.length,"Files"],[fmtBytes(total),"Total size"],[Object.keys(byExt).length,"File types"],[maxDepth,"Deepest nesting (levels)"],[Object.keys(byTop).length,"Top-level folders"]]);
      var sorted=files.slice().sort(function(a,b){ return b.size-a.size; }).slice(0, 15);
      var lines=["Largest files:"];
      sorted.forEach(function(f){ lines.push("  "+fmtBytes(f.size)+" — "+(f.webkitRelativePath||f.name)); });
      lines.push("", "By type:");
      Object.keys(byExt).sort(function(a,b){ return byExt[b].s-byExt[a].s; }).slice(0, 15).forEach(function(e){ lines.push("  ."+e+": "+byExt[e].n+" file(s), "+fmtBytes(byExt[e].s)); });
      lines.push("", "Top-level folders:");
      Object.keys(byTop).sort(function(a,b){ return byTop[b]-byTop[a]; }).slice(0, 15).forEach(function(t){ lines.push("  "+t+": "+byTop[t]+" file(s)"); });
      R.out.style.display=""; R.out.textContent=lines.join("\n");
      msg(R.m,"ok","Analysed "+files.length+" files.");
    }});
};

BUILDERS["duplicate-files"]=function(root){
  var groups=[];
  p7Files(root,{ title:"Find duplicate files", out:false,
    hint:"Files are grouped by size first, then confirmed with a SHA-256 hash — only true byte-for-byte copies are reported.",
    fileLabel:"Choose files to check",
    runLabel:"Find duplicates",
    extra:[{label:"Download the unique files (ZIP)", fn:async function(S,R){
      if(!S.files.length){ msg(R.m,"err","Add files first."); return; }
      if(!libGuard("JSZip","JSZip")) return;
      var seen={}, zip=new JSZip(), kept=0;
      for(var i=0;i<S.files.length;i++){
        var f=S.files[i], bytes=new Uint8Array(await f.arrayBuffer()), h=await vSha("SHA-256", bytes);
        if(seen[h]) continue; seen[h]=1;
        zip.file(f.name, f); kept++;
      }
      var zb=await zip.generateAsync({type:"blob", compression:"DEFLATE"});
      download(zb, "unique-files.zip");
      msg(R.m,"ok", kept+" unique file(s) zipped ("+fmtBytes(zb.size)+") — "+(S.files.length-kept)+" duplicate(s) left out.");
    }}],
    run:async function(S,R){
      var bySize={};
      S.files.forEach(function(f){ bySize[f.size]=bySize[f.size]||[]; bySize[f.size].push(f); });
      groups=[];
      var sizes=Object.keys(bySize).filter(function(s){ return bySize[s].length>1; });
      for(var i=0;i<sizes.length;i++){
        var byHash={};
        for(var j=0;j<bySize[sizes[i]].length;j++){
          var f=bySize[sizes[i]][j], h=await vSha("SHA-256", new Uint8Array(await f.arrayBuffer()));
          byHash[h]=byHash[h]||[]; byHash[h].push(f);
        }
        Object.keys(byHash).forEach(function(h){ if(byHash[h].length>1) groups.push({hash:h, files:byHash[h], size:byHash[h][0].size}); });
      }
      R.prev.innerHTML="";
      if(!groups.length){ R.stats.hidden=false; R.stats.innerHTML=kvStats([[S.files.length,"Files checked"],["0","Duplicate groups"]]); msg(R.m,"ok","No duplicates — every file is unique."); return; }
      var wasted=groups.reduce(function(a,g){ return a+g.size*(g.files.length-1); }, 0), copies=groups.reduce(function(a,g){ return a+g.files.length-1; }, 0);
      R.stats.hidden=false;
      R.stats.innerHTML=kvStats([[S.files.length,"Files checked"],[groups.length,"Duplicate groups"],[copies,"Extra copies"],[fmtBytes(wasted),"Wasted space"]]);
      groups.forEach(function(g, gi){
        var box=el("div","panel"); box.style.marginTop="12px";
        box.appendChild(el("h3","","Group "+(gi+1)+" — "+g.files.length+" copies of "+fmtBytes(g.size)));
        var list=el("div","file-list");
        g.files.forEach(function(f){ list.appendChild(el("div","fl","<span><b>"+esc(f.name)+"</b></span>")); });
        box.appendChild(list);
        box.appendChild(el("div","hint","SHA-256: "+g.hash));
        R.prev.appendChild(box);
      });
      msg(R.m,"ok", groups.length+" duplicate group(s) — "+fmtBytes(wasted)+" could be reclaimed.");
    }});
};

BUILDERS["file-compare"]=function(root){
  var p=panel("Compare two files");
  var fiA=fileInput(""), fiB=fileInput("");
  p.appendChild(field("File A", fiA));
  p.appendChild(field("File B", fiB));
  var stats=el("div","kv"); stats.hidden=true; p.appendChild(stats);
  var out=outBox(); out.style.marginTop="12px"; p.appendChild(out);
  var prev=el("div"); p.appendChild(prev);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var fa=null, fb=null;
  fiA.addEventListener("change", function(){ fa=fiA.files[0]||null; });
  fiB.addEventListener("change", function(){ fb=fiB.files[0]||null; });
  window.__acceptDropped=function(f){ if(!fa){ fa=f; msg(m,"info","Set as file A."); } else { fb=f; msg(m,"info","Set as file B."); } };
  var row=btnRow();
  row.appendChild(btn("Compare", true, async function(){
    if(!fa || !fb){ msg(m,"err","Choose both files first."); return; }
    try{
      var a=new Uint8Array(await fa.arrayBuffer()), b=new Uint8Array(await fb.arrayBuffer());
      var ha=await vSha("SHA-256", a), hb=await vSha("SHA-256", b);
      var identical=ha===hb && a.length===b.length;
      stats.hidden=false;
      stats.innerHTML=kvStats([[identical? "IDENTICAL":"DIFFERENT","Verdict"],[fmtBytes(a.length)+" / "+fmtBytes(b.length),"Sizes A / B"]]);
      var lines=["A: "+fa.name+" — SHA-256 "+ha, "B: "+fb.name+" — SHA-256 "+hb, ""];
      prev.innerHTML="";
      if(identical){ lines.push("The files are byte-for-byte identical."); }
      else {
        var lim=Math.min(a.length, b.length), first=-1;
        for(var i=0;i<lim;i++) if(a[i]!==b[i]){ first=i; break; }
        if(first===-1) lines.push("One file is a prefix of the other — they diverge at byte "+lim+" (the shorter file ends).");
        else lines.push("First difference at byte "+first+" (0x"+first.toString(16)+"): A has 0x"+a[first].toString(16).padStart(2,"0")+", B has 0x"+b[first].toString(16).padStart(2,"0")+".");
        var da=p7Detect(a, fa.name), db=p7Detect(b, fb.name);
        var texty=function(d, bytes){ return d && /text|JSON|HTML|SVG/.test(d.type); };
        if(texty(da, a) && texty(db, b)){
          var ta=new TextDecoder().decode(a), tb=new TextDecoder().decode(b);
          var al=ta.split("\n"), bl=tb.split("\n");
          if(al.length<3000 && bl.length<3000){
            var n=al.length, mm=bl.length, dp=[];
            for(var x=0;x<=n;x++) dp.push(new Array(mm+1).fill(0));
            for(x=n-1;x>=0;x--) for(var y=mm-1;y>=0;y--) dp[x][y]=al[x]===bl[y]? dp[x+1][y+1]+1 : Math.max(dp[x+1][y], dp[x][y+1]);
            var res=[]; x=0; var y2=0;
            while(x<n && y2<mm){ if(al[x]===bl[y2]){ res.push({t:" ", v:al[x]}); x++; y2++; } else if(dp[x+1][y2]>=dp[x][y2+1]){ res.push({t:"-", v:al[x]}); x++; } else { res.push({t:"+", v:bl[y2]}); y2++; } }
            while(x<n) res.push({t:"-", v:al[x++]});
            while(y2<mm) res.push({t:"+", v:bl[y2++]});
            var added=res.filter(function(r){ return r.t==="+"; }).length, removed=res.filter(function(r){ return r.t==="-"; }).length;
            lines.push("", "Text diff: "+added+" line(s) added, "+removed+" removed.");
            var dv=el("div","out"); dv.style.maxHeight="420px";
            dv.innerHTML=res.slice(0, 400).map(function(r){ var cls=r.t==="+"? "diff-line diff-add" : r.t==="-"? "diff-line diff-del" : "diff-line"; return '<div class="'+cls+'">'+esc(r.t)+" "+esc(r.v)+"</div>"; }).join("");
            prev.appendChild(el("h3","","Text differences (− A, + B)")); prev.appendChild(dv);
          }
        }
      }
      out.textContent=lines.join("\n");
      msg(m, identical? "ok":"info", identical? "The two files are identical." : "The files differ — details above.");
    }catch(e){ msg(m,"err","Compare failed: "+e.message); }
  }));
  p.appendChild(row);
};

BUILDERS["batch-rename"]=function(root){
  var findIn, repIn, preIn, sufIn, numStart, numDig, numPos, caseSel, extIn;
  var R=p7Files(root,{ title:"Batch rename files", out:false,
    hint:"Renaming only changes names — file contents are never touched. Preview every new name below, then download: a single file directly, several as a ZIP.",
    fileLabel:"Choose files to rename",
    onChange:function(S,R){ preview(S,R); },
    controls:function(c, S, R){
      var g=el("div","grid2"), a=el("div"), b=el("div");
      findIn=textInput("Find in name", ""); repIn=textInput("Replace with", "");
      preIn=textInput("Prefix", ""); sufIn=textInput("Suffix (before extension)", "");
      numStart=numInput(1); numDig=numInput(2);
      numPos=select([["none","No numbering"],["pre","Number at start"],["post","Number before extension"]],"none");
      caseSel=select([["keep","Keep case"],["lower","lowercase"],["upper","UPPERCASE"],["title","Title Case"]],"keep");
      extIn=textInput("New extension (optional, no dot)", "");
      a.appendChild(field("Find", findIn)); a.appendChild(field("Prefix", preIn)); a.appendChild(field("Numbering", numPos)); a.appendChild(field("Number digits", numDig)); a.appendChild(field("Name case", caseSel));
      b.appendChild(field("Replace with", repIn)); b.appendChild(field("Suffix", sufIn)); b.appendChild(field("Start number at", numStart)); b.appendChild(field("Change extension to", extIn));
      g.appendChild(a); g.appendChild(b); c.appendChild(g);
      [findIn, repIn, preIn, sufIn, numStart, numDig, extIn].forEach(function(i){ i.addEventListener("input", function(){ preview(S,R); }); });
      [numPos, caseSel].forEach(function(i){ i.addEventListener("change", function(){ preview(S,R); }); });
    },
    runLabel:"Download renamed file(s)",
    run:async function(S,R){
      var names=newNames(S);
      if(names.length===1){ download(S.files[0], names[0]); msg(R.m,"ok","Downloaded as “"+names[0]+"”."); return; }
      if(!libGuard("JSZip","JSZip")) return;
      var zip=new JSZip(), used={};
      S.files.forEach(function(f, i){
        var nm=names[i];
        if(used[nm]){ var base=p7Base(nm), ext=nm.slice(base.length), k=2; while(used[base+" ("+k+")"+ext]) k++; nm=base+" ("+k+")"+ext; }
        used[nm]=1; zip.file(nm, f);
      });
      var zb=await zip.generateAsync({type:"blob"});
      download(zb, "renamed-files.zip");
      msg(R.m,"ok", names.length+" renamed files zipped ("+fmtBytes(zb.size)+").");
    }});
  function newNames(S){
    return S.files.map(function(f, i){
      var base=p7Base(f.name), ext=f.name.slice(base.length);
      if(findIn.value) base=base.split(findIn.value).join(repIn.value);
      var num=String((parseInt(numStart.value,10)||0)+i).padStart(Math.max(1, parseInt(numDig.value,10)||1), "0");
      if(numPos.value==="pre") base=num+"-"+base;
      if(numPos.value==="post") base=base+"-"+num;
      base=preIn.value+base+sufIn.value;
      if(caseSel.value==="lower") base=base.toLowerCase();
      else if(caseSel.value==="upper") base=base.toUpperCase();
      else if(caseSel.value==="title") base=base.replace(/\b\w/g, function(ch){ return ch.toUpperCase(); });
      var newExt=extIn.value.trim()? "."+extIn.value.trim().replace(/^\./,"") : ext;
      return (base||"file")+newExt;
    });
  }
  function preview(S,R){
    R.prev.innerHTML="";
    if(!S.files.length) return;
    var names=newNames(S);
    var wrap=el("div","tbl-wrap"), table=el("table","tbl");
    table.innerHTML="<thead><tr><th>Current name</th><th>New name</th></tr></thead>";
    var tb=document.createElement("tbody");
    S.files.forEach(function(f, i){
      var tr=document.createElement("tr");
      tr.innerHTML="<td>"+esc(f.name)+"</td><td><b>"+esc(names[i])+"</b>"+(names[i]===f.name? " (unchanged)":"")+"</td>";
      tb.appendChild(tr);
    });
    table.appendChild(tb); wrap.appendChild(table); R.prev.appendChild(wrap);
  }
};

BUILDERS["zip-browser"]=function(root){
  var entries=[];
  p7Files(root,{ title:"Browse inside a ZIP", out:false, single:true, accept:".zip,application/zip",
    hint:"Lists what's inside without extracting everything. Preview text entries, or pull out single files.",
    fileLabel:"Choose a ZIP file",
    runLabel:"Open ZIP",
    run:async function(S,R){
      if(!libGuard("JSZip","JSZip")) return;
      var zip=await JSZip.loadAsync(await S.files[0].arrayBuffer());
      entries=[];
      var names=Object.keys(zip.files);
      for(var i=0;i<names.length;i++){
        var zo=zip.files[names[i]];
        if(zo.dir){ entries.push({name:names[i], dir:true, size:0, zo:zo}); continue; }
        var data=await zo.async("uint8array");
        entries.push({name:names[i], dir:false, size:data.length, zo:zo, data:data});
      }
      render(S,R);
      var total=entries.reduce(function(a,e){ return a+e.size; }, 0);
      R.stats.hidden=false;
      R.stats.innerHTML=kvStats([[entries.filter(function(e){ return !e.dir; }).length,"Files inside"],[entries.filter(function(e){ return e.dir; }).length,"Folders"],[fmtBytes(total),"Uncompressed total"],[fmtBytes(S.files[0].size),"ZIP size"]]);
      msg(R.m,"ok","Opened “"+S.files[0].name+"” — "+entries.length+" entries.");
    }});
  function render(S,R){
    R.prev.innerHTML="";
    var list=el("div","file-list");
    entries.forEach(function(e){
      var row=el("div","fl","<span>"+(e.dir? "📁 " : "")+"<b>"+esc(e.name)+"</b>"+(e.dir? "" : " · "+fmtBytes(e.size))+"</span>");
      if(!e.dir){
        var dl=document.createElement("button"); dl.type="button"; dl.textContent="Download"; dl.style.cssText="color:var(--ink);font-weight:700";
        dl.addEventListener("click", async function(){ var blob=await e.zo.async("blob"); download(blob, e.name.split("/").pop()||"file"); });
        row.appendChild(dl);
        var det=p7Detect(e.data.subarray(0, 512), e.name);
        if(det && /text|JSON|HTML|SVG/.test(det.type) && e.size<200000){
          var pv=document.createElement("button"); pv.type="button"; pv.textContent="Preview"; pv.style.cssText="color:var(--ink);font-weight:700;margin-left:0";
          pv.addEventListener("click", function(){
            R.out.style.display="";
            R.out.textContent=new TextDecoder().decode(e.data.subarray(0, 20000))+(e.size>20000? "\n… (preview truncated)" : "");
          });
          row.appendChild(pv);
        }
      }
      list.appendChild(row);
    });
    R.prev.appendChild(list);
  }
};

BUILDERS["zip-tool"]=function(root, preset){
  var browseView=!!(preset && preset.tab==="browse");
  var entries=[], nameIn, viewSel;
  var R=p7Files(root,{ title:"ZIP tool — create & edit archives", out:false,
    hint:"Start empty or open an existing ZIP, add and remove entries, then download the rebuilt archive.",
    fileLabel:"Add files — or choose an existing ZIP to open it",
    onChange:async function(S,R){
      var last=S.files[S.files.length-1];
      if(last && /\.zip$/i.test(last.name)){
        if(!libGuard("JSZip","JSZip")) return;
        try{
          var zip=await JSZip.loadAsync(await last.arrayBuffer());
          var names=Object.keys(zip.files), added=0;
          for(var i=0;i<names.length;i++){
            var zo=zip.files[names[i]]; if(zo.dir) continue;
            var blob=await zo.async("blob");
            entries.push({name:names[i], blob:blob, size:blob.size}); added++;
          }
          S.files.splice(S.files.length-1, 1); R.renderList();
          msg(R.m,"ok","Opened “"+last.name+"” — "+added+" entries loaded.");
        }catch(e){ msg(R.m,"err","Couldn't open that ZIP: "+e.message); }
      } else {
        S.files.forEach(function(f){ if(!entries.some(function(e){ return e.src===f; })) entries.push({name:f.name, blob:f, size:f.size, src:f}); });
      }
      renderEntries();
    },
    controls:function(c){
      viewSel=select([["edit","Edit archive — add / remove entries"],["browse","Browse entries — preview & download"]], browseView? "browse":"edit");
      c.appendChild(field("View", viewSel));
      viewSel.addEventListener("change", renderEntries);
      nameIn=textInput("Archive name", "pankit-archive");
      c.appendChild(field("Archive name (.zip added for you)", nameIn));
    },
    runLabel:"Build & download ZIP",
    run:async function(S,R){
      if(!entries.length){ msg(R.m,"err","The archive is empty — add some files first."); return; }
      if(!libGuard("JSZip","JSZip")) return;
      var zip=new JSZip();
      entries.forEach(function(e){ zip.file(e.name, e.blob); });
      var zb=await zip.generateAsync({type:"blob", compression:"DEFLATE"});
      download(zb, (nameIn.value.trim()||"pankit-archive")+".zip");
      msg(R.m,"ok","Built ZIP with "+entries.length+" entries ("+fmtBytes(zb.size)+").");
    }});
  function renderEntries(){
    var old=R.prev.querySelector(".zip-entries"); if(old) old.remove();
    var list=el("div","file-list zip-entries");
    var browse=viewSel.value==="browse";
    entries.forEach(function(e, i){
      var row=el("div","fl","<span><b>"+esc(e.name)+"</b> · "+fmtBytes(e.size)+"</span>");
      if(browse){
        var dl=document.createElement("button"); dl.type="button"; dl.textContent="Download"; dl.style.cssText="color:var(--ink);font-weight:700";
        dl.addEventListener("click", function(){ download(e.blob, e.name.split("/").pop()||"file"); });
        row.appendChild(dl);
        maybePreview(e, row);
      } else {
        var rm=document.createElement("button"); rm.type="button"; rm.textContent="Remove";
        rm.addEventListener("click", function(){ entries.splice(i,1); renderEntries(); });
        row.appendChild(rm);
      }
      list.appendChild(row);
    });
    if(entries.length) R.prev.appendChild(list);
  }
  function maybePreview(e, row){
    if(e.size>=200000) return;
    e.blob.slice(0, 512).arrayBuffer().then(function(buf){
      var det=p7Detect(new Uint8Array(buf), e.name);
      if(det && /text|JSON|HTML|SVG/.test(det.type)){
        if(!row.isConnected) return;
        var pv=document.createElement("button"); pv.type="button"; pv.textContent="Preview"; pv.style.cssText="color:var(--ink);font-weight:700;margin-left:0";
        pv.addEventListener("click", function(){
          e.blob.slice(0, 20000).arrayBuffer().then(function(b2){
            R.out.style.display="";
            R.out.textContent=new TextDecoder().decode(new Uint8Array(b2))+(e.size>20000? "\n… (preview truncated)" : "");
          });
        });
        row.appendChild(pv);
      }
    }).catch(function(){});
  }
};
