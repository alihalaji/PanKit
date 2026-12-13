/* PanKit — Utilities tools — 84 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";


/* ---- QR Generator ---- */
BUILDERS["qr-generator"]=function(root, preset){
  var payloadKind=(preset&&typeof preset.payload==="string")? preset.payload : null;
  var initialPayload=(payloadKind==="wifi"||payloadKind==="vcard")? payloadKind : "text";
  var top=panel("QR code type");
  var typeSel=select([["text","Text / link"],["wifi","WiFi network"],["vcard","Contact card (vCard)"]], initialPayload);
  top.appendChild(field("Payload type", typeSel)); root.appendChild(top);
  var textWrap=el("div"); root.appendChild(textWrap);
  var qrWrap=el("div"); qrWrap.style.display="none"; root.appendChild(qrWrap);
  var p=panel("Make a QR code");
  var input=textInput("Text or link — e.g. https://example.com", "https://jellykit-rebuild.example/pankit");
  var size=select([["256","256 px"],["512","512 px"],["1024","1024 px"]],"512");
  var fg=el("input","ti"); fg.type="color"; fg.value="#141210";
  var bg=el("input","ti"); bg.type="color"; bg.value="#ffffff";
  var grid=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Text or URL", input)); l.appendChild(field("Size", size));
  r.appendChild(field("Code colour", fg)); r.appendChild(field("Background", bg));
  grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var canvas=document.createElement("canvas"); canvas.className="preview"; canvas.style.background="#fff";
  p.appendChild(canvas);
  var m=msgBox(); p.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Download PNG", true, function(){
    canvas.toBlob(function(blob){ if(blob) download(blob, "qr-code.png"); });
  }));
  p.appendChild(row); textWrap.appendChild(p);
  function render(){
    if(!libGuard("QRCode","QR code")) return;
    var px=+size.value;
    QRCode.toCanvas(canvas, input.value||" ", {width:px, margin:2, color:{dark:fg.value, light:bg.value}, errorCorrectionLevel:"M"}, function(err){
      if(err) msg(m,"err","Too much text for one QR code — shorten it."); else hideMsg(m);
    });
    canvas.style.width=Math.min(px,320)+"px"; canvas.style.height="auto";
  }
  [input,size,fg,bg].forEach(function(i){ i.addEventListener("input", render); i.addEventListener("change", render); });
  render();
  function showPayload(kind){
    if(kind==="wifi"||kind==="vcard"){
      textWrap.style.display="none"; qrWrap.style.display="";
      qrWrap.innerHTML="";
      BUILDERS[kind==="wifi"? "wifi-qr" : "vcard-qr"](qrWrap);
    } else {
      qrWrap.style.display="none"; qrWrap.innerHTML=""; textWrap.style.display="";
    }
  }
  typeSel.addEventListener("change", function(){ showPayload(typeSel.value); });
  if(initialPayload!=="text") showPayload(initialPayload);
};


/* ---- Unit Converter ---- */
BUILDERS["unit-converter"]=function(root, preset){
  var CATMAP={length:"Length", weight:"Weight", temperature:"Temperature", speed:"Speed", area:"Area", volume:"Volume", data:"Data"};
  var initialCat=(preset&&typeof preset.category==="string"&&CATMAP[preset.category])? CATMAP[preset.category] : "Length";
  var UNITS={
    Length:{base:"metre", units:{Millimetre:0.001, Centimetre:0.01, Metre:1, Kilometre:1000, Inch:0.0254, Foot:0.3048, Yard:0.9144, Mile:1609.344, "Light-year":9.4607304725808e15}},
    Weight:{base:"kilogram", units:{Gram:0.001, Kilogram:1, Tonne:1000, Ounce:0.028349523125, Pound:0.45359237, Stone:6.35029318, Carat:0.0002}},
    Speed:{base:"m/s", units:{"Metres / second":1, "Kilometres / hour":0.2777778, "Miles / hour":0.44704, Knots:0.514444, "Feet / second":0.3048, "Mach (sea level)":340.29}},
    Area:{base:"m²", units:{"Square metre":1, "Square kilometre":1e6, Hectare:10000, Acre:4046.8564224, "Square foot":0.09290304, "Square mile":2589988.11}},
    Volume:{base:"litre", units:{Millilitre:0.001, Litre:1, "Cubic metre":1000, "US gallon":3.785411784, "UK gallon":4.54609, "US cup":0.2365882365, "Fluid ounce (US)":0.0295735295625, "Pint (US)":0.473176473, "Quart (US)":0.946352946}},
    Data:{base:"byte", units:{Byte:1, Kilobyte:1000, Megabyte:1e6, Gigabyte:1e9, Terabyte:1e12, Kibibyte:1024, Mebibyte:1048576, Gibibyte:1073741824}}
  };
  var p=panel("Convert units");
  var catSel=select(Object.keys(UNITS).concat(["Temperature"]).map(function(k){ return [k,k]; }), initialCat);
  var fromSel=el("select","ti"), toSel=el("select","ti");
  var val=numInput(1);
  var grid=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Category", catSel)); l.appendChild(field("From", fromSel));
  r.appendChild(field("Value", val)); r.appendChild(field("To", toSel));
  grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var out=el("div","pw-out"); p.appendChild(out);
  var note=el("div","hint"); p.appendChild(note);
  var row=btnRow();
  row.appendChild(btn("⇄ Swap", false, function(){ var t=fromSel.value; fromSel.value=toSel.value; toSel.value=t; convert(); }));
  p.appendChild(row); root.appendChild(p);
  function fmtDlTime(sec){ if(!isFinite(sec)||sec<0) return "—"; if(sec<60) return uFmt(sec,1)+" s"; if(sec<3600) return uFmt(sec/60,1)+" min"; return uFmt(sec/3600,2)+" h"; }
  function fillUnits(){
    var cat=catSel.value;
    var names= cat==="Temperature" ? ["Celsius","Fahrenheit","Kelvin"] : Object.keys(UNITS[cat].units);
    [fromSel,toSel].forEach(function(s){ s.innerHTML=""; names.forEach(function(n){ var o=document.createElement("option"); o.value=n; o.textContent=n; s.appendChild(o); }); });
    if(names.length>1) toSel.selectedIndex=1;
    convert();
  }
  function convert(){
    var v=parseFloat(val.value); if(isNaN(v)){ out.textContent="Enter a value"; return; }
    var cat=catSel.value, f=fromSel.value, t=toSel.value, res;
    if(cat==="Temperature"){
      var c= f==="Celsius"? v : f==="Fahrenheit"? (v-32)*5/9 : v-273.15;
      res= t==="Celsius"? c : t==="Fahrenheit"? c*9/5+32 : c+273.15;
      note.textContent="Via Celsius: °F = °C × 9/5 + 32 · K = °C + 273.15.";
    } else {
      var U=UNITS[cat].units;
      res=v*U[f]/U[t];
      if(cat==="Data"){
        var bytes=v*U[f];
        uiSetText(note, "1 "+f+" = "+(U[f]/U[t]).toPrecision(6)+" "+t+" · base unit: byte. Download time for "+uFmt(bytes,0)+" bytes: 10 Mbps ≈ "+fmtDlTime(bytes*8/10e6)+", 100 Mbps ≈ "+fmtDlTime(bytes*8/100e6)+", 1 Gbps ≈ "+fmtDlTime(bytes*8/1e9)+".");
      } else {
        uiSetText(note, "1 "+f+" = "+(U[f]/U[t]).toPrecision(6)+" "+t+" · base unit: "+UNITS[cat].base+".");
      }
    }
    out.textContent=v+" "+f+"  =  "+(Math.abs(res)>=1e12||(Math.abs(res)<1e-6&&res!==0)? res.toExponential(5) : +res.toFixed(8))+" "+t;
  }
  [catSel,fromSel,toSel].forEach(function(s){ s.addEventListener("change", function(){ if(s===catSel) fillUnits(); else convert(); }); });
  val.addEventListener("input", convert);
  fillUnits();
};


/* ---------- Converters ---------- */
BUILDERS["length-converter"]=function(root){ uConv(root,{title:"Convert length", def:1, from:"Kilometres", to:"Miles", units:[["Millimetres",0.001],["Centimetres",0.01],["Metres",1],["Kilometres",1000],["Inches",0.0254],["Feet",0.3048],["Yards",0.9144],["Miles",1609.344],["Nautical miles",1852],["Astronomical units",1.495978707e11],["Light-years",9.4607304725808e15]]}); };

BUILDERS["weight-converter"]=function(root){ uConv(root,{title:"Convert weight & mass", def:70, from:"Kilograms", to:"Pounds", units:[["Milligrams",1e-6],["Grams",0.001],["Kilograms",1],["Tonnes",1000],["Ounces",0.028349523125],["Pounds",0.45359237],["Stones",6.35029318],["US tons",907.18474],["Carats",0.0002]]}); };

BUILDERS["speed-converter"]=function(root){ uConv(root,{title:"Convert speed", def:100, from:"Kilometres / hour", to:"Miles / hour", units:[["Metres / second",1],["Kilometres / hour",1/3.6],["Miles / hour",0.44704],["Feet / second",0.3048],["Knots",0.514444],["Mach (sea level)",340.29]]}); };

BUILDERS["area-converter"]=function(root){ uConv(root,{title:"Convert area", def:1, from:"Acres", to:"Square metres", units:[["Square millimetres",1e-6],["Square centimetres",1e-4],["Square metres",1],["Square kilometres",1e6],["Hectares",10000],["Acres",4046.8564224],["Square inches",0.00064516],["Square feet",0.09290304],["Square yards",0.83612736],["Square miles",2589988.110336]]}); };

BUILDERS["volume-converter"]=function(root){ uConv(root,{title:"Convert volume", def:1, from:"US gallons", to:"Litres", units:[["Millilitres",0.001],["Litres",1],["Cubic centimetres",0.001],["Cubic metres",1000],["Teaspoons (US)",0.00492892159375],["Tablespoons (US)",0.01478676478125],["Fluid ounces (US)",0.0295735295625],["Cups (US)",0.2365882365],["Pints (US)",0.473176473],["Quarts (US)",0.946352946],["US gallons",3.785411784],["UK gallons",4.54609]]}); };

BUILDERS["bytes-converter"]=function(root){
  uCalc(root,{title:"Convert data sizes — decimal (SI) and binary (IEC)", fields:[
    {k:"v", label:"Value", def:1},
    {k:"from", label:"From unit", type:"select", def:"GB", opts:[["bit","Bit (b)"],["B","Byte (B)"],["KB","Kilobyte (KB) — 1,000 B"],["MB","Megabyte (MB)"],["GB","Gigabyte (GB)"],["TB","Terabyte (TB)"],["PB","Petabyte (PB)"],["KiB","Kibibyte (KiB) — 1,024 B"],["MiB","Mebibyte (MiB)"],["GiB","Gibibyte (GiB)"],["TiB","Tebibyte (TiB)"]]}
  ], compute:function(v){
    var F={bit:0.125,B:1,KB:1e3,MB:1e6,GB:1e9,TB:1e12,PB:1e15,KiB:1024,MiB:1048576,GiB:1073741824,TiB:1099511627776};
    if(isNaN(v.v)) throw new Error("Enter a value.");
    var bytes=v.v*F[v.from];
    var lines=Object.keys(F).map(function(k){ return (k+":").padEnd(8)+uFmt(bytes/F[k],8); });
    lines.push("", "Download time for this much data:", "  at 10 Mbps:  "+uFmt(bytes*8/10e6/60,2)+" minutes", "  at 100 Mbps: "+uFmt(bytes*8/100e6,2)+" seconds", "  at 1 Gbps:   "+uFmt(bytes*8/1e9,2)+" seconds");
    return {headline:uFmt(v.v)+" "+v.from+"  =  "+uFmt(bytes,4)+" bytes", text:lines.join("\n"), stats:[[uFmt(bytes*8,4),"Bits"],[uFmt(bytes/1e9,6),"GB (SI)"],[uFmt(bytes/1073741824,6),"GiB (IEC)"]]};
  }});
};

BUILDERS["temperature-converter"]=function(root){
  uCalc(root,{title:"Convert temperature", fields:[
    {k:"v", label:"Value", def:100},
    {k:"from", label:"From scale", type:"select", def:"C", opts:[["C","Celsius (°C)"],["F","Fahrenheit (°F)"],["K","Kelvin (K)"],["R","Rankine (°R)"]]}
  ], compute:function(v){
    if(isNaN(v.v)) throw new Error("Enter a value.");
    var c= v.from==="C"? v.v : v.from==="F"? (v.v-32)*5/9 : v.from==="K"? v.v-273.15 : (v.v-491.67)*5/9;
    if(c<-273.15) throw new Error("That's below absolute zero (−273.15 °C) — physically impossible.");
    var f=c*9/5+32, k=c+273.15, r=k*9/5;
    return {headline:uFmt(v.v)+" °"+v.from+"  =  "+uFmt(c,4)+" °C  ·  "+uFmt(f,4)+" °F  ·  "+uFmt(k,4)+" K",
      text:"Celsius:    "+uFmt(c,6)+" °C\nFahrenheit: "+uFmt(f,6)+" °F\nKelvin:     "+uFmt(k,6)+" K\nRankine:    "+uFmt(r,6)+" °R\n\nReference points: water freezes 0 °C / 32 °F · boils 100 °C / 212 °F · body ≈ 37 °C / 98.6 °F · −40 is the same on both scales.",
      stats:[[uFmt(c,4),"°C"],[uFmt(f,4),"°F"],[uFmt(k,4),"K"]]};
  }});
};

BUILDERS["aspect-ratio"]=function(root){
  uCalc(root,{title:"Aspect ratio — reduce, decimalise and scale", fields:[
    {k:"w", label:"Width", def:1920},
    {k:"h", label:"Height", def:1080},
    {k:"tw", label:"Scale to this width (optional)", def:1280},
    {k:"th", label:"…or scale to this height (optional)", def:""}
  ], compute:function(v){
    if(!(v.w>0)||!(v.h>0)) throw new Error("Width and height must both be above 0.");
    var g=uGcd(Math.round(v.w), Math.round(v.h));
    var rw=Math.round(v.w)/g, rh=Math.round(v.h)/g;
    var dec=v.w/v.h;
    var lines=["Decimal ratio: "+uFmt(dec,6)+" : 1", "As a percentage: width is "+uFmt(dec*100,2)+"% of height", "Total pixels: "+uFmt(v.w*v.h,0)+" ("+uFmt(v.w*v.h/1e6,3)+" MP)"];
    var known={"16:9":"HD / 4K video","4:3":"Classic TV & iPad","3:2":"35mm film & many cameras","1:1":"Square — social posts","21:9":"Ultrawide","9:16":"Vertical video","16:10":"Laptop displays","5:4":"Older monitors"};
    if(known[rw+":"+rh]) lines.push("Common name: "+known[rw+":"+rh]);
    if(v.tw>0) lines.push("", "Scaled to width "+uFmt(v.tw,0)+":  "+uFmt(v.tw,0)+" × "+uFmt(v.tw/dec,2));
    if(v.th>0) lines.push("Scaled to height "+uFmt(v.th,0)+":  "+uFmt(v.th*dec,2)+" × "+uFmt(v.th,0));
    return {headline:uFmt(v.w,0)+" × "+uFmt(v.h,0)+"  =  "+rw+" : "+rh, text:lines.join("\n"), stats:[[rw+" : "+rh,"Simplest ratio"],[uFmt(dec,4),"Decimal"],[uFmt(v.w*v.h/1e6,2)+" MP","Pixels"]]};
  }});
};

BUILDERS["dpi-calculator"]=function(root){
  uCalc(root,{title:"DPI / PPI calculator", fields:[
    {k:"w", label:"Width (pixels)", def:3000},
    {k:"h", label:"Height (pixels)", def:2000},
    {k:"diag", label:"Diagonal size (inches)", def:13.3}
  ], compute:function(v){
    if(!(v.w>0)||!(v.h>0)||!(v.diag>0)) throw new Error("Pixels and diagonal must all be above 0.");
    var diagPx=Math.sqrt(v.w*v.w+v.h*v.h), ppi=diagPx/v.diag;
    var wIn=v.diag*v.w/diagPx, hIn=v.diag*v.h/diagPx;
    return {headline:uFmt(ppi,1)+" PPI", text:"Physical size at that diagonal: "+uFmt(wIn,2)+" × "+uFmt(hIn,2)+" inches ("+uFmt(wIn*2.54,1)+" × "+uFmt(hIn*2.54,1)+" cm)\nPrint size at 300 DPI: "+uFmt(v.w/300,2)+" × "+uFmt(v.h/300,2)+" inches\nPrint size at 150 DPI: "+uFmt(v.w/150,2)+" × "+uFmt(v.h/150,2)+" inches\nPixels per centimetre: "+uFmt(ppi/2.54,1)+"\nMegapixels: "+uFmt(v.w*v.h/1e6,2), stats:[[uFmt(ppi,1),"PPI / DPI"],[uFmt(v.w*v.h/1e6,2)+" MP","Resolution"],[uFmt(wIn,1)+" in","Width"]]};
  }});
};

