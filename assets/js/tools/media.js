/* PanKit — Media tools — 35 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";

BUILDERS["audio-inspector"]=function(root){
  var sh=p9AudioShell(root, "Audio inspector");
  var cv=el("canvas","preview"); cv.style.display="none"; sh.panel.appendChild(cv);
  var kv2=el("div","kv"); kv2.hidden=true; sh.panel.appendChild(kv2);
  var out=outBox(); out.hidden=true; sh.panel.appendChild(out);
  sh.onLoad(function(data){
    cv.style.display="block";
    p9DrawWave(cv, data.channels, "#7c5cd6", false);
    var peak=p9Peak(data.channels), rms=p9Rms(data.channels);
    var dc=0, n=0; data.channels.forEach(function(c){ for(var i=0;i<c.length;i+=7){ dc+=c[i]; n++; } }); dc=n? dc/n : 0;
    var clipped=0; data.channels.forEach(function(c){ for(var i=0;i<c.length;i++) if(Math.abs(c[i])>=0.999) clipped++; });
    kv2.hidden=false;
    kv2.innerHTML=kvStats([[p9Db(peak),"Peak level"],[p9Db(rms),"RMS (loudness)"],[data.channels[0].length.toLocaleString(),"Samples per channel"],[clipped.toLocaleString(),"Clipped samples (≥ −0.01 dB)"]]);
    out.hidden=false;
    var lines=["Decoded with Web Audio — levels are measured on the decoded samples."];
    lines.push("DC offset: "+dc.toFixed(5)+(Math.abs(dc)>0.01? " — noticeable; a DC filter / re-export usually fixes this." : " — negligible."));
    lines.push(clipped? "⚠ "+clipped.toLocaleString()+" samples hit full scale — the recording clipped and will sound distorted at those points." : "✓ No clipping detected.");
    lines.push("Crest factor: "+(peak>0&&rms>0? (20*Math.log10(peak/rms)).toFixed(1)+" dB (peak above RMS — higher = more dynamic)" : "—"));
    out.textContent=lines.join("\n");
  });
};

BUILDERS["audio-waveform"]=function(root){
  var sh=p9AudioShell(root, "Audio waveform — picture of your sound");
  var style=select([["bars","Peaks as bars"],["line","Filled min/max line"]],"bars");
  var colorIn=el("input"); colorIn.type="color"; colorIn.value="#7c5cd6"; colorIn.className="ti"; colorIn.style.padding="4px"; colorIn.style.height="42px";
  var bgIn=el("input"); bgIn.type="color"; bgIn.value="#14101f"; bgIn.className="ti"; bgIn.style.padding="4px"; bgIn.style.height="42px";
  sh.panel.appendChild(field("Style", style));
  sh.panel.appendChild(field("Waveform colour", colorIn));
  sh.panel.appendChild(field("Background colour", bgIn));
  var cv=el("canvas","preview"); cv.style.display="none"; sh.panel.appendChild(cv);
  var row=btnRow();
  row.appendChild(btn("Download waveform PNG", true, function(){
    if(!sh.state.data){ msg(sh.msg,"err","Choose an audio file first."); return; }
    render();
    cv.toBlob(function(b){ if(b) download(b, "waveform.png"); });
  }));
  sh.panel.appendChild(row);
  function render(){
    if(!sh.state.data) return;
    cv.style.display="block";
    cv.width=1400; cv.height=360;
    var ctx=cv.getContext("2d");
    ctx.fillStyle=bgIn.value; ctx.fillRect(0,0,cv.width,cv.height);
    var tmp=document.createElement("canvas");
    p9DrawWave(tmp, sh.state.data.channels, colorIn.value, style.value==="bars");
    ctx.drawImage(tmp, 0, 0, cv.width, cv.height);
  }
  [style, colorIn, bgIn].forEach(function(i){ i.addEventListener("input", render); i.addEventListener("change", render); });
  sh.onLoad(render);
};

BUILDERS["audio-spectrogram"]=function(root){
  var sh=p9AudioShell(root, "Audio spectrogram — frequency over time");
  var maxF=select([["0","Full range (Nyquist)"],["16000","Up to 16 kHz"],["8000","Up to 8 kHz (speech)"],["4000","Up to 4 kHz"]],"0");
  sh.panel.appendChild(field("Frequency range", maxF));
  var cv=el("canvas","preview"); cv.style.display="none"; sh.panel.appendChild(cv);
  var row=btnRow();
  row.appendChild(btn("Download spectrogram PNG", true, function(){ if(cv.style.display!=="none") cv.toBlob(function(b){ if(b) download(b, "spectrogram.png"); }); }));
  sh.panel.appendChild(row);
  sh.panel.appendChild(el("div","hint","Computed with a 2048-point FFT (Hann window) on the mixed-down signal. Bright = loud, dark = quiet; the vertical axis is frequency, low at the bottom."));
  function render(){
    var data=sh.state.data; if(!data) return;
    msg(sh.msg,"info","Computing spectrogram…");
    setTimeout(function(){
      try{
        var sr=data.sampleRate, N=2048, hop=1024;
        var mono=data.channels[0];
        if(data.channels.length>1){ mono=new Float32Array(data.channels[0].length); for(var i=0;i<mono.length;i++){ var s=0; data.channels.forEach(function(c){ s+=c[i]; }); mono[i]=s/data.channels.length; } }
        var frames=Math.max(1, Math.floor((mono.length-N)/hop));
        var maxBin=N/2;
        var cap=parseInt(maxF.value,10);
        if(cap>0) maxBin=Math.min(maxBin, Math.floor(cap/sr*N));
        var W=Math.min(1200, frames), H=360;
        cv.width=W; cv.height=H; cv.style.display="block";
        var ctx=cv.getContext("2d");
        ctx.fillStyle="#0b0910"; ctx.fillRect(0,0,W,H);
        var win=new Float32Array(N); for(var w2=0;w2<N;w2++) win[w2]=0.5-0.5*Math.cos(2*Math.PI*w2/(N-1));
        var colW=Math.max(1, W/frames);
        for(var f=0;f<frames;f++){
          var re=new Float64Array(N), im=new Float64Array(N), off=f*hop;
          for(var j=0;j<N;j++){ re[j]=(mono[off+j]||0)*win[j]; }
          p9Fft(re, im);
          var x=Math.floor(f/frames*W);
          for(var b2=1;b2<maxBin;b2++){
            var mag=Math.sqrt(re[b2]*re[b2]+im[b2]*im[b2])/N;
            var dbv=20*Math.log10(mag+1e-9);
            var t=Math.max(0, Math.min(1, (dbv+70)/70));
            if(t<0.04) continue;
            var y=H-Math.floor(b2/maxBin*H);
            var hue=268-t*268;
            ctx.fillStyle="hsl("+Math.round(hue)+",85%,"+Math.round(6+t*52)+"%)";
            ctx.fillRect(x, y, Math.ceil(colW), Math.max(1, Math.ceil(H/maxBin)));
          }
        }
        ctx.fillStyle="rgba(255,255,255,0.75)"; ctx.font="12px ui-sans-serif, sans-serif";
        var topHz=Math.round(maxBin/N*sr);
        ctx.fillText(topHz.toLocaleString()+" Hz", 8, 16);
        ctx.fillText(Math.round(topHz/2).toLocaleString()+" Hz", 8, H/2);
        ctx.fillText("0 Hz", 8, H-8);
        hideMsg(sh.msg);
      }catch(e){ msg(sh.msg,"err",e.message); }
    }, 30);
  }
  maxF.addEventListener("change", render);
  sh.onLoad(render);
};

BUILDERS["audio-trimmer"]=function(root){
  var sh=p9AudioShell(root, "Audio trimmer");
  var start=numInput(0), end=numInput(0);
  var fadeIn=numInput(0), fadeOut=numInput(0);
  var g=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Start (seconds)", start)); r.appendChild(field("End (seconds, 0 = to the end)", end));
  g.appendChild(l); g.appendChild(r); sh.panel.appendChild(g);
  var g2=el("div","grid2"); var l2=el("div"), r2=el("div");
  l2.appendChild(field("Fade in (ms)", fadeIn)); r2.appendChild(field("Fade out (ms)", fadeOut));
  g2.appendChild(l2); g2.appendChild(r2); sh.panel.appendChild(g2);
  sh.onLoad(function(data){ if(!parseFloat(end.value)) end.value=data.duration.toFixed(2); });
  p9Process(sh.panel, "Trim & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    var sr=data.sampleRate;
    var s=Math.max(0, Math.min(data.duration, parseFloat(start.value)||0));
    var e=parseFloat(end.value)||data.duration;
    e=Math.max(s+0.05, Math.min(data.duration, e));
    var si=Math.floor(s*sr), ei=Math.floor(e*sr);
    var ch=data.channels.map(function(c){ return c.slice(si, ei); });
    var fiN=Math.floor((parseFloat(fadeIn.value)||0)/1000*sr), foN=Math.floor((parseFloat(fadeOut.value)||0)/1000*sr);
    ch=ch.map(function(c){
      var out=c.slice(0), n=out.length;
      for(var i=0;i<Math.min(fiN,n);i++) out[i]*=i/Math.max(1,fiN);
      for(var j=0;j<Math.min(foN,n);j++) out[n-1-j]*=j/Math.max(1,foN);
      return out;
    });
    p9ShowAudio(sh.panel, p9Wav(ch, sr), "trimmed.wav", "Trimmed "+p9FmtTime(s)+" → "+p9FmtTime(e)+" ("+p9FmtTime(e-s)+"). Exported as 16-bit WAV.");
  });
};

BUILDERS["audio-volume"]=function(root){
  var sh=p9AudioShell(root, "Audio volume — gain up or down");
  var pct=range(10, 400, 100), pv=el("span","mono","100%"); pv.style.fontWeight="700";
  var f=field("Volume — ", pct); f.querySelector("label").appendChild(pv); sh.panel.appendChild(f);
  var lim=el("input"); lim.type="checkbox"; lim.checked=true;
  var ll=el("label","ck"); ll.appendChild(lim); ll.appendChild(document.createTextNode(" Prevent clipping (soft-limit anything that would exceed full scale)"));
  sh.panel.appendChild(ll);
  pct.addEventListener("input", function(){ pv.textContent=pct.value+"% ("+(20*Math.log10(pct.value/100)).toFixed(1)+" dB)"; });
  p9Process(sh.panel, "Apply volume & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    var g=(+pct.value)/100;
    var ch=data.channels.map(function(c){ var o=new Float32Array(c.length); for(var i=0;i<c.length;i++) o[i]=c[i]*g; return o; });
    var note="Gain "+pct.value+"%. Peak before: "+p9Db(p9Peak(data.channels))+".";
    if(lim.checked){ var pk=p9Peak(ch); if(pk>0.999){ var s=0.999/pk; ch=ch.map(function(c){ var o=new Float32Array(c.length); for(var i=0;i<c.length;i++) o[i]=c[i]*s; return o; }); note+=" Soft-limited to avoid clipping (extra "+(20*Math.log10(s)).toFixed(1)+" dB applied)."; } }
    else if(p9Peak(ch)>1) note+=" ⚠ Result clips — untick-free export kept your exact gain; expect distortion on the loud parts.";
    p9ShowAudio(sh.panel, p9Wav(ch, data.sampleRate), "volume.wav", note);
  });
};

BUILDERS["audio-fade"]=function(root){
  var sh=p9AudioShell(root, "Audio fade in / out");
  var fi=numInput(2), fo=numInput(3);
  var curve=select([["lin","Linear"],["smooth","Smooth (cosine)"],["exp","Equal-power-ish (sqrt)"]],"smooth");
  var g=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Fade in (seconds)", fi)); r.appendChild(field("Fade out (seconds)", fo));
  g.appendChild(l); g.appendChild(r); sh.panel.appendChild(g);
  sh.panel.appendChild(field("Curve", curve));
  p9Process(sh.panel, "Apply fades & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    var sr=data.sampleRate, fiN=Math.floor((parseFloat(fi.value)||0)*sr), foN=Math.floor((parseFloat(fo.value)||0)*sr);
    function cf(t){ return curve.value==="lin"? t : curve.value==="exp"? Math.sqrt(t) : 0.5-0.5*Math.cos(Math.PI*t); }
    var ch=data.channels.map(function(c){
      var o=c.slice(0), n=o.length;
      for(var i=0;i<Math.min(fiN,n);i++) o[i]*=cf(i/Math.max(1,fiN));
      for(var j=0;j<Math.min(foN,n);j++) o[n-1-j]*=cf(j/Math.max(1,foN));
      return o;
    });
    p9ShowAudio(sh.panel, p9Wav(ch, sr), "faded.wav", "Fade in "+(parseFloat(fi.value)||0)+"s, fade out "+(parseFloat(fo.value)||0)+"s, "+curve.options[curve.selectedIndex].text+" curve.");
  });
};

BUILDERS["audio-speed"]=function(root){
  var sh=p9AudioShell(root, "Audio speed — resample (pitch shifts too)");
  var rate=range(25, 300, 100), rv=el("span","mono","1.00×"); rv.style.fontWeight="700";
  var f=field("Speed — ", rate); f.querySelector("label").appendChild(rv); sh.panel.appendChild(f);
  rate.addEventListener("input", function(){ rv.textContent=(rate.value/100).toFixed(2)+"×"; });
  var row=btnRow();
  [50,75,100,125,150,200].forEach(function(pc){ row.appendChild(btn(pc+"%", false, function(){ rate.value=pc; rv.textContent=(pc/100).toFixed(2)+"×"; })); });
  sh.panel.appendChild(row);
  sh.panel.appendChild(el("div","hint","This is the tape/vinyl effect: faster = higher pitch, shorter file. For speed with the pitch preserved, use Audio Tempo instead."));
  p9Process(sh.panel, "Apply speed & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    var step=rate.value/100;
    var ch=p9Resample(data.channels, step);
    p9ShowAudio(sh.panel, p9Wav(ch, data.sampleRate), "speed-"+step.toFixed(2)+"x.wav", "New duration "+p9FmtTime(ch[0].length/data.sampleRate)+" (was "+p9FmtTime(data.duration)+"). Pitch shifted by "+(12*Math.log2(step)).toFixed(1)+" semitones.");
  });
};

BUILDERS["audio-tempo"]=function(root){
  var sh=p9AudioShell(root, "Audio tempo — faster or slower, same pitch");
  var pct=range(50, 200, 100), pv=el("span","mono","100%"); pv.style.fontWeight="700";
  var f=field("Tempo — ", pct); f.querySelector("label").appendChild(pv); sh.panel.appendChild(f);
  pct.addEventListener("input", function(){ pv.textContent=pct.value+"%"; });
  sh.panel.appendChild(el("div","hint","Time-stretched with a SOLA overlap-add engine — pitch stays put, but extreme settings (below 70% or above 150%) can sound watery on music. Speech holds up best."));
  p9Process(sh.panel, "Apply tempo & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    var tempo=pct.value/100;
    var ch=p9Stretch(data.channels, 1/tempo);
    p9ShowAudio(sh.panel, p9Wav(ch, data.sampleRate), "tempo-"+pct.value+"pct.wav", "Tempo "+pct.value+"% — new duration "+p9FmtTime(ch[0].length/data.sampleRate)+" (was "+p9FmtTime(data.duration)+"), pitch unchanged.");
  });
};

BUILDERS["audio-pitch"]=function(root){
  var sh=p9AudioShell(root, "Audio pitch — shift up or down, same length");
  var semi=range(-12, 12, 0), sv=el("span","mono","0 st"); sv.style.fontWeight="700";
  var f=field("Pitch shift — ", semi); f.querySelector("label").appendChild(sv); sh.panel.appendChild(f);
  semi.addEventListener("input", function(){ sv.textContent=(semi.value>0?"+":"")+semi.value+" st"; });
  var row=btnRow();
  [["−12 (octave down)",-12],["−5",-5],["−2",-2],["+2",2],["+5",5],["+12 (octave up)",12]].forEach(function(pr){ row.appendChild(btn(pr[0], false, function(){ semi.value=pr[1]; sv.textContent=(pr[1]>0?"+":"")+pr[1]+" st"; })); });
  sh.panel.appendChild(row);
  p9Process(sh.panel, "Shift pitch & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    var st=parseInt(semi.value,10);
    if(st===0) throw new Error("Pick a shift other than 0.");
    var ratio=Math.pow(2, st/12);
    var stretched=p9Stretch(data.channels, ratio);
    var ch=p9Resample(stretched, ratio);
    p9ShowAudio(sh.panel, p9Wav(ch, data.sampleRate), "pitch-"+(st>0?"+":"")+st+"st.wav", "Shifted "+st+" semitones via time-stretch + resample — duration kept at ~"+p9FmtTime(ch[0].length/data.sampleRate)+". Formants shift too (the 'chipmunk / giant' effect is expected).");
  });
};

BUILDERS["reverse-audio"]=function(root){
  var sh=p9AudioShell(root, "Reverse audio — play it backwards");
  p9Process(sh.panel, "Reverse & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    var ch=data.channels.map(function(c){ var o=new Float32Array(c.length); for(var i=0;i<c.length;i++) o[i]=c[c.length-1-i]; return o; });
    p9ShowAudio(sh.panel, p9Wav(ch, data.sampleRate), "reversed.wav", "Every sample flipped end-to-end. Run the result through this tool again to get the original back.");
  });
};

BUILDERS["normalize-audio"]=function(root){
  var sh=p9AudioShell(root, "Normalize audio — even out the loudness");
  var mode=select([["peak","Peak normalize — loudest sample hits the target"],["rms","RMS normalize — average loudness hits the target"]],"peak");
  var target=select([["-0.1","−0.1 dB (max, streaming-safe)"],["-1","−1 dB"],["-3","−3 dB"],["-6","−6 dB (gentle)"]],"-0.1");
  sh.panel.appendChild(field("Method", mode)); sh.panel.appendChild(field("Target", target));
  var kv2=el("div","kv"); kv2.hidden=true; sh.panel.appendChild(kv2);
  sh.onLoad(function(data){ kv2.hidden=false; kv2.innerHTML=kvStats([[p9Db(p9Peak(data.channels)),"Current peak"],[p9Db(p9Rms(data.channels)),"Current RMS"]]); });
  p9Process(sh.panel, "Normalize & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    var tgt=Math.pow(10, parseFloat(target.value)/20);
    var cur=mode.value==="peak"? p9Peak(data.channels) : p9Rms(data.channels);
    if(cur<=0) throw new Error("That file is silent — there's nothing to normalize.");
    var g=tgt/cur;
    var ch=data.channels.map(function(c){ var o=new Float32Array(c.length); for(var i=0;i<c.length;i++) o[i]=c[i]*g; return o; });
    var pk=p9Peak(ch), warn=pk>1? " ⚠ RMS mode pushed some peaks over full scale — they will clip. Peak mode avoids this." : "";
    p9ShowAudio(sh.panel, p9Wav(ch, data.sampleRate), "normalized.wav", "Gain applied: "+(20*Math.log10(g)).toFixed(1)+" dB. New peak: "+p9Db(pk)+", new RMS: "+p9Db(p9Rms(ch))+"."+warn);
  });
};

BUILDERS["remove-silence"]=function(root){
  var sh=p9AudioShell(root, "Remove silence — tighten pauses automatically");
  var thr=select([["-30","−30 dB (only true dead air)"],["-40","−40 dB"],["-50","−50 dB (typical speech)"],["-60","−60 dB (aggressive)"]],"-50");
  var minS=numInput(0.4), keep=numInput(0.08);
  sh.panel.appendChild(field("Silence threshold", thr));
  var g=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Minimum silence to cut (seconds)", minS)); r.appendChild(field("Padding to keep each side (seconds)", keep));
  g.appendChild(l); g.appendChild(r); sh.panel.appendChild(g);
  p9Process(sh.panel, "Remove silence & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    var sr=data.sampleRate, n=data.channels[0].length;
    var amp=Math.pow(10, parseFloat(thr.value)/20);
    var win=Math.max(1, Math.floor(0.01*sr));
    var silent=new Uint8Array(Math.ceil(n/win));
    for(var b=0;b<silent.length;b++){
      var mx=0, s0=b*win;
      for(var c=0;c<data.channels.length;c++) for(var i=s0;i<Math.min(n,s0+win);i+=3){ var a=Math.abs(data.channels[c][i]); if(a>mx) mx=a; }
      silent[b]=mx<amp? 1:0;
    }
    var minBlocks=Math.floor((parseFloat(minS.value)||0.4)*sr/win), keepBlocks=Math.floor((parseFloat(keep.value)||0)*sr/win);
    var keepArr=new Uint8Array(silent.length).fill(1);
    var run=0;
    for(var b2=0;b2<=silent.length;b2++){
      if(b2<silent.length && silent[b2]){ run++; continue; }
      if(run>=minBlocks){ for(var k=b2-run+keepBlocks;k<b2-keepBlocks;k++) keepArr[k]=0; }
      run=0;
    }
    var totalKept=0; keepArr.forEach(function(v){ totalKept+=v; });
    if(totalKept===0) throw new Error("Everything counted as silence at this threshold — try a lower (more negative) threshold.");
    var outLen=totalKept*win;
    var ch=data.channels.map(function(c){
      var o=new Float32Array(outLen), w=0;
      for(var b3=0;b3<keepArr.length;b3++){ if(!keepArr[b3]) continue; var s1=b3*win; for(var i2=0;i2<win && s1+i2<n;i2++) o[w++]=c[s1+i2]; }
      return o.subarray(0, w);
    });
    var removed=data.duration-ch[0].length/sr;
    p9ShowAudio(sh.panel, p9Wav(ch, sr), "silence-removed.wav", "Removed "+removed.toFixed(1)+"s of silence — "+p9FmtTime(data.duration)+" → "+p9FmtTime(ch[0].length/sr)+". Leading/trailing silence is trimmed too.");
  });
};

BUILDERS["stereo-to-mono"]=function(root){
  var sh=p9AudioShell(root, "Stereo to mono — downmix or pick a channel");
  var mode=select([["mix","Mix both channels (L+R) ÷ 2"],["left","Left channel only"],["right","Right channel only"],["swap","Swap left ⇄ right (stays stereo)"]],"mix");
  sh.panel.appendChild(field("Mode", mode));
  p9Process(sh.panel, "Convert & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    if(data.channels.length<2 && mode.value!=="mix") throw new Error("That file is already mono — there's no second channel to pick or swap.");
    var ch;
    if(data.channels.length===1) ch=[data.channels[0].slice(0)];
    else if(mode.value==="mix"){ var L=data.channels[0], R=data.channels[1], o=new Float32Array(L.length); for(var i=0;i<L.length;i++) o[i]=(L[i]+R[i])/2; ch=[o]; }
    else if(mode.value==="left") ch=[data.channels[0].slice(0)];
    else if(mode.value==="right") ch=[data.channels[1].slice(0)];
    else ch=[data.channels[1].slice(0), data.channels[0].slice(0)];
    p9ShowAudio(sh.panel, p9Wav(ch, data.sampleRate), mode.value==="swap"? "swapped.wav" : "mono.wav", mode.value==="swap"? "Channels exchanged." : "Mono output — half the samples, roughly half the file size, and it plays centred on any system.");
  });
};

BUILDERS["audio-converter"]=function(root){
  var sh=p9AudioShell(root, "Audio converter — decode anything, export WAV", "Choose an audio file (MP3, OGG, M4A, FLAC, WAV…)");
  var srSel=select([["0","Keep original sample rate"],["48000","48,000 Hz (video standard)"],["44100","44,100 Hz (CD)"],["22050","22,050 Hz (half — smaller)"],["16000","16,000 Hz (speech / voice notes)"]],"0");
  var chSel=select([["keep","Keep channels"],["mono","Force mono"],["stereo","Force stereo (duplicate mono)"]],"keep");
  sh.panel.appendChild(field("Output sample rate", srSel));
  sh.panel.appendChild(field("Channels", chSel));
  sh.panel.appendChild(el("div","hint","WAV is the honest universal export: uncompressed, lossless from the decoded audio, and playable everywhere. (The browser can't encode MP3 — anything claiming otherwise is re-wrapping.)"));
  p9Process(sh.panel, "Convert & download WAV", function(){
    var data=sh.state.data; if(!data) throw new Error("Choose an audio file first.");
    var ch=p9Clone(data.channels), sr=data.sampleRate;
    var targetSr=parseInt(srSel.value,10);
    if(targetSr && targetSr!==sr){ ch=p9Resample(ch, sr/targetSr); sr=targetSr; }
    if(chSel.value==="mono" && ch.length>1){ var o=new Float32Array(ch[0].length); for(var i=0;i<o.length;i++){ var s=0; ch.forEach(function(c){ s+=c[i]; }); o[i]=s/ch.length; } ch=[o]; }
    if(chSel.value==="stereo" && ch.length===1) ch=[ch[0], ch[0].slice(0)];
    p9ShowAudio(sh.panel, p9Wav(ch, sr), "converted.wav", "Decoded and re-exported as 16-bit WAV at "+sr.toLocaleString()+" Hz, "+(ch.length===1?"mono":"stereo")+".");
  });
};

BUILDERS["audio-joiner"]=function(root){
  var p=panel("Audio joiner — files end to end");
  var fi=fileInput("audio/*", true); p.appendChild(field("Choose audio files (in play order)", fi));
  var list=el("div","file-list"); p.appendChild(list);
  var gap=numInput(0); p.appendChild(field("Gap between files (seconds)", gap));
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var files=[];
  function renderList(){ list.innerHTML=""; files.forEach(function(f,i){ var r=el("div","fl","<span>"+(i+1)+". <b>"+esc(f.name)+"</b> · "+fmtBytes(f.size)+"</span>"); var rm=document.createElement("button"); rm.type="button"; rm.textContent="Remove"; rm.addEventListener("click", function(){ files.splice(i,1); renderList(); }); r.appendChild(rm); list.appendChild(r); }); }
  fi.addEventListener("change", function(){ Array.prototype.forEach.call(fi.files, function(f){ files.push(f); }); fi.value=""; renderList(); });
  p9Process(p, "Join & download WAV", async function(){
    if(files.length<2) throw new Error("Pick at least two files to join.");
    var decoded=[];
    for(var i=0;i<files.length;i++) decoded.push(await p9Decode(files[i]));
    var sr=Math.max.apply(null, decoded.map(function(d){ return d.sampleRate; }));
    var nCh=Math.max.apply(null, decoded.map(function(d){ return d.channels.length; }));
    var gapN=Math.floor((parseFloat(gap.value)||0)*sr);
    var total=gapN*(decoded.length-1);
    var norm=decoded.map(function(d){
      var ch=d.channels;
      if(d.sampleRate!==sr) ch=p9Resample(ch, d.sampleRate/sr);
      while(ch.length<nCh) ch.push(ch[0].slice(0));
      total+=ch[0].length;
      return ch;
    });
    var out=[]; for(var c=0;c<nCh;c++) out.push(new Float32Array(total));
    var off=0;
    norm.forEach(function(ch, idx){
      for(var c2=0;c2<nCh;c2++) out[c2].set(ch[c2], off);
      off+=ch[0].length+gapN;
    });
    p9ShowAudio(p, p9Wav(out, sr), "joined.wav", decoded.length+" files joined at "+sr.toLocaleString()+" Hz with "+(parseFloat(gap.value)||0)+"s gaps — total "+p9FmtTime(total/sr)+". Files with different sample rates were resampled to match.");
  });
};

BUILDERS["extract-audio"]=function(root){
  var p=panel("Extract audio from video");
  var fi=fileInput("video/*,.mkv"); p.appendChild(field("Choose a video file (MP4 / WebM work best)", fi));
  var v=el("video"); v.controls=true; v.style.cssText="width:100%;border-radius:12px;background:#000"; v.hidden=true; p.appendChild(v);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var curFile=null;
  async function handle(file){
    curFile=file;
    v.src=URL.createObjectURL(file); v.hidden=false;
    msg(m,"info","Reading the audio track…");
    try{
      var data=await p9Decode(file);
      p9ShowAudio(p, p9Wav(data.channels, data.sampleRate), file.name.replace(/\.[^.]+$/, "")+"-audio.wav", "Audio track decoded: "+p9FmtTime(data.duration)+", "+data.sampleRate.toLocaleString()+" Hz, "+(data.channels.length===1?"mono":"stereo")+". Exported as WAV.");
      hideMsg(m);
    }catch(e){
      msg(m,"err","Couldn't decode an audio track from that video in this browser ("+e.message+") If the video uses an unsupported codec (some MKV/AVI files), convert it to MP4 first.");
    }
  }
  fi.addEventListener("change", function(){ if(fi.files[0]) handle(fi.files[0]); });
  window.__acceptDropped=function(f){ handle(f); };
};

BUILDERS["frequency-sweep"]=function(root){
  var p=panel("Frequency sweep — test speakers, headphones & hearing");
  var f0=numInput(20), f1=numInput(20000), dur=numInput(10);
  var mode=select([["log","Logarithmic (even per octave — for audio tests)"],["lin","Linear (even per Hz)"]],"log");
  var wave=select([["sine","Sine"],["triangle","Triangle"],["square","Square (quieter — harsh)"]],"sine");
  var g=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Start frequency (Hz)", f0)); r.appendChild(field("End frequency (Hz)", f1));
  g.appendChild(l); g.appendChild(r); p.appendChild(g);
  p.appendChild(field("Duration (seconds)", dur));
  p.appendChild(field("Sweep spacing", mode)); p.appendChild(field("Waveform", wave));
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var blob=null;
  var row=btnRow();
  row.appendChild(btn("Render sweep", true, function(){
    var a=Math.max(10, parseFloat(f0.value)||20), b=Math.max(a+10, parseFloat(f1.value)||20000), d=Math.max(1, Math.min(60, parseFloat(dur.value)||10));
    msg(m,"info","Rendering…");
    p9Offline(1, d, 48000, function(oc, dest){
      var o=oc.createOscillator(), gn=oc.createGain();
      o.type=wave.value;
      if(mode.value==="log"){ o.frequency.setValueAtTime(a, 0); o.frequency.exponentialRampToValueAtTime(b, d); }
      else { o.frequency.setValueAtTime(a, 0); o.frequency.linearRampToValueAtTime(b, d); }
      var peak=wave.value==="square"? 0.18 : 0.5;
      gn.gain.setValueAtTime(0, 0); gn.gain.linearRampToValueAtTime(peak, 0.03);
      gn.gain.setValueAtTime(peak, Math.max(0.03, d-0.05)); gn.gain.linearRampToValueAtTime(0, d);
      o.connect(gn); gn.connect(dest); o.start(0); o.stop(d);
    }).then(function(data){
      blob=p9Wav(data.channels, data.sampleRate);
      p9ShowAudio(p, blob, "sweep-"+a+"-"+b+"hz.wav", "Sweep "+a+" Hz \u2192 "+b+" Hz over "+d+"s ("+(mode.value==="log"?"logarithmic":"linear")+"). If the tone vanishes partway through on headphones, that is their frequency limit \u2014 or yours.");
      hideMsg(m);
    }).catch(function(e){ msg(m,"err",e.message); });
  }));
  p.appendChild(row);
  p.appendChild(el("div","hint","Start at low volume — a sweep gets piercing at high frequencies. The classic test: if you stop hearing it well before 20 kHz, that's normal for most adults."));
};

BUILDERS["binaural-beats"]=function(root){
  var p=panel("Binaural beats — two tones, one perceived pulse");
  var carrier=numInput(200), beat=numInput(10), dur=numInput(60);
  p.appendChild(field("Carrier frequency (Hz) — the base tone", carrier));
  p.appendChild(field("Beat frequency (Hz) — the difference between ears", beat));
  p.appendChild(field("Export length (seconds)", dur));
  var bands=el("div","out"); bands.textContent="Bands people use: 0.5–4 Hz delta (deep sleep) · 4–8 theta (meditation) · 8–14 alpha (calm focus) · 14–30 beta (alert) · 30+ gamma. The science is suggestive, not settled — treat it as a listening tool, not a treatment.";
  p.appendChild(bands);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var live=null;
  var row=btnRow();
  var playBtn=btn("▶ Play live (headphones on)", true, function(){
    if(live){ live.stop(); live=null; playBtn.textContent="▶ Play live (headphones on)"; return; }
    var ac=uAudio(); if(!ac){ toast("Audio isn't available in this browser"); return; }
    var c=parseFloat(carrier.value)||200, b2=parseFloat(beat.value)||10;
    var o1=ac.createOscillator(), o2=ac.createOscillator(), g1=ac.createGain(), g2=ac.createGain(), p1=ac.createStereoPanner(), p2=ac.createStereoPanner();
    o1.frequency.value=c-b2/2; o2.frequency.value=c+b2/2;
    g1.gain.value=0.22; g2.gain.value=0.22; p1.pan.value=-1; p2.pan.value=1;
    o1.connect(g1); g1.connect(p1); p1.connect(ac.destination);
    o2.connect(g2); g2.connect(p2); p2.connect(ac.destination);
    o1.start(); o2.start();
    live={stop:function(){ try{ o1.stop(); o2.stop(); }catch(e){} }};
    playBtn.textContent="■ Stop";
  });
  row.appendChild(playBtn);
  row.appendChild(btn("Render & download WAV", false, function(){
    var c=parseFloat(carrier.value)||200, b2=parseFloat(beat.value)||10, d=Math.max(5, Math.min(600, parseFloat(dur.value)||60));
    msg(m,"info","Rendering "+d+"s of stereo audio…");
    p9Offline(2, d, 44100, function(oc, dest){
      var o1=oc.createOscillator(), o2=oc.createOscillator(), g1=oc.createGain(), g2=oc.createGain(), p1=oc.createStereoPanner(), p2=oc.createStereoPanner();
      o1.frequency.value=c-b2/2; o2.frequency.value=c+b2/2;
      g1.gain.value=0.3; g2.gain.value=0.3; p1.pan.value=-1; p2.pan.value=1;
      o1.connect(g1); g1.connect(p1); p1.connect(dest);
      o2.connect(g2); g2.connect(p2); p2.connect(dest);
      o1.start(0); o2.start(0); o1.stop(d); o2.stop(d);
    }).then(function(data){
      p9ShowAudio(p, p9Wav(data.channels, data.sampleRate), "binaural-"+b2+"hz.wav", "Left ear "+(c-b2/2)+" Hz, right ear "+(c+b2/2)+" Hz — your brain perceives the "+b2+" Hz difference. Headphones required; speakers mix the tones in air and the effect disappears.");
      hideMsg(m);
    }).catch(function(e){ msg(m,"err",e.message); });
  }));
  p.appendChild(row);
  p.appendChild(el("div","hint","Keep the volume low and comfortable. Never use while driving."));
  var iv=setInterval(function(){ if(!document.body.contains(root)){ if(live) live.stop(); clearInterval(iv); } }, 600);
};

BUILDERS["dtmf-generator"]=function(root){
  var p=panel("DTMF generator — phone keypad tones");
  var seq=textInput("Number sequence, e.g. 555 0134","5550134");
  var toneMs=numInput(120), gapMs=numInput(60);
  p.appendChild(field("Sequence", seq));
  var g=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Tone length (ms)", toneMs)); r.appendChild(field("Gap between tones (ms)", gapMs));
  g.appendChild(l); g.appendChild(r); p.appendChild(g);
  var pad=el("div"); pad.style.cssText="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:340px;margin:10px 0";
  var ROWS=[697,770,852,941], COLS=[1209,1336,1477,1633], KEYS=["123A","456B","789C","*0#D"];
  function playTone(key, when, durS, ctx, dest){
    var ri=-1, ci=-1;
    for(var i=0;i<4;i++) for(var j=0;j<4;j++) if(KEYS[i][j]===key){ ri=i; ci=j; }
    if(ri<0) return;
    var o1=ctx.createOscillator(), o2=ctx.createOscillator(), gn=ctx.createGain();
    o1.frequency.value=ROWS[ri]; o2.frequency.value=COLS[ci];
    gn.gain.setValueAtTime(0, when); gn.gain.linearRampToValueAtTime(0.25, when+0.008);
    gn.gain.setValueAtTime(0.25, when+Math.max(0.01, durS-0.01)); gn.gain.linearRampToValueAtTime(0, when+durS);
    o1.connect(gn); o2.connect(gn); gn.connect(dest);
    o1.start(when); o2.start(when); o1.stop(when+durS+0.02); o2.stop(when+durS+0.02);
  }
  KEYS.join("").split("").forEach(function(k){
    var b=btn(k, false, function(){
      var ac=uAudio(); if(!ac){ toast("Audio isn't available"); return; }
      playTone(k, ac.currentTime+0.01, Math.max(0.05,(parseFloat(toneMs.value)||120)/1000), ac, ac.destination);
      seq.value+=k;
    });
    pad.appendChild(b);
  });
  p.appendChild(pad);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function cleanSeq(){ return seq.value.toUpperCase().replace(/[^0-9A-D*#]/g,""); }
  var row=btnRow();
  row.appendChild(btn("▶ Play sequence", true, function(){
    var s=cleanSeq(); if(!s){ msg(m,"err","Enter at least one key."); return; }
    var ac=uAudio(); if(!ac){ toast("Audio isn't available"); return; }
    var t=ac.currentTime+0.05, step=((parseFloat(toneMs.value)||120)+(parseFloat(gapMs.value)||60))/1000;
    s.split("").forEach(function(k, i){ playTone(k, t+i*step, (parseFloat(toneMs.value)||120)/1000, ac, ac.destination); });
    hideMsg(m);
  }));
  row.appendChild(btn("Download WAV", false, function(){
    var s=cleanSeq(); if(!s){ msg(m,"err","Enter at least one key."); return; }
    var tMs=parseFloat(toneMs.value)||120, gMs=parseFloat(gapMs.value)||60;
    var total=(s.length*(tMs+gMs))/1000+0.1;
    p9Offline(1, total, 44100, function(oc, dest){
      s.split("").forEach(function(k, i){ playTone(k, 0.03+i*(tMs+gMs)/1000, tMs/1000, oc, dest); });
    }).then(function(data){ p9ShowAudio(p, p9Wav(data.channels, data.sampleRate), "dtmf.wav", "Each key is two simultaneous sine waves — the same dual-tone system phone networks have used since 1963."); })
    .catch(function(e){ msg(m,"err",e.message); });
  }));
  p.appendChild(row);
};


/* ---------- MEDIA: VIDEO (frame-based) ---------- */
BUILDERS["video-inspector"]=function(root){
  var sh=p9VideoShell(root, "Video inspector");
  var cv=el("canvas","preview"); cv.style.display="none"; sh.panel.appendChild(cv);
  var row=btnRow();
  row.appendChild(btn("Capture poster frame (PNG)", true, async function(){
    if(!sh.state.file){ msg(sh.msg,"err","Choose a video first."); return; }
    var v=sh.video;
    await p9Seek(v, Math.min(1, v.duration/2));
    cv.width=v.videoWidth; cv.height=v.videoHeight; cv.style.display="block";
    cv.getContext("2d").drawImage(v, 0, 0);
    cv.toBlob(function(b){ if(b) download(b, "poster.png"); });
  }));
  row.appendChild(btn("Frame at 25% / 50% / 75%", false, async function(){
    if(!sh.state.file){ msg(sh.msg,"err","Choose a video first."); return; }
    var v=sh.video;
    cv.width=v.videoWidth*3; cv.height=v.videoHeight; cv.style.display="block";
    var ctx=cv.getContext("2d");
    var spots=[0.25, 0.5, 0.75];
    for(var i=0;i<spots.length;i++){ await p9Seek(v, v.duration*spots[i]); ctx.drawImage(v, i*v.videoWidth, 0); }
    msg(sh.msg,"ok","Three frames side by side — download with the poster button after seeking, or screenshot the preview.");
  }));
  sh.panel.appendChild(row);
  sh.panel.appendChild(el("div","hint","Frame rate and codec internals aren't exposed to web pages — duration, dimensions and size above are everything the browser reports. For deep codec data, a desktop tool like MediaInfo goes further."));
};

