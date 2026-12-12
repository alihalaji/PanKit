/* Toolnest — Résumé Builder (ATS-friendly)
   Structured form + live preview in 4 single-column templates + real-text
   PDF export via pdf-lib (embedded standard fonts, so ATS parsers can read
   the text layer — the résumé is never rendered as an image).
   Data stays in the browser; the form autosaves to localStorage.
*/
"use strict";

BUILDERS["resume-builder"]=function(root){
  var LS_KEY="toolnest:resume-builder";
  var ACCENT="#0071e3";

  var TEMPLATES={
    minimal:{label:"Minimal", accent:"#111111", nameSize:26, titleSize:13, headSize:11, bodySize:11, lead:16, gap:10, font:"helvetica"},
    modern:{label:"Modern", accent:ACCENT, nameSize:28, titleSize:13, headSize:11, bodySize:11, lead:16, gap:10, font:"helvetica"},
    classic:{label:"Classic", accent:"#111111", nameSize:26, titleSize:12, headSize:11, bodySize:11, lead:16, gap:10, font:"times"},
    compact:{label:"Compact", accent:ACCENT, nameSize:22, titleSize:11, headSize:10, bodySize:10, lead:14, gap:7, font:"helvetica"}
  };

  function emptyState(){
    return {
      template:"minimal",
      personal:{name:"", title:"", email:"", phone:"", location:"", links:""},
      summary:"",
      jobs:[{role:"", company:"", start:"", end:"", bullets:""}],
      edu:[{school:"", degree:"", start:"", end:""}],
      skills:[],
      languages:[],
      projects:[{name:"", desc:""}]
    };
  }

  function sampleState(){
    return {
      template:"minimal",
      personal:{name:"Jordan Lee", title:"Senior Product Designer", email:"jordan.lee@example.com", phone:"+1 (415) 555-0132", location:"San Francisco, CA", links:"linkedin.com/in/jordanlee\njordanlee.design"},
      summary:"Product designer with 8 years of experience shipping consumer and B2B products. Led design for a checkout rebuild that lifted conversion 18%, and built the design system now used by 40+ engineers. Comfortable from discovery research to polished, accessible UI.",
      jobs:[
        {role:"Senior Product Designer", company:"Northwind Labs", start:"Mar 2021", end:"Present", bullets:"Lead designer for the checkout rebuild — conversion up 18% in the first quarter after launch.\nOwn the design system (120+ components) used by 6 product teams and 40+ engineers.\nRun weekly research sessions; findings feed a shared insights library used across product and support."},
        {role:"Product Designer", company:"Acme Studio", start:"Jun 2018", end:"Feb 2021", bullets:"Designed onboarding for a SaaS product, cutting time-to-first-value from 4 days to under 1 day.\nShipped mobile apps on iOS and Android with a 4.8-star average rating.\nPartnered with engineering on a component audit that removed 30% of one-off UI."}
      ],
      edu:[{school:"California College of the Arts", degree:"BFA, Interaction Design", start:"2014", end:"2018"}],
      skills:["Product design","Design systems","User research","Figma","Prototyping","Accessibility (WCAG)","Design tokens","A/B testing"],
      languages:["English (native)","Spanish (conversational)"],
      projects:[{name:"Design system starter kit", desc:"Open-source Figma + tokens starter used by 2,000+ designers."}]
    };
  }

  /* ---------- state ---------- */
  var state=emptyState();
  try{
    var saved=localStorage.getItem(LS_KEY);
    if(saved){ var parsed=JSON.parse(saved); if(parsed && parsed.personal) state=parsed; }
  }catch(e){ /* corrupted save — start fresh */ }

  var saveTimer=null;
  function save(){
    clearTimeout(saveTimer);
    saveTimer=setTimeout(function(){
      try{ localStorage.setItem(LS_KEY, JSON.stringify(state)); if(savedNote) savedNote.textContent="Saved in this browser"; }catch(e){ if(savedNote) savedNote.textContent="Couldn’t save (browser storage full or blocked)"; }
    }, 300);
  }

  /* ---------- helpers ---------- */
  function contactParts(){
    var p=state.personal, out=[];
    if(p.email) out.push(p.email);
    if(p.phone) out.push(p.phone);
    if(p.location) out.push(p.location);
    (p.links||"").split("\n").forEach(function(l){ if(l.trim()) out.push(l.trim()); });
    return out;
  }
  function bulletsOf(job){ return (job.bullets||"").split("\n").map(function(b){ return b.trim(); }).filter(Boolean); }
  function nonEmptyJobs(){ return state.jobs.filter(function(j){ return j.role||j.company; }); }
  function nonEmptyEdu(){ return state.edu.filter(function(e){ return e.school||e.degree; }); }
  function nonEmptyProjects(){ return state.projects.filter(function(p){ return p.name||p.desc; }); }
  function fileBase(){
    var n=(state.personal.name||"resume").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
    return n||"resume";
  }

  /* ---------- plain-text version (shared by .txt download) ---------- */
  function plainText(){
    var L=[], p=state.personal;
    L.push(p.name||"Your Name");
    if(p.title) L.push(p.title);
    var c=contactParts(); if(c.length) L.push(c.join("  |  "));
    L.push("");
    if(state.summary.trim()){ L.push("SUMMARY"); L.push(state.summary.trim()); L.push(""); }
    var jobs=nonEmptyJobs();
    if(jobs.length){
      L.push("EXPERIENCE");
      jobs.forEach(function(j){
        var head=j.role||"";
        if(j.company) head+=(head?" at ":"")+j.company;
        var dates=[j.start,j.end].filter(Boolean).join(" – ");
        if(dates) head+="  ("+dates+")";
        L.push(head);
        bulletsOf(j).forEach(function(b){ L.push("•  "+b); });
        L.push("");
      });
    }
    var edu=nonEmptyEdu();
    if(edu.length){
      L.push("EDUCATION");
      edu.forEach(function(e){
        var line=e.degree||"";
        if(e.school) line+=(line?" — ":"")+e.school;
        var dates=[e.start,e.end].filter(Boolean).join(" – ");
        if(dates) line+="  ("+dates+")";
        L.push(line);
      });
      L.push("");
    }
    if(state.skills.length){ L.push("SKILLS"); L.push(state.skills.join(", ")); L.push(""); }
    if(state.languages.length){ L.push("LANGUAGES"); L.push(state.languages.join(", ")); L.push(""); }
    var proj=nonEmptyProjects();
    if(proj.length){
      L.push("PROJECTS");
      proj.forEach(function(pr){ L.push(pr.name+(pr.desc? " — "+pr.desc : "")); });
      L.push("");
    }
    return L.join("\n").replace(/\n{3,}/g,"\n\n").trim()+"\n";
  }

  /* ---------- live preview ---------- */
  function tpl(){ return TEMPLATES[state.template]||TEMPLATES.minimal; }

  function renderPreview(){
    var t=tpl(), p=state.personal;
    var accent=t.accent;
    var h='<div style="background:#fff;border:1px solid var(--line);border-radius:12px;padding:28px 30px;box-shadow:var(--shadow);font-size:'+t.bodySize+'px;line-height:'+t.lead+'px;color:#111">';
    h+='<div style="font-size:'+t.nameSize+'px;line-height:1.15;font-weight:700;letter-spacing:-0.01em">'+esc(p.name||"Your Name")+'</div>';
    if(p.title) h+='<div style="font-size:'+t.titleSize+'px;font-weight:600;color:'+accent+';margin-top:2px">'+esc(p.title)+'</div>';
    var c=contactParts();
    if(c.length) h+='<div style="font-size:11px;color:#555;margin-top:6px">'+esc(c.join("  ·  "))+'</div>';
    h+='<div style="height:2px;background:'+accent+';margin:14px 0 0"></div>';

    function section(title, inner){
      if(!inner) return "";
      return '<div style="margin-top:'+t.gap+10+'px"><div style="font-size:'+t.headSize+'px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:'+accent+'">'+esc(title)+'</div><div style="border-top:1px solid #e5e5e5;margin-top:4px;padding-top:8px">'+inner+'</div></div>';
    }
    var s="";
    if(state.summary.trim()) s+=section("Summary", '<div>'+esc(state.summary.trim())+'</div>');
    var jobs=nonEmptyJobs();
    if(jobs.length){
      var jh="";
      jobs.forEach(function(j){
        var dates=[j.start,j.end].filter(Boolean).join(" – ");
        jh+='<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:12px"><b>'+esc(j.role||"")+'</b><span style="color:#555;white-space:nowrap">'+esc(dates)+'</span></div>';
        if(j.company) jh+='<div style="color:#444">'+esc(j.company)+'</div>';
        var bl=bulletsOf(j);
        if(bl.length) jh+='<ul style="margin:4px 0 0;padding-left:18px">'+bl.map(function(b){ return "<li>"+esc(b)+"</li>"; }).join("")+'</ul>';
        jh+='</div>';
      });
      s+=section("Experience", jh);
    }
    var edu=nonEmptyEdu();
    if(edu.length){
      var eh="";
      edu.forEach(function(e){
        var dates=[e.start,e.end].filter(Boolean).join(" – ");
        eh+='<div style="margin-bottom:6px"><div style="display:flex;justify-content:space-between;gap:12px"><b>'+esc(e.degree||"")+'</b><span style="color:#555;white-space:nowrap">'+esc(dates)+'</span></div>';
        if(e.school) eh+='<div style="color:#444">'+esc(e.school)+'</div>';
        eh+='</div>';
      });
      s+=section("Education", eh);
    }
    if(state.skills.length) s+=section("Skills", '<div>'+esc(state.skills.join("  ·  "))+'</div>');
    if(state.languages.length) s+=section("Languages", '<div>'+esc(state.languages.join("  ·  "))+'</div>');
    var proj=nonEmptyProjects();
    if(proj.length){
      var ph="";
      proj.forEach(function(pr){ ph+='<div style="margin-bottom:6px"><b>'+esc(pr.name)+'</b>'+(pr.desc? ' — '+esc(pr.desc) : '')+'</div>'; });
      s+=section("Projects", ph);
    }
    h+=s+'</div>';
    previewEl.innerHTML=h;
  }

  /* ---------- PDF export (real text, pdf-lib standard fonts) ---------- */
  function sanitize(s){
    return String(s||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
      .replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"')
      .replace(/\u2013|\u2014/g,"-").replace(/\u2022/g,"-").replace(/\u2026/g,"...")
      .replace(/[^\x20-\x7e\n]/g,"");
  }
  function wrapText(font, text, size, maxW){
    var words=sanitize(text).split(/\s+/).filter(Boolean), lines=[], line="";
    words.forEach(function(w){
      var test=line? line+" "+w : w;
      if(font.widthOfTextAtSize(test,size)<=maxW) line=test;
      else { if(line) lines.push(line); line=w; }
    });
    if(line) lines.push(line);
    return lines.length? lines : [""];
  }

  async function downloadPdf(){
    if(!libGuard("PDFLib","pdf-lib")) return;
    if(!state.personal.name.trim() && !nonEmptyJobs().length && !state.summary.trim()){
      msg(m,"err","Add at least your name or some content first — try “Load sample” to see how it works.");
      return;
    }
    try{
      var t=tpl();
      var doc=await PDFLib.PDFDocument.create();
      var regular=await doc.embedFont(t.font==="times"? PDFLib.StandardFonts.TimesRoman : PDFLib.StandardFonts.Helvetica);
      var bold=await doc.embedFont(t.font==="times"? PDFLib.StandardFonts.TimesRomanBold : PDFLib.StandardFonts.HelveticaBold);
      var W=612, H=792, M=54, contentW=W-2*M;
      var page=doc.addPage([W,H]), y=H-M, pageNo=1;
      var accent=PDFLib.rgb.apply(null, t.accent==="#0071e3"? [0,0.443,0.89] : [0.07,0.07,0.07]);
      var ink=PDFLib.rgb(0.07,0.07,0.07), grey=PDFLib.rgb(0.33,0.33,0.33);
      function newPage(){
        page.drawText("Page "+pageNo,{x:W/2-14,y:28,size:9,font:regular,color:grey});
        page=doc.addPage([W,H]); pageNo++; y=H-M;
      }
      function ensure(space){ if(y-space<M+14) newPage(); }
      function drawLine(txt,size,fnt,color,x,indent){
        txt=sanitize(txt);
        ensure(size+6);
        page.drawText(txt,{x:x!=null? x : M+(indent||0), y:y-size, size:size, font:fnt, color:color||ink});
        y-=(size+6);
      }
      function drawWrapped(txt,size,fnt,color,indent){
        wrapText(fnt,txt,size,contentW-(indent||0)).forEach(function(wl){ drawLine(wl,size,fnt,color,null,indent); });
      }
      function heading(title){
        ensure(t.headSize+16);
        y-=6;
        page.drawText(sanitize(title).toUpperCase(),{x:M,y:y-t.headSize,size:t.headSize,font:bold,color:accent});
        y-=t.headSize+4;
        page.drawLine({start:{x:M,y:y}, end:{x:W-M,y:y}, thickness:0.75, color:PDFLib.rgb(0.9,0.9,0.9)});
        y-=10;
      }
      var p=state.personal;
      drawLine(p.name||"Your Name", t.nameSize, bold, ink);
      if(p.title){ y-=2; drawLine(p.title, t.titleSize, bold, accent); }
      var c=contactParts();
      if(c.length){ y-=1; drawWrapped(c.join("  |  "), 10, regular, grey); }
      y-=4;
      page.drawLine({start:{x:M,y:y}, end:{x:W-M,y:y}, thickness:2, color:accent});
      y-=t.gap+4;

      if(state.summary.trim()){ heading("Summary"); drawWrapped(state.summary.trim(), t.bodySize, regular, ink); y-=t.gap-4; }
      var jobs=nonEmptyJobs();
      if(jobs.length){
        heading("Experience");
        jobs.forEach(function(j){
          var dates=[j.start,j.end].filter(Boolean).join(" - ");
          ensure(t.bodySize+18);
          drawLine(j.role||"", t.bodySize, bold, ink);
          if(dates){ var w=regular.widthOfTextAtSize(sanitize(dates),t.bodySize); page.drawText(sanitize(dates),{x:W-M-w,y:y+ t.bodySize+6 - t.bodySize,size:t.bodySize,font:regular,color:grey}); }
          if(j.company){ y-=1; drawLine(j.company, t.bodySize, regular, grey); }
          bulletsOf(j).forEach(function(b){
            wrapText(regular,b,t.bodySize,contentW-14).forEach(function(wl,i){
              drawLine((i===0?"-  ":"   ")+wl, t.bodySize, regular, ink, null, 14);
            });
          });
          y-=t.gap-4;
        });
      }
      var edu=nonEmptyEdu();
      if(edu.length){
        heading("Education");
        edu.forEach(function(e){
          var dates=[e.start,e.end].filter(Boolean).join(" - ");
          ensure(t.bodySize+14);
          drawLine(e.degree||"", t.bodySize, bold, ink);
          if(dates){ var w=regular.widthOfTextAtSize(sanitize(dates),t.bodySize); page.drawText(sanitize(dates),{x:W-M-w,y:y+t.bodySize+6-t.bodySize,size:t.bodySize,font:regular,color:grey}); }
          if(e.school){ y-=1; drawLine(e.school, t.bodySize, regular, grey); }
          y-=t.gap-4;
        });
      }
      if(state.skills.length){ heading("Skills"); drawWrapped(state.skills.join(", "), t.bodySize, regular, ink); y-=t.gap-4; }
      if(state.languages.length){ heading("Languages"); drawWrapped(state.languages.join(", "), t.bodySize, regular, ink); y-=t.gap-4; }
      var proj=nonEmptyProjects();
      if(proj.length){
        heading("Projects");
        proj.forEach(function(pr){
          ensure(t.bodySize+8);
          var line=pr.name+(pr.desc? " — "+pr.desc : "");
          wrapText(regular,line,t.bodySize,contentW).forEach(function(wl,i){
            drawLine(wl, t.bodySize, i===0? bold : regular, ink);
          });
          y-=t.gap-6;
        });
      }
      page.drawText("Page "+pageNo,{x:W/2-14,y:28,size:9,font:regular,color:grey});
      var bytes=await doc.save();
      download(new Blob([bytes],{type:"application/pdf"}), fileBase()+"-resume.pdf");
      msg(m,"ok","Downloaded a "+pageNo+"-page PDF ("+fmtBytes(bytes.length)+") — text-selectable, ATS-readable.");
    }catch(e){ msg(m,"err","PDF failed: "+(e.message||e)); }
  }

  /* ---------- form building ---------- */
  var wrap=el("div");
  var formPanel=panel("Your résumé");
  var previewPanel=panel("Live preview");
  var previewEl=el("div"); previewEl.id="resume-preview";
  previewPanel.appendChild(previewEl);
  var savedNote=el("div","hint",""); savedNote.style.marginTop="10px";
  var m=msgBox();
  var autosaveNote=el("div","hint","Your entries are saved in this browser only (local storage). Use 'Clear all' to erase them.");
  formPanel.appendChild(autosaveNote);

  function bindInput(input, get, set){
    input.value=get()||"";
    input.addEventListener("input", function(){ set(input.value); save(); renderPreview(); });
  }
  function miniLabel(text){ var d=el("div"); d.style.cssText="font-size:12px;font-weight:700;color:var(--ink2);margin:10px 0 4px"; d.textContent=text; return d; }

  /* template picker */
  var tplRow=el("div","btn-row"); tplRow.style.marginTop="0";
  Object.keys(TEMPLATES).forEach(function(key){
    var b=btn(TEMPLATES[key].label, state.template===key, function(){
      state.template=key; save(); renderPreview();
      Array.prototype.forEach.call(tplRow.children, function(ch){ ch.classList.remove("primary"); });
      b.classList.add("primary");
    });
    b.classList.add("sm");
    tplRow.appendChild(b);
  });
  formPanel.appendChild(field("Template", tplRow, "Single-column layouts — safe for applicant-tracking systems."));

  /* personal */
  formPanel.appendChild(miniLabel("Personal details"));
  var g=el("div","grid2");
  var nameIn=textInput("Jordan Lee"), titleIn=textInput("Senior Product Designer");
  var emailIn=textInput("you@example.com"), phoneIn=textInput("+1 555 010 1234");
  var locIn=textInput("City, Country"), linksIn=area("linkedin.com/in/you\nportfolio.example.com", true);
  linksIn.style.minHeight="64px";
  bindInput(nameIn, function(){ return state.personal.name; }, function(v){ state.personal.name=v; });
  bindInput(titleIn, function(){ return state.personal.title; }, function(v){ state.personal.title=v; });
  bindInput(emailIn, function(){ return state.personal.email; }, function(v){ state.personal.email=v; });
  bindInput(phoneIn, function(){ return state.personal.phone; }, function(v){ state.personal.phone=v; });
  bindInput(locIn, function(){ return state.personal.location; }, function(v){ state.personal.location=v; });
  bindInput(linksIn, function(){ return state.personal.links; }, function(v){ state.personal.links=v; });
  var c1=el("div"), c2=el("div");
  c1.appendChild(field("Full name", nameIn)); c1.appendChild(field("Email", emailIn)); c1.appendChild(field("Location", locIn));
  c2.appendChild(field("Job title", titleIn)); c2.appendChild(field("Phone", phoneIn)); c2.appendChild(field("Links — one per line", linksIn));
  g.appendChild(c1); g.appendChild(c2); formPanel.appendChild(g);

  var sumIn=area("A short professional summary — 2 to 4 sentences on what you do and what you have achieved…", true);
  sumIn.style.minHeight="90px";
  bindInput(sumIn, function(){ return state.summary; }, function(v){ state.summary=v; });
  formPanel.appendChild(field("Professional summary", sumIn));

  /* repeatable: jobs */
  var jobsWrap=el("div");
  function renderJobs(){
    jobsWrap.innerHTML="";
    state.jobs.forEach(function(job, idx){
      var box=el("div");
      box.style.cssText="border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:10px;background:var(--surface2)";
      var head=el("div"); head.style.cssText="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px";
      head.appendChild(el("b","","Job "+(idx+1)));
      var rm=btn("Remove", false, function(){ state.jobs.splice(idx,1); if(!state.jobs.length) state.jobs.push({role:"",company:"",start:"",end:"",bullets:""}); save(); renderJobs(); renderPreview(); });
      rm.classList.add("sm"); head.appendChild(rm); box.appendChild(head);
      var gg=el("div","grid2");
      var roleIn=textInput("Role / job title"), compIn=textInput("Company");
      var stIn=textInput("Mar 2021"), enIn=textInput("Present");
      var blIn=area("One achievement per line…", true); blIn.style.minHeight="80px";
      bindInput(roleIn, function(){ return job.role; }, function(v){ job.role=v; });
      bindInput(compIn, function(){ return job.company; }, function(v){ job.company=v; });
      bindInput(stIn, function(){ return job.start; }, function(v){ job.start=v; });
      bindInput(enIn, function(){ return job.end; }, function(v){ job.end=v; });
      bindInput(blIn, function(){ return job.bullets; }, function(v){ job.bullets=v; });
      var a=el("div"), b2=el("div");
      a.appendChild(field("Role", roleIn)); a.appendChild(field("Start", stIn));
      b2.appendChild(field("Company", compIn)); b2.appendChild(field("End", enIn));
      gg.appendChild(a); gg.appendChild(b2); box.appendChild(gg);
      box.appendChild(field("Achievements — one bullet per line", blIn));
      jobsWrap.appendChild(box);
    });
  }
  formPanel.appendChild(miniLabel("Work experience"));
  formPanel.appendChild(jobsWrap);
  formPanel.appendChild(btn("＋ Add job", false, function(){ state.jobs.push({role:"",company:"",start:"",end:"",bullets:""}); save(); renderJobs(); }));
  renderJobs();

  /* repeatable: education */
  var eduWrap=el("div");
  function renderEdu(){
    eduWrap.innerHTML="";
    state.edu.forEach(function(ed, idx){
      var box=el("div");
      box.style.cssText="border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:10px;background:var(--surface2)";
      var head=el("div"); head.style.cssText="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px";
      head.appendChild(el("b","","Education "+(idx+1)));
      var rm=btn("Remove", false, function(){ state.edu.splice(idx,1); if(!state.edu.length) state.edu.push({school:"",degree:"",start:"",end:""}); save(); renderEdu(); renderPreview(); });
      rm.classList.add("sm"); head.appendChild(rm); box.appendChild(head);
      var gg=el("div","grid2");
      var scIn=textInput("University / school"), dgIn=textInput("Degree, field of study");
      var stIn=textInput("2014"), enIn=textInput("2018");
      bindInput(scIn, function(){ return ed.school; }, function(v){ ed.school=v; });
      bindInput(dgIn, function(){ return ed.degree; }, function(v){ ed.degree=v; });
      bindInput(stIn, function(){ return ed.start; }, function(v){ ed.start=v; });
      bindInput(enIn, function(){ return ed.end; }, function(v){ ed.end=v; });
      var a=el("div"), b2=el("div");
      a.appendChild(field("School", scIn)); a.appendChild(field("Start year", stIn));
      b2.appendChild(field("Degree", dgIn)); b2.appendChild(field("End year", enIn));
      gg.appendChild(a); gg.appendChild(b2); box.appendChild(gg);
      eduWrap.appendChild(box);
    });
  }
  formPanel.appendChild(miniLabel("Education"));
  formPanel.appendChild(eduWrap);
  formPanel.appendChild(btn("＋ Add education", false, function(){ state.edu.push({school:"",degree:"",start:"",end:""}); save(); renderEdu(); }));
  renderEdu();

  /* tag inputs: skills + languages */
  function tagEditor(label, hint, getList){
    var box=el("div");
    var chips=el("div"); chips.style.cssText="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px";
    var inp=textInput("Type a skill, press Enter…");
    function render(){
      chips.innerHTML="";
      getList().forEach(function(tag, i){
        var c=el("span","chip"); c.textContent=tag+"  ×";
        c.style.cursor="pointer"; c.title="Remove";
        c.addEventListener("click", function(){ getList().splice(i,1); save(); render(); renderPreview(); });
        chips.appendChild(c);
      });
    }
    inp.addEventListener("keydown", function(e){
      if(e.key==="Enter"||e.key===","){
        e.preventDefault();
        var v=inp.value.trim().replace(/,$/,"");
        if(v && getList().indexOf(v)===-1){ getList().push(v); save(); render(); renderPreview(); }
        inp.value="";
      } else if(e.key==="Backspace" && !inp.value && getList().length){
        getList().pop(); save(); render(); renderPreview();
      }
    });
    box.appendChild(field(label, inp, hint));
    box.insertBefore(chips, box.firstChild);
    render();
    return {box:box, render:render};
  }
  formPanel.appendChild(miniLabel("Skills & languages"));
  var skillsEd=tagEditor("Skills", "Press Enter after each skill. Click a chip to remove it.", function(){ return state.skills; });
  var langEd=tagEditor("Languages (optional)", "e.g. English (native), Spanish (conversational).", function(){ return state.languages; });
  formPanel.appendChild(skillsEd.box);
  formPanel.appendChild(langEd.box);

  /* repeatable: projects */
  var projWrap=el("div");
  function renderProjects(){
    projWrap.innerHTML="";
    state.projects.forEach(function(pr, idx){
      var box=el("div");
      box.style.cssText="border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:10px;background:var(--surface2)";
      var head=el("div"); head.style.cssText="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px";
      head.appendChild(el("b","","Project "+(idx+1)));
      var rm=btn("Remove", false, function(){ state.projects.splice(idx,1); save(); renderProjects(); renderPreview(); });
      rm.classList.add("sm"); head.appendChild(rm); box.appendChild(head);
      var nmIn=textInput("Project name"), dsIn=textInput("One-line description");
      bindInput(nmIn, function(){ return pr.name; }, function(v){ pr.name=v; });
      bindInput(dsIn, function(){ return pr.desc; }, function(v){ pr.desc=v; });
      box.appendChild(field("Name", nmIn));
      box.appendChild(field("Description", dsIn));
      projWrap.appendChild(box);
    });
  }
  formPanel.appendChild(miniLabel("Projects (optional)"));
  formPanel.appendChild(projWrap);
  formPanel.appendChild(btn("＋ Add project", false, function(){ state.projects.push({name:"",desc:""}); save(); renderProjects(); }));
  renderProjects();

  /* actions */
  var row=btnRow();
  row.appendChild(btn("Download PDF", true, downloadPdf));
  row.appendChild(btn("Download .txt", false, function(){
    if(!state.personal.name.trim() && !nonEmptyJobs().length){ msg(m,"err","Add some content first."); return; }
    downloadText(plainText(), fileBase()+"-resume.txt");
    msg(m,"ok","Downloaded the plain-text version.");
  }));
  row.appendChild(btn("Load sample", false, function(){
    state=sampleState();
    nameIn.value=state.personal.name; titleIn.value=state.personal.title;
    emailIn.value=state.personal.email; phoneIn.value=state.personal.phone;
    locIn.value=state.personal.location; linksIn.value=state.personal.links;
    sumIn.value=state.summary;
    renderJobs(); renderEdu(); renderProjects(); skillsEd.render(); langEd.render();
    Array.prototype.forEach.call(tplRow.children, function(ch){ ch.classList.remove("primary"); });
    tplRow.children[Object.keys(TEMPLATES).indexOf(state.template)].classList.add("primary");
    save(); renderPreview(); hideMsg(m);
  }));
  row.appendChild(btn("Clear all", false, function(){
    state=emptyState();
    nameIn.value=""; titleIn.value=""; emailIn.value=""; phoneIn.value=""; locIn.value=""; linksIn.value="";
    sumIn.value="";
    renderJobs(); renderEdu(); renderProjects(); skillsEd.render(); langEd.render();
    save(); renderPreview(); hideMsg(m); toast("Cleared — saved data removed");
  }));
  formPanel.appendChild(row);
  formPanel.appendChild(savedNote);
  formPanel.appendChild(m);

  var grid=el("div","grid2");
  grid.appendChild(formPanel);
  grid.appendChild(previewPanel);
  wrap.appendChild(grid);
  root.appendChild(wrap);
  renderPreview();
};