BUILDERS["resolution-calculator"]=function(root, preset){
  var mode=(preset&&typeof preset.mode==="string")? preset.mode : null;
  var initial=(mode==="dpi"||mode==="viewport")? mode : "resolution";
  var p=panel("Resolution tools");
  var modeSel=select([["resolution","Resolution"],["dpi","DPI / print size"],["viewport","Viewport / CSS pixels"]], initial);
  p.appendChild(field("Mode", modeSel)); root.appendChild(p);
  var hosts={};
  ["resolution","dpi","viewport"].forEach(function(m){
    var h=el("div"); h.style.display=m===initial? "":"none"; root.appendChild(h); hosts[m]=h;
  });
  uCalc(hosts.resolution,{title:"Resolution calculator", fields:[
    {k:"w", label:"Width (pixels)", def:1920},
    {k:"h", label:"Height (pixels)", def:1080}
  ], compute:function(v){
    if(!(v.w>0)||!(v.h>0)) throw new Error("Width and height must both be above 0.");
    var g=uGcd(Math.round(v.w), Math.round(v.h)), rw=Math.round(v.w)/g, rh=Math.round(v.h)/g;
    var names={"1920x1080":"Full HD · 1080p","1280x720":"HD · 720p","3840x2160":"4K UHD · 2160p","2560x1440":"QHD · 1440p","7680x4320":"8K UHD","640x480":"VGA","800x600":"SVGA","1024x768":"XGA","1920x1200":"WUXGA","1366x768":"Laptop HD","5120x2880":"5K","3440x1440":"UWQHD ultrawide","1080x1080":"Square 1:1","1080x1920":"Vertical 9:16"};
    var key=Math.round(v.w)+"x"+Math.round(v.h);
    var pcts=[25,50,75,150,200].map(function(pc){ return pc+"%: "+Math.round(v.w*pc/100)+" × "+Math.round(v.h*pc/100); });
    return {headline:key.replace("x"," × ")+(names[key]? " — "+names[key] : ""), text:"Aspect ratio: "+rw+" : "+rh+" ("+uFmt(v.w/v.h,4)+")\nMegapixels: "+uFmt(v.w*v.h/1e6,3)+" MP\n\nScaled versions:\n"+pcts.join("\n"), stats:[[uFmt(v.w*v.h/1e6,2)+" MP","Pixels"],[rw+" : "+rh,"Aspect"],[names[key]||"Custom","Name"]]};
  }});
  BUILDERS["dpi-calculator"](hosts.dpi);
  BUILDERS["viewport-calculator"](hosts.viewport);
  modeSel.addEventListener("change", function(){
    ["resolution","dpi","viewport"].forEach(function(m){ hosts[m].style.display=m===modeSel.value? "":"none"; });
  });
};

BUILDERS["scientific-calculator"]=function(root){ uSciCalc(root,true); };

BUILDERS["scientific-calculator-pro"]=function(root){ uSciCalc(root,true); };


/* ---------- Percentages, ratios, averages ---------- */
BUILDERS["percentage-calculator"]=function(root){
  uCalc(root,{title:"Percentage calculator — three questions at once", fields:[
    {k:"x", label:"X", def:15},
    {k:"y", label:"Y", def:240}
  ], compute:function(v){
    if(isNaN(v.x)||isNaN(v.y)) throw new Error("Enter both numbers.");
    if(v.y===0) throw new Error("Y can't be 0 for the second and third answers.");
    var a=v.x/100*v.y, b=v.x/v.y*100, c=v.x/(v.y/100);
    return {headline:uFmt(v.x)+"% of "+uFmt(v.y)+" = "+uFmt(a),
      text:"1 · What is "+uFmt(v.x)+"% of "+uFmt(v.y)+"?  →  "+uFmt(a)+"\n2 · "+uFmt(v.x)+" is what % of "+uFmt(v.y)+"?  →  "+uFmt(b)+"%\n3 · "+uFmt(v.x)+" is "+uFmt(v.y)+"% of what?  →  "+uFmt(c),
      stats:[[uFmt(a),"X% of Y"],[uFmt(b)+"%","X as % of Y"],[uFmt(c),"X is Y% of"]]};
  }});
};

BUILDERS["percentage-change"]=function(root){
  uCalc(root,{title:"Percentage change", fields:[
    {k:"old", label:"Original value", def:80},
    {k:"nw", label:"New value", def:100}
  ], compute:function(v){
    if(isNaN(v.old)||isNaN(v.nw)) throw new Error("Enter both values.");
    if(v.old===0) throw new Error("The original value can't be 0.");
    var diff=v.nw-v.old, pct=diff/Math.abs(v.old)*100;
    return {headline:(pct>=0? "▲ +":"▼ ")+uFmt(pct)+"%", text:"Change: "+uFmt(diff)+"\nMultiplier: × "+uFmt(v.nw/v.old,6)+"\n"+uFmt(v.nw)+" is "+uFmt(v.nw/Math.abs(v.old)*100)+"% of "+uFmt(v.old)+".\nReverse check: going back from "+uFmt(v.nw)+" to "+uFmt(v.old)+" is "+uFmt((v.old-v.nw)/Math.abs(v.nw)*100)+"% — percentage changes aren't symmetric.", stats:[[uFmt(pct)+"%","Change"],[uFmt(diff),"Difference"],["× "+uFmt(v.nw/v.old,4),"Multiplier"]]};
  }});
};

BUILDERS["ratio-calculator"]=function(root){
  uCalc(root,{title:"Ratio calculator — simplify & scale", fields:[
    {k:"a", label:"Ratio A", def:16},
    {k:"b", label:"Ratio B", def:9},
    {k:"total", label:"Scale so A + B equals (optional)", def:2500}
  ], compute:function(v){
    if(!(v.a>0)||!(v.b>0)) throw new Error("Both ratio parts must be above 0.");
    var lines=[];
    var ra, rb;
    if(Math.round(v.a)===v.a&&Math.round(v.b)===v.b){ var g=uGcd(v.a,v.b); ra=v.a/g; rb=v.b/g; lines.push("Simplified: "+ra+" : "+rb+"  (divided by GCD "+g+")"); }
    else { var m=Math.min(v.a,v.b); ra=v.a/m; rb=v.b/m; lines.push("Simplified: "+uFmt(ra,4)+" : "+uFmt(rb,4)); }
    lines.push("Decimal: "+uFmt(v.a/v.b,6)+" : 1   ·   A is "+uFmt(v.a/(v.a+v.b)*100,2)+"% of the whole, B is "+uFmt(v.b/(v.a+v.b)*100,2)+"%");
    if(v.total>0){ var sa=v.total*ra/(ra+rb), sb=v.total*rb/(ra+rb); lines.push("", "Scaled to a total of "+uFmt(v.total)+":  A = "+uFmt(sa)+"  ·  B = "+uFmt(sb)); }
    lines.push("", "Equivalent ratios: "+[2,3,4,5,10].map(function(k){ return uFmt(ra*k,0)+" : "+uFmt(rb*k,0); }).join("   "));
    return {headline:uFmt(v.a)+" : "+uFmt(v.b)+"  =  "+uFmt(ra,4)+" : "+uFmt(rb,4), text:lines.join("\n"), stats:[[uFmt(ra,4)+" : "+uFmt(rb,4),"Simplified"],[uFmt(v.a/(v.a+v.b)*100,1)+"%","A share"]]};
  }});
};

BUILDERS["proportion-calculator"]=function(root){
  uCalc(root,{title:"Proportion solver — A : B = C : D, leave one blank", fields:[
    {k:"a", label:"A", def:3},
    {k:"b", label:"B", def:4},
    {k:"c", label:"C", def:6},
    {k:"d", label:"D (leave empty to solve)", def:""}
  ], compute:function(v){
    var vals=[v.a,v.b,v.c,v.d], names=["A","B","C","D"];
    var blanks=vals.map(function(x,i){ return isNaN(x)? i:-1; }).filter(function(i){ return i>=0; });
    if(blanks.length!==1) throw new Error("Fill in exactly three of the four values — the blank one gets solved.");
    var a=v.a,b=v.b,c=v.c,d=v.d, solved;
    if(blanks[0]===0){ a=b*c/d; solved=a; }
    if(blanks[0]===1){ b=a*d/c; solved=b; }
    if(blanks[0]===2){ c=a*d/b; solved=c; }
    if(blanks[0]===3){ d=b*c/a; solved=d; }
    if(!isFinite(solved)) throw new Error("That proportion has no finite solution (division by zero).");
    return {headline:names[blanks[0]]+" = "+uFmt(solved,8), text:"Solved proportion: "+uFmt(a,6)+" : "+uFmt(b,6)+"  =  "+uFmt(c,6)+" : "+uFmt(d,6)+"\nCheck: A × D = "+uFmt(a*d,6)+"  ·  B × C = "+uFmt(b*c,6)+" — cross-products match.\nAs a percentage: A is "+uFmt(a/b*100,4)+"% of B; C is "+uFmt(c/d*100,4)+"% of D.", stats:[[uFmt(solved,6),names[blanks[0]]],[uFmt(a/b,4),"A : B ratio"]]};
  }});
};

BUILDERS["average-calculator"]=function(root){
  numTool(root,{title:"Average (mean), median, mode & more", sample:"72, 85, 90, 65, 85, 78, 92, 85",
    transform:function(nums){
      var s=dStatsCalc(nums);
      var geo=null, harm=null;
      if(s.min>0){ geo=Math.exp(nums.reduce(function(a,x){ return a+Math.log(x); },0)/s.n); harm=s.n/nums.reduce(function(a,x){ return a+1/x; },0); }
      var lines=["Mean (average): "+dFmt(s.mean), "Median:         "+dFmt(s.median), "Mode:           "+(s.modes.length? s.modes.map(dFmt).join(", ") : "none"), "Sum:            "+dFmt(s.sum), "Count:          "+s.n, "Minimum:        "+dFmt(s.min), "Maximum:        "+dFmt(s.max), "Range:          "+dFmt(s.range)];
      if(geo!=null){ lines.push("Geometric mean: "+dFmt(geo), "Harmonic mean:  "+dFmt(harm)); }
      else lines.push("", "Geometric & harmonic means need all values above 0.");
      return {text:lines.join("\n"), stats:kvStats([[dFmt(s.mean),"Mean"],[dFmt(s.median),"Median"],[s.n,"Count"],[dFmt(s.sum),"Sum"]])};
    }});
};

BUILDERS["weighted-average"]=function(root){
  textTool(root,{title:"Weighted average — one “value, weight” pair per line", sample:"90, 3\n75, 1\n82, 2", placeholder:"value, weight — one pair per line…",
    transform:function(txt){
      var pairs=[], bad=0;
      txt.split(/\n/).forEach(function(line){
        var m=line.trim().match(/^(-?[\d.]+)\s*[,x×]\s*(-?[\d.]+)$/i);
        if(!line.trim()) return;
        if(m) pairs.push([parseFloat(m[1]), parseFloat(m[2])]); else bad++;
      });
      if(!pairs.length) throw new Error("No pairs found — use lines like “90, 3” (value, weight).");
      var tw=pairs.reduce(function(a,p){ return a+p[1]; },0);
      if(tw===0) throw new Error("The weights add up to 0.");
      var wsum=pairs.reduce(function(a,p){ return a+p[0]*p[1]; },0);
      var plain=pairs.reduce(function(a,p){ return a+p[0]; },0)/pairs.length;
      var lines=pairs.map(function(p,i){ return "Value "+uFmt(p[0])+" × weight "+uFmt(p[1])+" = "+uFmt(p[0]*p[1])+"  ("+uFmt(p[1]/tw*100,1)+"% of total weight)"; });
      lines.push("", "Weighted average: "+uFmt(wsum/tw,6), "Plain (unweighted) average of the values: "+uFmt(plain,6));
      if(bad) lines.push("("+bad+" line(s) didn't parse and were ignored.)");
      return {text:lines.join("\n"), stats:kvStats([[uFmt(wsum/tw,4),"Weighted avg"],[pairs.length,"Pairs"],[uFmt(tw),"Total weight"]])};
    }});
};

/* ---------- Maths ---------- */
BUILDERS["prime-checker"]=function(root){
  textTool(root,{title:"Is it prime? Plus factorisation", sample:"97", inputLabel:"Number",
    transform:function(txt){
      var n=Number(String(txt).trim());
      if(!isFinite(n)||Math.round(n)!==n) throw new Error("Enter a whole number.");
      if(n<2) return {text:uFmt(n,0)+" is neither prime nor composite (primes start at 2).", stats:kvStats([[uFmt(n,0),"Number"],["—","Prime?"]])};
      if(n>1e15) throw new Error("Keep it at or below 1,000,000,000,000,000 for instant factorisation.");
      var factors=[], m=n;
      for(var p=2;p*p<=m;p+= (p===2?1:2)){ while(m%p===0){ factors.push(p); m/=p; } }
      if(m>1) factors.push(m);
      var isPrime=factors.length===1;
      function isP(x){ if(x<2) return false; for(var q=2;q*q<=x;q+= (q===2?1:2)) if(x%q===0) return false; return true; }
      var next=n+1; while(!isP(next)) next++;
      var prev=n-1; while(prev>=2&&!isP(prev)) prev--;
      var lines=[];
      lines.push(isPrime? n+" is PRIME — its only factors are 1 and itself." : n+" is composite.");
      if(!isPrime) lines.push("Prime factorisation: "+factors.join(" × "));
      var divisors=[]; for(var d=1;d*d<=n;d++){ if(n%d===0){ divisors.push(d); if(d*d!==n) divisors.push(n/d); } }
      divisors.sort(function(a,b){ return a-b; });
      lines.push("Divisors ("+divisors.length+"): "+divisors.slice(0,60).join(", ")+(divisors.length>60? " …":""));
      lines.push("Next prime: "+next+(prev>=2? "  ·  Previous prime: "+prev : ""));
      return {text:lines.join("\n"), stats:kvStats([[isPrime?"Yes":"No","Prime"],[divisors.length,"Divisors"],[next,"Next prime"]])};
    }});
};

BUILDERS["gcd-lcm"]=function(root){
  textTool(root,{title:"GCD & LCM of two or more whole numbers", sample:"12, 18, 24", inputLabel:"Numbers (comma or space separated)",
    transform:function(txt){
      var nums=txt.split(/[,\s]+/).filter(Boolean).map(Number);
      if(nums.length<2||nums.some(function(x){ return !isFinite(x)||Math.round(x)!==x; })) throw new Error("Enter at least two whole numbers, e.g. 12, 18, 24.");
      var g=nums.reduce(function(a,x){ return uGcd(a,x); },0);
      var l=nums.reduce(function(a,x){ return uLcm(a,x); },1);
      return {text:"Greatest common divisor (GCD): "+uFmt(g,0)+"\nLowest common multiple (LCM): "+uFmt(l,0)+"\nThe numbers are "+(g===1? "coprime (no common factor above 1)." : "not coprime — they share the factor "+g+".")+"\nCheck (for the first two): GCD × LCM = "+uFmt(uGcd(nums[0],nums[1])*uLcm(nums[0],nums[1]),0)+" = "+uFmt(nums[0],0)+" × "+uFmt(nums[1],0)+".",
        stats:kvStats([[uFmt(g,0),"GCD"],[uFmt(l,0),"LCM"],[nums.length,"Numbers"]])};
    }});
};

BUILDERS["factorial-calculator"]=function(root){
  textTool(root,{title:"Factorial — exact, with BigInt", sample:"20", inputLabel:"n (0 – 5000)",
    transform:function(txt){
      var n=Number(String(txt).trim());
      if(!isFinite(n)||Math.round(n)!==n||n<0) throw new Error("Enter a whole number ≥ 0.");
      if(n>5000) throw new Error("Cap is 5,000! — that's already a 21,000-digit number.");
      var r=1n; for(var i=2n;i<=BigInt(n);i++) r*=i;
      var str=r.toString();
      var zeros=0, m=n; while(m>=5){ m=Math.floor(m/5); zeros+=m; }
      return {text:n+"! = "+(str.length>400? str.slice(0,200)+" … "+str.slice(-100)+"  (full value is "+str.length+" digits — download for all of it)" : str)+"\n\nDigits: "+str.length+"\nTrailing zeros: "+zeros+"  (Legendre: ⌊n/5⌋ + ⌊n/25⌋ + …)\nDouble factorial n!! and gamma Γ(n+1) = n! for whole n.",
        stats:kvStats([[str.length,"Digits"],[zeros,"Trailing zeros"],[n,"n"]])};
    }});
};

BUILDERS["exponent-calculator"]=function(root){
  uCalc(root,{title:"Exponents & powers", fields:[
    {k:"base", label:"Base", def:2},
    {k:"exp", label:"Exponent", def:10}
  ], compute:function(v){
    if(isNaN(v.base)||isNaN(v.exp)) throw new Error("Enter a base and an exponent.");
    var r=Math.pow(v.base, v.exp);
    var lines=["Square ("+uFmt(v.base)+"²): "+uFmt(v.base*v.base,8), "Cube ("+uFmt(v.base)+"³): "+uFmt(Math.pow(v.base,3),8), "Square root: "+(v.base<0? "— (negative base)" : uFmt(Math.sqrt(v.base),8)), "Reciprocal (⁻¹): "+(v.base===0? "— (division by zero)" : uFmt(1/v.base,8)), "", "Powers of "+uFmt(v.base)+": "+[0,1,2,3,4,5,6,7,8].map(function(k){ return uFmt(v.base)+"^"+k+"="+uFmt(Math.pow(v.base,k),6); }).join("  ·  ")];
    return {headline:uFmt(v.base)+" ^ "+uFmt(v.exp)+"  =  "+uFmt(r,10), text:lines.join("\n"), stats:[[uFmt(r,8),"Result"],[uFmt(v.base*v.base,6),"Squared"]]};
  }});
};

BUILDERS["logarithm-calculator"]=function(root){
  uCalc(root,{title:"Logarithms in any base", fields:[
    {k:"x", label:"Value (x)", def:1000},
    {k:"base", label:"Base", def:10}
  ], compute:function(v){
    if(!(v.x>0)) throw new Error("Logarithms need a value above 0.");
    if(!(v.base>0)||v.base===1) throw new Error("The base must be above 0 and not equal to 1.");
    var r=Math.log(v.x)/Math.log(v.base);
    return {headline:"log"+(v.base===10?"₁₀":v.base===2?"₂":"")+ " ("+uFmt(v.x)+")  =  "+uFmt(r,10),
      text:"log base "+uFmt(v.base)+" of "+uFmt(v.x)+" = "+uFmt(r,10)+"\nNatural log (ln, base e): "+uFmt(Math.log(v.x),10)+"\nlog₁₀: "+uFmt(Math.log10(v.x),10)+"\nlog₂: "+uFmt(Math.log2(v.x),10)+"\nCheck: "+uFmt(v.base)+" ^ "+uFmt(r,6)+" = "+uFmt(Math.pow(v.base,r),6)+"\nAntilog: "+uFmt(v.base)+" raised to your result returns "+uFmt(v.x)+".",
      stats:[[uFmt(r,8),"Result"],[uFmt(Math.log(v.x),6),"ln"],[uFmt(Math.log2(v.x),6),"log₂"]]};
  }});
};

