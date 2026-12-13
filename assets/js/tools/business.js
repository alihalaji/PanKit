/* PanKit — Business tools — 21 builders
   Split from the single-file app. Code moved verbatim, not rewritten.
   Classic scripts, loaded in order by index.html; globals are shared.
*/
"use strict";

BUILDERS["invoice-generator"]=function(root){ p8Doc(root,{title:"Create an invoice", docName:"INVOICE", slugName:"invoice", numLabel:"Invoice number", numDef:"INV-001", fromLabel:"From (you)", fromDef:"Your Name / Studio\nhello@example.com", toLabel:"Billed to", toDef:"Client Name\nclient@company.com", itemsDef:"Website design | 1 | 1200\nDevelopment (hours) | 12 | 85\nHosting setup | 1 | 60", notesDef:"Payment due within 14 days. Thank you for your business.", taxDef:20}); };

BUILDERS["proforma-invoice"]=function(root){ p8Doc(root,{title:"Create a proforma invoice", docName:"PROFORMA INVOICE", slugName:"proforma-invoice", numLabel:"Proforma number", numDef:"PRO-001", fromLabel:"Exporter / From", fromDef:"Your Company\nStreet, City, Country", toLabel:"Consigned to", toDef:"Buyer Name\nStreet, City, Country", itemsDef:"Product A (HS 8471) | 100 | 12.50\nProduct B (HS 8517) | 50 | 22.00", notesDef:"This proforma is an estimate for customs / approval purposes.", footerNote:"This is a proforma invoice — it is NOT a tax invoice and no payment is due against it.", taxDef:0, shipping:true}); };

BUILDERS["quote-generator"]=function(root){ p8Doc(root,{title:"Create a quotation", docName:"QUOTATION", slugName:"quote", numLabel:"Quote number", numDef:"Q-001", extraLabel:"Valid until", extraDef:"", fromLabel:"From", fromDef:"Your Company\nquotes@example.com", toLabel:"Prepared for", toDef:"Prospect Name\nprospect@company.com", itemsDef:"Discovery workshop | 1 | 450\nDesign concepts | 2 | 600\nRevisions | 3 | 120", notesDef:"This quote is valid for 30 days unless a date is given above. Prices exclude travel.", taxDef:20}); };

BUILDERS["bill-generator"]=function(root){ p8Doc(root,{title:"Create a bill", docName:"BILL", slugName:"bill", numLabel:"Bill number", numDef:"BILL-001", fromLabel:"From", fromDef:"Shop / Provider Name", toLabel:"Customer", toDef:"Customer Name", itemsDef:"Item one | 2 | 9.99\nItem two | 1 | 24.50\nService | 1 | 15.00", notesDef:"Thank you.", taxDef:0}); };

BUILDERS["purchase-order"]=function(root){ p8Doc(root,{title:"Create a purchase order", docName:"PURCHASE ORDER", slugName:"purchase-order", numLabel:"PO number", numDef:"PO-001", extraLabel:"Delivery date", extraDef:"", fromLabel:"Buyer", fromDef:"Your Company\npurchasing@example.com", toLabel:"Supplier", toDef:"Supplier Name\nsales@supplier.com", itemsDef:"A4 paper (boxes) | 10 | 18.00\nPrinter toner | 4 | 42.00\nNotebooks | 24 | 3.50", notesDef:"Deliver to the buyer address above. Quote the PO number on the invoice.", taxDef:20, shipping:true}); };

BUILDERS["credit-note"]=function(root){ p8Doc(root,{title:"Create a credit note", docName:"CREDIT NOTE", slugName:"credit-note", numLabel:"Credit note number", numDef:"CN-001", extraLabel:"Against invoice", extraDef:"INV-001", fromLabel:"From", fromDef:"Your Company", toLabel:"Credited to", toDef:"Customer Name", itemsDef:"Returned item | 1 | 120.00\nCancelled service | 1 | 60.00", notesDef:"Reason: goods returned in original condition. This amount will be refunded / offset against the invoice above.", taxDef:20}); };