BUILDERS["video-frames"]=function(root, preset){
  var sh=p9VideoShell(root, "Video frames — extract stills");
  var mode=select([["interval","Every N seconds"],["count","N frames spread evenly"]],"interval");
  var amount=numInput(2);
  var outSel=select([["frames","Individual frames"],["contact","Contact sheet (grid image)"]], (preset&&preset.mode==="contact")? "contact" : "frames");
  sh.panel.appendChild(field("Mode", mode));
  sh.panel.appendChild(field("Seconds between frames / number of frames", amount));
  sh.panel.appendChild(field("Output", outSel));
  var grid=el("div"); grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin-top:12px";
  sh.panel.appendChild(grid);
  var sheetCv=el("canvas","preview"); sheetCv.style.display="none"; sh.panel.appendChild(sheetCv);
  var m=msgBox(); sh.panel.appendChild(m);
  var blobs=[];
  var row=btnRow();
  row.appendChild(btn("Extract frames", true, async function(){
    if(!sh.state.file){ msg(m,"err","Choose a video first."); return; }
    var v=sh.video, times=[];
    var amt=Math.max(1, parseFloat(amount.value)||2);
    if(mode.value==="interval"){ for(var t=0;t<v.duration;t+=amt) times.push(t); }
    else { var n=Math.min(60, Math.floor(amt)); for(var i=0;i<n;i++) times.push(n===1? v.duration/2 : i/(n-1)*(v.duration-0.05)); }
    if(times.length>120){ msg(m,"err","That would extract "+times.length+" frames — increase the interval (max 120)."); return; }
    grid.innerHTML=""; blobs=[];
    var scale=Math.min(1, 1280/v.videoWidth);
    var W=Math.round(v.videoWidth*scale), H=Math.round(v.videoHeight*scale);
    for(var k=0;k<times.length;k++){
      msg(m,"info","Extracting frame "+(k+1)+" of "+times.length+"…");
      await p9Seek(v, times[k]);
      var cv=p6Canvas(W, H); cv.getContext("2d").drawImage(v, 0, 0, W, H);
      var blob=await new Promise(function(r){ cv.toBlob(r, "image/png"); });
      blobs.push({blob:blob, cv:cv, t:times[k]});
      var cell=el("div"); cell.innerHTML="<b>"+p9FmtTime(times[k])+"</b>";
      cv.className="preview"; cv.style.width="100%"; cell.appendChild(cv);
      (function(bl, tt){ cv.style.cursor="pointer"; cv.title="Click to download this frame"; cv.addEventListener("click", function(){ download(bl, "frame-"+tt.toFixed(1)+"s.png"); }); })(blob, times[k]);
      grid.appendChild(cell);
    }
    if(outSel.value==="contact"&&blobs.length){
      var n=blobs.length, cols=Math.ceil(Math.sqrt(n)), rows=Math.ceil(n/cols);
      var cellW=480, cellH=Math.round(480*H/W), labelH=26;
      sheetCv.width=cols*cellW; sheetCv.height=rows*(cellH+labelH); sheetCv.style.display="block";
      var sctx=sheetCv.getContext("2d"); sctx.fillStyle="#111"; sctx.fillRect(0,0,sheetCv.width,sheetCv.height);
      blobs.forEach(function(f,i){
        var cx=(i%cols)*cellW, cy=Math.floor(i/cols)*(cellH+labelH);
        sctx.drawImage(f.cv, cx, cy, cellW, cellH);
        sctx.fillStyle="#111"; sctx.fillRect(cx, cy+cellH, cellW, labelH);
        sctx.fillStyle="#fff"; sctx.font="600 15px ui-sans-serif, sans-serif";
        sctx.fillText(p9FmtTime(f.t)+"  ·  frame "+(i+1), cx+8, cy+cellH+18);
      });
    } else { sheetCv.style.display="none"; }
    msg(m,"ok",blobs.length+" frames extracted. "+(outSel.value==="contact"? "Contact sheet ready below — download it with the button." : "Click any frame to download it, or ZIP them all below."));
  }));
  row.appendChild(btn("Download all (ZIP)", false, async function(){
    if(!blobs.length){ msg(m,"err","Extract frames first."); return; }
    if(!libGuard("JSZip","JSZip")) return;
    var zip=new JSZip();
    blobs.forEach(function(f, i){ zip.file("frame-"+String(i+1).padStart(3,"0")+"-"+f.t.toFixed(1)+"s.png", f.blob); });
    var zb=await zip.generateAsync({type:"blob"});
    download(zb, "video-frames.zip");
  }));
  row.appendChild(btn("Download contact sheet (PNG)", false, function(){ if(sheetCv.style.display!=="none") sheetCv.toBlob(function(b){ if(b) download(b, "video-contact-sheet.png"); }); else msg(m,"err","Extract frames in contact-sheet mode first."); }));
  sh.panel.appendChild(row);
};

