// Xianyu home cleanup: remove marketing cards + feed items labelled 广告 (bizType=ad/mamaAD/ad tag), keep 猜你喜欢 section/items + normal products
// No-live (xianyu_no_live, default on): strip Live Photo markers/video from media
// objects so detail carousel shows the still image instead of autoplaying the
// paired video (which grabs a non-mixing audio session and kills background
// music; Xianyu has no setting for it, 2026-12-31). Normal product videos
// (videoUrl with no live marker) are untouched.
function noLiveEnabled(){
  try{
    if(typeof $argument==="undefined"||$argument===null) return true;
    // Loon passes {${xianyu_no_live}} as a JSON string keyed by argument
    // name: '{"xianyu_no_live":true}' (same shape wyy.js JSON.parse()s).
    // The old regex tested that whole string against ^true$ and returned
    // false, so stripLive never ran (2026-12-31). Unwrap JSON/object/
    // array/kv forms before judging; unknown/empty defaults on.
    let v=$argument;
    for(let i=0;i<5;i++){
      if(Array.isArray(v)){ if(!v.length) return true; v=v[0]; continue; }
      if(v&&typeof v==="object"){
        if("xianyu_no_live" in v){ v=v.xianyu_no_live; continue; }
        const ks=Object.keys(v);
        if(!ks.length) return true;
        v=v[ks[0]]; continue;
      }
      if(typeof v==="string"){
        const t=v.trim();
        if(!t) return true;
        if(t[0]==="{"||t[0]==="["){
          try{ v=JSON.parse(t); continue; }catch(e){}
        }
        const m=t.match(/xianyu_no_live\s*[:=]\s*"?([^",&}\]]+)/i);
        if(m){ v=m[1]; continue; }
        v=t.replace(/^\[|\]$/g,"").replace(/^["']|["']$/g,"");
      }
      break;
    }
    if(v===undefined||v===null||v==="") return true;
    if(typeof v==="boolean") return v;
    if(typeof v==="number") return v!==0;
    const s=String(v).trim().toLowerCase();
    if(/^(false|0|no|off)$/.test(s)) return false;
    if(/^(true|1|yes|on)$/.test(s)) return true;
    return true;
  }catch(e){ return true; }
}
const LIVEMARK=/(?:~|%7e)livephoto(?:~|%7e)/i;
const LIVEKEY=/live_?photo|live_?pic|live_?image|live_?img|motion_?photo|dynamic_?photo|live_?video/i;
const LIVEFLAG=/^(is|has|support|enable|can|allow)/i;
const TYPEKEY=/^(type|mediaType|picType|imageType|resourceType|contentType|media_type)$/i;
const LIVETYPE=/^(live|live_?photo|livephoto|motion_?photo|dynamic_?photo|live_?pic)$/i;
const VIDEOKEY=/^(videoUrl|videoURL|video_url|playUrl|playURL|play_url|mp4Url|movUrl|video|videoInfo|videoPlayInfo|playInfo|videoId|video_id|liveVideoUrl|motionUrl)$/i;
const IMGKEY=/^(picUrl|imageUrl|imgUrl|url|pic|image|cover|coverUrl|thumbnail|thumbUrl)$/i;
// imageInfos[].extraInfo short flags (isH/isT/...): exact meaning not in
// public docs (searched 2026-12-31); suspected live/heic markers the
// carousel uses to build the player even after ~livephoto~ is stripped
// from the still URL. Falsified + treated as live for sibling-video
// removal; xianyu_no_live switch rolls this back if images break.
const EXTRAFLAG=/^(isH|isT|isL|isLive|hasLive|isMotion|isDynamic|isVideo|hasVideo)$/i;
function falsify(v){
  if(typeof v==="boolean") return false;
  if(typeof v==="number") return 0;
  if(typeof v==="string" && /^(true|1|yes)$/i.test(v.trim())) return "false";
  return v;
}
function stripLive(node){
  // returns true if this subtree contained a live marker, so ancestors can
  // drop sibling video fields (detail: imageInfos[] carries ~livephoto~ in
  // the still URL while videoPlayInfo sits on the parent component; the
  // image then shows static but the player still grabs the audio session
  // and kills background music, log 2026-12-31 00:43, no mp4 request).
  if(Array.isArray(node)){ let any=false; for(let i=0;i<node.length;i++){ if(typeof node[i]==="string"){ if(LIVEMARK.test(node[i])) any=true; node[i]=node[i].replace(/(?:~|%7e)livephoto(?:~|%7e)/gi,""); } else if(stripLive(node[i])) any=true; } return any; }
  if(!node||typeof node!=="object") return false;
  const keys=Object.keys(node);
  let live=false;
  for(const k of keys){
    if(LIVEKEY.test(k)) live=true;
    if(TYPEKEY.test(k)&&typeof node[k]==="string"&&LIVETYPE.test(node[k].trim())) live=true;
    if(/^live$/i.test(k)&&truthy(node[k])&&keys.some(x=>IMGKEY.test(x))) live=true;
    if(typeof node[k]==="string"&&(LIVEMARK.test(node[k])||/livephoto\.cloudvideocdn/i.test(node[k]))) live=true;
    if(/^extraInfo$/i.test(k)&&node[k]&&typeof node[k]==="object"&&
       Object.keys(node[k]).some(x=>EXTRAFLAG.test(x)&&truthy(node[k][x]))) live=true;
  }
  let childLive=false;
  for(const k of keys){
    const v=node[k];
    if(LIVEKEY.test(k)){
      if(LIVEFLAG.test(k)&&(typeof v==="boolean"||typeof v==="number"||typeof v==="string")) node[k]=falsify(v);
      else delete node[k];
      continue;
    }
    if(TYPEKEY.test(k)&&typeof v==="string"&&LIVETYPE.test(v.trim())){ node[k]="image"; continue; }
    if(live&&VIDEOKEY.test(k)){ delete node[k]; continue; }
    if(live&&/^live$/i.test(k)){ node[k]=falsify(v); continue; }
    if(live&&/auto_?play/i.test(k)){ node[k]=falsify(v); continue; }
    // Xianyu marks live stills in the image filename itself (~livephoto~ in
    // gw.alicdn.com URL, log 2026-12-31) and derives the paired mp4 on
    // livephoto.cloudvideocdn.taobao.com from it; no live* field exists.
    // Removing the marker serves the same still (CDN 200 verified).
    if(/^extraInfo$/i.test(k)&&v&&typeof v==="object"&&!Array.isArray(v)){
      for(const x of Object.keys(v)){
        if(EXTRAFLAG.test(x)) v[x]=falsify(v[x]);
        else if(LIVEKEY.test(x)) delete v[x];
        else if(typeof v[x]==="string"&&LIVEMARK.test(v[x])) v[x]=v[x].replace(/(?:~|%7e)livephoto(?:~|%7e)/gi,"");
      }
      if(stripLive(v)) childLive=true;
      continue;
    }
    if(typeof v==="string"&&/livephoto\.cloudvideocdn/i.test(v)){ delete node[k]; continue; }
    if(typeof v==="string"&&LIVEMARK.test(v)){ node[k]=v.replace(/(?:~|%7e)livephoto(?:~|%7e)/gi,""); continue; }
    if(typeof v==="string"&&/live/i.test(v)&&/^\s*[\[{]/.test(v)){
      try{ const p=JSON.parse(v); if(stripLive(p)) childLive=true; node[k]=JSON.stringify(p); }catch(e){}
      continue;
    }
    if(stripLive(v)) childLive=true;
  }
  if(live||childLive){
    for(const k of Object.keys(node)) if(VIDEOKEY.test(k)) delete node[k];
    // Public detail samples (2026-12-31): normal imageInfos[] type="0",
    // extraInfo{isH,isT,raw}="false"; normal videoPlayInfo.type="10000",
    // render="Basic_Native_video_1". No public live sample, so a live
    // image's type code is unknown -- but if it is non-"0", stripping only
    // ~livephoto~ from url leaves the code the app can rebuild the paired
    // mp4 from (log: stripped still AND marked still both requested).
    // Normalize image-like live objects back to the normal-image shape.
    if(live&&("url" in node)&&("extraInfo" in node||"major" in node||"widthSize" in node)){
      if("type" in node) node.type=(typeof node.type==="number")?0:"0";
      if(Array.isArray(node.labels)) node.labels=node.labels.filter(x=>!/live/i.test(str(x)));
    }
  }
  return live||childLive;
}
const BAD = ["闲鱼币","神奇鱼塘","闲鱼游戏","现金签到","闲鱼个人财报","超强擦亮","托管无忧卖","闲鱼小法庭","闲鱼公约","每日赚币","签到领红包","1分钱领好礼","兑10元现金","借钱","闲鱼回收","猜你想卖","免费上门","竞拍价更高","预估赚","含补贴","邀好友赚钱","邀请好友赚现金","让兴趣找到组织"];
// 猜你喜欢 section markers: never delete the section wholesale (nested ad/marketing inside still cleaned)
const GUESS = ["猜你喜欢","fish_home_guess","idlefish_guess","guess_you_like","guessYouLike","guessYouLove"];
const KEEP = GUESS.concat(["idlefish_home_new_commodity_card","idlefish_home_new_content_card"]);
function str(obj){ try{ return JSON.stringify(obj)||""; }catch(e){ return ""; } }
function has(obj, words){ const s=str(obj); return words.some(w=>s.includes(w)); }
// 猜你喜欢 section itself (exact title / guess template), not any nested item mentioning it
function isGuess(node, depth){
  if(!node || typeof node!=="object" || Array.isArray(node) || (depth||0)>2) return false;
  for(const k of ["title","text","sectionTitle","name","sectionType","bizCode","cardType","templateName"]){
    const v=node[k];
    if(typeof v==="string" && (v.trim()==="猜你喜欢" || /guess/i.test(v))) return true;
  }
  if(node.template && typeof node.template.name==="string" && /guess/i.test(node.template.name)) return true;
  return isGuess(node.data,(depth||0)+1) || isGuess(node.item,(depth||0)+1);
}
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
// data.bizType==="AD"; search ads exContent.isAliMaMaAD==="true".
// NOTE: bizType==="homepage" / cardTypeValue!=="Item" must NOT be deleted:
// 猜你喜欢 header/items carry those (whitelist deleted 猜你喜欢, 2026-12-30).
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
      const guessSec=isGuess(item); // 猜你喜欢 section: keep shell, clean nested ad/marketing only
      if(!guessSec && isAdItem(item,null,0)) continue; // check before cleaning strips the marker
      const cleaned=clean(item);
      if(cleaned===undefined) continue;
      if(!guessSec && isAdItem(cleaned,null,0)) continue; // 广告-labelled feed item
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
      if(isCard(child) && !isGuess(child) && isAdItem(child,k,0) && !LISTKEY.test(k)){ delete node[k]; continue; }
      if(isCard(child) && has(child,BAD) && !has(child,KEEP) && str(child).length<6000){ delete node[k]; continue; }
      node[k]=clean(child);
      if(node[k]===undefined) delete node[k];
    }
    return node;
  }
  return node;
}
// Former [Rewrite] response.json.jq/delete lines, moved into the script
// 2026-12-31: a matching Loon body rewrite suppresses the response script
// for the same message, so search/home list responses (which carry the
// ~livephoto~ marker into detail preload) never got stripLive() while
// detail (no rewrite) did. Keep response handling script-only; request
// reject_dict rewrites stay in the plugin (different phase).
// My-page bottom cards (2027-01-01 screenshot: 邀好友赚钱/邀请好友赚现金
// + 闲鱼圈子/让兴趣找到组织 on idle.user.page.my.adapter). Bottom-up
// prune: children first, so a section holding these cards plus useful
// entries keeps the useful entries; only card-sized nodes matching the
// exact marketing phrases are dropped. Scoped to my.adapter in
// applyRewrites so product titles elsewhere are never matched on 闲鱼圈子.
const MYCARD=["邀好友赚钱","邀请好友赚现金","闲鱼圈子","让兴趣找到组织","免费短剧","闲鱼给物社","公益宝贝","捐闲置做公益","送闲置","真免费"];
function pruneMyCards(node){
  if(Array.isArray(node)){
    const out=[];
    for(const item of node){
      const p=pruneMyCards(item);
      if(p!==undefined && !(has(p,MYCARD) && str(p).length<10000)) out.push(p);
    }
    return out;
  }
  if(node && typeof node==="object"){
    for(const k of Object.keys(node)){
      const p=pruneMyCards(node[k]);
      if(p && typeof p==="object" && has(p,MYCARD) && str(p).length<10000) delete node[k];
      else node[k]=p;
    }
    return node;
  }
  return node;
}
// My-page sections whitelist (2027-01-01: blank carousel card survived the
// text/blank prune -- oversized section -- and the bottom grid rotated to
// 免费短剧/闲鱼给物社/公益宝贝 after 邀好友/闲鱼圈子 were pruned, so phrase
// lists will always lag). Real shape (upstream kelee module, same
// endpoint): data.container.sections[], each template.name like
// my_fy<digits>_(header|user_info|trade|appraise|tools|...). Keep only
// header/user_info/trade -- everything below 我的交易 (blank banner,
// operation grid, appraise/tools) goes wholesale. A section carrying the
// core stats/trade phrases is kept even if its template is renamed; if
// nothing matches at all, leave sections untouched (defensive).
const MYKEEP_TPL=/^my_fy[0-9]+_(header|user_info|trade)$/;
const MYCORE=["我的收藏","历史浏览","我的交易","我发布的","鱼力值"];
function pruneMySections(node,depth){
  if(!node||typeof node!=="object"||(depth||0)>6) return;
  if(Array.isArray(node)){ for(const item of node) pruneMySections(item,(depth||0)+1); return; }
  for(const k of Object.keys(node)){
    const v=node[k];
    if(k==="sections"&&Array.isArray(v)&&v.some(s=>s&&s.template&&typeof s.template.name==="string"&&/^my_fy[0-9]+_/.test(s.template.name))){
      const kept=v.filter(s=>{
        const tn=s&&s.template&&s.template.name;
        if(typeof tn==="string"&&MYKEEP_TPL.test(tn)) return true;
        return has(s,MYCORE);
      });
      if(kept.length) node[k]=kept;
    }else pruneMySections(v,(depth||0)+1);
  }
}
// My-page blank card (2027-01-01 screenshot: large empty white card with
// pagination dots between 我的交易 and 邀好友/闲鱼圈子). It is the banner/
// operation carousel shell left after its marketing material is cleaned,
// or an image-only banner whose material never renders. On my.adapter
// every useful entry carries visible text （收藏/交易/我发布的/设置...), so
// a card-sized node with no visible text at all -- or a banner/marketing/
// carousel template regardless of text -- is safe to drop. Header (avatar
// + nickname text) and icon entries (icon + title text) are kept.
const BANNERTPL=/banner|marketing|operation|yunying|promo|carousel|swiper|activity|advert/i;
const TEXTSKIP=/^(template|name|sectionType|cardType|bizCode|clickParam|args|id|type|key|render|style|version|url|link|href|picUrl|imageUrl|imgUrl|icon|iconUrl|bgColor|backgroundColor|color|height|width|ratio|scheme|target|jumpUrl|actionUrl)$/i;
function visibleText(node,depth){
  if((depth||0)>6||node===null||node===undefined) return "";
  if(typeof node==="string"){
    const t=node.trim();
    if(/^https?:\/\//i.test(t)||/^#?[0-9a-f]{3,8}$/i.test(t)||/^[0-9._%/-]+$/.test(t)) return "";
    return t.length>=2?t:"";
  }
  if(Array.isArray(node)) return node.map(v=>visibleText(v,(depth||0)+1)).join("");
  if(typeof node==="object"){
    let out="";
    for(const k of Object.keys(node)){
      if(TEXTSKIP.test(k)) continue;
      out+=visibleText(node[k],(depth||0)+1);
      if(out.length>=2) return out;
    }
    return out;
  }
  return "";
}
function isBlankMyCard(node){
  if(!node||typeof node!=="object"||Array.isArray(node)) return false;
  if(str(node).length>=30000) return false;
  const tpl=(node.template&&node.template.name)||node.sectionType||node.cardType||node.bizCode||node.render||"";
  if(typeof tpl==="string"&&BANNERTPL.test(tpl)) return true;
  const cardLike=("template" in node||"cardType" in node||"sectionType" in node||"bizCode" in node||"render" in node||
    "sections" in node||"components" in node||"cards" in node||"items" in node||"data" in node);
  return cardLike && !visibleText(node,0);
}
function pruneBlankMyCards(node){
  if(Array.isArray(node)){
    const out=[];
    for(const item of node){
      const p=pruneBlankMyCards(item);
      if(p!==undefined && !isBlankMyCard(p)) out.push(p);
    }
    return out;
  }
  if(node && typeof node==="object"){
    for(const k of Object.keys(node)){
      const p=pruneBlankMyCards(node[k]);
      if(isBlankMyCard(p)) delete node[k];
      else node[k]=p;
    }
    return node;
  }
  return node;
}
function applyRewrites(obj,url){
  const d=obj&&obj.data; if(!d||typeof d!=="object") return;
  const cardType=sec=>sec&&sec.data&&sec.data.clickParam&&sec.data.clickParam.args&&sec.data.clickParam.args.cardType;
  if(url.includes("idlehome.widget.refresh.get")&&Array.isArray(d.homeTopList))
    d.homeTopList=d.homeTopList.filter(x=>x&&x.sectionType==="kingkongDo");
  if(url.includes("idle.user.strategy.list")) delete obj.data;
  if(url.includes("idlehome.home.newitem.page")&&Array.isArray(d.sections))
    d.sections=d.sections.filter(sec=>!["banner","mamaAD"].includes(cardType(sec)));
  if(url.includes("idle.local.flow.plat.section")&&d.data&&Array.isArray(d.data.components))
    d.data.components=d.data.components.filter(c=>c&&c.data&&c.data.template&&typeof c.data.template.name==="string"&&c.data.template.name.includes("fish_city_kingkong"));
  if(url.includes("idle.local.home.top")&&d.data&&Array.isArray(d.data.components))
    d.data.components=d.data.components.filter(c=>c&&c.key==="fish_home_second_stage_top_cardV3");
  if(url.includes("idle.user.page.my.adapter")){ delete d.ability; pruneMySections(obj.data,0); pruneMyCards(obj.data); pruneBlankMyCards(obj.data); }
  if(url.includes("idlemtopsearch.search/")||url.includes("idlemtopsearch.search.")){
    if(Array.isArray(d.resultList)){
      if(url.includes("search.discover")) d.resultList=d.resultList.filter(x=>!x||x.type!=="MarketHotSpot");
      else d.resultList=d.resultList.filter(x=>{
        const bt=x&&x.data&&x.data.item&&x.data.item.main&&x.data.item.main.exContent&&x.data.item.main.exContent.dislikeFeedback&&x.data.item.main.exContent.dislikeFeedback.clickParam&&x.data.item.main.exContent.dislikeFeedback.clickParam.args&&x.data.item.main.exContent.dislikeFeedback.clickParam.args.bizType;
        return bt!=="ad";
      });
    }
    delete d.resultPrefixBar;
  }
  if(url.includes("idlemtopsearch.item.search.activate")&&Array.isArray(d.cardList))
    for(const c of d.cardList) if(c&&c.cardData) delete c.cardData.hotwords;
  if(url.includes("idlehome.home.circle.list")){
    if(Array.isArray(d.circleList)) for(const c of d.circleList) if(c&&c.showInfo){ delete c.showInfo.titleImage; delete c.showInfo.atmosphereImageUrl; }
    if(d.next&&Array.isArray(d.next.headList)){
      d.next.headList=d.next.headList.filter(x=>x&&["main","market","IDLE_CIRCLE"].includes(x.bizCode));
      for(const x of d.next.headList) if(x.showInfo) delete x.showInfo.rightTagImage;
    }
  }
  if(url.includes("idlehome.magic.home.page.list")) delete d.topList;
  if(url.includes("idle.trade.full.info")&&Array.isArray(d.components))
    d.components=d.components.filter(c=>c&&["orderStatusVO","addressInfoVO","orderInfoVO"].includes(c.render));
}
let body=$response.body;
try{
  const url=($request&&$request.url)||"";
  // Script regex now covers every mtop API on goofish/taobao gateways
  // (search/list/preload/detail may carry the live marker before the
  // detail page opens, log 2026-12-31 00:48-00:49). Ad/marketing clean()
  // stays scoped to idle APIs + goofish host so Taobao app responses are
  // never card-cleaned; non-idle responses without any live marker are
  // passed through byte-identical.
  const isIdle=/idle/i.test(url)||/goofish\.com/i.test(url);
  if(isIdle||/live|imageInfos|extraInfo/i.test(body)){
  const obj=JSON.parse(body);
  if(url.includes("idlehome.home.nextfresh") && obj.data){
    delete obj.data.widgetReturnDO;
    delete obj.data.bannerReturnDO;
    if(Array.isArray(obj.data.sections)){
      const EXCL=["fish_home_yunying_card_d3","idlefish_seafood_market","fish_home_chat_room"];
      // blacklist only (no cardTypeValue/bizType=homepage whitelist: that deleted 猜你喜欢)
      obj.data.sections=obj.data.sections.filter(sec=>{
        if(!sec || isGuess(sec)) return true;
        if(sec.data && sec.data.bizType==="AD") return false;
        if(sec.template && EXCL.includes(sec.template.name)) return false;
        const ctv=sec.data && sec.data.cardTypeValue;
        if(typeof ctv==="string" && /^(ad|ads|mamaAD|banner|marketing|promotion)$/i.test(ctv.trim())) return false;
        return true;
      });
    }
  }
  // Strip live first and isolate clean(): a clean() error/timeout on a
  // large search/list payload must not discard the live stripping.
  if(noLiveEnabled()){ try{ stripLive(obj); }catch(e){} }
  if(isIdle){ try{ applyRewrites(obj,url); }catch(e){} try{ clean(obj); }catch(e){} }
  body=JSON.stringify(obj);
  }
  // Raw-text marker strip last: covers nested/encoded strings stripLive
  // cannot see; detection above already ran on the marked body.
  if(noLiveEnabled()&&/livephoto/i.test(body))
    body=body.replace(/(?:~|%7e)livephoto(?:~|%7e)/gi,"");
}catch(e){
  // JSON.parse failed: still strip markers from the raw body instead of
  // passing it through marked (online-new items still playing, 2026-12-31).
  try{ if(noLiveEnabled()) body=body.replace(/(?:~|%7e)livephoto(?:~|%7e)/gi,""); }catch(e2){}
}
$done({body});
