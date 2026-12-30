// Xianyu home marketing cleanup: remove icon row + marketing cards above 猜你喜欢
const BAD = ["闲鱼币","神奇鱼塘","闲鱼游戏","现金签到","闲鱼个人财报","超强擦亮","托管无忧卖","闲鱼小法庭","闲鱼公约","每日赚币","签到领红包","1分钱领好礼","兑10元现金","借钱","闲鱼回收","猜你想卖","免费上门","竞拍价更高","预估赚","含补贴"];
const KEEP = ["猜你喜欢","idlefish_home_new_commodity_card","idlefish_home_new_content_card"];
function has(obj, words){ try{ const s=JSON.stringify(obj); return words.some(w=>s.includes(w)); }catch(e){ return false; } }
function clean(node){
  if(Array.isArray(node)){
    const out=[];
    for(const item of node){
      const cleaned=clean(item);
      if(cleaned===undefined) continue;
      if(has(cleaned,BAD) && !has(cleaned,KEEP)) continue;
      out.push(cleaned);
    }
    return out;
  }
  if(node && typeof node==="object"){
    for(const k of Object.keys(node)){
      if(/coin|signIn|checkIn|fishpond|gameCenter|annualReport/i.test(k) && !/commodity|guess/i.test(k)){ delete node[k]; continue; }
      node[k]=clean(node[k]);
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