BUILDERS["video-thumbnails"]=function(root){
  var sh=p9VideoShell(root, "Video thumbnails — contact sheet");
  var gridSel=select([["2","2 × 2 (4 frames)"],["3","3 × 3 (9 frames)"],["4","4 × 4 (16 frames)"]],"3");
  sh.panel.appendChild(field("Grid", gridSel));
  var cv=el("canvas","preview"); cv.style.display="none"; sh.panel.appendChild(cv);
  var m=msgBox(); sh.panel.appendChild(m);
  var row=btnRow();
  row.appendChild(btn("Build contact sheet", true, async function(){
    if(!sh.state.file){ msg(m,"err","Choose a video first."); return; }
    var v=sh.video, n=parseInt(gridSel.value,10), cellW=480, cellH=Math.round(480*v.videoHeight/v.videoWidth), labelH=26;
    cv.width=n*cellW; cv.height=n*(cellH+labelH); cv.style.display="block";
    var ctx=cv.getContext("2d"); ctx.fillStyle="#111"; ctx.fillRect(0,0,cv.width,cv.height);
    var total=n*n;
    for(var i=0;i<total;i++){
      var t=(i+0.5)/total*v.duration;
      msg(m,"info","Capturing "+(i+1)+" / "+total+"…");
      await p9Seek(v, t);
      var cx=(i%n)*cellW, cy=Math.floor(i/n)*(cellH+labelH);
      ctx.drawImage(v, cx, cy, cellW, cellH);
      ctx.fillStyle="#111"; ctx.fillRect(cx, cy+cellH, cellW, labelH);
      ctx.fillStyle="#fff"; ctx.font="600 15px ui-sans-serif, sans-serif";
      ctx.fillText(p9FmtTime(t)+"  ·  frame "+(i+1), cx+8, cy+cellH+18);
    }
    msg(m,"ok","Contact sheet ready — "+cv.width+" × "+cv.height+".");
  }));
  row.appendChild(btn("Download PNG", false, function(){ if(cv.style.display!=="none") cv.toBlob(function(b){ if(b) download(b, "contact-sheet.png"); }); else msg(m,"err","Build the sheet first."); }));
  sh.panel.appendChild(row);
};

