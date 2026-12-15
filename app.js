import {fetchCandles} from "./adapters.js";
import {mountHomePanels} from "./home-panels.js";
import {mountFreehand} from "./freehand.js";
const $=id=>document.getElementById(id);
const chartEl=$("chart");
if(!chartEl) throw new Error("عنصر نمودار در صفحه پیدا نشد");
if(!window.LightweightCharts?.createChart){const status=$("data-status");if(status)status.textContent="وضعیت اتصال: کتابخانه نمودار بارگذاری نشد؛ اتصال اینترنت را بررسی کن";throw new Error("Lightweight Charts library failed to load");}
const chart=LightweightCharts.createChart(chartEl,{autoSize:true,layout:{background:{type:"solid",color:"#171f2b"},textColor:"#c7d2df"},grid:{vertLines:{color:"#253141"},horzLines:{color:"#253141"}},rightPriceScale:{borderColor:"#344154"},timeScale:{borderColor:"#344154",timeVisible:true,secondsVisible:false},crosshair:{mode:LightweightCharts.CrosshairMode.Normal},localization:{locale:"en-US"}});
const candles=chart.addCandlestickSeries({upColor:"#23b995",downColor:"#e15b68",borderUpColor:"#23b995",borderDownColor:"#e15b68",wickUpColor:"#23b995",wickDownColor:"#e15b68"});
const volume=chart.addHistogramSeries({priceFormat:{type:"volume"},priceScaleId:"volume",lastValueVisible:false,priceLineVisible:false});chart.priceScale("volume").applyOptions({scaleMargins:{top:.82,bottom:0}});
let timer=null,loading=false,brokerFrame=null;
const BROKER_FEEDS={FXCM:"FXCM",OANDA:"OANDA",FOREXCOM:"FOREXCOM",IG:"TVC"};
function isBroker(value=$("exchange").value){return Object.prototype.hasOwnProperty.call(BROKER_FEEDS,value)}
function tvInterval(value){return ({ "1m":"1","5m":"5","15m":"15","30m":"30","1h":"60","4h":"240","1d":"D","1w":"W","1M":"M"})[value]||"15"}
function launchBrokerChart(){
  const broker=$("exchange").value, symbol=$("symbol").value.trim().toUpperCase();
  const normalized=symbol.replace(/[^A-Z0-9]/g,"");
  const pair=normalized.endsWith("USDT")?normalized.slice(0,-4)+"USD":normalized;
  const feed=BROKER_FEEDS[broker], tvSymbol=feed+":"+pair;
  if(!brokerFrame){
    brokerFrame=document.createElement("iframe");
    brokerFrame.className="broker-chart-frame";
    brokerFrame.title="نمودار "+broker;
    brokerFrame.allow="fullscreen; clipboard-read; clipboard-write";
    brokerFrame.referrerPolicy="strict-origin-when-cross-origin";
    $("chart").parentElement.appendChild(brokerFrame);
  }
  const params=new URLSearchParams({symbol:tvSymbol,interval:tvInterval($("interval").value),theme:"dark",style:"1",locale:"en",timezone:"Etc/UTC",hide_top_toolbar:"0",hide_side_toolbar:"0",allow_symbol_change:"1",save_image:"1",withdateranges:"1",details:"1",hotlist:"0",calendar:"0"});
  brokerFrame.src="https://www.tradingview.com/widgetembed/?"+params.toString();
  $("chart").style.display="none";
  
  $("timeframe-menu").style.display="";
  $("fit").style.display="";
  $("stat-exchange").textContent=broker;
  $("stat-market").textContent="نمودار بروکر / TradingView";
  $("stat-symbol").textContent=tvSymbol;
  $("instrument").innerHTML=symbol+" <span>"+broker+" · TradingView</span>";
  $("last-price").textContent="—";
  $("last-change").textContent="قیمت در پنل نمودار نمایش داده می‌شود";
  $("updated-at").textContent="ساعت به‌روزرسانی: نمودار خارجی";
  $("candle-count").textContent="منبع نمودار: "+broker;
  $("stat-candles").textContent="—";
  setStatus(broker==="IG"?"نمودار مرجع بازار از TradingView؛ فید اختصاصی IG در Embed تأیید نشده است":"نمودار TradingView برای فید "+broker+" در حال بارگذاری");
}
function restoreNativeChart(){
  if(brokerFrame){brokerFrame.remove();brokerFrame=null;}
  $("chart").style.display="";
  
  $("timeframe-menu").style.display="";
  $("fit").style.display="";
}
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(timer);timer=setTimeout(()=>el.classList.remove("show"),4200)}
const freehand=mountFreehand({surface:document.querySelector(".chart-area"),toggle:$("draw-toggle"),clearButton:$("draw-clear"),onToast:toast,context:{exchange:$("exchange").value,market:$("market").value,symbol:$("symbol").value,interval:$("interval").value}});
try { mountHomePanels({chartEl}); }
catch(error) { console.error("Home panels initialization failed",error); }
function setStatus(message,error=false){$("data-status").textContent="وضعیت اتصال: "+message;$("data-status").classList.toggle("error",error);$("connection-message").textContent=message}
function marketLabel(){return $("market").value==="futures"?"فیوچرز":"اسپات"}
function updateMeta(data){const last=data.at(-1),prev=data.at(-2);$("last-price").textContent=last.close.toLocaleString("en-US",{maximumFractionDigits:8});if(prev){const pct=(last.close-prev.close)/prev.close*100;$("last-change").textContent=(pct>=0?"+":"")+pct.toFixed(2)+"%";$("last-change").style.color=pct>=0?"#23b995":"#e15b68"}$("instrument").innerHTML=$("symbol").value.toUpperCase()+" <span>"+$("exchange").value+" · "+marketLabel()+"</span>";$("updated-at").textContent="ساعت به‌روزرسانی: "+new Date().toLocaleTimeString("fa-IR");$("candle-count").textContent=data.length.toLocaleString("fa-IR")+" کندل";$("stat-exchange").textContent=$("exchange").value;$("stat-market").textContent=marketLabel();$("stat-symbol").textContent=$("symbol").value.toUpperCase();$("stat-candles").textContent=data.length}
async function load(){if(loading)return;freehand.setContext({exchange:$("exchange").value,market:$("market").value,symbol:$("symbol").value,interval:$("interval").value});if(isBroker()){restoreNativeChart();launchBrokerChart();return;}restoreNativeChart();loading=true;$("load").disabled=$("refresh").disabled=true;setStatus("در حال دریافت داده بازار…");try{const exchange=$("exchange").value,market=$("market").value;if(["KuCoin","Kraken","Coinbase"].includes(exchange)&&market==="futures")$("market").value="spot";const data=await fetchCandles({exchange,symbol:$("symbol").value,interval:$("interval").value,marketType:$("market").value,limit:300});candles.setData(data);volume.setData(data.map(x=>({time:x.time,value:x.volume,color:x.close>=x.open?"rgba(35,185,149,.45)":"rgba(225,91,104,.45)"})));if(!window.hasLoaded){chart.timeScale().fitContent();window.hasLoaded=true}updateMeta(data);setStatus("اتصال برقرار است · داده زنده");}catch(e){setStatus(e.message||String(e),true);toast(e.message||String(e))}finally{loading=false;$("load").disabled=$("refresh").disabled=false}}
$("load").addEventListener("click",load);$("refresh").addEventListener("click",load);$("retry").addEventListener("click",load);$("symbol").addEventListener("keydown",e=>{if(e.key==="Enter")load()});$("exchange").addEventListener("change",()=>{if(["KuCoin","Kraken","Coinbase"].includes($("exchange").value))$("market").value="spot";$("stat-exchange").textContent=$("exchange").value;if(isBroker())load()});$("market").addEventListener("change",load);$("interval").addEventListener("change",()=>{document.querySelectorAll("[data-interval]").forEach(b=>b.classList.toggle("selected",b.dataset.interval===$("interval").value));const label=$("timeframe-menu-trigger")?.querySelector("span");if(label)label.textContent=$("interval").value;load()});
const timeframeMenu=$("timeframe-menu"),timeframeTrigger=$("timeframe-menu-trigger"),timeframePanel=$("timeframe-menu-panel");timeframeTrigger.addEventListener("click",event=>{event.stopPropagation();timeframePanel.hidden=!timeframePanel.hidden;timeframeTrigger.setAttribute("aria-expanded",String(!timeframePanel.hidden))});timeframePanel.addEventListener("click",event=>{if(event.target.closest("[data-interval]")){timeframePanel.hidden=true;timeframeTrigger.setAttribute("aria-expanded","false")}});document.addEventListener("click",event=>{if(!timeframeMenu.contains(event.target)){timeframePanel.hidden=true;timeframeTrigger.setAttribute("aria-expanded","false")}});document.querySelectorAll("[data-interval]").forEach(b=>b.addEventListener("click",()=>{$("interval").value=b.dataset.interval;$("interval").dispatchEvent(new Event("change"))}));

