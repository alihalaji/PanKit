/* PanKit — Apple-style language picker — one shared picker for the topbar
   button and the mobile-menu language row. Replaces the two native <select>s.
   Desktop: a frosted-glass floating menu anchored under the trigger.
   Small screens (<=640px): an iOS-style bottom sheet with drag handle + Cancel.
   Classic script, loaded after app.js and before scale.js; globals are shared.
   Language switching itself is unchanged: choosing a language navigates to
   its locale route (viewHashFor), and applyLocale() calls syncLangPicker().
*/
"use strict";

(function(){
  var btn = document.getElementById("langBtn");
  var btnLabel = document.getElementById("langBtnLabel");
  var mmBtn = document.getElementById("mmLangBtn");
  var mmCur = document.getElementById("mmLangCur");
  var pop = document.getElementById("langPicker");
  var panel = document.getElementById("langPickerPanel");
  var list = document.getElementById("langPickerList");
  var cancelBtn = document.getElementById("langPickerCancel");
  if(!btn || !pop || !panel || !list) return;

  var PANEL_W = 268, GAP = 8, EDGE = 8;
  var items = [];
  var lastTrigger = null;
  var isOpen = false;
  var sheetMQ = window.matchMedia ? window.matchMedia("(max-width: 640px)") : {matches:false};
  var reducedMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : {matches:false};
  var CHECK_SVG = '<svg class="lp-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 12.5 5 5 10-11"/></svg>';

  function nativeName(code){
    var l = (typeof LANGSET !== "undefined") ? LANGSET[code] : null;
    if(l) return l[2];
    for(var i = 0; i < LOCALES.length; i++){ if(LOCALES[i][0] === code) return LOCALES[i][2]; }
    return code;
  }

  function buildList(){
    list.innerHTML = "";
    items = [];
    LOCALES.forEach(function(l){
      var li = document.createElement("li");
      li.setAttribute("role", "none");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "lp-item";
      b.setAttribute("role", "menuitemradio");
      b.setAttribute("aria-checked", l[0] === curLang ? "true" : "false");
      b.dataset.lang = l[0];
      var txt = document.createElement("span");
      txt.className = "lp-item-txt";
      var nm = document.createElement("span");
      nm.className = "lp-name";
      nm.textContent = l[2];
      var sub = document.createElement("span");
      sub.className = "lp-sub";
      sub.textContent = l[1];
      txt.appendChild(nm);
      txt.appendChild(sub);
      b.appendChild(txt);
      b.insertAdjacentHTML("beforeend", CHECK_SVG);
      b.addEventListener("click", function(){ choose(l[0]); });
      li.appendChild(b);
      list.appendChild(li);
      items.push(b);
    });
  }

  function syncLangPicker(){
    var name = nativeName(curLang);
    if(btnLabel) btnLabel.textContent = name;
    if(mmCur) mmCur.textContent = name;
    items.forEach(function(b){
      var on = b.dataset.lang === curLang;
      b.setAttribute("aria-checked", on ? "true" : "false");
    });
  }

  function positionPanel(trigger){
    if(sheetMQ.matches){ panel.style.left = ""; panel.style.top = ""; return; }
    var r = trigger.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    var left = Math.min(r.right - PANEL_W, vw - PANEL_W - EDGE);
    left = Math.max(EDGE, left);
    var h = panel.offsetHeight;
    var top = r.bottom + GAP;
    if(top + h > vh - EDGE) top = Math.max(EDGE, r.top - h - GAP);
    panel.style.left = left + "px";
    panel.style.top = top + "px";
  }

  /* Sheet mode locks the page through the shared counter in app.js
     (toggling overflow on <html> — body overflow no longer locks the
     page since the stylesheet puts overflow-x:clip on html). The counter
     keeps the page locked while the mobile menu underneath is still open. */
  function lockScroll(lock){
    if(!sheetMQ.matches) return;
    if(typeof window.__lockPageScroll === "function" && typeof window.__unlockPageScroll === "function"){
      if(lock) window.__lockPageScroll(); else window.__unlockPageScroll();
      return;
    }
    if(lock){ document.body.style.overflow = "hidden"; }
    else { document.body.style.overflow = ""; }
  }

  function openLangPicker(trigger){
    if(isOpen){ closeLangPicker(); return; }
    lastTrigger = trigger || btn;
    syncLangPicker();
    pop.hidden = false;
    isOpen = true;
    if(btn) btn.setAttribute("aria-expanded", "true");
    if(mmBtn) mmBtn.setAttribute("aria-expanded", "true");
    positionPanel(lastTrigger);
    lockScroll(true);
    var active = null, first = items[0] || null;
    items.forEach(function(b){ if(b.dataset.lang === curLang) active = b; });
    var toFocus = active || first;
    if(toFocus) toFocus.focus();
  }

  function closeLangPicker(refocus){
    if(!isOpen) return;
    isOpen = false;
    pop.hidden = true;
    panel.style.left = "";
    panel.style.top = "";
    if(btn) btn.setAttribute("aria-expanded", "false");
    if(mmBtn) mmBtn.setAttribute("aria-expanded", "false");
    lockScroll(false);
    if(refocus !== false && lastTrigger && lastTrigger.focus) lastTrigger.focus();
  }

  function choose(code){
    closeLangPicker(false);
    if(code !== curLang && typeof viewHashFor === "function") location.hash = viewHashFor(code);
  }

  function focusStep(dir){
    var idx = -1;
    items.forEach(function(b, i){ if(document.activeElement === b) idx = i; });
    if(idx < 0) idx = dir > 0 ? -1 : 0;
    var next = items[(idx + dir + items.length) % items.length];
    if(next) next.focus();
  }

  btn.addEventListener("click", function(){ openLangPicker(btn); });
  if(mmBtn) mmBtn.addEventListener("click", function(){ openLangPicker(mmBtn); });
  if(cancelBtn) cancelBtn.addEventListener("click", function(){ closeLangPicker(); });
  pop.addEventListener("click", function(e){
    if(e.target && e.target.hasAttribute && e.target.hasAttribute("data-lp-close")) closeLangPicker();
  });
  panel.addEventListener("keydown", function(e){
    if(e.key === "ArrowDown"){ e.preventDefault(); focusStep(1); }
    else if(e.key === "ArrowUp"){ e.preventDefault(); focusStep(-1); }
    else if(e.key === "Home"){ e.preventDefault(); if(items[0]) items[0].focus(); }
    else if(e.key === "End"){ e.preventDefault(); if(items.length) items[items.length - 1].focus(); }
    /* Phase 5 (5.1): stopPropagation so the document Esc handlers
       (palette/menu in app.js) don't close the layer underneath in
       the same press — one Esc, one layer. */
    else if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); closeLangPicker(); }
    else if(e.key === "Tab"){ closeLangPicker(); }
  });
  document.addEventListener("keydown", function(e){
    if(e.key === "Escape" && isOpen) closeLangPicker();
  });
  window.addEventListener("hashchange", function(){ if(isOpen) closeLangPicker(false); });
  window.addEventListener("resize", function(){ if(isOpen) positionPanel(lastTrigger || btn); });

  buildList();
  syncLangPicker();

  window.openLangPicker = openLangPicker;
  window.closeLangPicker = closeLangPicker;
  window.syncLangPicker = syncLangPicker;
})();