BUILDERS["video-to-gif"]=function(root){
  var sh=p9VideoShell(root, "Video to GIF");
  var start=numInput(0), len=numInput(4);
  var fps=select([["8","8 fps"],["10","10 fps"],["12","12 fps"],["15","15 fps"]],"10");
  var width=select([["320","320 px wide"],["480","480 px wide"],["640","640 px wide"]],"480");
  var g=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Start (seconds)", start)); r.appendChild(field("Length (seconds, max 12)", len));
  g.appendChild(l); g.appendChild(r); sh.panel.appendChild(g);
  sh.panel.appendChild(field("Frame rate", fps)); sh.panel.appendChild(field("Width", width));
  var prev=el("img","preview"); prev.style.display="none"; prev.alt="GIF preview"; sh.panel.appendChild(prev);
  var m=msgBox(); sh.panel.appendChild(m);
  var gifBlob=null;
  var row=btnRow();
  row.appendChild(btn("Convert to GIF", true, async function(){
    if(!sh.state.file){ msg(m,"err","Choose a video first."); return; }
    var v=sh.video;
    var s=Math.max(0, parseFloat(start.value)||0), d=Math.min(12, Math.max(0.5, parseFloat(len.value)||4));
    var f=parseInt(fps.value,10), W=parseInt(width.value,10), H=Math.round(W*v.videoHeight/v.videoWidth);
    var count=Math.floor(d*f), frames=[];
    try{
      for(var i=0;i<count;i++){
        msg(m,"info","Capturing frame "+(i+1)+" of "+count+"…");
        await p9Seek(v, s+i/f);
        var cv=p6Canvas(W, H), ctx=cv.getContext("2d");
        ctx.drawImage(v, 0, 0, W, H);
        frames.push(ctx.getImageData(0, 0, W, H));
      }
      msg(m,"info","Encoding GIF…");
      gifBlob=p6GifEncode(frames, W, H, Math.round(100/f), true);
      prev.src=URL.createObjectURL(gifBlob); prev.style.display="block";
      msg(m,"ok","GIF ready — "+W+" × "+H+", "+count+" frames, "+fmtBytes(gifBlob.size)+". Colours are quantised to 256, as GIF requires.");
    }catch(e){ msg(m,"err",e.message); }
  }));
  row.appendChild(btn("Download GIF", false, function(){ if(gifBlob) download(gifBlob, "video.gif"); else msg(m,"err","Convert first."); }));
  sh.panel.appendChild(row);
};