BUILDERS["modulo-calculator"]=function(root){
  uCalc(root,{title:"Modulo & remainder", fields:[
    {k:"a", label:"Dividend (a)", def:17},
    {k:"n", label:"Divisor (n)", def:5}
  ], compute:function(v){
    if(isNaN(v.a)||isNaN(v.n)) throw new Error("Enter both numbers.");
    if(v.n===0) throw new Error("The divisor can't be 0.");
    var rem=v.a%v.n;
    var floorMod=((v.a%v.n)+v.n)%v.n;
    var q=Math.trunc(v.a/v.n);
    return {headline:uFmt(v.a)+" mod "+uFmt(v.n)+"  =  "+uFmt(floorMod),
      text:"Division: "+uFmt(v.a)+" ÷ "+uFmt(v.n)+" = "+uFmt(v.a/v.n,8)+"\nQuotient (truncated): "+uFmt(q,0)+"  ·  remainder (JS % operator): "+uFmt(rem)+"\nFloor modulo (always the sign of the divisor — used in maths & Python): "+uFmt(floorMod)+"\nSo "+uFmt(v.a)+" = "+uFmt(v.n)+" × "+uFmt(Math.floor(v.a/v.n),0)+" + "+uFmt(floorMod)+".\nClock example: "+uFmt(v.a)+" mod 12 lands on "+uFmt(((v.a%12)+12)%12,0)+" of a 12-hour clock.",
      stats:[[uFmt(floorMod),"mod (floor)"],[uFmt(rem),"Remainder"],[uFmt(q,0),"Quotient"]]};
  }});
};

BUILDERS["quadratic-solver"]=function(root){
  uCalc(root,{title:"Quadratic solver — ax² + bx + c = 0", fields:[
    {k:"a", label:"a", def:1},
    {k:"b", label:"b", def:-5},
    {k:"c", label:"c", def:6}
  ], compute:function(v){
    var a=v.a,b=v.b,c=v.c;
    if(a===0||isNaN(a)||isNaN(b)||isNaN(c)) throw new Error("a must not be 0 — otherwise it isn't quadratic.");
    var disc=b*b-4*a*c, vx=-b/(2*a), vy=c-b*b/(4*a);
    var lines=["Discriminant Δ = b² − 4ac = "+uFmt(disc,8)];
    var headline;
    if(disc>0){ var r1=(-b+Math.sqrt(disc))/(2*a), r2=(-b-Math.sqrt(disc))/(2*a); headline="x = "+uFmt(r1,8)+"  or  x = "+uFmt(r2,8); lines.push("Two real roots: x₁ = "+uFmt(r1,10)+", x₂ = "+uFmt(r2,10)); lines.push("Sum of roots (−b/a): "+uFmt(r1+r2,8)+"  ·  Product (c/a): "+uFmt(r1*r2,8)); }
    else if(disc===0){ headline="x = "+uFmt(-b/(2*a),8)+" (repeated)"; lines.push("One repeated root: x = "+uFmt(-b/(2*a),10)); }
    else { var re=-b/(2*a), im=Math.sqrt(-disc)/(2*a); headline="x = "+uFmt(re,6)+" ± "+uFmt(Math.abs(im),6)+"i"; lines.push("No real roots — complex roots: x = "+uFmt(re,10)+" ± "+uFmt(Math.abs(im),10)+"i"); }
    lines.push("Vertex: ("+uFmt(vx,6)+", "+uFmt(vy,6)+") — the parabola "+(a>0? "opens up (minimum)" : "opens down (maximum)")+".");
    lines.push("y-intercept: (0, "+uFmt(c,6)+")");
    return {headline:headline, text:lines.join("\n"), stats:[[uFmt(disc,6),"Δ discriminant"],[uFmt(vx,4),"Vertex x"],[uFmt(vy,4),"Vertex y"]]};
  }});
};

BUILDERS["fraction-calculator"]=function(root){
  uCalc(root,{title:"Fraction calculator", fields:[
    {k:"n1", label:"First numerator", def:1},
    {k:"d1", label:"First denominator", def:2},
    {k:"op", label:"Operation", type:"select", def:"+", opts:[["+","Add +"],["-","Subtract −"],["*","Multiply ×"],["/","Divide ÷"],["s","Simplify first fraction only"]]},
    {k:"n2", label:"Second numerator", def:1},
    {k:"d2", label:"Second denominator", def:3}
  ], compute:function(v){
    function frac(n,d){
      if(d===0) throw new Error("A denominator can't be 0.");
      if(d<0){ n=-n; d=-d; }
      var g=uGcd(Math.round(n), Math.round(d));
      if(Math.round(n)===n&&Math.round(d)===d){ n/=g; d/=g; }
      return [n,d];
    }
    function fmtF(f){
      var n=f[0], d=f[1];
      if(d===1) return uFmt(n,0);
      var whole=Math.trunc(n/d), rem=n-whole*d;
      var s=uFmt(n,0)+"/"+uFmt(d,0);
      if(Math.abs(n)>d&&rem!==0) s+="  =  "+whole+" "+Math.abs(rem)+"/"+uFmt(d,0)+" (mixed)";
      return s+"  ≈ "+uFmt(n/d,8);
    }
    var f1=frac(v.n1, v.d1);
    if(v.op==="s") return {headline:uFmt(v.n1,0)+"/"+uFmt(v.d1,0)+"  =  "+fmtF(f1), text:"Simplified by dividing top and bottom by their GCD.\nAs a decimal: "+uFmt(f1[0]/f1[1],10)+"\nAs a percentage: "+uFmt(f1[0]/f1[1]*100,4)+"%", stats:[[uFmt(f1[0]/f1[1],6),"Decimal"],[uFmt(f1[0]/f1[1]*100,2)+"%","Percent"]]};
    var f2=frac(v.n2, v.d2), r;
    if(v.op==="+") r=frac(f1[0]*f2[1]+f2[0]*f1[1], f1[1]*f2[1]);
    else if(v.op==="-") r=frac(f1[0]*f2[1]-f2[0]*f1[1], f1[1]*f2[1]);
    else if(v.op==="*") r=frac(f1[0]*f2[0], f1[1]*f2[1]);
    else { if(f2[0]===0) throw new Error("Can't divide by a zero fraction."); r=frac(f1[0]*f2[1], f1[1]*f2[0]); }
    return {headline:fmtF(f1)+"  "+({"+" : "+", "-":"−", "*":"×", "/":"÷"})[v.op]+"  "+fmtF(f2)+"  =  "+fmtF(r), text:"Result: "+fmtF(r)+"\nDecimal: "+uFmt(r[0]/r[1],10)+"\nPercentage: "+uFmt(r[0]/r[1]*100,4)+"%", stats:[[uFmt(r[0]/r[1],8),"Decimal"],[r[0]+"/"+r[1],"Fraction"]]};
  }});
};

BUILDERS["simple-interest"]=function(root){
  uCalc(root,{title:"Simple interest — I = P × r × t", fields:[
    {k:"P", label:"Principal", def:10000},
    {k:"r", label:"Annual rate (%)", def:5},
    {k:"t", label:"Time (years)", def:3}
  ], compute:function(v){
    if(isNaN(v.P)||isNaN(v.r)||isNaN(v.t)) throw new Error("Fill in principal, rate and time.");
    var I=v.P*v.r/100*v.t;
    return {headline:"Interest: "+uMoney(I)+"  ·  Total: "+uMoney(v.P+I), text:"Interest per year: "+uMoney(v.P*v.r/100)+"\nInterest per month: "+uMoney(I/(v.t*12||1))+"\nFormula: "+uMoney(v.P)+" × "+uFmt(v.r)+"% × "+uFmt(v.t)+" years. Simple interest is paid only on the original principal — no compounding.", stats:[[uMoney(I),"Interest"],[uMoney(v.P+I),"Final amount"],[uFmt(v.r)+"%","Rate"]]};
  }});
};

BUILDERS["compound-interest"]=function(root){
  uCalc(root,{title:"Compound interest — with yearly growth", fields:[
    {k:"P", label:"Starting amount", def:10000},
    {k:"r", label:"Annual return (%)", def:7},
    {k:"yrs", label:"Years", def:10},
    {k:"n", label:"Compounding", type:"select", num:true, def:12, opts:[[1,"Yearly"],[2,"Half-yearly"],[4,"Quarterly"],[12,"Monthly"],[365,"Daily"]]},
    {k:"pmt", label:"Extra contribution per month", def:0}
  ], compute:function(v){
    if(isNaN(v.P)||isNaN(v.r)||!(v.yrs>0)) throw new Error("Fill in amount, rate and years.");
    var n=v.n||12, r=v.r/100;
    var base=v.P*Math.pow(1+r/n, n*v.yrs);
    var months=Math.round(v.yrs*12), rm=r/12, bal=v.P, rows=[];
    for(var mo=1;mo<=months;mo++){
      bal=bal*(1+rm)+(v.pmt||0);
      if(mo%12===0) rows.push("Year "+String(mo/12).padEnd(3)+uMoney(bal));
    }
    var fv= v.pmt? bal : base;
    var contributed=v.P+(v.pmt||0)*months;
    return {headline:"Final amount: "+uMoney(fv), text:(rows.length? rows.join("\n")+"\n\n" : "")+"You put in: "+uMoney(contributed)+"\nGrowth (interest): "+uMoney(fv-contributed)+"\nThe starting amount alone (no contributions) grows to "+uMoney(base)+".\nContributions are simulated monthly at the same annual rate.", stats:[[uMoney(fv),"Final"],[uMoney(fv-contributed),"Interest earned"],[uMoney(contributed),"Contributed"]]};
  }});
};

BUILDERS["cagr-calculator"]=function(root){
  uCalc(root,{title:"CAGR — compound annual growth rate", fields:[
    {k:"b", label:"Beginning value", def:10000},
    {k:"e", label:"Ending value", def:25000},
    {k:"yrs", label:"Years", def:5}
  ], compute:function(v){
    if(!(v.b>0)||!(v.e>0)||!(v.yrs>0)) throw new Error("All values must be above 0.");
    var cagr=(Math.pow(v.e/v.b, 1/v.yrs)-1)*100;
    return {headline:"CAGR: "+uFmt(cagr)+"% per year", text:"Total growth: "+uFmt((v.e/v.b-1)*100)+"%  (× "+uFmt(v.e/v.b,4)+")\nAt this rate money doubles every "+(cagr>0? uFmt(Math.log(2)/Math.log(1+cagr/100))+" years" : "— (no growth)")+".\nCheck: "+uMoney(v.b)+" growing at "+uFmt(cagr,4)+"% for "+uFmt(v.yrs)+" years = "+uMoney(v.b*Math.pow(1+cagr/100, v.yrs))+".", stats:[[uFmt(cagr)+"%","CAGR"],[uFmt((v.e/v.b-1)*100)+"%","Total growth"]]};
  }});
};

BUILDERS["loan-calculator"]=function(root){
  uCalc(root,{title:"Loan calculator — payment, interest & yearly balances", fields:[
    {k:"P", label:"Loan amount", def:25000},
    {k:"r", label:"Annual interest rate (%)", def:6.5},
    {k:"yrs", label:"Term (years)", def:5}
  ], compute:function(v){
    if(!(v.P>0)||isNaN(v.r)||!(v.yrs>0)) throw new Error("Enter an amount above 0, a rate and a term.");
    var months=Math.round(v.yrs*12), L=uLoanCompute(v.P, v.r, months);
    var am=uAmortYearly(v.P, v.r, Math.ceil(v.yrs), L.pay);
    return {headline:"Monthly payment: "+uMoney(L.pay), text:"Total repaid: "+uMoney(L.total)+"\nTotal interest: "+uMoney(L.interest)+" ("+uFmt(L.interest/L.total*100,1)+"% of everything you pay)\nPayments: "+months+"\n\n"+am.rows.join("\n"), stats:[[uMoney(L.pay),"Monthly"],[uMoney(L.interest),"Interest"],[uMoney(L.total),"Total repaid"]]};
  }});
};

BUILDERS["emi-calculator"]=function(root){
  uCalc(root,{title:"EMI calculator — equated monthly instalment", fields:[
    {k:"P", label:"Loan amount", def:500000},
    {k:"r", label:"Annual interest rate (%)", def:9},
    {k:"mo", label:"Tenure (months)", def:60}
  ], compute:function(v){
    if(!(v.P>0)||isNaN(v.r)||!(v.mo>0)) throw new Error("Enter an amount above 0, a rate and a tenure in months.");
    var L=uLoanCompute(v.P, v.r, Math.round(v.mo));
    var firstInt=v.P*v.r/100/12;
    return {headline:"EMI: "+uMoney(L.pay)+" / month", text:"Total payable: "+uMoney(L.total)+"\nTotal interest: "+uMoney(L.interest)+"\nFirst month: "+uMoney(firstInt)+" of your EMI is interest, "+uMoney(L.pay-firstInt)+" is principal. The interest share shrinks every month as the balance falls.\nFormula: EMI = P · r · (1+r)ⁿ / ((1+r)ⁿ − 1), with r the monthly rate.", stats:[[uMoney(L.pay),"EMI"],[uMoney(L.interest),"Interest"],[uMoney(L.total),"Total payable"]]};
  }});
};

BUILDERS["mortgage-calculator"]=function(root){
  uCalc(root,{title:"Mortgage calculator — the full monthly picture", fields:[
    {k:"price", label:"Home price", def:400000},
    {k:"downPct", label:"Down payment (%)", def:20},
    {k:"r", label:"Annual interest rate (%)", def:5.5},
    {k:"yrs", label:"Term (years)", def:30},
    {k:"tax", label:"Property tax per year", def:3600},
    {k:"ins", label:"Home insurance per year", def:1200}
  ], compute:function(v){
    if(!(v.price>0)||isNaN(v.r)||!(v.yrs>0)) throw new Error("Enter a price, rate and term.");
    var down=v.price*v.downPct/100, P=v.price-down, months=Math.round(v.yrs*12);
    var L=uLoanCompute(P, v.r, months);
    var monthly=L.pay + v.tax/12 + v.ins/12;
    return {headline:"Monthly payment: "+uMoney(monthly), text:"Loan amount: "+uMoney(P)+"  (down payment "+uMoney(down)+")\n  Principal & interest: "+uMoney(L.pay)+"\n  Property tax:         "+uMoney(v.tax/12)+" / month\n  Insurance:            "+uMoney(v.ins/12)+" / month\nTotal interest over "+uFmt(v.yrs,0)+" years: "+uMoney(L.interest)+"\nTotal cost of the home: "+uMoney(v.price+L.interest+v.tax*v.yrs+v.ins*v.yrs)+" (price + interest + tax + insurance)", stats:[[uMoney(monthly),"Monthly total"],[uMoney(P),"Loan"],[uMoney(L.interest),"Interest"]]};
  }});
};

BUILDERS["discount-calculator"]=function(root){
  uCalc(root,{title:"Discount calculator — stacked discounts & tax", fields:[
    {k:"price", label:"Original price", def:120},
    {k:"d1", label:"Discount (%)", def:25},
    {k:"d2", label:"Extra discount (%) — 0 for none", def:0},
    {k:"tax", label:"Sales tax / VAT added after (%)", def:0}
  ], compute:function(v){
    if(isNaN(v.price)||isNaN(v.d1)) throw new Error("Enter a price and a discount.");
    var after1=v.price*(1-v.d1/100), after2=after1*(1-(v.d2||0)/100);
    var withTax=after2*(1+(v.tax||0)/100);
    var eff=(1-after2/v.price)*100;
    return {headline:"You pay: "+uMoney(withTax), text:"After "+uFmt(v.d1)+"% off: "+uMoney(after1)+(v.d2? "\nAfter the extra "+uFmt(v.d2)+"% off: "+uMoney(after2)+" — stacked discounts multiply, so the effective discount is "+uFmt(eff,2)+"%, not "+uFmt(v.d1+v.d2)+"%." : "")+(v.tax? "\nAfter "+uFmt(v.tax)+"% tax: "+uMoney(withTax) : "")+"\nYou save "+uMoney(v.price-after2)+" before tax.", stats:[[uMoney(withTax),"Final price"],[uMoney(v.price-after2),"Saved"],[uFmt(eff,1)+"%","Effective off"]]};
  }});
};

BUILDERS["tip-calculator"]=function(root){
  uCalc(root,{title:"Tip calculator", fields:[
    {k:"bill", label:"Bill amount", def:86.40},
    {k:"tip", label:"Tip (%)", def:18},
    {k:"people", label:"People splitting", def:2}
  ], compute:function(v){
    if(isNaN(v.bill)||isNaN(v.tip)||!(v.people>=1)) throw new Error("Enter the bill, tip % and at least 1 person.");
    var tipAmt=v.bill*v.tip/100, total=v.bill+tipAmt;
    return {headline:"Total: "+uMoney(total)+"  ·  "+uMoney(total/v.people)+" each", text:"Tip: "+uMoney(tipAmt)+" ("+uMoney(tipAmt/v.people)+" each)\nQuick table for this bill:\n"+[10,12,15,18,20,22,25].map(function(pc){ return "  "+pc+"% → tip "+uMoney(v.bill*pc/100)+", total "+uMoney(v.bill*(1+pc/100)); }).join("\n"), stats:[[uMoney(tipAmt),"Tip"],[uMoney(total),"Total"],[uMoney(total/v.people),"Per person"]]};
  }});
};

