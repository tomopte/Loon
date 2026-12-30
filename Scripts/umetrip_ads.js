/**
 * 航旅纵横 去广告（http-response，protobuf 剥离）
 *
 * 原理：native 接口返回 protobuf。1000002（首页）/1100001（我的页）是整页
 * 数据请求，不能在请求层拦截（会打断整页加载），只能在响应里剥掉广告区块：
 *  - section 的 field37 == "ADVERT" 的区块（首页顶部黑框占位即此类）
 *  - 目标 groupId / 营销文案区块
 *  - 我的页会员卡片模块（groupId 111402/111403/111404）
 * 开屏/顶部广告位 rpid（1000019/1420002/1370286/1430064）把 payload 置空，
 * 保留外层结构，App 认为无广告不渲染占位。
 * 解析失败一律原样放行，绝不打断正常数据。
 *
 * 维护：@tomopte
 * 仓库：https://github.com/tomopte/Loon
 */

const EMPTY_RPID = ["1000019", "1370126", "1420002", "1370286", "1430064"];
const TARGET_GROUPS = [111353, 111435, 111357, 111442, 10673];
// 首页白名单（杏九原脚本）：签名组出现>=2 判定首页，只保留这些组，
// 黑框占位/领券横幅等未知组一律删（黑名单漏删的根因）
const HOME_KEEP_GROUPS = [10277, 10691, 111358, 111411, 111352, 111406, 111407, 111365, 111448];
const HOME_SIGNATURE = [10277, 10691, 111358, 111352, 111411, 111406, 111407];
const MY_PAGE_GROUPS = [111402, 111403, 111404];
const TARGET_NAMES = /无行程机票直销卡片|发现目的地|本地服务标题|新人券包|优惠券待领取|最高优惠/;

const req = $request || {};
const res = $response || {};
const headers = req.headers || {};
const urlRpid = /[?&]rpid=([^&]+)/i.exec(String(req.url || ""));
const rpid =
  String(headers.rpid || headers.Rpid || "").trim() ||
  (urlRpid ? decodeURIComponent(urlRpid[1]) : "");