BUILDERS["receipt-generator"]=function(root){
  var p=panel("Create a receipt");
  var shop=textInput("","Corner Store"); var items=area("",true); items.value="Coffee | 1 | 3.50\nCroissant | 2 | 2.80\nOrange juice | 1 | 4.20"; items.style.minHeight="100px";
  var tax=numInput(0); var paid=numInput(20); var cur=select([["USD","USD $"],["EUR","EUR €"],["GBP","GBP £"],["INR","INR ₹"]],"USD");
  p.appendChild(field("Shop / business name",shop)); p.appendChild(field("Items — Description | Qty | Price",items)); p.appendChild(field("Tax % (included in total calc)",tax)); p.appendChild(field("Amount tendered",paid)); p.appendChild(field("Currency",cur));
  var prev=el("div"); prev.style.cssText="background:#fff;color:#222;border:1px solid var(--line2);border-radius:8px;padding:20px;max-width:340px;margin:10px auto;font-family:'IBM Plex Mono',monospace;font-size:13px"; p.appendChild(prev);
  var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function render(){ var it=p8ParseItems(items.value); var sub=it.reduce(function(a,x){ return a+x.qty*x.price; },0); var taxAmt=sub*(p8Num(tax.value,0)/100); var total=sub+taxAmt; var change=Math.max(0,p8Num(paid.value,0)-total); var lines=it.map(function(x){ return "<div style='display:flex;justify-content:space-between'><span>"+esc(x.desc)+" ×"+x.qty+"</span><span>"+p8Money(x.qty*x.price,cur.value)+"</span></div>"; }).join(""); prev.innerHTML="<div style='text-align:center;font-weight:700;font-size:16px'>"+esc(shop.value||"Receipt")+"</div><div style='text-align:center;color:#777'>"+new Date().toLocaleString()+"</div><hr/>"+lines+"<hr/><div style='display:flex;justify-content:space-between'><span>Subtotal</span><span>"+p8Money(sub,cur.value)+"</span></div>"+(taxAmt? "<div style='display:flex;justify-content:space-between'><span>Tax</span><span>"+p8Money(taxAmt,cur.value)+"</span></div>":"")+"<div style='display:flex;justify-content:space-between;font-weight:700'><span>TOTAL</span><span>"+p8Money(total,cur.value)+"</span></div><div style='display:flex;justify-content:space-between'><span>Tendered</span><span>"+p8Money(p8Num(paid.value,0),cur.value)+"</span></div><div style='display:flex;justify-content:space-between'><span>Change</span><span>"+p8Money(change,cur.value)+"</span></div><div style='text-align:center;margin-top:10px;color:#777'>Thank you!</div>"; prev._total=total; }
  [shop,items,tax,paid,cur].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); });
  var row=btnRow(); row.appendChild(btn("Download receipt (HTML)",true,function(){ downloadText("<!doctype html><html><head><meta charset='utf-8'><title>Receipt</title></head><body style='display:grid;place-items:center;padding:24px'>"+prev.outerHTML+"</body></html>","receipt.html","text/html;charset=utf-8"); msg(m,"ok","Downloaded — print at 80mm width for a till-style receipt."); })); p.appendChild(row); render();
};