BUILDERS["split-bill"]=function(root, preset){
  var showTipTable=preset&&preset.show==="tiptable";
  var tipTable=el("div");
  uCalc(root,{title:"Split the bill — tax, tip & shares", fields:[
    {k:"total", label:"Bill subtotal", def:120},
    {k:"tax", label:"Tax (%)", def:8},
    {k:"tip", label:"Tip (%)", def:15},
    {k:"people", label:"People", def:4}
  ], compute:function(v){
    if(isNaN(v.total)||!(v.people>=1)) throw new Error("Enter the bill and at least 1 person.");
    var taxAmt=v.total*(v.tax||0)/100, tipAmt=v.total*(v.tip||0)/100, grand=v.total+taxAmt+tipAmt;
    var rows=[10,12,15,18,20,22,25].map(function(pc){
      var tip=v.total*pc/100, tot=v.total+taxAmt+tip;
      return {pc:pc, tip:tip, tot:tot, each:tot/v.people};
    });
    tipTable.innerHTML="<table style='width:100%;border-collapse:collapse;font-size:13.5px'><tr><th style='text-align:left;padding:6px 4px;border-bottom:2px solid var(--line2)'>Tip</th><th style='text-align:right;padding:6px 4px;border-bottom:2px solid var(--line2)'>Tip amount</th><th style='text-align:right;padding:6px 4px;border-bottom:2px solid var(--line2)'>Grand total</th><th style='text-align:right;padding:6px 4px;border-bottom:2px solid var(--line2)'>Per person</th></tr>"+rows.map(function(r){
      return "<tr"+(r.pc===(v.tip||0)? " style='font-weight:700'" : "")+"><td style='padding:6px 4px;border-bottom:1px solid var(--line)'>"+r.pc+"%</td><td style='padding:6px 4px;border-bottom:1px solid var(--line);text-align:right'>"+uMoney(r.tip)+"</td><td style='padding:6px 4px;border-bottom:1px solid var(--line);text-align:right'>"+uMoney(r.tot)+"</td><td style='padding:6px 4px;border-bottom:1px solid var(--line);text-align:right'>"+uMoney(r.each)+"</td></tr>";
    }).join("")+"</table>";
    return {headline:uMoney(grand/v.people)+" per person", text:"Subtotal: "+uMoney(v.total)+"\nTax ("+uFmt(v.tax||0)+"%): "+uMoney(taxAmt)+"\nTip ("+uFmt(v.tip||0)+"%): "+uMoney(tipAmt)+"\nGrand total: "+uMoney(grand)+"\nEach person's share of the tip alone: "+uMoney(tipAmt/v.people)+"\n\nTip table (10–25%) for this bill — see below:\n"+rows.map(function(r){ return "  "+r.pc+"% → tip "+uMoney(r.tip)+", total "+uMoney(r.tot)+", "+uMoney(r.each)+" each"; }).join("\n"), stats:[[uMoney(grand),"Grand total"],[uMoney(grand/v.people),"Each"],[uMoney(tipAmt),"Tip total"]]};
  }});
  var tp=panel("Tip table — 10% to 25%");
  tp.appendChild(el("div","hint","Tip percentages for this bill, with tax included in the totals. The row matching your chosen tip % is bold."));
  tp.appendChild(tipTable); root.appendChild(tp);
  if(showTipTable) setTimeout(function(){ tp.scrollIntoView({block:"start"}); }, 60);
};

BUILDERS["vat-calculator"]=function(root){
  uCalc(root,{title:"VAT calculator — add or remove VAT", fields:[
    {k:"amt", label:"Amount", def:100},
    {k:"rate", label:"VAT rate (%)", def:20},
    {k:"mode", label:"Amount is", type:"select", def:"net", opts:[["net","Net — add VAT"],["gross","Gross — VAT already included"]]}
  ], compute:function(v){
    if(isNaN(v.amt)||isNaN(v.rate)) throw new Error("Enter an amount and a VAT rate.");
    var net, vat, gross;
    if(v.mode==="net"){ net=v.amt; vat=net*v.rate/100; gross=net+vat; }
    else { gross=v.amt; net=gross/(1+v.rate/100); vat=gross-net; }
    return {headline:"Gross: "+uMoney(gross)+"  ·  VAT: "+uMoney(vat), text:"Net (before VAT):   "+uMoney(net)+"\nVAT at "+uFmt(v.rate)+"%:        "+uMoney(vat)+"\nGross (with VAT):   "+uMoney(gross)+"\nCommon rates: UK 20% · Germany 19% · France 20% · Spain 21% · Ireland 23% · UAE 5% · India GST 18% (typical).", stats:[[uMoney(net),"Net"],[uMoney(vat),"VAT"],[uMoney(gross),"Gross"]]};
  }});
};

BUILDERS["unit-price"]=function(root){
  uCalc(root,{title:"Unit price — which pack is actually cheaper?", fields:[
    {k:"p1", label:"Item A — price", def:4.50},
    {k:"q1", label:"Item A — quantity (g, ml, count…)", def:500},
    {k:"p2", label:"Item B — price", def:7.20},
    {k:"q2", label:"Item B — quantity (same unit as A)", def:750}
  ], compute:function(v){
    if(!(v.q1>0)||!(v.q2>0)||isNaN(v.p1)||isNaN(v.p2)) throw new Error("Quantities must be above 0 and prices filled in.");
    var u1=v.p1/v.q1, u2=v.p2/v.q2, cheaper= u1<u2? "A" : u2<u1? "B" : "Neither — identical";
    var save=Math.abs(u1-u2)/Math.max(u1,u2)*100;
    return {headline:"Item "+cheaper+" wins"+(cheaper==="Neither — identical"? "" : " — "+uFmt(save,1)+"% cheaper per unit"), text:"Item A: "+uMoney(u1*100)+" per 100 units ("+uMoney(u1*1000)+" per 1,000)\nItem B: "+uMoney(u2*100)+" per 100 units ("+uMoney(u2*1000)+" per 1,000)\nBuying "+uFmt(v.q2)+" of A instead of B would cost "+uMoney(u1*v.q2)+" vs "+uMoney(v.p2)+".", stats:[[uMoney(u1*100),"A / 100"],[uMoney(u2*100),"B / 100"],[uFmt(save,1)+"%","Saving"]]};
  }});
};

BUILDERS["sip-calculator"]=function(root){
  uCalc(root,{title:"SIP calculator — monthly investing, compounded", fields:[
    {k:"pmt", label:"Monthly investment", def:500},
    {k:"r", label:"Expected annual return (%)", def:12},
    {k:"yrs", label:"Years", def:15},
    {k:"step", label:"Yearly step-up (%)", def:0}
  ], compute:function(v){
    if(!(v.pmt>0)||isNaN(v.r)||!(v.yrs>0)) throw new Error("Enter a monthly amount, return % and years.");
    var rm=v.r/100/12, bal=0, invested=0, monthly=v.pmt, rows=[];
    for(var y=1;y<=v.yrs;y++){
      for(var mm=0;mm<12;mm++){ bal=bal*(1+rm)+monthly; invested+=monthly; }
      rows.push("Year "+String(y).padEnd(3)+" invested "+uMoney(invested).padStart(12)+"   value "+uMoney(bal));
      monthly*= (1+(v.step||0)/100);
    }
    return {headline:"Maturity value: "+uMoney(bal), text:rows.join("\n")+"\n\nAssumes returns compound monthly and each instalment lands at month-end. Real markets don't move in straight lines — treat this as a planning estimate.", stats:[[uMoney(bal),"Value"],[uMoney(invested),"Invested"],[uMoney(bal-invested),"Gains"]]};
  }});
};

BUILDERS["inflation-calculator"]=function(root){
  uCalc(root,{title:"Inflation calculator — what money becomes", fields:[
    {k:"amt", label:"Amount today", def:10000},
    {k:"r", label:"Inflation rate (% / year)", def:3},
    {k:"yrs", label:"Years", def:10}
  ], compute:function(v){
    if(isNaN(v.amt)||isNaN(v.r)||isNaN(v.yrs)) throw new Error("Fill in amount, rate and years.");
    var future=v.amt*Math.pow(1+v.r/100, v.yrs);
    var worth=v.amt/Math.pow(1+v.r/100, v.yrs);
    return {headline:"Costs "+uMoney(future)+" in "+uFmt(v.yrs,0)+" years", text:"What costs "+uMoney(v.amt)+" today will cost "+uMoney(future)+" in "+uFmt(v.yrs,0)+" years at "+uFmt(v.r)+"% inflation.\nAnd "+uMoney(v.amt)+" kept as cash will buy only what "+uMoney(worth)+" buys today — a loss of "+uFmt((1-worth/v.amt)*100,1)+"% of purchasing power.\nMoney halves in purchasing power every "+(v.r>0? uFmt(Math.log(2)/Math.log(1+v.r/100),1)+" years" : "— (no inflation)")+".", stats:[[uMoney(future),"Future cost"],[uMoney(worth),"Cash worth then"],[uFmt(v.r)+"%","Inflation"]]};
  }});
};

BUILDERS["savings-goal"]=function(root){
  uCalc(root,{title:"Savings goal — the monthly amount you need", fields:[
    {k:"goal", label:"Goal amount", def:50000},
    {k:"have", label:"Saved already", def:5000},
    {k:"r", label:"Annual growth / interest (%)", def:4},
    {k:"yrs", label:"Years to reach it", def:5}
  ], compute:function(v){
    if(!(v.goal>0)||!(v.yrs>0)||isNaN(v.r)) throw new Error("Enter a goal, growth rate and years.");
    var rm=v.r/100/12, n=Math.round(v.yrs*12);
    var fvHave=v.have*Math.pow(1+rm,n);
    var gap=v.goal-fvHave;
    var pmt= gap<=0? 0 : (rm===0? gap/n : gap*rm/(Math.pow(1+rm,n)-1));
    return {headline:gap<=0? "You're already on track — no monthly saving needed" : "Save "+uMoney(pmt)+" / month", text:"Your current "+uMoney(v.have)+" grows to "+uMoney(fvHave)+" on its own.\nRemaining gap: "+uMoney(Math.max(0,gap))+"\nTotal you'll deposit: "+uMoney(pmt*n)+"\nInterest does the rest: "+uMoney(Math.max(0, v.goal-fvHave-pmt*n))+".", stats:[[uMoney(pmt),"Per month"],[uMoney(fvHave),"Current savings grow to"],[uMoney(v.goal),"Goal"]]};
  }});
};

BUILDERS["rule-of-72"]=function(root){
  uCalc(root,{title:"Rule of 72 — how fast money doubles", fields:[
    {k:"r", label:"Annual return / interest rate (%)", def:8},
    {k:"amt", label:"Amount (optional context)", def:10000}
  ], compute:function(v){
    if(!(v.r>0)) throw new Error("Enter a rate above 0.");
    var approx=72/v.r, exact=Math.log(2)/Math.log(1+v.r/100);
    var rows=[1,2,3,4,5,6,7,8,9,10,12,15,20].map(function(rt){ return "  "+String(rt).padStart(2)+"% → doubles in "+uFmt(72/rt,1)+" years (exact "+uFmt(Math.log(2)/Math.log(1+rt/100),1)+")"; });
    return {headline:"Doubles in ≈ "+uFmt(approx,1)+" years", text:"Rule of 72 estimate: "+uFmt(approx,2)+" years\nExact (logarithms): "+uFmt(exact,2)+" years\nTripling takes ≈ "+uFmt(114/v.r,1)+" years (rule of 114); quadrupling ≈ "+uFmt(144/v.r,1)+" years (rule of 144).\n"+(v.amt? uMoney(v.amt)+" becomes "+uMoney(v.amt*2)+" in that time, "+uMoney(v.amt*4)+" in "+uFmt(approx*2,1)+" years.\n" : "")+"\nRate table:\n"+rows.join("\n"), stats:[[uFmt(approx,1)+" yrs","Doubling (72)"],[uFmt(exact,1)+" yrs","Doubling (exact)"],[uFmt(114/v.r,1)+" yrs","Tripling"]]};
  }});
};

BUILDERS["salary-calculator"]=function(root){
  uCalc(root,{title:"Salary converter — annual ↔ hourly & everything between", fields:[
    {k:"amt", label:"Amount", def:60000},
    {k:"per", label:"Amount is per", type:"select", def:"year", opts:[["hour","Hour"],["day","Day"],["week","Week"],["month","Month"],["year","Year"]]},
    {k:"hpw", label:"Hours per week", def:40},
    {k:"dpw", label:"Days per week", def:5},
    {k:"tax", label:"Flat tax / deductions (%)", def:0}
  ], compute:function(v){
    if(isNaN(v.amt)||!(v.hpw>0)||!(v.dpw>0)) throw new Error("Enter an amount, hours and days per week.");
    var weeksYr=52, hoursYr=v.hpw*weeksYr;
    var annual= v.per==="year"? v.amt : v.per==="month"? v.amt*12 : v.per==="week"? v.amt*weeksYr : v.per==="day"? v.amt*v.dpw*weeksYr : v.amt*hoursYr;
    var net=annual*(1-(v.tax||0)/100);
    function row(label, gross){ return (label+":").padEnd(12)+uMoney(gross).padStart(12)+"   net "+uMoney(gross*(1-(v.tax||0)/100)); }
    return {headline:"Annual: "+uMoney(annual)+"  ·  Hourly: "+uMoney(annual/hoursYr), text:[row("Hourly", annual/hoursYr), row("Daily", annual/(v.dpw*weeksYr)), row("Weekly", annual/weeksYr), row("Bi-weekly", annual/26), row("Monthly", annual/12), row("Annual", annual)].join("\n")+"\nBased on "+uFmt(hoursYr,0)+" working hours a year ("+uFmt(v.hpw)+" h × 52 weeks), before holidays.", stats:[[uMoney(annual),"Annual"],[uMoney(net),"After tax"],[uMoney(annual/hoursYr),"Hourly"]]};
  }});
};

BUILDERS["roi-calculator"]=function(root){
  uCalc(root,{title:"ROI — return on investment", fields:[
    {k:"inv", label:"Amount invested", def:10000},
    {k:"fin", label:"Final value (or amount returned)", def:14500},
    {k:"yrs", label:"Holding period (years)", def:3}
  ], compute:function(v){
    if(!(v.inv>0)||isNaN(v.fin)) throw new Error("Enter what you invested and what you got back.");
    var gain=v.fin-v.inv, roi=gain/v.inv*100;
    var ann=v.yrs>0? (Math.pow(v.fin/v.inv, 1/v.yrs)-1)*100 : null;
    return {headline:"ROI: "+uFmt(roi)+"%"+(gain<0? " (a loss)" : ""), text:"Gain / loss: "+uMoney(gain)+"\nTotal return multiple: × "+uFmt(v.fin/v.inv,4)+(ann!=null? "\nAnnualised return (CAGR): "+uFmt(ann)+"% per year over "+uFmt(v.yrs)+" years" : "\nAdd the holding period to see the annualised return."), stats:[[uFmt(roi)+"%","ROI"],[uMoney(gain),"Gain"],[ann!=null? uFmt(ann)+"%":"—","Annualised"]]};
  }});
};

BUILDERS["freelance-rate-calculator"]=function(root){
  uCalc(root,{title:"Freelance rate — what to charge per hour", fields:[
    {k:"salary", label:"Target annual income (take-home equivalent)", def:70000},
    {k:"hpw", label:"Billable hours per week", def:25},
    {k:"weeks", label:"Working weeks per year", def:46},
    {k:"exp", label:"Annual business expenses", def:5000},
    {k:"tax", label:"Tax & contributions (%)", def:20},
    {k:"margin", label:"Profit / buffer margin (%)", def:10}
  ], compute:function(v){
    if(!(v.salary>0)||!(v.hpw>0)||!(v.weeks>0)) throw new Error("Enter a target income, billable hours and weeks.");
    var hours=v.hpw*v.weeks;
    var needed=(v.salary+(v.exp||0)) / (1-(v.tax||0)/100) * (1+(v.margin||0)/100);
    var rate=needed/hours;
    return {headline:"Charge "+uMoney(rate)+" / hour", text:"Billable hours a year: "+uFmt(hours,0)+" (the rest is admin, holidays and finding work)\nRevenue you must bill: "+uMoney(needed)+"\nDay rate (8 billable hours): "+uMoney(rate*8)+"\nHalf-day: "+uMoney(rate*4)+"\nRule of thumb check: a common shortcut is salary ÷ 1,000 = "+uMoney(v.salary/1000)+" / hour — the full calculation above accounts for tax, expenses and unbillable time.", stats:[[uMoney(rate),"Hourly rate"],[uMoney(rate*8),"Day rate"],[uFmt(hours,0),"Billable hrs/yr"]]};
  }});
};

BUILDERS["fuel-cost-calculator"]=function(root){
  uCalc(root,{title:"Fuel cost — trip cost from distance & economy", fields:[
    {k:"dist", label:"Distance", def:350},
    {k:"du", label:"Distance unit", type:"select", def:"km", opts:[["km","Kilometres"],["mi","Miles"]]},
    {k:"econ", label:"Fuel economy", def:6.5},
    {k:"eu", label:"Economy measured as", type:"select", def:"l100", opts:[["l100","Litres per 100 km"],["mpgUS","Miles per US gallon"],["mpgUK","Miles per UK gallon"],["kmpl","Kilometres per litre"]]},
    {k:"price", label:"Fuel price per litre", def:1.72}
  ], compute:function(v){
    if(!(v.dist>0)||!(v.econ>0)||isNaN(v.price)) throw new Error("Enter distance, economy and price.");
    var distKm= v.du==="mi"? v.dist*1.609344 : v.dist;
    var l100= v.eu==="l100"? v.econ : v.eu==="kmpl"? 100/v.econ : v.eu==="mpgUS"? 235.214583/v.econ : 282.480936/v.econ;
    var litres=distKm*l100/100, cost=litres*v.price;
    return {headline:"Trip cost: "+uMoney(cost), text:"Fuel used: "+uFmt(litres,2)+" litres ("+uFmt(litres/3.785411784,2)+" US gal)\nEconomy in L/100km: "+uFmt(l100,2)+"\nCost per "+(v.du==="mi"? "mile" : "km")+": "+uMoney(cost/v.dist)+"\nThere and back: "+uMoney(cost*2)+" using "+uFmt(litres*2,1)+" litres.", stats:[[uMoney(cost),"Cost"],[uFmt(litres,1)+" L","Fuel"],[uFmt(l100,1),"L/100km"]]};
  }});
};

BUILDERS["electricity-cost-calculator"]=function(root){
  uCalc(root,{title:"Electricity cost — what an appliance really costs", fields:[
    {k:"w", label:"Power draw (watts)", def:1000},
    {k:"hrs", label:"Hours used per day", def:5},
    {k:"days", label:"Days per month", def:30},
    {k:"rate", label:"Price per kWh", def:0.30}
  ], compute:function(v){
    if(!(v.w>0)||isNaN(v.hrs)||isNaN(v.rate)) throw new Error("Enter watts, hours and your price per kWh.");
    var kwhDay=v.w/1000*v.hrs, kwhMonth=kwhDay*v.days, kwhYear=kwhDay*365;
    return {headline:uMoney(kwhMonth*v.rate)+" / month", text:"Energy per day: "+uFmt(kwhDay,3)+" kWh → "+uMoney(kwhDay*v.rate)+"\nEnergy per month: "+uFmt(kwhMonth,2)+" kWh → "+uMoney(kwhMonth*v.rate)+"\nEnergy per year: "+uFmt(kwhYear,1)+" kWh → "+uMoney(kwhYear*v.rate)+"\nRunning it 24/7 would cost "+uMoney(v.w/1000*24*365*v.rate)+" a year.\nStandby guide: a 5 W device left on all year uses "+uFmt(0.005*8760,1)+" kWh ≈ "+uMoney(0.005*8760*v.rate)+".", stats:[[uMoney(kwhMonth*v.rate),"Per month"],[uMoney(kwhYear*v.rate),"Per year"],[uFmt(kwhDay,2)+" kWh","Per day"]]};
  }});
};

