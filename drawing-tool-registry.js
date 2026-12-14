export const TOOLS = [
  ["cursor","Cursor","⌖","عمومی"],["clear","Clear Drawings","⌫","مدیریت"],
  ["trend","Trend Line","／","خطوط"],["horizontal","Horizontal Line","―","خطوط"],["cross","Cross Line","＋","خطوط"],
  ["parallel","Parallel Channel","▤","خطوط"],["measure","Measure","↔","اندازه‌گیری"],
  ["hide","Hide All Drawings","◉","مدیریت"],["lock","Lock All Drawings","🔒","مدیریت"],["remove","Remove All Objects","⌫","مدیریت"],["hide-one","Hide Selected","◌","مدیریت"],["lock-one","Lock Selected","🔐","مدیریت"],["delete-one","Delete Selected","✕","مدیریت"],
  ["fib","Fib Retracement","⌁","فیبوناچی"],["fibext","Trend-Based Fib Extension","⋰","فیبوناچی"],["fibchannel","Fib Channel","▥","فیبوناچی"],
  ["long","Long Position","↗","معاملاتی"],["short","Short Position","↘","معاملاتی"],["range","Date and Price Range","▱","اندازه‌گیری"],
  ["rectangle","Rectangle","▭","اشکال"],["polyline","Polyline","⌁","اشکال"],["triangle","Triangle","△","اشکال"],["text","Text","T","اشکال"]
].map(([id,label,icon,group])=>({id,label,icon,group}));

export const DEFAULT_TOOL_SETTINGS={
    trend:{color:"#e5b454",width:2,dash:"solid"},
    horizontal:{color:"#e5b454",width:1.5,dash:"dashed"},
    cross:{color:"#67b7ff",width:1.5,dash:"dashed"},
    parallel:{color:"#67b7ff",width:1.8,fill:"#67b7ff",opacity:8},
    measure:{color:"#67b7ff",width:1.8},
    fib:{color:"#a78bfa",width:1.2,levels:[0,.236,.382,.5,.618,.786,1]},
    fibext:{color:"#a78bfa",width:1.2,levels:[0,.618,1,1.618,2,2.618]},
    fibchannel:{color:"#a78bfa",width:1.2,levels:[0,.382,.5,.618,1]},
    long:{color:"#23b995",fill:"#23b995",opacity:13,stopPercent:.5,targetPercent:1},
    short:{color:"#e15b68",fill:"#e15b68",opacity:13,stopPercent:.5,targetPercent:1},
    rectangle:{color:"#67b7ff",fill:"#67b7ff",width:1.8,opacity:15},
    range:{color:"#67b7ff",fill:"#67b7ff",width:1.8,opacity:15},
    polyline:{color:"#e5b454",width:2},
    triangle:{color:"#67b7ff",fill:"#67b7ff",width:1.8,opacity:15},
    text:{color:"#67b7ff",fontSize:13}
  };
