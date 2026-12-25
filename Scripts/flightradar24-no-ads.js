// Flightradar24: turn off adverts flag only
let body = $response.body;
try {
  let obj = JSON.parse(body);
  if (obj && obj.userData && obj.userData.features) {
    obj.userData.features['adverts'] = 'disabled';
  }
  body = JSON.stringify(obj);
} catch (e) {}
$done({ body });