BUILDERS["gif-maker-media"]=function(root){
  var p=panel("GIF maker — photos to animation (Media)");
  var fi=fileInput("image/*", true); p.appendChild(field("Choose the frames (in order)", fi));
  var list=el("div","file-list"); p.appendChild(list);
  var width=select([["320","320 px"],["480","480 px"],["600","600 px"],["800","800 px"]],"480");
  var delay=numInput(300);
  var fit=select([["cover","Fill the frame (crop edges)"],["contain","Fit whole photo (coloured bars)"]],"cover");
  var bg=el("input"); bg.type="color"; bg.value="#111111"; bg.className="ti"; bg.style.padding="4px"; bg.style.height="42px";
  var pp=el("input"); pp.type="checkbox";
  var ppl=el("label","ck"); ppl.appendChild(pp); ppl.appendChild(document.createTextNode(" Ping-pong (play forward, then backwards)"));
  p.appendChild(field("Width", width)); p.appendChild(field("Delay between frames (ms)", delay));
  p.appendChild(field("Fit", fit)); p.appendChild(field("Bar colour (fit mode)", bg)); p.appendChild(ppl);
  var prev=el("img","preview"); prev.style.display="none"; prev.alt="Animated GIF preview"; p.appendChild(prev);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var files=[], gifBlob=null;
  function renderList(){ list.innerHTML=""; files.forEach(function(f,i){ var r=el("div","fl","<span>Frame "+(i+1)+" · <b>"+esc(f.name)+"</b></span>"); var rm=document.createElement("button"); rm.type="button"; rm.textContent="Remove"; rm.addEventListener("click", function(){ files.splice(i,1); renderList(); }); r.appendChild(rm); list.appendChild(r); }); }
  fi.addEventListener("change", function(){ Array.prototype.forEach.call(fi.files, function(f){ files.push(f); }); fi.value=""; renderList(); });
  var row=btnRow();
  row.appendChild(btn("Build GIF", true, async function(){
    if(files.length<2){ msg(m,"err","Pick at least two frames."); return; }
    try{
      msg(m,"info","Encoding "+files.length+" frames…");
      var W=parseInt(width.value,10), imgs=[];
      for(var i=0;i<files.length;i++) imgs.push(await p6Load(files[i]));
      var H=Math.round(W*imgs[0].naturalHeight/imgs[0].naturalWidth), frames=[];
      function frameFor(img){
        var cv=p6Canvas(W,H), ctx=cv.getContext("2d");
        ctx.fillStyle=bg.value; ctx.fillRect(0,0,W,H);
        var sc=fit.value==="cover"? Math.max(W/img.naturalWidth, H/img.naturalHeight) : Math.min(W/img.naturalWidth, H/img.naturalHeight);
        var dw=img.naturalWidth*sc, dh=img.naturalHeight*sc;
        ctx.drawImage(img, (W-dw)/2, (H-dh)/2, dw, dh);
        return ctx.getImageData(0,0,W,H);
      }
      imgs.forEach(function(img){ frames.push(frameFor(img)); });
      if(pp.checked){ for(var j=imgs.length-2;j>=1;j--) frames.push(frames[j]); }
      gifBlob=p6GifEncode(frames, W, H, Math.round((parseFloat(delay.value)||300)/10), true);
      prev.src=URL.createObjectURL(gifBlob); prev.style.display="block";
      msg(m,"ok","GIF built — "+W+" × "+H+", "+frames.length+" frames"+(pp.checked? " (ping-pong)":"")+", "+fmtBytes(gifBlob.size)+".");
    }catch(e){ msg(m,"err","GIF encoding failed: "+e.message); }
  }));
  row.appendChild(btn("Download GIF", false, function(){ if(gifBlob) download(gifBlob, "animation.gif"); else msg(m,"err","Build the GIF first."); }));
  p.appendChild(row);
};


