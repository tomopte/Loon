// Weidian popup cleanup (self-hosted for LokiAdsLite, clean-room)
// Removes 新品礼包 / gift-pack popup config from thor.weidian.com
// app-config / dialog responses by pattern, incl. new key variants.
// Splash: structured empty response (preserve envelope/types, zero duration)
(function () {
  var url = (typeof $request !== "undefined" && $request && $request.url) || "";
  if (!/ares\/home\.splash\//i.test(url)) return;
  function empty(v, key) {
    if (Array.isArray(v)) return [];
    if (v && typeof v === "object") {
      var o = {};
      Object.keys(v).forEach(function (k) { o[k] = empty(v[k], k); });
      return o;
    }
    if (typeof v === "number") return 0;
    if (typeof v === "boolean") return false;
    if (typeof v === "string") return "";
    return v;
  }
  var root = null;
  try { root = JSON.parse($response.body); } catch (e) {}
  if (!root || typeof root !== "object") {
    $done({ body: JSON.stringify({ status: { code: 0, message: "OK", description: "" }, result: { splashList: [], list: [], duration: 0, showDuration: 0 } }) });
    return;
  }
  if (Array.isArray(root)) { $done({ body: "[]" }); return; }
  var out = {};
  Object.keys(root).forEach(function (k) {
    if (/^(status|code|message|msg|timestamp|time|success|errorCode|errorMessage)$/i.test(k)) out[k] = root[k];
    else out[k] = empty(root[k], k);
  });
  // Ensure common containers exist even if server omitted them
  if (!("result" in out) && !("data" in out)) out.result = { splashList: [], list: [], duration: 0 };
  $done({ body: JSON.stringify(out) });
  // prevent gift-popup handler below from also running
})();

(function () {
  if (/ares\/home\.splash\//i.test((typeof $request!=="undefined"&&$request&&$request.url)||"")) return;
  if (typeof $response === "undefined" || !$response || !$response.body) {
    $done({});
    return;
  }
  var root;
  try {
    root = JSON.parse($response.body);
  } catch (e) {
    $done({});
    return;
  }

  var DROP_KEY = /(gift|newcomer|new_?user|popup|pop_?up|dialog|modal|float|red_?packet|coupon_?pack|benefit_?pack)/i;
  var DROP_TEXT = /(新品礼包|新人礼包|礼包.*领取|领取.*礼包)/;
  var changed = false;

  function walk(node, depth) {
    if (!node || typeof node !== "object" || depth > 8) return node;
    if (Array.isArray(node)) {
      var kept = node.filter(function (item) {
        if (item && typeof item === "object") {
          var s = "";
          try { s = JSON.stringify(item); } catch (e) {}
          if (DROP_TEXT.test(s) && s.length < 4000) { changed = true; return false; }
        }
        return true;
      });
      kept.forEach(function (item) { walk(item, depth + 1); });
      return kept;
    }
    Object.keys(node).forEach(function (k) {
      var v = node[k];
      if (DROP_KEY.test(k) && (v === null || typeof v !== "object" || JSON.stringify(v).length < 4000)) {
        // keep structural containers that also hold normal content
        if (!(v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 12)) {
          delete node[k];
          changed = true;
          return;
        }
      }
      if (typeof v === "string" && DROP_TEXT.test(v) && /^(title|name|text|content|desc)$/i.test(k)) {
        delete node[k];
        changed = true;
        return;
      }
      if (v && typeof v === "object") node[k] = walk(v, depth + 1);
    });
    return node;
  }

  root = walk(root, 0);
  if (changed) $done({ body: JSON.stringify(root) });
  else $done({});
})();
