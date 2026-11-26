const fs=require('fs');
const F=process.env.MS||require('path').join(__dirname,'..','index.html');const all=fs.readFileSync(F,'utf8');const src=all.slice(all.indexOf('<script>')+8,all.lastIndexOf('</script>'));
// stubs
const el=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?(()=>0):k===Symbol.iterator?(function*(){}):k==='length'?0:k==='value'?'':k==='checked'?false:k==='classList'?{add(){},remove(){},toggle(){},contains(){return false}}:k==='style'?{}:k==='dataset'?{}:el,apply:()=>el,set:()=>true});
global.document=new Proxy({},{get:()=>el});global.window=global;global.localStorage={getItem(){return null},setItem(){}};
global.location={hostname:'x',protocol:'https:',hash:'',search:''};global.navigator={};global.fetch=()=>new Promise(()=>{});
global.addEventListener=()=>{};global.history={pushState(){},replaceState(){}};global.matchMedia=()=>({matches:false,addEventListener(){}});
global.Option=function(){};global.Audio=function(){};global.Image=function(){};global.MutationObserver=class{observe(){}};global.ResizeObserver=class{observe(){}};global.requestAnimationFrame=()=>{};global.setInterval=()=>0;global.IntersectionObserver=class{observe(){}};
const exp=`;globalThis.__X={codeRe,findCodes,classifyCode,UNC_TITLE,LEAK_TITLE,DECENSOR_TITLE,decensorMark,SITES,ALL_SITES,baseOf,BASE_DICT,JA_DICT,ZH_DICT,TH_DICT,VI_DICT,CATEGORIES,COMBO_RULES,COMBOS,SENTENCES,SUBGROUPS,STORY_CATS,DICT,translate,KEYS,PANEL_GROUPS};`;
try{ (0,eval)(src.replace(/\nrenderVersion\(\);/,'')+exp);}catch(e){console.error('ERR',e.message, e.stack.split('\n').slice(0,3).join('|'));}
module.exports=globalThis.__X;
