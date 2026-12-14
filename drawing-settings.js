import {DEFAULT_TOOL_SETTINGS} from "./drawing-tool-registry.js";
const SETTINGS_KEY="chart-technical-tool-settings-v1";
export function createToolSettingsStore({notify=()=>{}}={}) {
  let settings={};
  try{settings=JSON.parse(localStorage.getItem(SETTINGS_KEY)||"{}")||{};}catch{settings={};}
  const settingsFor=type=>({... (DEFAULT_TOOL_SETTINGS[type]||{color:"#e5b454",width:2,fill:"#67b7ff",opacity:15}),...(settings[type]||{})});
  const save=()=>{try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch{notify("ذخیره تنظیمات ابزار ممکن نشد");}};
  return {settings,settingsFor,save};
}