BUILDERS["expense-report"]=function(root){
  var p=panel("Expense report");
  var who=textInput("","Alex Example"); var period=textInput("","December 2026");
  var items=area("",true); items.value="2026-12-01 | Travel | Train to client site | 84.00\n2026-12-01 | Meals | Team lunch | 46.50\n2026-12-02 | Lodging | Hotel, 1 night | 129.00\n2026-12-03 | Supplies | Notebooks & cables | 32.99"; items.style.minHeight="110px";
  var cur=select([["USD","USD $"],["EUR","EUR €"],["GBP","GBP £"],["INR","INR ₹"]],"USD");
  p.appendChild(field("Employee / name",who)); p.appendChild(field("Period",period)); p.appendChild(field("Expenses — one per line: Date | Category | Description | Amount",items)); p.appendChild(field("Currency",cur));
  var stats=el("div","kv"); p.appendChild(stats); var out=outBox(); p.appendChild(el("h3","","Report")); p.appendChild(out); var prev=el("div"); prev.style.cssText="background:#fff;color:#1b1712;border:1px solid var(--line2);border-radius:12px;padding:22px;margin-top:12px"; p.appendChild(prev); var m=msgBox(); p.appendChild(m); root.appendChild(p);
  function parse(){ return items.value.split("\n").map(function(l){ return l.trim(); }).filter(Boolean).map(function(l){ var pt=l.split("|").map(function(x){ return x.trim(); }); return {date:pt[0]||"", cat:pt[1]||"Other", desc:pt[2]||"", amt:p8Num(pt[3],0)}; }); }
  function render(){ var rows=parse(); var total=rows.reduce(function(a,r){ return a+r.amt; },0); var byCat={}; rows.forEach(function(r){ byCat[r.cat]=(byCat[r.cat]||0)+r.amt; }); stats.hidden=false; stats.innerHTML=kvStats([[p8Money(total,cur.value),"Total claimed"],[rows.length,"Expenses"],[Object.keys(byCat).length,"Categories"]]); out.textContent=Object.keys(byCat).sort().map(function(k){ return k+": "+p8Money(byCat[k],cur.value); }).join("\n")||"No expenses yet."; prev.innerHTML="<b style='font-family:Sora,sans-serif;font-size:20px'>EXPENSE REPORT</b><br/>"+esc(who.value)+" · "+esc(period.value)+"<table style='width:100%;border-collapse:collapse;margin-top:12px;font-size:13.5px'>"+rows.map(function(r){ return "<tr><td style='padding:6px;border-bottom:1px solid #e5e0d0'>"+esc(r.date)+"</td><td style='padding:6px;border-bottom:1px solid #e5e0d0'>"+esc(r.cat)+"</td><td style='padding:6px;border-bottom:1px solid #e5e0d0'>"+esc(r.desc)+"</td><td style='padding:6px;border-bottom:1px solid #e5e0d0;text-align:right'>"+p8Money(r.amt,cur.value)+"</td></tr>"; }).join("")+"</table><p style='text-align:right'><b>Total: "+p8Money(total,cur.value)+"</b></p>"; }
  [who,period,items,cur].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); });
  var row=btnRow(); row.appendChild(btn("Download report (HTML)",true,function(){ downloadText("<!doctype html><html><head><meta charset='utf-8'><title>Expense report</title></head><body style='max-width:720px;margin:28px auto;font-family:system-ui'>"+prev.innerHTML+"</body></html>","expense-report.html","text/html;charset=utf-8"); msg(m,"ok","Downloaded."); })); p.appendChild(row); render();
};

BUILDERS["packing-slip"]=function(root){ p8Doc(root,{title:"Create a packing slip", docName:"PACKING SLIP", slugName:"packing-slip", numLabel:"Order number", numDef:"ORD-1001", extraLabel:"Ship date", extraDef:"", fromLabel:"From (sender)", fromDef:"Your Warehouse\nStreet, City", toLabel:"Ship to", toDef:"Customer Name\nDelivery address", itemsDef:"T-shirt — Blue, M | 2 | 0\nMug — Logo | 1 | 0\nSticker pack | 1 | 0", notesDef:"Prices are not shown on a packing slip — quantities are what the packer and customer check. Set unit prices to 0, or ignore the totals.", footerNote:"Please check contents on arrival and keep this slip with your order.", taxDef:0}); };

BUILDERS["profit-margin"]=function(root, preset){
  var initial=(preset&&preset.mode==="markup")? "markup" : "margin";
  var p=panel("Margin, markup & profit");
  var modeSel=select([["margin","Margin — from cost & price"],["markup","Markup — price from cost + markup %"]], initial);
  p.appendChild(field("Direction", modeSel)); root.appendChild(p);
  var marginHost=el("div"), markupHost=el("div");
  marginHost.style.display=initial==="margin"? "":"none";
  markupHost.style.display=initial==="markup"? "":"none";
  root.appendChild(marginHost); root.appendChild(markupHost);
  p8Calc(marginHost,{title:"Margin, markup & profit", fields:[{id:"cost",label:"Cost",def:60},{id:"price",label:"Selling price",def:100}], compute:function(v){ if(v.price<=0) throw new Error("Selling price must be above 0."); var profit=v.price-v.cost; var margin=profit/v.price*100; var markup=v.cost? profit/v.cost*100:0; return {stats:[[p8Money(profit,"USD"),"Profit per unit"],[p8Pct(margin),"Gross margin"],[p8Pct(markup),"Markup on cost"]], text:"Price "+p8Money(v.price,"USD")+" − cost "+p8Money(v.cost,"USD")+" = "+p8Money(profit,"USD")+" profit.\nMargin = profit ÷ price. Markup = profit ÷ cost. They are not the same number."}; }});
  BUILDERS["markup-calculator"](markupHost);
  modeSel.addEventListener("change", function(){
    marginHost.style.display=modeSel.value==="margin"? "":"none";
    markupHost.style.display=modeSel.value==="markup"? "":"none";
  });
};