/* ---------- MEDIA: VIDEO (real-time re-encode) ---------- */
BUILDERS["video-trim"]=function(root){
  var sh=p9VideoShell(root, "Video trimmer — cut a segment");
  var start=numInput(0), end=numInput(0);
  var g=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Start (seconds)", start)); r.appendChild(field("End (seconds)", end));
  g.appendChild(l); g.appendChild(r); sh.panel.appendChild(g);
  sh.onReady(function(v){ if(!parseFloat(end.value)) end.value=v.duration.toFixed(1); });
  sh.panel.appendChild(el("div","hint","Re-encoding happens in real time: the segment plays through once while it's recorded, audio included. Output is MP4 where the browser supports it, otherwise WebM."));
  p9RecordBtn(sh, "Trim & record segment", function(){
    var v=sh.video;
    var s=Math.max(0, parseFloat(start.value)||0), e=parseFloat(end.value)||v.duration;
    if(e<=s+0.2) throw new Error("End must be after start.");
    return {start:s, end:Math.min(e, v.duration), width:v.videoWidth, height:v.videoHeight, keepAudio:true, name:"trimmed."+p9MimeExt(p9PickMime()),
      draw:function(ctx, w, h){ ctx.drawImage(v, 0, 0, w, h); },
      note:"Segment "+p9FmtTime(s)+" → "+p9FmtTime(Math.min(e, v.duration))+", re-encoded in real time with audio."};
  });
};

