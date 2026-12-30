// 12306 splash: return empty ad list so no splash/skip page
(function () {
  var body = '{"code":"00","message":"no ad","materialsList":[]}';
  try {
    var req = JSON.parse($request.body || '{}');
    if (req.placementNo === '0007') {
      body = '{"materialsList":[{"billMaterialsId":"255","filePath":"h","creativeType":1}],"advertParam":{"skipTime":1}}';
    } else if (req.placementNo === 'G0054') {
      body = '{"code":"00","materialsList":[{}]}';
    }
  } catch (e) {}
  $done({ response: { status: 200, headers: { 'Content-Type': 'application/json' }, body: body } });
})();