BUILDERS["markup-calculator"]=function(root){ p8Calc(root,{title:"Markup ⇄ price", fields:[{id:"cost",label:"Cost",def:60},{id:"markup",label:"Markup %",def:50},{id:"price",label:"…or selling price (to reverse-calculate)",def:90}], compute:function(v){ var fromMarkup=v.cost*(1+v.markup/100); var implied=v.cost? (v.price-v.cost)/v.cost*100:0; return {stats:[[p8Money(fromMarkup,"USD"),"Price at that markup"],[p8Pct(implied),"Markup implied by price"],[p8Money(v.price-v.cost,"USD"),"Profit at that price"]], text:"Cost × (1 + markup) = price.\nAt cost "+p8Money(v.cost,"USD")+" and "+v.markup+"% markup → "+p8Money(fromMarkup,"USD")+".\nA price of "+p8Money(v.price,"USD")+" implies a "+p8Pct(implied)+" markup."}; }}); };

BUILDERS["break-even-calculator"]=function(root){ p8Calc(root,{title:"Break-even point", fields:[{id:"fixed",label:"Fixed costs (per period)",def:10000},{id:"price",label:"Price per unit",def:50},{id:"varc",label:"Variable cost per unit",def:30}], compute:function(v){ var cm=v.price-v.varc; if(cm<=0) throw new Error("Price must exceed variable cost, or you never break even."); var units=Math.ceil(v.fixed/cm); return {stats:[[p8Fmt(units),"Units to break even"],[p8Money(units*v.price,"USD"),"Break-even revenue"],[p8Money(cm,"USD"),"Contribution per unit"],[p8Pct(cm/v.price*100),"Contribution margin"]], text:"Contribution = price − variable cost = "+p8Money(cm,"USD")+" per unit.\nBreak-even units = fixed costs ÷ contribution = "+p8Fmt(units)+".\nEvery unit beyond that adds "+p8Money(cm,"USD")+" of profit (before tax)."}; }}); };

BUILDERS["revenue-calculator"]=function(root){ p8Calc(root,{title:"Revenue & projections", fields:[{id:"price",label:"Price per unit / sale",def:49},{id:"units",label:"Units sold per month",def:200},{id:"growth",label:"Monthly growth %",def:5}], compute:function(v){ var m0=v.price*v.units; var m12=m0*Math.pow(1+v.growth/100,11); var year=0; for(var i=0;i<12;i++) year+=v.price*v.units*Math.pow(1+v.growth/100,i); return {stats:[[p8Money(m0,"USD"),"Revenue this month"],[p8Money(year,"USD"),"Projected 12-month total"],[p8Money(m12,"USD"),"Month 12 revenue"]], text:"Monthly revenue = price × units.\nWith "+v.growth+"% monthly growth, month 12 reaches "+p8Money(m12,"USD")+".\nAnnualising today's month alone gives "+p8Money(m0*12,"USD")+" — growth adds "+p8Money(year-m0*12,"USD")+" on top."}; }}); };

BUILDERS["commission-calculator"]=function(root){ p8Calc(root,{title:"Commission — flat, tiered & split", fields:[{id:"sales",label:"Sales amount",def:50000},{id:"rate",label:"Flat commission %",def:10},{id:"t1",label:"Tier 1 ceiling (amount)",def:20000},{id:"r1",label:"Tier 1 rate %",def:8},{id:"r2",label:"Tier 2 rate % (above ceiling)",def:12},{id:"split",label:"Your split % (of tiered commission)",def:100}], compute:function(v){ var flat=v.sales*v.rate/100; var tiered=Math.min(v.sales,v.t1)*v.r1/100 + Math.max(0,v.sales-v.t1)*v.r2/100; return {stats:[[p8Money(flat,"USD"),"Flat commission"],[p8Money(tiered,"USD"),"Tiered commission"],[p8Money(tiered*v.split/100,"USD"),"Your share after split"]], text:"Flat: "+v.rate+"% of "+p8Money(v.sales,"USD")+" = "+p8Money(flat,"USD")+".\nTiered: "+v.r1+"% on the first "+p8Money(v.t1,"USD")+", "+v.r2+"% above that = "+p8Money(tiered,"USD")+"."}; }}); };