BUILDERS["date-difference"]=function(root){
  uCalc(root,{title:"Date difference — days, weeks & calendar breakdown", fields:[
    {k:"a", label:"From date", type:"date", def:uTodayStr()},
    {k:"b", label:"To date", type:"date", def:uDateStr(new Date(Date.now()+30*864e5))}
  ], compute:function(v){
    var a=uDateVal(v.a), b=uDateVal(v.b);
    if(!a||!b) throw new Error("Pick both dates.");
    if(b<a){ var t=a; a=b; b=t; }
    var days=Math.round((b-a)/864e5);
    var y=b.getFullYear()-a.getFullYear(), mo=b.getMonth()-a.getMonth(), da=b.getDate()-a.getDate();
    if(da<0){ mo--; da+=new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
    if(mo<0){ y--; mo+=12; }
    var biz=0, cur=new Date(a);
    for(var i=0;i<days;i++){ cur.setDate(cur.getDate()+1); var dw=cur.getDay(); if(dw!==0&&dw!==6) biz++; }
    return {headline:uFmt(days,0)+" days", text:"Calendar breakdown: "+y+" years, "+mo+" months, "+da+" days\nWeeks: "+uFmt(days/7,2)+" ("+Math.floor(days/7)+" full weeks + "+(days%7)+" days)\nWeekdays (Mon–Fri) in the span: "+biz+"\nTotal hours: "+uFmt(days*24,0)+" · minutes: "+uFmt(days*1440,0)+" · seconds: "+uFmt(days*86400,0)+"\nFrom "+uDateLong(a)+" to "+uDateLong(b)+".", stats:[[uFmt(days,0),"Days"],[biz,"Weekdays"],[uFmt(days/7,1),"Weeks"]]};
  }});
};

BUILDERS["add-days"]=function(root){
  uCalc(root,{title:"Add or subtract days from a date", fields:[
    {k:"d", label:"Start date", type:"date", def:uTodayStr()},
    {k:"n", label:"Days to add (negative subtracts)", def:30},
    {k:"mode", label:"Count", type:"select", def:"cal", opts:[["cal","Calendar days"],["biz","Business days (skip Sat & Sun)"]]}
  ], compute:function(v){
    var d=uDateVal(v.d); if(!d) throw new Error("Pick a start date.");
    if(isNaN(v.n)) throw new Error("Enter the number of days.");
    var step=v.n<0? -1:1, left=Math.abs(Math.round(v.n)), out=new Date(d);
    if(v.mode==="cal"){ out.setDate(out.getDate()+Math.round(v.n)); }
    else { while(left>0){ out.setDate(out.getDate()+step); var dw=out.getDay(); if(dw!==0&&dw!==6) left--; } }
    return {headline:uDateLong(out), text:"ISO date: "+uDateStr(out)+"\nDay of the year: "+Math.round((Date.UTC(out.getFullYear(),out.getMonth(),out.getDate())-Date.UTC(out.getFullYear(),0,0))/864e5)+"\nISO week: "+uIsoWeek(out).week+" of "+uIsoWeek(out).year, stats:[[uDateStr(out),"Result date"],[out.toLocaleDateString(undefined,{weekday:"long"}),"Weekday"]]};
  }});
};

BUILDERS["working-days"]=function(root){
  var p=panel("Working days between two dates");
  var a=el("input","ti"); a.type="date"; a.value=uTodayStr();
  var b=el("input","ti"); b.type="date"; b.value=uDateStr(new Date(Date.now()+30*864e5));
  var hol=area("One holiday per line, as YYYY-MM-DD — e.g.\n2026-12-25", true); hol.value="";
  var grid=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("From date", a)); r.appendChild(field("To date", b)); grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  p.appendChild(field("Public holidays to exclude (optional)", hol));
  var out=el("div","pw-out"); p.appendChild(out);
  var detail=outBox(); p.appendChild(detail);
  var row=btnRow(); row.appendChild(btn("Copy result", false, function(){ if(out.textContent) copyText(out.textContent+"\n"+detail.textContent); })); p.appendChild(row);
  root.appendChild(p);
  function run(){
    var d1=uDateVal(a.value), d2=uDateVal(b.value);
    if(!d1||!d2){ out.textContent="Pick both dates"; detail.textContent=""; return; }
    if(d2<d1){ var t=d1; d1=d2; d2=t; }
    var holSet={};
    hol.value.split(/\n/).forEach(function(x){ var s=x.trim(); if(/^\d{4}-\d{2}-\d{2}$/.test(s)) holSet[s]=1; });
    var total=Math.round((d2-d1)/864e5), work=0, wknd=0, holCount=0, cur=new Date(d1);
    for(var i=0;i<total;i++){ cur.setDate(cur.getDate()+1); var dw=cur.getDay(); if(dw===0||dw===6) wknd++; else if(holSet[uDateStr(cur)]) holCount++; else work++; }
    uiSetText(out, work+" working days");
    detail.textContent="Total days in span: "+total+"\nWeekend days: "+wknd+"\nWeekday holidays excluded: "+holCount+"\nWorking days: "+work+"\nWorking hours (8 h days): "+(work*8)+"\n\nCounting excludes the start date and includes the end date — the usual payroll convention.";
  }
  [a,b,hol].forEach(function(i){ i.addEventListener("input", run); i.addEventListener("change", run); });
  run();
};

BUILDERS["duration-calculator"]=function(root, preset){
  /* preset {mode:"difference"} (date-difference alias) is accepted: the
     calendar breakdown + weekday count below are the merged-in feature. */
  uCalc(root,{title:"Duration between two moments — plus add a duration", fields:[
    {k:"a", label:"Start (date & time)", type:"datetime", def:uTodayStr()+"T09:00"},
    {k:"b", label:"End (date & time)", type:"datetime", def:uTodayStr()+"T17:30"},
    {k:"dh", label:"Add to start — hours", def:2},
    {k:"dm", label:"Add — minutes", def:15}
  ], compute:function(v){
    var a=new Date(v.a), b=new Date(v.b);
    if(isNaN(a.getTime())||isNaN(b.getTime())) throw new Error("Pick both a start and an end.");
    var ms=b-a, neg=ms<0; ms=Math.abs(ms);
    var sec=Math.floor(ms/1000), d=Math.floor(sec/86400), h=Math.floor(sec%86400/3600), mi=Math.floor(sec%3600/60), s=sec%60;
    var added=new Date(a.getTime()+((v.dh||0)*3600+(v.dm||0)*60)*1000);
    var d1=new Date(a.getFullYear(),a.getMonth(),a.getDate()), d2=new Date(b.getFullYear(),b.getMonth(),b.getDate());
    if(d2<d1){ var tmp=d1; d1=d2; d2=tmp; }
    var y=d2.getFullYear()-d1.getFullYear(), mo=d2.getMonth()-d1.getMonth(), da=d2.getDate()-d1.getDate();
    if(da<0){ mo--; da+=new Date(d2.getFullYear(), d2.getMonth(), 0).getDate(); }
    if(mo<0){ y--; mo+=12; }
    var days=Math.round((d2-d1)/864e5), biz=0, cur=new Date(d1);
    for(var i=0;i<days;i++){ cur.setDate(cur.getDate()+1); var dw=cur.getDay(); if(dw!==0&&dw!==6) biz++; }
    return {headline:(neg?"−":"")+d+"d "+h+"h "+mi+"m "+s+"s", text:"Total: "+uFmt(ms/1000,0)+" seconds · "+uFmt(ms/60000,2)+" minutes · "+uFmt(ms/3600000,4)+" hours · "+uFmt(ms/86400000,4)+" days\nIn weeks: "+uFmt(ms/6048e5,4)+"\nCalendar breakdown: "+y+" years, "+mo+" months, "+da+" days\nWeekdays (Mon–Fri) in the span: "+biz+"\n\nStart + "+uFmt(v.dh||0,0)+"h "+uFmt(v.dm||0,0)+"m = "+added.toLocaleString()+"\nEnd − start direction: "+(neg? "the end is BEFORE the start" : "the end is after the start")+".", stats:[[d+"d "+h+"h","Duration"],[uFmt(ms/3600000,2)+" h","Total hours"],[biz,"Weekdays"],[added.toLocaleTimeString(),"Start + added"]]};
  }});
};

BUILDERS["time-calculator"]=function(root){
  uCalc(root,{title:"Time calculator — add, subtract & scale durations", fields:[
    {k:"mode", label:"Operation", type:"select", def:"add", opts:[["add","Add two durations"],["sub","Subtract duration B from A"],["mul","Multiply duration A by a factor"],["between","Time between two clock times"]]},
    {k:"h1", label:"Duration A — hours", def:1}, {k:"m1", label:"Duration A — minutes", def:45},
    {k:"h2", label:"Duration B — hours", def:0}, {k:"m2", label:"Duration B — minutes", def:30},
    {k:"factor", label:"Factor (for multiply)", def:3},
    {k:"t1", label:"Clock time 1 (for “between”)", type:"time", def:"09:15"},
    {k:"t2", label:"Clock time 2", type:"time", def:"17:45"}
  ], compute:function(v){
    function fmtDur(totalMin){
      var neg=totalMin<0; totalMin=Math.abs(totalMin);
      var d=Math.floor(totalMin/1440), h=Math.floor(totalMin%1440/60), mi=Math.round(totalMin%60);
      return (neg?"−":"")+((d? d+"d ":"")+(h? h+"h ":"")+mi+"m")+"  ("+uFmt(totalMin,1)+" minutes · "+uFmt(totalMin/60,3)+" hours)";
    }
    var A=(v.h1||0)*60+(v.m1||0), B=(v.h2||0)*60+(v.m2||0), headline, text;
    if(v.mode==="add"){ headline=fmtDur(A+B); text="A = "+fmtDur(A)+"\nB = "+fmtDur(B)+"\nA + B = "+fmtDur(A+B); }
    else if(v.mode==="sub"){ headline=fmtDur(A-B); text="A = "+fmtDur(A)+"\nB = "+fmtDur(B)+"\nA − B = "+fmtDur(A-B); }
    else if(v.mode==="mul"){ if(isNaN(v.factor)) throw new Error("Enter a factor."); headline=fmtDur(A*v.factor); text="A = "+fmtDur(A)+"\nA × "+uFmt(v.factor)+" = "+fmtDur(A*v.factor); }
    else {
      if(!v.t1||!v.t2) throw new Error("Pick both clock times.");
      var p1=v.t1.split(":"), p2=v.t2.split(":");
      var mins1=+p1[0]*60+ +p1[1], mins2=+p2[0]*60+ +p2[1], diff=mins2-mins1;
      headline=fmtDur(diff);
      text="From "+v.t1+" to "+v.t2+": "+fmtDur(diff)+"\nGoing the other way (wrapping past midnight): "+fmtDur(diff<0? diff+1440 : diff-1440)+"\nNote: clock times are same-day; for overnight spans the wrap figure is the useful one.";
    }
    return {headline:headline, text:text};
  }});
};

BUILDERS["timezone-converter"]=function(root){
  uCalc(root,{title:"Time zone converter", fields:[
    {k:"dt", label:"Date & time", type:"datetime", def:uTodayStr()+"T15:00"},
    {k:"from", label:"In time zone", type:"select", def:"Europe/London", opts:UZONES},
    {k:"to", label:"Convert to", type:"select", def:"America/New_York", opts:UZONES}
  ], compute:function(v){
    var m=String(v.dt||"").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if(!m) throw new Error("Pick a date and time.");
    var utc=uZonedToUtc(+m[1], +m[2]-1, +m[3], +m[4], +m[5], v.from);
    var lines=["In "+v.to+":  "+uFmtInZone(utc, v.to), "In "+v.from+":  "+uFmtInZone(utc, v.from), "In UTC:  "+uFmtInZone(utc, "UTC"), "Unix timestamp: "+Math.floor(utc.getTime()/1000), "", "The same moment around the world:"];
    UZONES.forEach(function(z){ lines.push("  "+(z[1]+":").padEnd(28)+uFmtInZone(utc, z[0])); });
    return {headline:uFmtInZone(utc, v.to), text:lines.join("\n"), stats:[[Math.floor(utc.getTime()/1000),"Unix (s)"],[v.to.split("/")[1].replace(/_/g," "),"Converted to"]]};
  }});
};

BUILDERS["world-clock"]=function(root){
  var p=panel("World clock — live, from your device clock");
  var list=el("div");
  p.appendChild(list);
  var note=el("div","hint","Times come from your browser's time-zone database (IANA) and update every second. Nothing is fetched from a server.");
  p.appendChild(note); root.appendChild(p);
  var cities=[["This device", null]].concat(UZONES);
  function render(){
    var now=new Date(), html="";
    cities.forEach(function(c){
      /* UZONES entries are [IANA zone, display label]; "This device" has a null label. */
      var zone=c[1]==null?Intl.DateTimeFormat().resolvedOptions().timeZone:c[0];
      var time, date, off="";
      try{
        time=new Intl.DateTimeFormat(undefined,{timeZone:zone, hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:false}).format(now);
        date=new Intl.DateTimeFormat(undefined,{timeZone:zone, weekday:"short", day:"numeric", month:"short"}).format(now);
        var parts=new Intl.DateTimeFormat("en-US",{timeZone:zone, timeZoneName:"shortOffset"}).formatToParts(now);
        parts.forEach(function(pt){ if(pt.type==="timeZoneName") off=pt.value; });
      }catch(e){ time="—"; date=""; }
      html+='<div class="dir-row"><span style="font-weight:600;min-width:150px">'+esc(c[1]||c[0])+'</span><span class="mono" style="font-size:17px;font-weight:700">'+esc(time)+'</span><span style="color:var(--ink2)">'+esc(date)+'</span><span style="margin-left:auto" class="chip">'+esc(off||zone)+'</span></div>';
    });
    list.innerHTML=html;
  }
  render();
  var iv=setInterval(function(){ if(!document.body.contains(root)){ clearInterval(iv); return; } render(); }, 1000);
};

BUILDERS["week-number"]=function(root){
  uCalc(root,{title:"Week number & date facts (ISO 8601)", fields:[
    {k:"d", label:"Date", type:"date", def:uTodayStr()},
    {k:"wy", label:"Or: ISO year (for date-from-week)", def:new Date().getFullYear()},
    {k:"ww", label:"ISO week", def:1},
    {k:"wd", label:"Weekday (1 = Mon … 7 = Sun)", def:1}
  ], compute:function(v){
    var d=uDateVal(v.d); if(!d) throw new Error("Pick a date.");
    var iw=uIsoWeek(d);
    var jan1=Date.UTC(d.getFullYear(),0,0), doy=Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-jan1)/864e5);
    var isLeap=(d.getFullYear()%4===0&&d.getFullYear()%100!==0)||d.getFullYear()%400===0;
    var yearEnd=new Date(d.getFullYear(),11,31);
    var daysLeft=Math.round((yearEnd-d)/864e5);
    var lines=["ISO week date: "+iw.year+"-W"+String(iw.week).padStart(2,"0")+"-"+iw.day, "Quarter: Q"+(Math.floor(d.getMonth()/3)+1), "Day of year: "+doy+" of "+(isLeap?366:365), "Days left in the year: "+daysLeft, "Leap year: "+(isLeap? "yes" : "no"), "Week of the month: "+Math.ceil(d.getDate()/7)];
    if(v.wy&&v.ww){
      var jan4=new Date(Date.UTC(v.wy,0,4)); var fd=(jan4.getUTCDay()+6)%7;
      var mon=new Date(jan4); mon.setUTCDate(jan4.getUTCDate()-fd);
      var target=new Date(mon); target.setUTCDate(mon.getUTCDate()+(v.ww-1)*7+((v.wd||1)-1));
      lines.push("", "ISO "+v.wy+" week "+v.ww+" weekday "+(v.wd||1)+" is: "+target.toISOString().slice(0,10)+" ("+target.toLocaleDateString(undefined,{weekday:"long", timeZone:"UTC"})+")");
    }
    return {headline:"Week "+iw.week+" of "+iw.year, text:lines.join("\n"), stats:[["W"+iw.week,"ISO week"],[doy,"Day of year"],["Q"+(Math.floor(d.getMonth()/3)+1),"Quarter"]]};
  }});
};

BUILDERS["iso-8601-formatter"]=function(root){
  uCalc(root,{title:"ISO 8601 formatter — one moment, every standard format", fields:[
    {k:"dt", label:"Date & time (your local zone)", type:"datetime", def:uTodayStr()+"T12:00"}
  ], compute:function(v){
    var d=new Date(v.dt); if(isNaN(d.getTime())) throw new Error("Pick a date and time.");
    var iw=uIsoWeek(d);
    var off=-d.getTimezoneOffset(), sign=off>=0? "+":"-", oh=String(Math.floor(Math.abs(off)/60)).padStart(2,"0"), om=String(Math.abs(off)%60).padStart(2,"0");
    var lines=[
      "ISO 8601 (UTC):        "+d.toISOString(),
      "ISO 8601 (local):      "+uDateStr(d)+"T"+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")+":"+String(d.getSeconds()).padStart(2,"0")+sign+oh+":"+om,
      "ISO week date:         "+iw.year+"-W"+String(iw.week).padStart(2,"0")+"-"+iw.day,
      "ISO ordinal date:      "+d.getFullYear()+"-"+String(Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(d.getFullYear(),0,0))/864e5)).padStart(3,"0"),
      "RFC 2822:              "+d.toUTCString(),
      "Unix seconds:          "+Math.floor(d.getTime()/1000),
      "Unix milliseconds:     "+d.getTime(),
      "Date only:             "+uDateStr(d),
      "Julian day number:     "+uFmt(d.getTime()/864e5+2440587.5, 5)
    ];
    return {headline:d.toISOString(), text:lines.join("\n"), stats:[[Math.floor(d.getTime()/1000),"Unix (s)"],["W"+iw.week+"-"+iw.day,"ISO week date"]]};
  }});
};