const body = res.body;
if (!(body instanceof Uint8Array) || body.length === 0 || body.length > 300000) {
  $done({});
} else {
  const decoder = new TextDecoder("utf-8");

  function readVarint(bytes, pos) {
    let value = 0;
    let shift = 0;
    while (pos < bytes.length && shift < 53) {
      const byte = bytes[pos++];
      value += (byte & 0x7f) * Math.pow(2, shift);
      if ((byte & 0x80) === 0) return [value, pos];
      shift += 7;
    }
    throw new Error("bad varint");
  }
  function writeVarint(value) {
    const out = [];
    while (value > 127) {
      out.push((value & 0x7f) | 0x80);
      value = Math.floor(value / 128);
    }
    out.push(value);
    return out;
  }
  function parseFields(bytes) {
    const fields = [];
    let pos = 0;
    while (pos < bytes.length) {
      const start = pos;
      let tag;
      [tag, pos] = readVarint(bytes, pos);
      const fieldNo = Math.floor(tag / 8);
      const wireType = tag & 7;
      if (fieldNo <= 0) throw new Error("bad field");
      let value, payloadStart, payloadEnd;
      if (wireType === 0) {
        [value, pos] = readVarint(bytes, pos);
      } else if (wireType === 1) {
        pos += 8;
      } else if (wireType === 2) {
        let length;
        [length, pos] = readVarint(bytes, pos);
        payloadStart = pos;
        pos += length;
        payloadEnd = pos;
      } else if (wireType === 5) {
        pos += 4;
      } else {
        throw new Error("bad wire " + wireType);
      }
      if (pos > bytes.length) throw new Error("truncated");
      fields.push({ fieldNo, wireType, value, start, end: pos, payloadStart, payloadEnd });
    }
    return fields;
  }
  function concat(parts) {
    let total = 0;
    for (const p of parts) total += p.length;
    const out = new Uint8Array(total);
    let offset = 0;
    for (const p of parts) {
      out.set(p, offset);
      offset += p.length;
    }
    return out;
  }
  function wrap(fieldNo, payload) {
    return concat([
      new Uint8Array(writeVarint(fieldNo * 8 + 2)),
      new Uint8Array(writeVarint(payload.length)),
      payload,
    ]);
  }
  const payloadOf = (bytes, f) => bytes.subarray(f.payloadStart, f.payloadEnd);

  function emptyPayload(bytes) {
    const page = concat([
      wrap(1, new Uint8Array(0)),
      new Uint8Array([0x10, 0x00]),
      new Uint8Array([0x20, 0x00]),
    ]);
    const kept = [];
    for (const f of parseFields(bytes)) {
      kept.push(f.fieldNo === 7 && f.wireType === 2 ? wrap(7, page) : bytes.subarray(f.start, f.end));
    }
    return concat(kept);
  }

  function sectionInfo(bytes) {
    let fields;
    try {
      fields = parseFields(bytes);
    } catch (e) {
      return null;
    }
    let groupId = -1;
    let hasCard = false;
    let advert = false;
    for (const f of fields) {
      if (f.fieldNo === 2 && f.wireType === 0) groupId = f.value;
      if ((f.fieldNo === 8 || f.fieldNo === 32) && f.wireType === 2) hasCard = true;
      if (f.fieldNo === 37 && f.wireType === 2 && decoder.decode(payloadOf(bytes, f)).trim() === "ADVERT") {
        advert = true;
      }
    }
    return hasCard ? { groupId, advert } : null;
  }
  function sectionIsAd(bytes) {
    const info = sectionInfo(bytes);
    if (!info) return false;
    return info.advert || TARGET_GROUPS.indexOf(info.groupId) >= 0 || TARGET_NAMES.test(decoder.decode(bytes));
  }

  // 首页：field1 -> field2 列表 -> field5 section，删广告 section
  function cleanSectionList(bytes, stats) {
    const items = [];
    let signature = 0;
    for (const f of parseFields(bytes)) {
      const isSection = f.fieldNo === 5 && f.wireType === 2;
      const info = isSection ? sectionInfo(payloadOf(bytes, f)) : null;
      if (info && HOME_SIGNATURE.indexOf(info.groupId) >= 0) signature++;
      items.push({ f, info, isSection });
    }
    const isHome = signature >= 2;
    const kept = [];
    for (const item of items) {
      if (item.isSection && item.info) {
        const remove = isHome
          ? HOME_KEEP_GROUPS.indexOf(item.info.groupId) < 0 || item.info.advert
          : sectionIsAd(payloadOf(bytes, item.f));
        if (remove) {
          stats.removed++;
          continue;
        }
      }
      kept.push(bytes.subarray(item.f.start, item.f.end));
    }
    return concat(kept);
  }
  function cleanNested(bytes, outerField, innerField, listFn, stats) {
    const kept = [];
    for (const f of parseFields(bytes)) {
      if (f.fieldNo === outerField && f.wireType === 2) {
        const inner = payloadOf(bytes, f);
        const innerKept = [];
        for (const g of parseFields(inner)) {
          if (g.fieldNo === innerField && g.wireType === 2) {
            innerKept.push(wrap(innerField, listFn(payloadOf(inner, g), stats)));
          } else {
            innerKept.push(inner.subarray(g.start, g.end));
          }
        }
        kept.push(wrap(outerField, concat(innerKept)));
      } else {
        kept.push(bytes.subarray(f.start, f.end));
      }
    }
    return concat(kept);
  }

  // 我的页：field1 -> field11 列表 -> field5 record，删会员卡片模块
  // 空白卡片行：广告素材被拦后模块只剩占位（advert/polite 图片、优惠券/福利入口），
  // 整条 record 删掉才不留空卡；核心模块（钱包/订单/证件）一律保留
  function moduleIsAd(record) {
    const text = decoder.decode(record);
    if (/我的钱包|我的余额|全部订单|我的证件|待支付/.test(text)) return false;
    for (const gid of MY_PAGE_GROUPS) {
      if (text.indexOf('"groupId":' + gid) >= 0 || text.indexOf('"groupId": ' + gid) >= 0) return true;
    }
    return (
      text.indexOf("会员卡片") >= 0 ||
      (text.indexOf("我的页") >= 0 && text.indexOf("腰部") >= 0) ||
      /advert|polite|operation\/activity|优惠券|领券|福利|积分商城|活动专区|轮播|腰部|会员权益|权益中心/i.test(text)
    );
  }
  function cleanMyPageList(bytes, stats) {
    const kept = [];
    for (const f of parseFields(bytes)) {
      if (f.fieldNo === 5 && f.wireType === 2 && moduleIsAd(payloadOf(bytes, f))) {
        stats.removed++;
        continue;
      }
      kept.push(bytes.subarray(f.start, f.end));
    }
    return concat(kept);
  }

  // 兜底深层清理：任意层级里整块是广告 section 的删掉
  function deepClean(bytes, depth) {
    const kept = [];
    let removed = 0;
    for (const f of parseFields(bytes)) {
      if (f.wireType !== 2) {
        kept.push(bytes.subarray(f.start, f.end));
        continue;
      }
      const payload = payloadOf(bytes, f);
      if (payload.length > 80 && (sectionIsAd(payload) || moduleIsAd(payload))) {
        removed++;
        continue;
      }
      let sub = 0;
      let newPayload = payload;
      if (depth > 0 && payload.length > 80) {
        const head = payload[0];
        if (head !== 0x7b && head !== 0x5b && head !== 0x68 && head !== 0x20) {
          try {
            const result = deepClean(payload, depth - 1);
            if (result[1] > 0) {
              newPayload = result[0];
              sub = result[1];
            }
          } catch (e) {
            sub = 0;
          }
        }
      }
      if (sub > 0) {
        kept.push(wrap(f.fieldNo, newPayload));
        removed += sub;
      } else {
        kept.push(bytes.subarray(f.start, f.end));
      }
    }
    return [concat(kept), removed];
  }

  try {
    if (EMPTY_RPID.indexOf(rpid) >= 0) {
      $done({ body: emptyPayload(body) });
    } else {
      const text = decoder.decode(body);
      // 只剥首页/我的页整页数据。其他小 rpid（余额/钱包等模块数据）一律放行：
      // 之前按优惠券文案匹配会误剥模块 section，留下空卡且余额 ¥-- 不加载
      const relevant =
        rpid === "1000002" ||
        rpid === "1100001" ||
        (rpid === "" && text.indexOf("ADVERT") >= 0);
      if (!relevant) {
        $done({});
      } else {
        const stats = { removed: 0 };
        const kept = [];
        let changed = false;
        for (const f of parseFields(body)) {
          if (f.fieldNo === 7 && f.wireType === 2) {
            const payload = payloadOf(body, f);
            let newPayload =
              rpid === "1100001"
                ? cleanNested(payload, 1, 11, cleanMyPageList, stats)
                : cleanNested(payload, 1, 2, cleanSectionList, stats);
            if (rpid === "1100001" || stats.removed === 0) {
              const result = deepClean(newPayload, 4);
              if (result[1] > 0) {
                newPayload = result[0];
                stats.removed += result[1];
              }
            }
            if (stats.removed > 0) {
              kept.push(wrap(7, newPayload));
              changed = true;
            } else {
              kept.push(body.subarray(f.start, f.end));
            }
          } else {
            kept.push(body.subarray(f.start, f.end));
          }
        }
        $done(changed ? { body: concat(kept) } : {});
      }
    }
  } catch (e) {
    $done({});
  }
}