BUILDERS["roas-calculator"]=function(root){ p8Calc(root,{title:"Return on ad spend", fields:[{id:"rev",label:"Revenue from ads",def:12000},{id:"cost",label:"Ad spend",def:3000},{id:"margin",label:"Gross margin % (for break-even ROAS)",def:40}], compute:function(v){ if(v.cost<=0) throw new Error("Ad spend must be above 0."); var roas=v.rev/v.cost; var be=v.margin>0? 100/v.margin : 0; return {stats:[[roas.toFixed(2)+"×","ROAS"],[p8Pct((v.rev-v.cost)/v.cost*100),"ROI on spend"],[be? be.toFixed(2)+"×":"—","Break-even ROAS"]], text:"ROAS = revenue ÷ ad spend.\nBreak-even ROAS = 1 ÷ margin — at a "+v.margin+"% margin you need at least "+(be?be.toFixed(2):"—")+"× to profit.\nYou are "+(roas>=be? "above":"below")+" break-even."}; }}); };

BUILDERS["conversion-rate"]=function(root){ p8Calc(root,{title:"Conversion rate", fields:[{id:"vis",label:"Visitors / sessions",def:10000},{id:"conv",label:"Conversions",def:320},{id:"target",label:"Target rate %",def:5}], compute:function(v){ if(v.vis<=0) throw new Error("Visitors must be above 0."); var rate=v.conv/v.vis*100; var need=Math.ceil(v.vis*v.target/100); return {stats:[[p8Pct(rate),"Conversion rate"],[p8Fmt(need),"Conversions for target"],[p8Fmt(Math.max(0,need-v.conv)),"Extra conversions needed"]], text:"Rate = conversions ÷ visitors × 100.\nAt "+p8Fmt(v.vis)+" visitors, a "+v.target+"% target needs "+p8Fmt(need)+" conversions."}; }}); };

BUILDERS["ctr-calculator"]=function(root){ p8Calc(root,{title:"Click-through rate", fields:[{id:"imp",label:"Impressions",def:50000},{id:"clicks",label:"Clicks",def:1250},{id:"target",label:"Target CTR %",def:3}], compute:function(v){ if(v.imp<=0) throw new Error("Impressions must be above 0."); var ctr=v.clicks/v.imp*100; var need=Math.ceil(v.imp*v.target/100); return {stats:[[p8Pct(ctr),"CTR"],[p8Fmt(need),"Clicks for target CTR"],[p8Fmt(Math.max(0,need-v.clicks)),"Extra clicks needed"]], text:"CTR = clicks ÷ impressions × 100."}; }}); };

BUILDERS["cpm-calculator"]=function(root){ p8Calc(root,{title:"CPM — cost per 1,000 impressions", fields:[{id:"cost",label:"Campaign cost",def:500},{id:"imp",label:"Impressions",def:250000}], compute:function(v){ if(v.imp<=0) throw new Error("Impressions must be above 0."); var cpm=v.cost/(v.imp/1000); return {stats:[[p8Money(cpm,"USD"),"CPM"],[p8Money(v.cost/Math.max(1,v.imp)*100,"USD"),"Cost per 100 impressions"],[p8Fmt(v.imp/v.cost),"Impressions per $1"]], text:"CPM = cost ÷ (impressions ÷ 1,000)."}; }}); };

BUILDERS["cpc-calculator"]=function(root){ p8Calc(root,{title:"CPC — cost per click", fields:[{id:"cost",label:"Ad spend",def:800},{id:"clicks",label:"Clicks",def:640},{id:"budget",label:"Future budget to project",def:2000}], compute:function(v){ if(v.clicks<=0) throw new Error("Clicks must be above 0."); var cpc=v.cost/v.clicks; return {stats:[[p8Money(cpc,"USD"),"Cost per click"],[p8Fmt(Math.floor(v.budget/Math.max(0.01,cpc))),"Clicks from future budget"],[p8Money(v.budget,"USD"),"Projected budget"]], text:"CPC = spend ÷ clicks.\nAt this CPC, "+p8Money(v.budget,"USD")+" buys about "+p8Fmt(Math.floor(v.budget/cpc))+" clicks."}; }}); };