BUILDERS["video-crop"]=function(root){
  var sh=p9VideoShell(root, "Video crop — keep a region");
  var x=numInput(0), y=numInput(0), w=numInput(100), h=numInput(100);
  var g=el("div","grid2"); var l=el("div"), r=el("div");
  l.appendChild(field("Left edge (% of width)", x)); l.appendChild(field("Width (% of video width)", w));
  r.appendChild(field("Top edge (% of height)", y)); r.appendChild(field("Height (% of video height)", h));
  g.appendChild(l); g.appendChild(r); sh.panel.appendChild(g);
  var pv=el("canvas","preview"); pv.style.display="none"; sh.panel.appendChild(pv);
  function preview(){
    var v=sh.video; if(!v.videoWidth) return;
    pv.width=v.videoWidth; pv.height=v.videoHeight; pv.style.display="block";
    var ctx=pv.getContext("2d");
    ctx.drawImage(v, 0, 0);
    var rx=v.videoWidth*(parseFloat(x.value)||0)/100, ry=v.videoHeight*(parseFloat(y.value)||0)/100;
    var rw=v.videoWidth*(parseFloat(w.value)||100)/100, rh=v.videoHeight*(parseFloat(h.value)||100)/100;
    ctx.fillStyle="rgba(0,0,0,0.55)";
    ctx.fillRect(0,0,pv.width,ry); ctx.fillRect(0,ry+rh,pv.width,pv.height-ry-rh);
    ctx.fillRect(0,ry,rx,rh); ctx.fillRect(rx+rw,ry,pv.width-rx-rw,rh);
    ctx.strokeStyle="#ffd84d"; ctx.lineWidth=Math.max(2, pv.width/300); ctx.strokeRect(rx, ry, rw, rh);
  }
  [x,y,w,h].forEach(function(i){ i.addEventListener("input", preview); });
  sh.video.addEventListener("seeked", preview);
  sh.onReady(preview);
  p9RecordBtn(sh, "Crop & record", function(){
    var v=sh.video;
    var rx=v.videoWidth*(parseFloat(x.value)||0)/100, ry=v.videoHeight*(parseFloat(y.value)||0)/100;
    var rw=Math.max(16, v.videoWidth*(parseFloat(w.value)||100)/100), rh=Math.max(16, v.videoHeight*(parseFloat(h.value)||100)/100);
    return {width:rw, height:rh, keepAudio:true, name:"cropped."+p9MimeExt(p9PickMime()),
      draw:function(ctx, cw, ch){ ctx.drawImage(v, rx, ry, rw, rh, 0, 0, cw, ch); },
      note:"Cropped to "+Math.round(rw)+" × "+Math.round(rh)+" and re-encoded in real time with audio."};
  });
};

BUILDERS["video-resize"]=function(root){
  var sh=p9VideoShell(root, "Video resize — change dimensions");
  var target=select([["1080","1080p wide (1920 max)"],["720","720p (1280 max)"],["480","480p (854 max)"],["360","360p (640 max)"],["240","240p (426 max — tiny)"]],"720");
  sh.panel.appendChild(field("Target height", target));
  p9RecordBtn(sh, "Resize & record", function(){
    var v=sh.video;
    var th=parseInt(target.value,10);
    var scale=Math.min(1, th/v.videoHeight);
    var W=Math.round(v.videoWidth*scale), H=Math.round(v.videoHeight*scale);
    return {width:W, height:H, keepAudio:true, name:"resized-"+H+"p."+p9MimeExt(p9PickMime()),
      draw:function(ctx, w, h){ ctx.drawImage(v, 0, 0, w, h); },
      note:"Resized from "+v.videoWidth+" × "+v.videoHeight+" to "+W+" × "+H+", re-encoded in real time with audio."};
  });
};

BUILDERS["video-rotate"]=function(root){
  var sh=p9VideoShell(root, "Video rotate");
  var ang=select([["90","90° clockwise"],["180","180°"],["270","90° counter-clockwise"]],"90");
  sh.panel.appendChild(field("Rotation", ang));
  p9RecordBtn(sh, "Rotate & record", function(){
    var v=sh.video, a=parseInt(ang.value,10);
    var swap=a!==180;
    var W=swap? v.videoHeight : v.videoWidth, H=swap? v.videoWidth : v.videoHeight;
    return {width:W, height:H, keepAudio:true, name:"rotated."+p9MimeExt(p9PickMime()),
      draw:function(ctx, w, h){
        ctx.save(); ctx.translate(w/2, h/2); ctx.rotate(a*Math.PI/180);
        if(a===180) ctx.drawImage(v, -w/2, -h/2, w, h);
        else ctx.drawImage(v, -h/2, -w/2, h, w);
        ctx.restore();
      },
      note:"Rotated "+a+"° and re-encoded in real time with audio."};
  });
};

BUILDERS["video-compress"]=function(root){
  var sh=p9VideoShell(root, "Video compress — smaller file, honest trade-offs");
  var res=select([["0","Keep resolution"],["720","Cap at 720p"],["480","Cap at 480p"],["360","Cap at 360p"]],"480");
  var br=select([["5000000","5 Mbps — light compression"],["2500000","2.5 Mbps — balanced"],["1000000","1 Mbps — small"],["500000","0.5 Mbps — tiny (soft picture)"]],"2500000");
  sh.panel.appendChild(field("Resolution", res)); sh.panel.appendChild(field("Video bitrate", br));
  sh.panel.appendChild(el("div","hint","Compression here means re-encoding at a lower bitrate while the video plays through once — expect the output to be softer than the original. Compare the sizes when it's done."));
  p9RecordBtn(sh, "Compress & record", function(){
    var v=sh.video;
    var cap=parseInt(res.value,10);
    var scale=cap? Math.min(1, cap/v.videoHeight) : 1;
    var W=Math.round(v.videoWidth*scale), H=Math.round(v.videoHeight*scale);
    return {width:W, height:H, keepAudio:true, bps:parseInt(br.value,10), name:"compressed."+p9MimeExt(p9PickMime()),
      draw:function(ctx, w, h){ ctx.drawImage(v, 0, 0, w, h); },
      note:"Original was "+fmtBytes(sh.state.file.size)+". Re-encoded at "+(parseInt(br.value,10)/1000000)+" Mbps, "+W+" × "+H+"."};
  });
};

BUILDERS["video-speed"]=function(root){
  var sh=p9VideoShell(root, "Video speed — slow-mo or fast-forward");
  var rate=select([["0.5","0.5× — half speed"],["0.75","0.75×"],["1.25","1.25×"],["1.5","1.5×"],["2","2× — double speed"]],"1.5");
  var keepA=el("input"); keepA.type="checkbox"; keepA.checked=true;
  var kl=el("label","ck"); kl.appendChild(keepA); kl.appendChild(document.createTextNode(" Keep audio (its pitch shifts with speed, like a tape)"));
  sh.panel.appendChild(field("Playback rate", rate)); sh.panel.appendChild(kl);
  p9RecordBtn(sh, "Apply speed & record", function(){
    var v=sh.video, r=parseFloat(rate.value);
    return {rate:r, width:v.videoWidth, height:v.videoHeight, keepAudio:keepA.checked, name:"speed-"+r+"x."+p9MimeExt(p9PickMime()),
      draw:function(ctx, w, h){ ctx.drawImage(v, 0, 0, w, h); },
      note:"Recorded at "+r+"× — a "+p9FmtTime(v.duration)+" clip becomes about "+p9FmtTime(v.duration/r)+"."};
  });
};

BUILDERS["mute-video"]=function(root){
  var sh=p9VideoShell(root, "Mute video — strip the audio track");
  sh.panel.appendChild(el("div","hint","The video plays through once and is re-recorded with no audio track at all — the result is silent by construction, not just turned down."));
  p9RecordBtn(sh, "Mute & record", function(){
    var v=sh.video;
    return {width:v.videoWidth, height:v.videoHeight, keepAudio:false, name:"muted."+p9MimeExt(p9PickMime()),
      draw:function(ctx, w, h){ ctx.drawImage(v, 0, 0, w, h); },
      note:"Audio track removed entirely. Video re-encoded in real time."};
  });
};

BUILDERS["video-converter"]=function(root){
  var sh=p9VideoShell(root, "Video converter — re-encode to MP4 / WebM");
  var br=select([["12000000","12 Mbps — highest quality"],["8000000","8 Mbps — high"],["4000000","4 Mbps — balanced"]],"8000000");
  sh.panel.appendChild(field("Video bitrate", br));
  var sup=el("div","out");
  uiSetText(sup, "This browser can record: "+(p9PickMime()? p9PickMime().split(";")[0]+"  →  files will be ."+p9MimeExt(p9PickMime()) : "nothing — MediaRecorder isn't supported here")+". Browsers can't write AVI/MKV, and converting takes as long as the video itself (it plays through while recording).");
  sh.panel.appendChild(sup);
  p9RecordBtn(sh, "Convert & record", function(){
    var v=sh.video;
    return {width:v.videoWidth, height:v.videoHeight, keepAudio:true, bps:parseInt(br.value,10), name:"converted."+p9MimeExt(p9PickMime()),
      draw:function(ctx, w, h){ ctx.drawImage(v, 0, 0, w, h); },
      note:"Re-encoded with audio at "+(parseInt(br.value,10)/1000000)+" Mbps."};
  });
};

