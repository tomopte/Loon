// Xianyu home marketing cleanup: remove icon row + marketing cards above 猜你喜欢, keep 猜你喜欢/products
const BAD = ["闲鱼币","神奇鱼塘","闲鱼游戏","现金签到","闲鱼个人财报","超强擦亮","托管无忧卖","闲鱼小法庭","闲鱼公约","每日赚币","签到领红包","1分钱领好礼","兑10元现金","借钱","闲鱼回收","猜你想卖","免费上门","竞拍价更高","预估赚","含补贴"];
const KEEP = ["猜你喜欢","idlefish_home_new_commodity_card","idlefish_home_new_content_card"];
function str(obj){ try{ return JSON.stringify(obj)||""; }catch(e){ return ""; } }
function has(obj, words){ const s=str(obj); return words.some(w=>s.includes(w)); }
const STRUCT = /^(template|name|sectionType|cardType|bizCode|clickParam|args|id|type|key|render|style|version)$/i;
function meaningful(node){
  if(typeof node==="string") return node.trim().length>=2;
  if(Array.isArray(node)) return node.some(meaningful);
  if(node && typeof node==="object"){
    for(const k of Object.keys(node)){
      if(STRUCT.test(k)) continue;
      if(meaningful(node[k])) return true;
    }
  }
  return false;
}
function isCard(node){
  return node && typeof node==="object" && !Array.isArray(node) &&
    ("title" in node || "template" in node || "cardType" in node || "sectionType" in node || "bizCode" in node || "name" in node);
}
function clean(node){
  if(Array.isArray(node)){
    const out=[];
    for(const item of node){
      const cleaned=clean(item);
      if(cleaned===undefined) continue;
      if(has(cleaned,BAD) && !has(cleaned,KEEP)) continue;
      if(cleaned && typeof cleaned==="object" && !has(cleaned,KEEP) && !meaningful(cleaned)) continue; // empty shell left after stripping
      out.push(cleaned);
    }
    return out;
  }
  if(node && typeof node==="object"){
    for(const k of Object.keys(node)){
      if(/coin|signIn|checkIn|fishpond|gameCenter|annualReport/i.test(k) && !/commodity|guess/i.test(k)){ delete node[k]; continue; }
      const child=node[k];
      if(isCard(child) && has(child,BAD) && !has(child,KEEP) && str(child).length<6000){ delete node[k]; continue; }
      node[k]=clean(child);
      if(node[k]===undefined) delete node[k];
    }
    return node;
  }
  return node;
}
let body=$response.body;
try{
  const obj=JSON.parse(body);
  clean(obj);
  body=JSON.stringify(obj);
}catch(e){}
$done({body});
