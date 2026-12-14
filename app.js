import {fetchCandles} from "./adapters.js";
import {mountDrawingTools} from "./drawing-tools.js";
const $=id=>document.getElementById(id);
const chartEl=$("chart");
const chart=LightweightCharts.createChart(chartEl,{layout:{background:{type:"solid",color:"#171f2b"},textColor:"#c7d2df"},grid:{vertLines:{color:"#253141"},horzLines:{color:"#253141"}},rightPriceScale:{borderColor:"#344154"},timeScale:{borderColor:"#344154",timeVisible:true,secondsVisible:false},crosshair:{mode:LightweightCharts.CrosshairMode.Normal},localization:{locale:"en-US"}});
const candles=chart.addCandlestickSeries({upColor:"#23b995",downColor:"#e15b68",borderUpColor:"#23b995",borderDownColor:"#e15b68",wickUpColor:"#23b995",wickDownColor:"#e15b68"});
const volume=chart.addHistogramSeries({priceFormat:{type:"volume"},priceScaleId:"volume",lastValueVisible:false,priceLineVisible:false});chart.priceScale("volume").applyOptions({scaleMargins:{top:.82,bottom:0}});
let timer=null,loading=false;
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(timer);timer=setTimeout(()=>el.classList.remove("show"),4200)}
const drawingTools=mountDrawingTools({chart,candles,chartEl,onToast:toast});
function setStatus(message,error=false){$("data-status").textContent=message;$("data-status").classList.toggle("error",error);$("connection-message").textContent=message}
function marketLabel(){return $("market").value==="futures"?"فیوچرز":"اسپات"}
function updateMeta(data){const last=data.at(-1),prev=data.at(-2);$("last-price").textContent=last.close.toLocaleString("en-US",{maximumFractionDigits:8});if(prev){const pct=(last.close-prev.close)/prev.close*100;$("last-change").textContent=(pct>=0?"+":"")+pct.toFixed(2)+"%";$("last-change").style.color=pct>=0?"#23b995":"#e15b68"}$("instrument").innerHTML=$("symbol").value.toUpperCase()+" <span>"+$("exchange").value+" · "+marketLabel()+"</span>";$("updated-at").textContent="به‌روزرسانی "+new Date().toLocaleTimeString("fa-IR");$("candle-count").textContent=data.length.toLocaleString("fa-IR")+" کندل";$("stat-exchange").textContent=$("exchange").value;$("stat-market").textContent=marketLabel();$("stat-symbol").textContent=$("symbol").value.toUpperCase();$("stat-candles").textContent=data.length}
async function load(){if(loading)return;loading=true;$("load").disabled=$("refresh").disabled=true;setStatus("در حال دریافت داده بازار…");try{const exchange=$("exchange").value,market=$("market").value;if(["KuCoin","Kraken","Coinbase"].includes(exchange)&&market==="futures")$("market").value="spot";const data=await fetchCandles({exchange,symbol:$("symbol").value,interval:$("interval").value,marketType:$("market").value,limit:300});candles.setData(data);volume.setData(data.map(x=>({time:x.time,value:x.volume,color:x.close>=x.open?"rgba(35,185,149,.45)":"rgba(225,91,104,.45)"})));drawingTools.refresh();if(!window.hasLoaded){chart.timeScale().fitContent();window.hasLoaded=true}updateMeta(data);setStatus("اتصال برقرار است · داده زنده");}catch(e){setStatus(e.message||String(e),true);toast(e.message||String(e))}finally{loading=false;$("load").disabled=$("refresh").disabled=false}}
$("load").addEventListener("click",load);$("refresh").addEventListener("click",load);$("retry").addEventListener("click",load);$("symbol").addEventListener("keydown",e=>{if(e.key==="Enter")load()});$("exchange").addEventListener("change",()=>{if(["KuCoin","Kraken","Coinbase"].includes($("exchange").value))$("market").value="spot";$("stat-exchange").textContent=$("exchange").value});$("market").addEventListener("change",load);$("interval").addEventListener("change",()=>{document.querySelectorAll("[data-interval]").forEach(b=>b.classList.toggle("selected",b.dataset.interval===$("interval").value));load()});document.querySelectorAll("[data-interval]").forEach(b=>b.addEventListener("click",()=>{$("interval").value=b.dataset.interval;$("interval").dispatchEvent(new Event("change"))}));$("fit").addEventListener("click",()=>chart.timeScale().fitContent());const chartArea=chartEl.parentElement;const resizeChart=()=>{const width=chartArea.clientWidth,height=chartArea.clientHeight;if(width>0&&height>0){chart.applyOptions({width,height});drawingTools.refresh()}};window.addEventListener("resize",resizeChart);if("ResizeObserver" in window){const chartResizeObserver=new ResizeObserver(()=>requestAnimationFrame(resizeChart));chartResizeObserver.observe(chartArea)}requestAnimationFrame(()=>requestAnimationFrame(resizeChart));
$("stat-exchange").textContent=$("exchange").value;$("stat-symbol").textContent=$("symbol").value;load();

/* Accessible toolbar menus: timeframe selector and home panels. */
const timeframeRoot=$("timeframe-menu");
const timeframeTrigger=$("timeframe-menu-trigger");
const timeframePanel=$("timeframe-menu-panel");
const homePanelsRoot=$("home-panels-menu");
const homePanelsTrigger=$("home-panels-trigger");
const homePanelsPopover=$("home-panels-popover");
function closeToolbarMenus(except){
  if(except!=="timeframe"){timeframePanel.hidden=true;timeframeTrigger.setAttribute("aria-expanded","false")}
  if(except!=="panels"){homePanelsPopover.hidden=true;homePanelsTrigger.setAttribute("aria-expanded","false")}
}
timeframeTrigger.addEventListener("click",event=>{
  event.stopPropagation();
  const opening=timeframePanel.hidden;
  closeToolbarMenus("timeframe");
  timeframePanel.hidden=!opening;
  timeframeTrigger.setAttribute("aria-expanded",String(opening));
});
homePanelsTrigger.addEventListener("click",event=>{
  event.stopPropagation();
  const opening=homePanelsPopover.hidden;
  closeToolbarMenus("panels");
  homePanelsPopover.hidden=!opening;
  homePanelsTrigger.setAttribute("aria-expanded",String(opening));
});
timeframePanel.querySelectorAll("[data-interval]").forEach(button=>button.addEventListener("click",()=>{
  timeframeTrigger.querySelector("span").textContent=button.dataset.interval;
  closeToolbarMenus();
}));
homePanelsPopover.querySelectorAll("[data-panel-target]").forEach(button=>button.addEventListener("click",()=>{
  const target=button.dataset.panelTarget;
  homePanelsPopover.querySelectorAll("[data-panel-target]").forEach(item=>item.classList.toggle("active",item===button));
  homePanelsPopover.querySelectorAll("[data-panel]").forEach(panel=>{panel.hidden=panel.dataset.panel!==target});
  const selected=homePanelsPopover.querySelector('[data-panel="'+target+'"]');
  if(selected)selected.hidden=false;
  const hint=homePanelsPopover.querySelector(".home-panel-hint");
  if(hint)hint.hidden=true;
}));
document.addEventListener("click",event=>{
  if(!timeframeRoot.contains(event.target)&&!homePanelsRoot.contains(event.target))closeToolbarMenus();
});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape")closeToolbarMenus();
});
