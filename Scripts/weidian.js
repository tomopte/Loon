// Weidian popup cleanup (self-hosted for LokiAdsLite, clean-room)
// Removes 新品礼包 / gift-pack popup config from thor.weidian.com
// app-config / dialog responses by pattern, incl. new key variants.
(function () {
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