$("fit").addEventListener("click",()=>{if(brokerFrame){toast("برای نمودار بروکری از گزینه Fit در نوار داخلی TradingView استفاده کن");return;}chart.timeScale().fitContent();});

const fullscreenToggle=$("fullscreen-toggle");
function setChartFullscreen(enabled){
  document.body.classList.toggle("chart-fullscreen",enabled);
  fullscreenToggle.setAttribute("aria-pressed",String(enabled));
  fullscreenToggle.title=enabled?"خروج از تمام‌صفحه":"تمام‌صفحه نمودار";
  fullscreenToggle.setAttribute("aria-label",fullscreenToggle.title);
  requestAnimationFrame(()=>requestAnimationFrame(resizeChart));
}
fullscreenToggle.addEventListener("click",()=>setChartFullscreen(!document.body.classList.contains("chart-fullscreen")));
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&document.body.classList.contains("chart-fullscreen"))setChartFullscreen(false)});
const resizeChart=()=>{
  const width=Math.floor(chartEl.clientWidth),height=Math.floor(chartEl.clientHeight);
  if(width>0&&height>0) {
    chart.applyOptions({width,height});
  }
};
if(typeof ResizeObserver!=="undefined") {
  const chartResizeObserver=new ResizeObserver(resizeChart);
  chartResizeObserver.observe(chartEl);
}
window.addEventListener("resize",resizeChart,{passive:true});
if(window.visualViewport)window.visualViewport.addEventListener("resize",resizeChart,{passive:true});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)requestAnimationFrame(resizeChart);});
window.addEventListener("error",event=>{console.error("Chart runtime error",event.error||event.message);});
window.addEventListener("unhandledrejection",event=>{console.error("Chart async error",event.reason);});
$("stat-exchange").textContent=$("exchange").value;$("stat-symbol").textContent=$("symbol").value;
requestAnimationFrame(()=>requestAnimationFrame(()=>{resizeChart();load();}));
