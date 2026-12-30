// Quark / Quark Drive CMS popup cleanup (self-hosted for LokiAdsLite)
// Deletes album-backup privilege / guide popup config keys from open-cms
// responses (open-cms-api.quark.cn + open-cms-api.uc.cn), including new
// key variants not in the static delete list in the plugin.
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

  // Config keys that drive backup/album promotion sheets and popups.
  var DROP = /(backup|album)/i;
  var DROP2 = /(cloud|drive|pan).*(pop|modal|sheet|window|guide|benefit|privilege|banner|activity|free|vip)/i;
  var DROP3 = /(pop|modal|sheet|window|guide|benefit|privilege).*(backup|album|cloud|drive)/i;

  function clean(obj) {
    if (!obj || typeof obj !== "object") return false;
    var changed = false;
    Object.keys(obj).forEach(function (k) {
      if (DROP.test(k) || DROP2.test(k) || DROP3.test(k)) {
        delete obj[k];
        changed = true;
      }
    });
    return changed;
  }

  var changed = false;
  if (root && typeof root === "object") {
    changed = clean(root.result) || changed;
    changed = clean(root.data) || changed;
    // Some CMS payloads nest config under result.data / data.result
    if (root.result && typeof root.result === "object") {
      changed = clean(root.result.data) || changed;
    }
    if (root.data && typeof root.data === "object") {
      changed = clean(root.data.result) || changed;
    }
  }

  if (changed) {
    $done({ body: JSON.stringify(root) });
  } else {
    $done({});
  }
})();
