// IT之家 m 站广告清理注入脚本（Loon http-response）。
// m.ithome.com 首页/文章页的广告是服务端直出在 HTML 里的（带「广告」角标的资讯项、
// 悬浮打开 APP 按钮），napi 接口那支脚本（fmz200 ithome.js，只清接口返回的信息流）
// 够不着，所以把 Mark 的页面清理脚本注入到页面里执行，注入后脚本自身用
// MutationObserver 跟踪动态加载的内容。
// 相比 Mark 原版只多了一处：单独清理悬浮的「打开APP」按钮（.fixed-btn 里的小按钮，
// 宽度不到 200px，原版 cleanAppBanner 的宽度判断扫不到它；只删打开 APP 那个链接，
// 回到顶部按钮留着）。
const IT_AD_CLEANER = `(function () {
    'use strict';

    const KEYWORDS = [
        '好物推荐',
        '好物',
        '推广商品',
        '商品推广',
        '广告'
    ];

    const APP_KEYWORDS = [
        '立即打开',
        '打开APP',
        '打开 App',
        '打开app',
        '下载APP',
        '下载 App',
        '下载app',
        '使用APP',
        '使用 App'
    ];

    function isProtected(el) {
        return !!el.closest(
            'header, nav, main, article, ' +
            '[class*="logo"], [id*="logo"]'
        );
    }

    // =========================
    // 原版：清理好物广告
    // =========================
    function cleanGoods() {

        document.querySelectorAll('a').forEach(a => {

            if (isProtected(a)) return;

            const text = (a.innerText || '').trim();
            const href = a.href || '';

            if (
                KEYWORDS.some(k => text.includes(k)) ||
                /haowu|good|goods|product|item|shop|mall|taobao|jd\\.com|tmall/i.test(href)
            ) {

                let box = a;

                for (let i = 0; i < 5; i++) {

                    if (!box.parentElement) break;

                    const parent = box.parentElement;

                    if (isProtected(parent)) break;

                    const textLength =
                        (parent.innerText || '').trim().length;

                    const rect = parent.getBoundingClientRect();

                    if (
                        rect.width > 150 &&
                        rect.height > 40 &&
                        textLength < 500
                    ) {
                        box = parent;
                    } else {
                        break;
                    }
                }

                box.remove();
            }
        });
    }

    // =========================
    // 只处理「底部固定 App Banner」
    // =========================
    function cleanAppBanner() {

        // 只扫描真正可能是悬浮层的元素
        document.querySelectorAll(
            'body > *, body > div > *, body > section'
        ).forEach(el => {

            if (isProtected(el)) return;

            const style = getComputedStyle(el);

            // 必须是 fixed / sticky
            if (
                style.position !== 'fixed' &&
                style.position !== 'sticky'
            ) {
                return;
            }

            const rect = el.getBoundingClientRect();

            // 必须位于页面底部
            if (rect.bottom < window.innerHeight - 100) {
                return;
            }

            // 太大的一律不碰，避免误删页面主体
            if (
                rect.width < 200 ||
                rect.height < 35 ||
                rect.height > 180
            ) {
                return;
            }

            const text = (el.innerText || '').trim();

            if (!text) return;

            // 必须包含 App 推广文字
            if (
                APP_KEYWORDS.some(k => text.includes(k))
            ) {
                el.remove();
            }

        });
    }

    // =========================
    // 新增：悬浮的「打开APP」小按钮
    // .fixed-btn 里的 .open-app-a 宽度不到 200px，上面那个通用规则扫不到；
    // 只删打开 APP 的链接，回到顶部按钮留着
    // =========================
    function cleanFloatAppBtn() {
        document.querySelectorAll('.open-app-a, a[aria-label="打开APP"]').forEach(a => {
            a.remove();
        });
    }

    // =========================
    // 新增：顶部「最会买」入口
    // 头部 .brand-column 里的最会买链接（zuihuimai.com），只删这个链接，
    // 旁边的搜索和「我」按钮不动
    // =========================
    function cleanZuihuimai() {
        document.querySelectorAll('a[href*="zuihuimai.com"], .brand-column-lapin').forEach(a => {
            a.remove();
        });
    }

    // =========================
    // 新增：底部粉色「爱科技，爱这里」App 横条
    // 动态注入的，不在首屏 HTML 里；特征是「立即打开」按钮 + 贴在视口底部。
    // 上面那个通用规则可能因定位方式扫不到它，这里按文字 + 底部位置直接找
    // =========================
    function cleanBottomAppBar() {
        document.querySelectorAll('a, button').forEach(el => {
            const text = (el.innerText || '').trim();
            if (!text.includes('立即打开')) return;
            let box = el;
            for (let i = 0; i < 4; i++) {
                if (!box.parentElement) break;
                const parent = box.parentElement;
                const rect = parent.getBoundingClientRect();
                // 容器要够宽、高度像个横条、并且贴在视口底部
                if (
                    rect.width > 200 &&
                    rect.height > 30 &&
                    rect.height < 250 &&
                    rect.bottom >= window.innerHeight - 120
                ) {
                    box = parent;
                } else {
                    break;
                }
            }
            box.remove();
        });
    }

    function clean() {
        cleanGoods();
        cleanAppBanner();
        cleanFloatAppBtn();
        cleanZuihuimai();
        cleanBottomAppBar();
    }

    // 首次执行
    clean();

    // 动态加载
    let timer = null;

    new MutationObserver(() => {

        clearTimeout(timer);

        timer = setTimeout(clean, 150);

    }).observe(document.documentElement, {
        childList: true,
        subtree: true
    });

    // 延迟执行
    setTimeout(clean, 500);
    setTimeout(clean, 1500);
    setTimeout(clean, 3000);
    setTimeout(clean, 5000);

})();`;

let body = $response.body;
if (body) {
  // 去掉 apple-itunes-app meta：Safari 靠这个标签才显示顶部那个原生「Get」
  // App 横条，页面里的脚本删不掉它（它是浏览器 chrome），只能在响应里提前去掉
  body = body.replace(/<meta[^>]*apple-itunes-app[^>]*>/gi, '');
  if (body.indexOf('</body>') !== -1) {
    body = body.replace('</body>', '<script>\n' + IT_AD_CLEANER + '\n</script></body>');
  }
  $done({body: body});
} else {
  $done({});
}
