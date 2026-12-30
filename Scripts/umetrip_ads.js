/**
 * 航旅纵横 去广告（http-request）
 *
 * 原理：航旅纵横的广告位请求都带请求头 rpid（广告位 ID），
 * 命中下列广告位时直接返回 404 空响应，其余请求原样放行。
 *
 * 1000019  开屏广告          sns.umetrip.com
 * 1000002  首页横幅/券/广播   umehome.umetrip.com
 * 1370126  行程页「开会员」悬浮条 activity.umetrip.com
 * 1100001  「我」页营销卡片     umerp.umetrip.com
 * 1420002/1370286/1430064  首页顶部广告位（黑框占位，杏九脚本空响应名单）
 *
 * 维护：@tomopte
 * 仓库：https://github.com/tomopte/Loon
 */

const AD_RPID = ["1000019", "1000002", "1370126", "1100001", "1420002", "1370286", "1430064"];

const headers = $request.headers || {};
const rpid = String(headers.rpid || headers.Rpid || "");

const hit = AD_RPID.some((id) => rpid === id || rpid.indexOf(id) !== -1);

hit
  ? $done({ response: { status: 404, headers: {}, body: "" } })
  : $done({});