BUILDERS["relative-time"]=function(root){
  var p=panel("Relative time — how long ago / until when?");
  var dt=el("input","ti"); dt.type="datetime-local";
  var now=new Date(); now.setSeconds(0,0); dt.value=uDateStr(now)+"T"+String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
  p.appendChild(field("Moment (defaults to now — edit it)", dt));
  var out=el("div","pw-out"); p.appendChild(out);
  var detail=outBox(); p.appendChild(detail);
  var row=btnRow();
  row.appendChild(btn("Set to now", false, function(){ var n=new Date(); n.setSeconds(0,0); dt.value=uDateStr(n)+"T"+String(n.getHours()).padStart(2,"0")+":"+String(n.getMinutes()).padStart(2,"0"); run(); }));
  row.appendChild(btn("Copy result", false, function(){ if(out.textContent) copyText(out.textContent); }));
  p.appendChild(row); root.appendChild(p);
  function run(){
    var d=new Date(dt.value); if(isNaN(d.getTime())){ out.textContent="Pick a date and time"; detail.textContent=""; return; }
    var nowD=new Date(), diff=d-nowD, s=Math.abs(diff)/1000;
    out.textContent=uRelText(d, nowD);
    detail.textContent="Exactly: "+uFmt(s,0)+" seconds · "+uFmt(s/60,2)+" minutes · "+uFmt(s/3600,3)+" hours · "+uFmt(s/86400,4)+" days · "+uFmt(s/604800,4)+" weeks\nThat moment: "+d.toLocaleString()+"\nNow: "+nowD.toLocaleString();
  }
  dt.addEventListener("input", run); dt.addEventListener("change", run);
  run();
  var iv=setInterval(function(){ if(!document.body.contains(root)){ clearInterval(iv); return; } run(); }, 15000);
};

BUILDERS["stopwatch"]=function(root){
  var p=panel("Stopwatch — with laps");
  var disp=el("div","pw-out"); disp.style.fontSize="42px"; disp.textContent="00:00.00"; p.appendChild(disp);
  var laps=outBox(); laps.style.display="none"; p.appendChild(laps);
  var startAt=0, elapsed=0, running=false, lapList=[], lastLap=0, iv=null;
  var row=btnRow();
  var startBtn=btn("Start", true, function(){
    if(running){ running=false; elapsed+=performance.now()-startAt; startBtn.textContent="Resume"; clearInterval(iv); }
    else { running=true; startAt=performance.now(); startBtn.textContent="Pause"; iv=setInterval(tick, 31); }
  });
  row.appendChild(startBtn);
  row.appendChild(btn("Lap", false, function(){
    if(!running&&elapsed===0) return;
    var cur=elapsed+(running? performance.now()-startAt : 0);
    lapList.push(cur); laps.style.display="";
    laps.textContent=lapList.map(function(t,i){ var prev=i===0? 0 : lapList[i-1]; return "Lap "+(i+1)+":  "+uFmtClock(t)+"   (split "+uFmtClock(t-prev)+")"; }).join("\n");
  }));
  row.appendChild(btn("Reset", false, function(){ running=false; elapsed=0; lapList=[]; clearInterval(iv); disp.textContent="00:00.00"; laps.textContent=""; laps.style.display="none"; startBtn.textContent="Start"; }));
  p.appendChild(row); root.appendChild(p);
  function tick(){ if(!document.body.contains(root)){ clearInterval(iv); return; } disp.textContent=uFmtClock(elapsed+(performance.now()-startAt)); }
};

BUILDERS["timer"]=function(root){
  var p=panel("Timer — counts down, then beeps");
  var grid=el("div","grid2"); var l=el("div"), r=el("div");
  var hIn=numInput(0), mIn=numInput(5), sIn=numInput(0);
  l.appendChild(field("Hours", hIn)); l.appendChild(field("Minutes", mIn)); r.appendChild(field("Seconds", sIn));
  grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var disp=el("div","pw-out"); disp.style.fontSize="42px"; disp.textContent="05:00.00"; p.appendChild(disp);
  var bar=el("div"); bar.style.height="10px"; bar.style.background="var(--surface2)"; bar.style.borderRadius="99px"; bar.style.overflow="hidden";
  var fill=el("div"); fill.style.height="100%"; fill.style.width="100%"; fill.style.background="var(--accent)"; fill.style.transition="width .2s linear"; bar.appendChild(fill); p.appendChild(bar);
  var m=msgBox(); p.appendChild(m);
  var totalMs=300000, remainMs=totalMs, endAt=0, running=false, iv=null;
  function readInputs(){ totalMs=((+hIn.value||0)*3600+(+mIn.value||0)*60+(+sIn.value||0))*1000; remainMs=totalMs; render(); }
  function render(){ disp.textContent=uFmtClock(remainMs); fill.style.width= totalMs>0? Math.max(0, remainMs/totalMs*100)+"%":"0%"; }
  var row=btnRow();
  var startBtn=btn("Start", true, function(){
    if(running){ running=false; remainMs=Math.max(0, endAt-performance.now()); startBtn.textContent="Resume"; clearInterval(iv); return; }
    if(remainMs<=0) readInputs();
    if(remainMs<=0){ msg(m,"err","Set a duration above zero first."); return; }
    hideMsg(m); running=true; endAt=performance.now()+remainMs; startBtn.textContent="Pause";
    iv=setInterval(function(){
      if(!document.body.contains(root)){ clearInterval(iv); return; }
      remainMs=endAt-performance.now();
      if(remainMs<=0){ remainMs=0; render(); clearInterval(iv); running=false; startBtn.textContent="Start"; msg(m,"ok","Time's up!"); uBeep(880,350,0); uBeep(880,350,450); uBeep(1174,600,900); return; }
      render();
    }, 100);
  });
  row.appendChild(startBtn);
  row.appendChild(btn("Reset", false, function(){ running=false; clearInterval(iv); startBtn.textContent="Start"; readInputs(); hideMsg(m); }));
  [5,10,15,25,45,60].forEach(function(mins){ row.appendChild(btn(mins+" min", false, function(){ hIn.value=0; mIn.value=mins; sIn.value=0; running=false; clearInterval(iv); startBtn.textContent="Start"; readInputs(); })); });
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  [hIn,mIn,sIn].forEach(function(i){ i.addEventListener("input", function(){ if(!running) readInputs(); }); });
  render();
};

BUILDERS["countdown-timer"]=function(root){
  var p=panel("Countdown — to any date & time");
  var dt=el("input","ti"); dt.type="datetime-local";
  var target=new Date(Date.now()+7*864e5); target.setSeconds(0,0);
  dt.value=uDateStr(target)+"T"+String(target.getHours()).padStart(2,"0")+":"+String(target.getMinutes()).padStart(2,"0");
  p.appendChild(field("Count down to", dt));
  var label=textInput("What are you counting down to? (optional)", "Launch day");
  p.appendChild(field("Label", label));
  var disp=el("div","pw-out"); disp.style.fontSize="34px"; p.appendChild(disp);
  var detail=outBox(); p.appendChild(detail);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function run(){
    var t=new Date(dt.value);
    if(isNaN(t.getTime())){ disp.textContent="Pick a target date & time"; detail.textContent=""; return; }
    var diff=t-new Date();
    if(diff<=0){ uiSetText(disp, "★ "+(label.value||"The moment")+" — it's here!"); uiSetText(detail, "The target passed "+uRelText(t, new Date())+"."); hideMsg(m); return; }
    var sec=Math.floor(diff/1000), d=Math.floor(sec/86400), h=Math.floor(sec%86400/3600), mi=Math.floor(sec%3600/60), s=sec%60;
    disp.textContent=d+"d : "+String(h).padStart(2,"0")+"h : "+String(mi).padStart(2,"0")+"m : "+String(s).padStart(2,"0")+"s";
    detail.textContent=(label.value? label.value+" — " : "")+uRelText(t, new Date())+"\nTotal: "+uFmt(sec,0)+" seconds · "+uFmt(sec/60,1)+" minutes · "+uFmt(sec/3600,2)+" hours · "+uFmt(sec/86400,3)+" days · "+uFmt(sec/604800,3)+" weeks\nTarget: "+t.toLocaleString();
  }
  dt.addEventListener("input", run); label.addEventListener("input", run);
  run();
  var iv=setInterval(function(){ if(!document.body.contains(root)){ clearInterval(iv); return; } run(); }, 1000);
};

