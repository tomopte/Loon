// Douyin feed ad filter for Loon
let body = $response.body;
try {
  let obj = JSON.parse(body);
  const isAd = (a) => a && (a.is_ads === true || a.is_ads === 1 || a.raw_ad_data || a.ad_info || (a.aweme_type === 107));
  if (Array.isArray(obj.aweme_list)) obj.aweme_list = obj.aweme_list.filter(a => !isAd(a));
  if (Array.isArray(obj.data)) obj.data = obj.data.filter(d => !isAd(d && d.aweme_info ? d.aweme_info : d));
  body = JSON.stringify(obj);
} catch (e) {}
$done({ body });