BUILDERS["voice-recorder"]=function(root){
  var p=panel("Voice recorder — mic to file, nothing uploaded");
  var meter=el("canvas","preview"); meter.width=1100; meter.height=90; meter.style.display="none"; p.appendChild(meter);
  var timeLbl=el("div","pw-out"); timeLbl.textContent="0:00"; p.appendChild(timeLbl);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var rec=null, stream=null, chunks=[], stopTimer=null, raf=null, blob=null;
  var row=btnRow();
  var recBtn=btn("● Start recording", true, async function(){
    if(rec){ stopRec(); return; }
    if(!navigator.mediaDevices || !window.MediaRecorder){ msg(m,"err","Recording isn't supported in this browser."); return; }
    try{ stream=await navigator.mediaDevices.getUserMedia({audio:true}); }
    catch(e){ msg(m,"err","Microphone permission was denied or no mic was found."); return; }
    chunks=[];
    try{ rec=new MediaRecorder(stream); }catch(e){ msg(m,"err","MediaRecorder couldn't start: "+e.message); return; }
    rec.ondataavailable=function(e){ if(e.data && e.data.size) chunks.push(e.data); };
    rec.onstop=finishRec;
    rec.start(250);
    recBtn.textContent="■ Stop recording";
    msg(m,"info","Recording… speak away.");
    stopTimer=p9Timer(timeLbl);
    meter.style.display="block";
    try{
      var ac=uAudio(), srcNode=ac.createMediaStreamSource(stream), an=ac.createAnalyser();
      an.fftSize=256; srcNode.connect(an);
      var data=new Uint8Array(an.frequencyBinCount), ctx=meter.getContext("2d");
      (function draw(){
        raf=requestAnimationFrame(draw);
        an.getByteFrequencyData(data);
        ctx.clearRect(0,0,meter.width,meter.height);
        ctx.fillStyle="#7c5cd6";
        var bw=meter.width/48;
        for(var i=0;i<48;i++){ var v=data[Math.floor(i*data.length/48)]/255; ctx.fillRect(i*bw, meter.height-v*meter.height, bw-2, v*meter.height); }
      })();
    }catch(e){}
  });
  row.appendChild(recBtn); p.appendChild(row);
  function stopRec(){
    if(stopTimer) stopTimer();
    if(raf) cancelAnimationFrame(raf);
    if(rec && rec.state!=="inactive") rec.stop();
    recBtn.textContent="● Start recording";
  }
  function finishRec(){
    if(stream) stream.getTracks().forEach(function(t){ t.stop(); });
    var type=(rec && rec.mimeType)||"audio/webm";
    blob=new Blob(chunks, {type:type});
    var ext=type.indexOf("mp4")>-1? "m4a" : type.indexOf("ogg")>-1? "ogg" : "webm";
    p9ShowAudio(p, blob, "voice-recording."+ext, "Recorded on this device — "+fmtBytes(blob.size)+". The format is whatever your browser records natively ("+type.split(";")[0]+").");
    msg(m,"ok","Recording ready below.");
    rec=null;
  }
  var iv=setInterval(function(){ if(!document.body.contains(root)){ if(rec) stopRec(); if(stream) stream.getTracks().forEach(function(t){ t.stop(); }); clearInterval(iv); } }, 700);
};

BUILDERS["webcam-recorder"]=function(root){
  var p=panel("Webcam recorder — camera to file");
  var v=el("video"); v.playsInline=true; v.style.cssText="width:100%;border-radius:12px;background:#000;transform:scaleX(-1)"; p.appendChild(v);
  var withAudio=el("input"); withAudio.type="checkbox"; withAudio.checked=true;
  var al=el("label","ck"); al.appendChild(withAudio); al.appendChild(document.createTextNode(" Record microphone audio too"));
  p.appendChild(al);
  var timeLbl=el("div","pw-out"); timeLbl.textContent="Camera is off — start it when you're ready."; p.appendChild(timeLbl);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var rec=null, stream=null, chunks=[], stopTimer=null, blob=null;
  var row=btnRow();
  var camBtn=btn("Start camera", true, async function(){
    if(stream){ stopAll(); camBtn.textContent="Start camera"; return; }
    if(!navigator.mediaDevices){ msg(m,"err","Camera access isn't available in this browser."); return; }
    try{ stream=await navigator.mediaDevices.getUserMedia({video:true, audio:false}); }
    catch(e){ msg(m,"err","Camera permission was denied or no camera was found."); return; }
    v.srcObject=stream; v.muted=true; v.play();
    camBtn.textContent="Stop camera";
    timeLbl.textContent="Camera on — the preview is mirrored, the recording won't be.";
    hideMsg(m);
  });
  var recBtn=btn("● Record", false, async function(){
    if(rec){ if(stopTimer) stopTimer(); rec.stop(); recBtn.textContent="● Record"; return; }
    if(!stream){ msg(m,"err","Start the camera first."); return; }
    if(withAudio.checked){
      try{
        var aud=await navigator.mediaDevices.getUserMedia({audio:true});
        aud.getAudioTracks().forEach(function(t){ stream.addTrack(t); });
      }catch(e){ msg(m,"info","No microphone — recording video only."); }
    }
    chunks=[];
    try{ rec=new MediaRecorder(stream); }catch(e){ msg(m,"err","MediaRecorder couldn't start: "+e.message); return; }
    rec.ondataavailable=function(e){ if(e.data && e.data.size) chunks.push(e.data); };
    rec.onstop=function(){
      var type=rec.mimeType||"video/webm";
      blob=new Blob(chunks, {type:type});
      v.srcObject=null; v.muted=false; v.style.transform="none"; v.src=URL.createObjectURL(blob); v.controls=true;
      p9OutBox(p);
      var row2=btnRow(); row2.appendChild(btn("Download recording ("+fmtBytes(blob.size)+")", true, function(){ download(blob, "webcam-recording."+p9MimeExt(type)); }));
      p._p9out.appendChild(row2);
      msg(m,"ok","Recording ready — previewing above. Download it below.");
      rec=null;
    };
    rec.start(250);
    stopTimer=p9Timer(timeLbl);
    recBtn.textContent="■ Stop";
    msg(m,"info","Recording…");
  });
  row.appendChild(camBtn); row.appendChild(recBtn); p.appendChild(row);
  function stopAll(){
    if(rec && rec.state!=="inactive") rec.stop();
    if(stopTimer) stopTimer();
    if(stream) stream.getTracks().forEach(function(t){ t.stop(); });
    stream=null; v.srcObject=null;
    timeLbl.textContent="Camera is off.";
  }
  var iv=setInterval(function(){ if(!document.body.contains(root)){ stopAll(); clearInterval(iv); } }, 700);
};

BUILDERS["screen-recorder"]=function(root){
  var p=panel("Screen recorder — capture a tab, window or screen");
  var withAudio=el("input"); withAudio.type="checkbox";
  var al=el("label","ck"); al.appendChild(withAudio); al.appendChild(document.createTextNode(" Also capture audio (browser may offer tab/system audio in the share picker)"));
  p.appendChild(al);
  var v=el("video"); v.playsInline=true; v.style.cssText="width:100%;border-radius:12px;background:#000"; v.hidden=true; p.appendChild(v);
  var timeLbl=el("div","pw-out"); timeLbl.textContent="Nothing recording yet."; p.appendChild(timeLbl);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  var rec=null, stream=null, chunks=[], stopTimer=null, blob=null;
  var row=btnRow();
  var recBtn=btn("● Start screen recording", true, async function(){
    if(rec){ if(stopTimer) stopTimer(); rec.stop(); return; }
    if(!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia || !window.MediaRecorder){ msg(m,"err","Screen capture isn't supported in this browser (desktop Chrome, Edge, Firefox or Safari work)."); return; }
    try{ stream=await navigator.mediaDevices.getDisplayMedia({video:true, audio:withAudio.checked}); }
    catch(e){ msg(m,"err","Screen sharing was cancelled or denied."); return; }
    v.srcObject=stream; v.hidden=false; v.muted=true; v.play();
    stream.getVideoTracks()[0].addEventListener("ended", function(){ if(rec && rec.state!=="inactive"){ if(stopTimer) stopTimer(); rec.stop(); } });
    chunks=[];
    try{ rec=new MediaRecorder(stream); }catch(e){ msg(m,"err","MediaRecorder couldn't start: "+e.message); return; }
    rec.ondataavailable=function(e){ if(e.data && e.data.size) chunks.push(e.data); };
    rec.onstop=function(){
      var type=rec.mimeType||"video/webm";
      blob=new Blob(chunks, {type:type});
      if(stream) stream.getTracks().forEach(function(t){ t.stop(); });
      v.srcObject=null; v.muted=false; v.src=URL.createObjectURL(blob); v.controls=true;
      var box=p9OutBox(p);
      var row2=btnRow(); row2.appendChild(btn("Download recording ("+fmtBytes(blob.size)+")", true, function(){ download(blob, "screen-recording."+p9MimeExt(type)); }));
      box.appendChild(row2);
      msg(m,"ok","Screen recording ready — previewing above.");
      timeLbl.textContent="Stopped.";
      recBtn.textContent="● Start screen recording";
      rec=null;
    };
    rec.start(250);
    stopTimer=p9Timer(timeLbl);
    recBtn.textContent="■ Stop recording";
    msg(m,"info","Recording your screen… use the browser's own 'Stop sharing' button or the one here.");
  });
  row.appendChild(recBtn); p.appendChild(row);
  p.appendChild(el("div","hint","The browser's share picker decides what you capture — this page never sees your screen until you choose it, and the recording is built entirely on your device."));
  var iv=setInterval(function(){ if(!document.body.contains(root)){ if(rec && rec.state!=="inactive") rec.stop(); if(stream) stream.getTracks().forEach(function(t){ t.stop(); }); clearInterval(iv); } }, 700);
};