BUILDERS["pomodoro-timer"]=function(root){
  var p=panel("Pomodoro timer — focus in sprints");
  var grid=el("div","grid2"); var l=el("div"), r=el("div");
  var workIn=numInput(25), shortIn=numInput(5), longIn=numInput(15), cyclesIn=numInput(4);
  l.appendChild(field("Focus (minutes)", workIn)); l.appendChild(field("Short break (minutes)", shortIn));
  r.appendChild(field("Long break (minutes)", longIn)); r.appendChild(field("Focus sessions before a long break", cyclesIn));
  grid.appendChild(l); grid.appendChild(r); p.appendChild(grid);
  var phase=el("div","hint","Ready when you are."); phase.style.fontSize="15px"; phase.style.fontWeight="700"; p.appendChild(phase);
  var disp=el("div","pw-out"); disp.style.fontSize="42px"; disp.textContent="25:00.00"; p.appendChild(disp);
  var m=msgBox(); p.appendChild(m);
  var mode="work", done=0, remainMs=25*60000, endAt=0, running=false, iv=null;
  function phaseMinutes(){ return mode==="work"? (+workIn.value||25) : mode==="short"? (+shortIn.value||5) : (+longIn.value||15); }
  function phaseName(){ return mode==="work"? "Focus" : mode==="short"? "Short break" : "Long break"; }
  function setPhase(next){ mode=next; remainMs=phaseMinutes()*60000; render(); }
  function render(){ disp.textContent=uFmtClock(remainMs); uiSetText(phase, phaseName()+" · session "+(done+1)+" of "+( +cyclesIn.value||4)+" completed after this one"+(done? " · "+done+" done so far" : "")); }
  function advance(){
    uBeep(mode==="work"? 1174:880, 400, 0); uBeep(mode==="work"? 1174:880, 400, 500);
    if(mode==="work"){ done++; setPhase(done%((+cyclesIn.value||4))===0? "long" : "short"); msg(m,"ok","Focus session complete — take a break."); }
    else { setPhase("work"); msg(m,"ok","Break over — back to it."); }
  }
  var row=btnRow();
  var startBtn=btn("Start", true, function(){
    if(running){ running=false; remainMs=Math.max(0,endAt-performance.now()); startBtn.textContent="Resume"; clearInterval(iv); return; }
    running=true; endAt=performance.now()+remainMs; startBtn.textContent="Pause"; hideMsg(m);
    iv=setInterval(function(){
      if(!document.body.contains(root)){ clearInterval(iv); return; }
      remainMs=endAt-performance.now();
      if(remainMs<=0){ clearInterval(iv); running=false; startBtn.textContent="Start next phase"; advance(); return; }
      render();
    }, 120);
  });
  row.appendChild(startBtn);
  row.appendChild(btn("Skip phase", false, function(){ clearInterval(iv); running=false; startBtn.textContent="Start"; advance(); }));
  row.appendChild(btn("Reset all", false, function(){ clearInterval(iv); running=false; done=0; startBtn.textContent="Start"; setPhase("work"); hideMsg(m); }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  [workIn,shortIn,longIn,cyclesIn].forEach(function(i){ i.addEventListener("input", function(){ if(!running&&mode==="work"&&done===0) remainMs=phaseMinutes()*60000; render(); }); });
  render();
};

/* ---- Timers (new workbench: stopwatch + timer + countdown + Pomodoro) ---- */
BUILDERS["timers"]=function(root, preset){
  var mode=(preset&&typeof preset.mode==="string")? preset.mode : null;
  var valid={stopwatch:1, timer:1, countdown:1, pomodoro:1};
  var initial=valid[mode]? mode : "stopwatch";
  var p=panel("Timers — stopwatch, timer, countdown & Pomodoro");
  var modeSel=select([["stopwatch","Stopwatch"],["timer","Timer"],["countdown","Countdown"],["pomodoro","Pomodoro"]], initial);
  p.appendChild(field("Mode", modeSel)); root.appendChild(p);
  var hosts={};
  ["stopwatch","timer","countdown","pomodoro"].forEach(function(m){
    var h=el("div"); h.style.display=m===initial? "":"none"; root.appendChild(h); hosts[m]=h;
  });
  BUILDERS["stopwatch"](hosts.stopwatch);
  BUILDERS["timer"](hosts.timer);
  BUILDERS["countdown-timer"](hosts.countdown);
  BUILDERS["pomodoro-timer"](hosts.pomodoro);
  modeSel.addEventListener("change", function(){
    ["stopwatch","timer","countdown","pomodoro"].forEach(function(m){ hosts[m].style.display=m===modeSel.value? "":"none"; });
  });
};

BUILDERS["wifi-qr"]=function(root){
  uQrTool(root,{title:"WiFi QR code — guests scan, phone joins", file:"wifi-qr.png", fields:[
    {k:"ssid", label:"Network name (SSID)", def:"HomeWiFi", ph:"e.g. HomeWiFi"},
    {k:"pass", label:"Password", def:"", ph:"Network password"},
    {k:"enc", label:"Security type", type:"select", def:"WPA", opts:[["WPA","WPA / WPA2 / WPA3"],["WEP","WEP"],["nopass","Open network (no password)"]]},
    {k:"hidden", label:"Hidden network", type:"select", def:"false", opts:[["false","No"],["true","Yes — SSID is hidden"]]}
  ], payload:function(v){
    if(!v.ssid) throw new Error("Enter the network name (SSID).");
    var s="WIFI:T:"+v.enc+";S:"+uWifiEsc(v.ssid)+";";
    if(v.enc!=="nopass") s+="P:"+uWifiEsc(v.pass)+";";
    if(v.hidden==="true") s+="H:true;";
    return s+";";
  }});
};

BUILDERS["vcard-qr"]=function(root){
  function escV(s){ return String(s||"").replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\n/g,"\\n"); }
  uQrTool(root,{title:"vCard QR code — a scannable contact card", file:"vcard-qr.png", fields:[
    {k:"name", label:"Full name", def:"Alex Morgan", ph:"e.g. Alex Morgan"},
    {k:"org", label:"Company / organisation", def:"", ph:"Optional"},
    {k:"title", label:"Job title", def:"", ph:"Optional"},
    {k:"phone", label:"Phone", def:"", ph:"+44 …"},
    {k:"email", label:"Email", def:"", ph:"name@example.com"},
    {k:"url", label:"Website", def:"", ph:"https://…"},
    {k:"addr", label:"Address", def:"", ph:"Street, City, Postcode, Country"}
  ], payload:function(v){
    if(!v.name) throw new Error("Enter at least a name.");
    var lines=["BEGIN:VCARD","VERSION:3.0","FN:"+escV(v.name),"N:"+escV(v.name.split(" ").slice(-1)[0])+";"+escV(v.name.split(" ").slice(0,-1).join(" "))+";;;"];
    if(v.org) lines.push("ORG:"+escV(v.org));
    if(v.title) lines.push("TITLE:"+escV(v.title));
    if(v.phone) lines.push("TEL;TYPE=CELL:"+escV(v.phone));
    if(v.email) lines.push("EMAIL:"+escV(v.email));
    if(v.url) lines.push("URL:"+escV(v.url));
    if(v.addr) lines.push("ADR:;;"+escV(v.addr)+";;;;");
    lines.push("END:VCARD");
    return lines.join("\n");
  }});
};

BUILDERS["qr-scanner"]=function(root){
  var p=panel("Scan a QR code — image or camera");
  var fi=fileInput("image/*");
  p.appendChild(field("Choose an image containing a QR code", fi));
  var canvas=document.createElement("canvas"); canvas.className="preview"; canvas.style.display="none"; p.appendChild(canvas);
  var video=document.createElement("video"); video.className="preview"; video.style.display="none"; video.setAttribute("playsinline",""); p.appendChild(video);
  p.appendChild(el("h3","","Decoded result"));
  var out=outBox(); out.textContent="Nothing scanned yet."; p.appendChild(out);
  var m=msgBox(); p.appendChild(m);
  var stream=null, rafId=null;
  var row=btnRow();
  row.appendChild(btn("Use camera", true, function(){
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ msg(m,"err","This browser doesn't expose a camera here — upload an image instead."); return; }
    navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}}).then(function(st){
      stream=st; video.srcObject=st; video.style.display=""; canvas.style.display="none";
      video.play(); hideMsg(m); scanLoop();
    }).catch(function(){ msg(m,"err","Camera access was blocked — allow it, or upload an image instead."); });
  }));
  row.appendChild(btn("Stop camera", false, stopCam));
  row.appendChild(btn("Copy result", false, function(){ if(out.textContent&&out.textContent!=="Nothing scanned yet.") copyText(out.textContent); }));
  row.appendChild(btn("Open as link", false, function(){ var t=out.textContent.trim(); if(/^https?:\/\//i.test(t)) window.open(t,"_blank","noopener"); else toast("The result isn't a web link"); }));
  p.appendChild(row); p.appendChild(m); root.appendChild(p);
  function stopCam(){ if(stream){ stream.getTracks().forEach(function(t){ t.stop(); }); stream=null; } if(rafId) cancelAnimationFrame(rafId); video.style.display="none"; }
  function decodeFromCanvas(){
    if(!libGuard("jsQR","QR scanner")) return false;
    var ctx=canvas.getContext("2d",{willReadFrequently:true});
    var img=ctx.getImageData(0,0,canvas.width,canvas.height);
    var code=jsQR(img.data, img.width, img.height);
    if(code&&code.data){ out.textContent=code.data; msg(m,"ok","QR code decoded."); return true; }
    return false;
  }
  function scanLoop(){
    if(!document.body.contains(root)){ stopCam(); return; }
    if(video.readyState===video.HAVE_ENOUGH_DATA){
      var scale=Math.min(1, 720/video.videoWidth);
      canvas.width=Math.round(video.videoWidth*scale); canvas.height=Math.round(video.videoHeight*scale);
      canvas.getContext("2d",{willReadFrequently:true}).drawImage(video,0,0,canvas.width,canvas.height);
      if(decodeFromCanvas()){ stopCam(); canvas.style.display=""; return; }
    }
    rafId=requestAnimationFrame(scanLoop);
  }
  fi.addEventListener("change", function(){
    if(!fi.files[0]) return;
    stopCam();
    loadImageFile(fi.files[0], function(img){
      var scale=Math.min(1, 2000/img.naturalWidth);
      canvas.width=Math.round(img.naturalWidth*scale); canvas.height=Math.round(img.naturalHeight*scale);
      canvas.style.display="";
      canvas.getContext("2d",{willReadFrequently:true}).drawImage(img,0,0,canvas.width,canvas.height);
      if(!decodeFromCanvas()){ out.textContent="No QR code found in that image."; msg(m,"err","No QR code found — try a sharper, closer image."); }
    });
  });
  window.__acceptDropped=function(f){ if(/^image\//.test(f.type)){ loadImageFile(f, function(img){ var scale=Math.min(1, 2000/img.naturalWidth); canvas.width=Math.round(img.naturalWidth*scale); canvas.height=Math.round(img.naturalHeight*scale); canvas.style.display=""; canvas.getContext("2d",{willReadFrequently:true}).drawImage(img,0,0,canvas.width,canvas.height); if(!decodeFromCanvas()){ out.textContent="No QR code found in that image."; msg(m,"err","No QR code found in the dropped image."); } }); toast("Loaded “"+f.name+"”"); } };
};

BUILDERS["barcode-generator"]=function(root, preset){
  var formats=[["CODE128","Code 128 — text, numbers & symbols"],["CODE39","Code 39 — uppercase, numbers, - . $ / + %"],["EAN13","EAN-13 — retail (12–13 digits)"],["EAN8","EAN-8 — small retail (7–8 digits)"],["UPC","UPC-A — US retail (11–12 digits)"],["ITF14","ITF-14 — shipping cartons (13–14 digits)"],["MSI","MSI — inventory numbers"],["pharmacode","Pharmacode — pharma (3–131070)"]];
  var def="PANKIT-2026";
  /* Alias presets (ean-barcode / upc-barcode): uBarcodeTool defaults to the
     first format in the list, so move the preset format first. */
  var want=(preset&&preset.format)||null;
  var map={"EAN-13":"EAN13","UPC-A":"UPC"};
  var code=map[want]||null;
  if(code){
    formats.sort(function(a,b){ return (a[0]===code?-1:0)-(b[0]===code?-1:0); });
    def=code==="EAN13"?"590123412345":"03600029145";
  }
  uBarcodeTool(root,{title:"Barcode generator — Code 128, Code 39, EAN, UPC & more", def:def, ph:"Text or numbers to encode", inputLabel:"Content", formats:formats});
};

BUILDERS["ean-barcode"]=function(root){
  uBarcodeTool(root,{title:"EAN barcode — retail, with check digit done for you", def:"590123412345", ph:"12 digits (or the full 13)", inputLabel:"EAN-13 digits", format:"EAN13", hint:"Type the first 12 digits and the 13th (check digit) is calculated and appended automatically."});
};

BUILDERS["upc-barcode"]=function(root){
  uBarcodeTool(root,{title:"UPC barcode — US retail, with check digit", def:"03600029145", ph:"11 digits (or the full 12)", inputLabel:"UPC-A digits", format:"UPC", hint:"Type the first 11 digits and the 12th (check digit) is calculated and appended automatically."});
};

BUILDERS["random-number"]=function(root){
  textTool(root,{title:"Random numbers — cryptographically secure", hideInput:true, manual:true, actionLabel:"Generate numbers",
    controls:function(c,ctx,r){ ctrlNum(c,"Minimum","min",ctx,r,1); ctrlNum(c,"Maximum","max",ctx,r,100); ctrlNum(c,"How many","count",ctx,r,10); ctrlCheck(c,"No duplicates","unique",ctx,r,false); ctrlCheck(c,"Decimals instead of whole numbers","dec",ctx,r,false); ctrlCheck(c,"Sort the results","sort",ctx,r,false); },
    transform:function(txt,ctx){
      var min=ctx.options.min, max=ctx.options.max, count=Math.max(1, Math.min(10000, ctx.options.count||10));
      if(min>max){ var t=min; min=max; max=t; }
      var out=[];
      if(ctx.options.dec){ for(var i=0;i<count;i++){ var buf=new Uint32Array(1); crypto.getRandomValues(buf); out.push(min+(buf[0]/4294967296)*(max-min)); } out=out.map(function(x){ return Math.round(x*10000)/10000; }); }
      else {
        if(ctx.options.unique&&count>(max-min+1)) throw new Error("Can't pick "+count+" unique numbers from a range of only "+(max-min+1)+".");
        var seen={};
        while(out.length<count){ var n=uRandInt(min,max); if(ctx.options.unique){ if(seen[n]) continue; seen[n]=1; } out.push(n); }
      }
      if(ctx.options.sort) out.sort(function(a,b){ return a-b; });
      var sum=out.reduce(function(a,x){ return a+x; },0);
      return {text:out.join("\n"), stats:kvStats([[out.length,"Generated"],[uFmt(sum/out.length,4),"Mean of set"],[Math.min.apply(null,out),"Smallest"],[Math.max.apply(null,out),"Largest"]])};
    }});
};

BUILDERS["random-color"]=function(root){
  var p=panel("Random colours — click a swatch to copy its hex");
  var count=numInput(6);
  p.appendChild(field("How many colours (1–24)", count));
  var grid=el("div"); grid.style.display="grid"; grid.style.gridTemplateColumns="repeat(auto-fill, minmax(120px, 1fr))"; grid.style.gap="10px"; p.appendChild(grid);
  var row=btnRow(); row.appendChild(btn("New colours", true, render)); p.appendChild(row);
  var note=el("div","hint","Generated with crypto-grade randomness. Each swatch shows HEX, RGB and HSL — click to copy the hex code."); p.appendChild(note);
  root.appendChild(p);
  function hslToRgb(h,s,l){ s/=100; l/=100; var k=function(n){ return (n+h/30)%12; }; var a=s*Math.min(l,1-l); var f=function(n){ return l-a*Math.max(-1, Math.min(k(n)-3, Math.min(9-k(n),1))); }; return [Math.round(f(0)*255), Math.round(f(8)*255), Math.round(f(4)*255)]; }
  function render(){
    var n=Math.max(1, Math.min(24, parseInt(count.value,10)||6));
    grid.innerHTML="";
    for(var i=0;i<n;i++){
      var buf=new Uint8Array(3); crypto.getRandomValues(buf);
      var hex="#"+Array.prototype.map.call(buf, function(b){ return b.toString(16).padStart(2,"0"); }).join("").toUpperCase();
      var rC=buf[0], gC=buf[1], bC=buf[2];
      var mx=Math.max(rC,gC,bC)/255, mn=Math.min(rC,gC,bC)/255, ll=(mx+mn)/2;
      var sw=el("button"); sw.type="button"; sw.style.border="1px solid var(--line2)"; sw.style.borderRadius="12px"; sw.style.overflow="hidden"; sw.style.padding="0"; sw.style.background="var(--surface)"; sw.style.textAlign="left"; sw.style.cursor="pointer";
      var block=el("div"); block.style.height="64px"; block.style.background=hex;
      var lab=el("div"); lab.style.padding="8px 10px"; lab.style.fontSize="12px"; lab.style.lineHeight="1.5";
      var lightEn="lightness "+Math.round(ll*100)+"%"; lab.innerHTML="<b class='mono'>"+hex+"</b><br/>rgb("+rC+", "+gC+", "+bC+")<br/><span data-ui=\""+esc(lightEn)+"\">"+esc(typeof uiText==="function"?uiText(lightEn):lightEn)+"</span>";
      sw.appendChild(block); sw.appendChild(lab);
      (function(hx){ sw.addEventListener("click", function(){ copyText(hx, "Copied "+hx); }); })(hex);
      grid.appendChild(sw);
    }
  }
  count.addEventListener("input", render);
  render();
};

BUILDERS["random-name"]=function(root){
  textTool(root,{title:"Random name generator", hideInput:true, manual:true, actionLabel:"Generate names",
    controls:function(c,ctx,r){ ctrlSelect(c,"Name type",[["person","Person — full names"],["first","First names only"],["user","Usernames"],["biz","Business / brand names"],["team","Team names"]],"kind",ctx,r,"person"); ctrlNum(c,"How many","count",ctx,r,10); },
    transform:function(txt,ctx){
      var n=Math.max(1, Math.min(200, ctx.options.count||10)), out=[];
      var pick=function(arr){ return arr[uRandInt(0, arr.length-1)]; };
      var bizA=["North","Blue","Golden","Swift","Bright","Prime","Nova","Apex","Ever","True","Wild","Pure"], bizB=["Peak","Forge","Nest","Works","Labs","Studio","Harbor","Bridge","Bloom","Craft","Loop","Field"], bizC=["Co","Ltd","Studio","Group","Partners","Collective","Ventures","Supply"];
      var adj=["swift","quiet","brave","clever","happy","sleepy","cosmic","velvet","amber","crimson","lucky","mellow"], noun=["fox","otter","falcon","badger","willow","comet","ember","harbor","maple","raven","tiger","willow"];
      var teamA=["The","Team","Club"], teamB=["Thunder","Midnight","Golden","Iron","Velvet","Electric","Silent","Rapid"], teamC=["Foxes","Wolves","Comets","Giants","Sparks","Owls","Sharks","Blossoms"];
      for(var i=0;i<n;i++){
        if(ctx.options.kind==="person") out.push(pick(U_FIRST)+" "+pick(U_LAST));
        else if(ctx.options.kind==="first") out.push(pick(U_FIRST));
        else if(ctx.options.kind==="user") out.push(pick(adj)+"_"+pick(noun)+(uRandInt(0,3)? uRandInt(2,99) : ""));
        else if(ctx.options.kind==="biz") out.push(pick(bizA)+pick(bizB)+" "+pick(bizC));
        else out.push(pick(teamA)+" "+pick(teamB)+" "+pick(teamC));
      }
      return out.join("\n");
    }});
};

BUILDERS["random-picker"]=function(root){
  var p=panel("Random picker — one name per line, fair crypto draw");
  var input=area("One entry per line…", true);
  input.value="Alice\nBen\nChandra\nDiego\nElif\nFarah";
  p.appendChild(field("Entries", input));
  var cnt=numInput(1); p.appendChild(field("How many to pick", cnt));
  var out=el("div","pw-out"); p.appendChild(out);
  var row=btnRow();
  row.appendChild(btn("Pick", true, function(){
    var items=input.value.split(/\n/).map(function(x){ return x.trim(); }).filter(Boolean);
    if(!items.length){ out.textContent="Add some entries first"; return; }
    var n=Math.max(1, Math.min(items.length, parseInt(cnt.value,10)||1));
    var pool=items.slice();
    for(var i=pool.length-1;i>0;i--){ var j=uRandInt(0,i); var t=pool[i]; pool[i]=pool[j]; pool[j]=t; }
    uiSetText(out, "Picked: "+pool.slice(0,n).join("  ·  "));
  }));
  row.appendChild(btn("Shuffle all", false, function(){
    var items=input.value.split(/\n/).map(function(x){ return x.trim(); }).filter(Boolean);
    for(var i=items.length-1;i>0;i--){ var j=uRandInt(0,i); var t=items[i]; items[i]=items[j]; items[j]=t; }
    input.value=items.join("\n"); out.textContent="List shuffled";
  }));
  p.appendChild(row); root.appendChild(p);
};

BUILDERS["dice-roller"]=function(root){
  textTool(root,{title:"Dice roller", hideInput:true, manual:true, actionLabel:"Roll the dice",
    controls:function(c,ctx,r){ ctrlNum(c,"Number of dice","count",ctx,r,2); ctrlSelect(c,"Die type",[["4","d4"],["6","d6"],["8","d8"],["10","d10"],["12","d12"],["20","d20"],["100","d100"]],"sides",ctx,r,"6"); ctrlNum(c,"Modifier (+/−)","mod",ctx,r,0); },
    transform:function(txt,ctx){
      var count=Math.max(1, Math.min(100, ctx.options.count||1)), sides=parseInt(ctx.options.sides,10), mod=ctx.options.mod||0;
      var faces=["⚀","⚁","⚂","⚃","⚄","⚅"];
      var rolls=[]; for(var i=0;i<count;i++) rolls.push(uRandInt(1, sides));
      var sum=rolls.reduce(function(a,x){ return a+x; },0);
      var total=sum+mod;
      var show= sides===6? rolls.map(function(x){ return faces[x-1]+" "+x; }).join("   ") : rolls.join("   ");
      return {text:show+"\n\nSum of dice: "+sum+(mod? "\nModifier: "+(mod>0? "+":"")+mod : "")+"\nAverage roll: "+uFmt(sum/count,2), stats:kvStats([[total,"Total"],[count+"d"+sides,"Dice"],[Math.max.apply(null,rolls),"Highest"],[Math.min.apply(null,rolls),"Lowest"]])};
    }});
};

BUILDERS["number-to-words"]=function(root){
  textTool(root,{title:"Number to words", sample:"1234567.89", inputLabel:"Number",
    controls:function(c,ctx,r){ ctrlSelect(c,"Style",[["cardinal","Cardinal — one, two, three"],["ordinal","Ordinal — first, second, third"]],"style",ctx,r,"cardinal"); },
    transform:function(txt,ctx){
      var s=String(txt).trim().replace(/,/g,"");
      if(!/^-?\d+(\.\d+)?$/.test(s)) throw new Error("Enter a number like 1234567.89 (up to hundreds of trillions).");
      var neg=s.charAt(0)==="-"; if(neg) s=s.slice(1);
      var intPart=s.split(".")[0], decPart=s.split(".")[1];
      var n=Number(intPart);
      if(n>=1e15) throw new Error("Too big — keep the whole part under a quadrillion (1,000,000,000,000,000).");
      var words=uNumWords(n);
      if(ctx.options.style==="ordinal"&&!decPart){
        var tokens=words.split(" ");
        var last=tokens[tokens.length-1];
        var sub=last.split("-"), tail=sub[sub.length-1];
        var ord={"one":"first","two":"second","three":"third","five":"fifth","eight":"eighth","nine":"ninth","twelve":"twelfth","twenty":"twentieth","thirty":"thirtieth","forty":"fortieth","fifty":"fiftieth","sixty":"sixtieth","seventy":"seventieth","eighty":"eightieth","ninety":"ninetieth"};
        tail= ord[tail]|| (tail+"th");
        sub[sub.length-1]=tail; tokens[tokens.length-1]=sub.join("-");
        words=tokens.join(" ");
      }
      if(decPart) words+=" point "+decPart.split("").map(function(d){ return U_ONES[+d]; }).join(" ");
      if(neg) words="minus "+words;
      return {text:words.charAt(0).toUpperCase()+words.slice(1)+".", stats:kvStats([[intPart.replace(/\B(?=(\d{3})+(?!\d))/g,","),"Number"],[words.split(" ").length,"Words"]])};
    }});
};

BUILDERS["amount-in-words"]=function(root){
  uCalc(root,{title:"Amount in words — for cheques, invoices & contracts", fields:[
    {k:"amt", label:"Amount", def:1234.56, step:"0.01"},
    {k:"cur", label:"Currency", type:"select", def:"USD", opts:[["USD","US Dollar (dollars / cents)"],["GBP","British Pound (pounds / pence)"],["EUR","Euro (euros / cents)"],["INR","Indian Rupee (rupees / paise)"],["AED","UAE Dirham (dirhams / fils)"],["AUD","Australian Dollar (dollars / cents)"],["CAD","Canadian Dollar (dollars / cents)"],["JPY","Japanese Yen (yen only)"]]}
  ], compute:function(v){
    var CUR={USD:["Dollar","Dollars","Cent","Cents"],GBP:["Pound","Pounds","Penny","Pence"],EUR:["Euro","Euros","Cent","Cents"],INR:["Rupee","Rupees","Paisa","Paise"],AED:["Dirham","Dirhams","Fil","Fils"],AUD:["Dollar","Dollars","Cent","Cents"],CAD:["Dollar","Dollars","Cent","Cents"],JPY:["Yen","Yen",null,null]};
    if(isNaN(v.amt)||v.amt<0) throw new Error("Enter an amount of 0 or more.");
    var c=CUR[v.cur], whole=Math.floor(v.amt), minor=Math.round((v.amt-whole)*100);
    if(minor===100){ whole++; minor=0; }
    var wWords=uNumWords(whole);
    var cap=function(s){ return s.charAt(0).toUpperCase()+s.slice(1); };
    var main=cap(wWords)+" "+(whole===1? c[0] : c[1]);
    var text=main;
    if(c[2]&&minor>0) text+=" and "+uNumWords(minor)+" "+(minor===1? c[2] : c[3]);
    text+=" only";
    return {headline:text+".", text:"Numeric: "+uFmt(v.amt,2)+" "+v.cur+"\nCheque style: "+text+"\nPlain words: "+cap(wWords)+(minor&&c[2]? " point "+minor : ""), stats:[[cap(wWords),"Whole part in words"],[minor? uNumWords(minor):"—","Minor part"]]};
  }});
};

BUILDERS["roman-numerals"]=function(root){
  textTool(root,{title:"Roman numerals — convert both ways", sample:"2026", inputLabel:"A number (1–3999) or a Roman numeral (e.g. MMXXVI)",
    transform:function(txt){
      var s=String(txt).trim().toUpperCase();
      var TABLE=[[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
      function toRoman(n){ var out=""; TABLE.forEach(function(pr){ while(n>=pr[0]){ out+=pr[1]; n-=pr[0]; } }); return out; }
      if(/^\d+$/.test(s)){
        var n=parseInt(s,10);
        if(n<1||n>3999) throw new Error("Standard Roman numerals cover 1 to 3999.");
        var r=toRoman(n);
        return {text:n+" = "+r+"\nBreakdown: "+TABLE.filter(function(pr){ return r.indexOf(pr[1])>-1; }).map(function(pr){ return pr[1]+"="+pr[0]; }).filter(function(x,i,a){ return a.indexOf(x)===i; }).join(" · "), stats:kvStats([[r,"Roman"],[n,"Decimal"]])};
      }
      if(!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(s)||!s) throw new Error("That isn't a valid Roman numeral (standard subtractive form, 1–3999).");
      var vals={I:1,V:5,X:10,L:50,C:100,D:500,M:1000}, total=0;
      for(var i=0;i<s.length;i++){ var cur=vals[s[i]], nxt=vals[s[i+1]]||0; total+= cur<nxt? -cur : cur; }
      return {text:s+" = "+total+"\nChecked by converting back: "+toRoman(total)+" ✓", stats:kvStats([[total,"Decimal"],[s,"Roman"]])};
    }});
};


/* ---------- Health & everyday ---------- */
BUILDERS["bmi-calculator"]=function(root){
  uCalc(root,{title:"BMI calculator — body mass index", fields:[
    {k:"units", label:"Units", type:"select", def:"metric", opts:[["metric","Metric — cm & kg"],["imperial","Imperial — inches & pounds"]]},
    {k:"h", label:"Height (cm, or inches if imperial)", def:175},
    {k:"w", label:"Weight (kg, or pounds if imperial)", def:70}
  ], compute:function(v){
    if(!(v.h>0)||!(v.w>0)) throw new Error("Enter height and weight above 0.");
    var hM= v.units==="metric"? v.h/100 : v.h*0.0254;
    var kg= v.units==="metric"? v.w : v.w*0.45359237;
    var bmi=kg/(hM*hM);
    var cat= bmi<18.5? "Underweight" : bmi<25? "Healthy range" : bmi<30? "Overweight" : "Obese";
    var lo=18.5*hM*hM, hi=24.9*hM*hM;
    var show=function(x){ return v.units==="metric"? uFmt(x,1)+" kg" : uFmt(x/0.45359237,1)+" lb"; };
    return {headline:"BMI "+uFmt(bmi,1)+" — "+cat, text:"Healthy weight for "+uFmt(hM*100,0)+" cm: "+show(lo)+" to "+show(hi)+"\nBMI Prime: "+uFmt(bmi/25,2)+" (1.00 = top of the healthy range)\nPonderal index: "+uFmt(kg/(hM*hM*hM),1)+" kg/m³\nCategories: under 18.5 underweight · 18.5–24.9 healthy · 25–29.9 overweight · 30+ obese.\nBMI is a screening number, not a diagnosis — it doesn't account for muscle, bone or body composition.", stats:[[uFmt(bmi,1),"BMI"],[cat,"Category"],[show(lo)+" – "+show(hi),"Healthy range"]]};
  }});
};

BUILDERS["calorie-calculator"]=function(root){
  uCalc(root,{title:"Calorie calculator — BMR & daily needs (Mifflin–St Jeor)", fields:[
    {k:"sex", label:"Sex (formula differs)", type:"select", def:"m", opts:[["m","Male"],["f","Female"]]},
    {k:"age", label:"Age (years)", def:30},
    {k:"h", label:"Height (cm)", def:175},
    {k:"w", label:"Weight (kg)", def:70},
    {k:"act", label:"Activity level", type:"select", num:true, def:1.55, opts:[[1.2,"Sedentary — desk job, little exercise"],[1.375,"Light — exercise 1–3 days/week"],[1.55,"Moderate — exercise 3–5 days/week"],[1.725,"Active — exercise 6–7 days/week"],[1.9,"Athlete — physical job or twice-daily training"]]}
  ], compute:function(v){
    if(!(v.age>0)||!(v.h>0)||!(v.w>0)) throw new Error("Enter age, height and weight.");
    var bmr=10*v.w+6.25*v.h-5*v.age+(v.sex==="m"? 5 : -161);
    var tdee=bmr*v.act;
    var rows=[[1.2,"Sedentary"],[1.375,"Light"],[1.55,"Moderate"],[1.725,"Active"],[1.9,"Athlete"]].map(function(r){ return "  "+r[1].padEnd(10)+uFmt(bmr*r[0],0)+" kcal/day"; });
    return {headline:"Maintenance: "+uFmt(tdee,0)+" kcal/day", text:"BMR (what your body burns at complete rest): "+uFmt(bmr,0)+" kcal/day\n\nBy activity level:\n"+rows.join("\n")+"\n\nGoals at your activity level:\n  Lose ≈0.25 kg/week: "+uFmt(tdee-275,0)+" kcal\n  Lose ≈0.5 kg/week:  "+uFmt(tdee-550,0)+" kcal\n  Gain ≈0.25 kg/week: "+uFmt(tdee+275,0)+" kcal\nEstimates vary ±10% between individuals — adjust from real results over 2–3 weeks.", stats:[[uFmt(bmr,0),"BMR"],[uFmt(tdee,0),"TDEE"],[uFmt(tdee-550,0),"Cut −0.5 kg/wk"]]};
  }});
};

BUILDERS["age-calculator"]=function(root){
  uCalc(root,{title:"Age calculator — exact, to the day", fields:[
    {k:"dob", label:"Date of birth", type:"date", def:"1990-06-15"},
    {k:"at", label:"Age on date (defaults to today)", type:"date", def:uTodayStr()}
  ], compute:function(v){
    var dob=uDateVal(v.dob), at=uDateVal(v.at);
    if(!dob) throw new Error("Pick a date of birth.");
    if(!at) at=new Date();
    if(at<dob) throw new Error("The “age on” date is before the birth date.");
    var y=at.getFullYear()-dob.getFullYear(), mo=at.getMonth()-dob.getMonth(), da=at.getDate()-dob.getDate();
    if(da<0){ mo--; da+=new Date(at.getFullYear(), at.getMonth(), 0).getDate(); }
    if(mo<0){ y--; mo+=12; }
    var days=Math.round((at-dob)/864e5);
    var next=new Date(at.getFullYear(), dob.getMonth(), dob.getDate());
    if(next<at) next=new Date(at.getFullYear()+1, dob.getMonth(), dob.getDate());
    var toNext=Math.round((next-at)/864e5);
    return {headline:y+" years, "+mo+" months, "+da+" days", text:"Born on a "+dob.toLocaleDateString(undefined,{weekday:"long"})+" — "+uDateLong(dob)+"\nTotal days lived: "+uFmt(days,0)+"\nTotal weeks: "+uFmt(days/7,1)+" · hours: "+uFmt(days*24,0)+" · minutes: "+uFmt(days*1440,0)+"\nNext birthday: "+uDateLong(next)+" — "+(toNext===0? "that's today. Happy birthday!" : "in "+toNext+" days, turning "+(next.getFullYear()-dob.getFullYear())+"."), stats:[[uFmt(days,0),"Days old"],[toNext===0? "Today!" : toNext+" days","Next birthday"],[dob.toLocaleDateString(undefined,{weekday:"short"}),"Born on"]]};
  }});
};

BUILDERS["pace-calculator"]=function(root){
  uCalc(root,{title:"Pace calculator — running & walking", fields:[
    {k:"mode", label:"Calculate", type:"select", def:"pace", opts:[["pace","Pace — from distance & time"],["time","Finish time — from distance & pace"],["dist","Distance — from time & pace"]]},
    {k:"dist", label:"Distance (for pace & time modes)", def:10},
    {k:"du", label:"Unit", type:"select", def:"km", opts:[["km","Kilometres"],["mi","Miles"]]},
    {k:"th", label:"Time — hours", def:0},
    {k:"tm", label:"Time — minutes", def:50},
    {k:"ts", label:"Time — seconds", def:0},
    {k:"pm", label:"Pace — minutes per unit", def:5},
    {k:"ps", label:"Pace — seconds per unit", def:0}
  ], compute:function(v){
    var timeSec=(v.th||0)*3600+(v.tm||0)*60+(v.ts||0);
    var paceSec=(v.pm||0)*60+(v.ps||0);
    var unit=v.du;
    function fmtPace(spu){ var mm=Math.floor(spu/60), ss=Math.round(spu%60); if(ss===60){ mm++; ss=0; } return mm+":"+String(ss).padStart(2,"0")+" /"+unit; }
    function fmtTime(s){ var h=Math.floor(s/3600), mm=Math.floor(s%3600/60), ss=Math.round(s%60); return (h? h+"h ":"")+mm+"m "+ss+"s"; }
    if(v.mode==="pace"){
      if(!(v.dist>0)||timeSec<=0) throw new Error("Enter a distance and a finish time.");
      var pace=timeSec/v.dist, speed=v.dist/(timeSec/3600);
      var other= unit==="km"? pace*1.609344 : pace*0.621371;
      var marks= unit==="km"? [1,5,10,15,20,21.0975,42.195] : [1,3.1,5,10,13.1,26.2];
      var splits=marks.map(function(d){ return "  "+uFmt(d, d%1? 2:0)+" "+unit+": "+fmtTime(pace*d); });
      return {headline:"Pace: "+fmtPace(pace), text:"Speed: "+uFmt(speed,2)+" "+unit+"/h\nPer "+(unit==="km"? "mile":"km")+": "+fmtPace(other)+"\nSplits at this pace:\n"+splits.join("\n"), stats:[[fmtPace(pace),"Pace"],[uFmt(speed,1)+" "+unit+"/h","Speed"]]};
    }
    if(v.mode==="time"){
      if(!(v.dist>0)||paceSec<=0) throw new Error("Enter a distance and a pace.");
      var total=paceSec*v.dist;
      return {headline:"Finish time: "+fmtTime(total), text:"At "+fmtPace(paceSec)+" over "+uFmt(v.dist)+" "+unit+".\nSpeed: "+uFmt(3600/paceSec,2)+" "+unit+"/h", stats:[[fmtTime(total),"Finish"],[fmtPace(paceSec),"Pace"]]};
    }
    if(timeSec<=0||paceSec<=0) throw new Error("Enter a total time and a pace.");
    var dist=timeSec/paceSec;
    return {headline:"Distance: "+uFmt(dist,3)+" "+unit, text:"Time "+fmtTime(timeSec)+" at "+fmtPace(paceSec)+" covers "+uFmt(dist,3)+" "+unit+".\nSpeed: "+uFmt(3600/paceSec,2)+" "+unit+"/h", stats:[[uFmt(dist,2)+" "+unit,"Distance"],[fmtPace(paceSec),"Pace"]]};
  }});
};

/* ---------- Sound ---------- */
BUILDERS["tone-generator"]=function(root){
  var p=panel("Tone generator — Web Audio oscillator");
  var freq=range(20, 20000, 440); freq.step=1;
  var freqNum=numInput(440);
  var typeSel=select([["sine","Sine — pure"],["triangle","Triangle — soft"],["square","Square — buzzy"],["sawtooth","Sawtooth — harsh"]],"sine");
  var vol=range(0, 100, 40);
  p.appendChild(field("Frequency (Hz) — slider", freq));
  p.appendChild(field("Frequency (Hz) — exact", freqNum));
  p.appendChild(field("Waveform", typeSel));
  p.appendChild(field("Volume", vol));
  var noteLine=el("div","pw-out"); p.appendChild(noteLine);
  var osc=null, gain=null;
  var row=btnRow();
  var playBtn=btn("▶ Play", true, function(){
    if(osc){ stop(); playBtn.textContent="▶ Play"; return; }
    var ac=uAudio(); if(!ac){ toast("Audio isn't available in this browser"); return; }
    osc=ac.createOscillator(); gain=ac.createGain();
    osc.type=typeSel.value; osc.frequency.value=parseFloat(freqNum.value)||440;
    gain.gain.value=(+vol.value)/100*0.4;
    osc.connect(gain); gain.connect(ac.destination); osc.start();
    playBtn.textContent="■ Stop";
  });
  function stop(){ if(osc){ try{ osc.stop(); }catch(e){} osc.disconnect(); osc=null; } }
  row.appendChild(playBtn);
  [["A4 · 440",440],["C4 · 261.63",261.63],["E4 · 329.63",329.63],["G4 · 392",392],["A3 · 220",220],["1 kHz test",1000],["15 kHz (young ears)",15000]].forEach(function(pr){
    row.appendChild(btn(pr[0], false, function(){ freq.value=pr[1]; freqNum.value=pr[1]; sync(); }));
  });
  p.appendChild(row);
  var noteNames=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
  function sync(){
    var f=parseFloat(freqNum.value)||0;
    if(osc){ osc.frequency.value=f; osc.type=typeSel.value; }
    if(gain) gain.gain.value=(+vol.value)/100*0.4;
    if(f>0){ var midi=69+12*Math.log2(f/440); var name=noteNames[Math.round(midi)%12]+(Math.floor(Math.round(midi)/12)-1); var cents=Math.round((midi-Math.round(midi))*100); noteLine.textContent=f+" Hz ≈ "+name+(cents? " ("+(cents>0? "+":"")+cents+" cents)" : " (in tune)"); }
    else noteLine.textContent="";
  }
  freq.addEventListener("input", function(){ freqNum.value=freq.value; sync(); });
  freqNum.addEventListener("input", function(){ freq.value=freqNum.value; sync(); });
  typeSel.addEventListener("change", sync); vol.addEventListener("input", sync);
  p.appendChild(el("div","hint","Keep the volume modest — test tones at high volume are hard on ears and speakers. Playback stops when you leave this tool."));
  root.appendChild(p);
  sync();
  var iv=setInterval(function(){ if(!document.body.contains(root)){ stop(); clearInterval(iv); } }, 600);
};

BUILDERS["noise-generator"]=function(root){
  var p=panel("Noise generator — white, pink & brown");
  var typeSel=select([["white","White — equal energy per Hz (hiss)"],["pink","Pink — equal energy per octave (rain, waterfalls)"],["brown","Brown — deep rumble (wind, surf)"]],"pink");
  var vol=range(0, 100, 35);
  p.appendChild(field("Noise type", typeSel));
  p.appendChild(field("Volume", vol));
  var src=null, gain=null;
  var row=btnRow();
  var playBtn=btn("▶ Play", true, function(){
    if(src){ stop(); playBtn.textContent="▶ Play"; return; }
    var ac=uAudio(); if(!ac){ toast("Audio isn't available in this browser"); return; }
    var len=2*ac.sampleRate, buffer=ac.createBuffer(1, len, ac.sampleRate), data=buffer.getChannelData(0);
    var lastOut=0, b0=0,b1=0,b2=0;
    for(var i=0;i<len;i++){
      var white=Math.random()*2-1;
      if(typeSel.value==="white") data[i]=white*0.7;
      else if(typeSel.value==="brown"){ lastOut=(lastOut+0.02*white)/1.02; data[i]=lastOut*3.5; }
      else { b0=0.99765*b0+white*0.0990460; b1=0.96300*b1+white*0.2965164; b2=0.57000*b2+white*1.0526913; data[i]=(b0+b1+b2+white*0.1848)*0.35; }
    }
    src=ac.createBufferSource(); src.buffer=buffer; src.loop=true;
    gain=ac.createGain(); gain.gain.value=(+vol.value)/100*0.5;
    src.connect(gain); gain.connect(ac.destination); src.start();
    playBtn.textContent="■ Stop";
  });
  function stop(){ if(src){ try{ src.stop(); }catch(e){} src.disconnect(); src=null; } }
  row.appendChild(playBtn);
  p.appendChild(row);
  p.appendChild(el("div","hint","Pink noise sounds the most natural for masking office noise and sleep; brown is deeper. Changing type takes effect next time you press play."));
  root.appendChild(p);
  vol.addEventListener("input", function(){ if(gain) gain.gain.value=(+vol.value)/100*0.5; });
  typeSel.addEventListener("change", function(){ if(src){ stop(); playBtn.textContent="▶ Play"; } });
  var iv=setInterval(function(){ if(!document.body.contains(root)){ stop(); clearInterval(iv); } }, 600);
};

BUILDERS["metronome"]=function(root){
  var p=panel("Metronome — steady, Web Audio-timed");
  var bpm=range(30, 240, 100); var bpmNum=numInput(100);
  var beatsSel=select([["1","1 — no accent"],["2","2 / 4"],["3","3 / 4"],["4","4 / 4"],["6","6 / 8"],["12","12 / 8"]],"4");
  p.appendChild(field("Tempo (BPM) — slider", bpm));
  p.appendChild(field("Tempo (BPM) — exact", bpmNum));
  p.appendChild(field("Beats per bar (first beat accented)", beatsSel));
  var beatDisp=el("div","pw-out"); beatDisp.textContent="○ ○ ○ ○"; p.appendChild(beatDisp);
  var tapTimes=[];
  var row=btnRow();
  var playing=false, beat=0, nextTime=0, timerID=null;
  var startBtn=btn("▶ Start", true, function(){ playing? stopMetro() : startMetro(); });
  row.appendChild(startBtn);
  row.appendChild(btn("Tap tempo", false, function(){
    var now=performance.now(); tapTimes.push(now); tapTimes=tapTimes.filter(function(t){ return now-t<2500; });
    if(tapTimes.length>1){ var intervals=[]; for(var i=1;i<tapTimes.length;i++) intervals.push(tapTimes[i]-tapTimes[i-1]); var avg=intervals.reduce(function(a,x){ return a+x; },0)/intervals.length; var b=Math.round(60000/avg); b=Math.max(30, Math.min(240, b)); bpm.value=b; bpmNum.value=b; if(playing){} toast("Tempo ≈ "+b+" BPM"); }
  }));
  [["Largo",50],["Andante",76],["Moderato",108],["Allegro",132],["Presto",184]].forEach(function(pr){ row.appendChild(btn(pr[0]+" "+pr[1], false, function(){ bpm.value=pr[1]; bpmNum.value=pr[1]; })); });
  p.appendChild(row); root.appendChild(p);
  function drawBeat(){
    var n=parseInt(beatsSel.value,10), dots=[];
    for(var i=0;i<n;i++) dots.push(i===beat? "●" : "○");
    beatDisp.textContent=dots.join(" ");
  }
  function schedule(){
    var ac=uAudio(); if(!ac) return;
    var spb=60/(parseFloat(bpmNum.value)||100);
    while(nextTime<ac.currentTime+0.12){
      (function(bt, t){
        var delay=Math.max(0,(t-ac.currentTime)*1000);
        setTimeout(function(){ if(playing) drawBeat(); }, delay);
        var o=ac.createOscillator(), g=ac.createGain();
        o.type="sine"; o.frequency.value= bt===0? 1568 : 1046;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t+0.004); g.gain.exponentialRampToValueAtTime(0.0001, t+0.07);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t+0.09);
      })(beat, nextTime);
      beat=(beat+1)%parseInt(beatsSel.value,10);
      nextTime+=spb;
    }
  }
  function startMetro(){
    var ac=uAudio(); if(!ac){ toast("Audio isn't available in this browser"); return; }
    playing=true; beat=0; nextTime=ac.currentTime+0.06; startBtn.textContent="■ Stop";
    timerID=setInterval(function(){ if(!document.body.contains(root)){ stopMetro(); return; } schedule(); }, 25);
  }
  function stopMetro(){ playing=false; if(timerID) clearInterval(timerID); startBtn.textContent="▶ Start"; }
  bpm.addEventListener("input", function(){ bpmNum.value=bpm.value; });
  bpmNum.addEventListener("input", function(){ bpm.value=bpmNum.value; });
  beatsSel.addEventListener("change", function(){ beat=0; drawBeat(); });
  drawBeat();
};
