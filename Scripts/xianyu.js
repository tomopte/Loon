// Xianyu home cleanup: remove marketing cards + feed items labelled 广告 (bizType=ad/mamaAD/ad tag), keep normal products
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

// Feed ad item detection: explicit ad markers only, so a normal product whose
// title merely contains 广告 is kept. Does not descend into item-list arrays,
// so a section holding both normal and ad items is not deleted wholesale.
const LISTKEY = /^(items|itemList|list|sections|feedsList|resultList|cards|children|commodities|goodsList)$/i;
const TAGKEY = /tag|label|badge|corner|mark/i;
function truthy(v){ return v===true || v===1 || v==="1" || v==="true" || v==="yes"; }
// ishowshu/goofish.js (via fmz200 XianYu.lpx): home feed ad sections carry
// data.bizType==="AD" (or "homepage"); normal items data.cardTypeValue==="Item";
// search ads exContent.isAliMaMaAD==="true".
function isAdItem(node, key, depth){
  if(depth>8 || node===null || node===undefined) return false;
  if(typeof node==="string"){
    if(key && TAGKEY.test(key) && node.trim()==="广告") return true;
    if(/"(bizType|cardType|cardEnum)"\s*:\s*"(ad|ads|mamaAD)"/.test(node)) return true;
    if(/"(isAd|isAdvert|adFlag)"\s*:\s*(true|1|"1"|"true")/.test(node)) return true;
    return false;
  }
  if(Array.isArray(node)){
    if(key && TAGKEY.test(key)) return node.some(v=>isAdItem(v,key,depth+1));
    return false;
  }
  if(typeof node==="object"){
    for(const k of Object.keys(node)){
      const v=node[k];
      if(/^(bizType|cardType|cardEnum|adType|advertType|promotionType)$/i.test(k) &&
         typeof v==="string" && /^(ad|ads|mamaAD|advert|advertisement)$/i.test(v.trim())) return true;
      if(/^(isAd|isAdvert|adFlag|isPromotion|promoted|isAdItem|isAliMaMaAD)$/i.test(k) && truthy(v)) return true;
      if(/^bizType$/i.test(k) && typeof v==="string" && v.trim().toLowerCase()==="homepage") return true;
      if(/^(adInfo|advertInfo|adData|promotionInfo)$/i.test(k) && v && typeof v==="object" && Object.keys(v).length) return true;
      if(LISTKEY.test(k)) continue;
      if(isAdItem(v,k,depth+1)) return true;
    }
  }
  return false;
}
function clean(node){
  if(Array.isArray(node)){
    const out=[];
    for(const item of node){
      if(isAdItem(item,null,0)) continue; // check before cleaning strips the marker
      const cleaned=clean(item);
      if(cleaned===undefined) continue;
      if(isAdItem(cleaned,null,0)) continue; // 广告-labelled feed item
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
      if(isCard(child) && isAdItem(child,k,0) && !LISTKEY.test(k)){ delete node[k]; continue; }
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
  const url=($request&&$request.url)||"";
  if(url.includes("idlehome.home.nextfresh") && obj.data){
    delete obj.data.widgetReturnDO;
    delete obj.data.bannerReturnDO;
    if(Array.isArray(obj.data.sections)){
      const EXCL=["fish_home_yunying_card_d3","idlefish_seafood_market","fish_home_chat_room"];
      obj.data.sections=obj.data.sections.filter(sec=>!(sec&&sec.data&&(sec.data.bizType==="AD"||sec.data.bizType==="homepage")));
      obj.data.sections=obj.data.sections.filter(sec=>!(sec&&sec.template&&EXCL.includes(sec.template.name)));
      // whitelist only when feed sections actually carry cardTypeValue
      if(obj.data.sections.some(sec=>sec&&sec.data&&"cardTypeValue" in sec.data))
        obj.data.sections=obj.data.sections.filter(sec=>sec&&sec.data&&sec.data.cardTypeValue==="Item");
    }
  }
  clean(obj);
  body=JSON.stringify(obj);
}catch(e){}
$done({body});
