// Flightradar24: turn off adverts flag only
let body = $response.body;
try {
  let obj = JSON.parse(body);
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    if (o.features && typeof o.features === 'object') o.features['adverts'] = 'disabled';
    if ('adverts' in o) o['adverts'] = 'disabled';
    Object.values(o).forEach(walk);
  };
  walk(obj);
  body = JSON.stringify(obj);
} catch (e) {}
$done({ body });