/* ---- Marketing Rates (new workbench: conversion / CTR / CPM / CPC / ROAS) ---- */
BUILDERS["marketing-rates"]=function(root, preset){
  var metric=(preset&&typeof preset.metric==="string")? preset.metric : null;
  var valid={conversion:1, ctr:1, cpm:1, cpc:1, roas:1};
  var initial=valid[metric]? metric : "conversion";
  var p=panel("Marketing rates — pick a metric");
  var metricSel=select([["conversion","Conversion rate"],["ctr","CTR — click-through rate"],["cpm","CPM — cost per 1,000 impressions"],["cpc","CPC — cost per click"],["roas","ROAS — return on ad spend"]], initial);
  p.appendChild(field("Metric", metricSel)); root.appendChild(p);
  var hosts={};
  ["conversion","ctr","cpm","cpc","roas"].forEach(function(m){
    var h=el("div"); h.style.display=m===initial? "":"none"; root.appendChild(h); hosts[m]=h;
  });
  BUILDERS["conversion-rate"](hosts.conversion);
  BUILDERS["ctr-calculator"](hosts.ctr);
  BUILDERS["cpm-calculator"](hosts.cpm);
  BUILDERS["cpc-calculator"](hosts.cpc);
  BUILDERS["roas-calculator"](hosts.roas);
  metricSel.addEventListener("change", function(){
    ["conversion","ctr","cpm","cpc","roas"].forEach(function(m){ hosts[m].style.display=m===metricSel.value? "":"none"; });
  });
};

BUILDERS["invoice-hours"]=function(root){
  var p=panel("Billable hours → invoice total");
  var log=area("",true); log.value="09:00 - 10:30 Design review\n11:00 - 12:15 Development\n13:00 - 13:45 Client call"; log.style.minHeight="100px"; p.appendChild(field("Sessions — one per line: HH:MM - HH:MM Description (plain durations like “1.5h” also work)",log));
  var rate=numInput(85); var round=select([["1","Exact minutes"],["6","Round to 6 min (0.1h)"],["15","Round to 15 min"],["30","Round to 30 min"]],"6"); var cur=select([["USD","USD $"],["EUR","EUR €"],["GBP","GBP £"]],"USD");
  p.appendChild(field("Hourly rate",rate)); p.appendChild(field("Rounding",round)); p.appendChild(field("Currency",cur));
  var stats=el("div","kv"); p.appendChild(stats); var out=outBox(); p.appendChild(out); root.appendChild(p);
  function minsOf(l){ var m=l.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/); if(m){ var a=(+m[1])*60+(+m[2]), b=(+m[3])*60+(+m[4]); if(b<a) b+=1440; return b-a; } var h=l.match(/([\d.]+)\s*h/i); if(h) return parseFloat(h[1])*60; var mn=l.match(/(\d+)\s*m/i); if(mn) return +mn[1]; return 0; }
  function render(){ var lines=log.value.split("\n").filter(function(l){ return l.trim(); }); var step=parseInt(round.value,10); var detail=lines.map(function(l){ var raw=minsOf(l); var billed=step>1? Math.ceil(raw/step)*step : raw; return {l:l, raw:raw, billed:billed}; }); var totRaw=detail.reduce(function(a,d){ return a+d.raw; },0), totBill=detail.reduce(function(a,d){ return a+d.billed; },0); var amt=totBill/60*p8Num(rate.value,0); stats.hidden=false; stats.innerHTML=kvStats([[(totRaw/60).toFixed(2)+" h","Actual time"],[(totBill/60).toFixed(2)+" h","Billable time"],[p8Money(amt,cur.value),"Invoice total"]]); out.textContent=detail.map(function(d){ return d.l.trim()+"  →  "+(d.billed/60).toFixed(2)+" h"; }).join("\n")+"\n\nTotal billable: "+(totBill/60).toFixed(2)+" h × "+p8Money(p8Num(rate.value,0),cur.value)+"/h = "+p8Money(amt,cur.value); }
  [log,rate,round,cur].forEach(function(i){ i.addEventListener("input",render); i.addEventListener("change",render); }); render();
};
