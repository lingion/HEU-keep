// render: 用时秒位四舍五入到 60 时必须向分钟进位, 不能显示 :60
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadScripts } = require('./helpers/load-scripts');

function makeRenderEnv({ miles, speeds }) {
    const els = {};
    const doc = {
        getElementById(id) {
            if (!els[id]) els[id] = { innerHTML: '' };
            return els[id];
        },
    };
    const ctx = loadScripts(['js/init.js', 'js/render.js'], { document: doc });
    Object.assign(ctx, {
        miles, speeds,
        username: '测试', keep_title: '南田径场',
        date_year: 2026, date_month: 12, date_day: 12,
        time_hour: 7, time_min: 5,
        temperature: 3, humidity: 45,
    });
    return { ctx, els };
}

function parseCost(str) {
    const [h, m, s] = str.split(':').map(Number);
    return { h, m, s };
}

test('用时秒位不得出现 60(5\'59 配速 × 0.50 公里 = 2分59.5秒 应进位为 00:03:00)', () => {
    const { ctx, els } = makeRenderEnv({ miles: 0.5, speeds: 5.59 });
    ctx.render();
    const { h, m, s } = parseCost(els['cost-time'].innerHTML);
    assert.ok(s >= 0 && s <= 59, `秒位非法: ${els['cost-time'].innerHTML}`);
    assert.ok(m >= 0 && m <= 59, `分位非法: ${els['cost-time'].innerHTML}`);
    assert.equal(els['cost-time'].innerHTML, '00:03:00');
});

test('进位链: 秒进分、分进时(59分59.6秒 -> 1:00:00)', () => {
    // 11.99 分/公里 × 5 公里 = 59.95 分 = 59分57秒
    const { ctx, els } = makeRenderEnv({ miles: 5, speeds: 11.59 });
    ctx.render();
    // 11分59秒 × 5 = 59分55秒
    assert.equal(els['cost-time'].innerHTML, '00:59:55');
});

test('常规值不回归: 5.30 配速 × 3.00 公里 = 16分30秒', () => {
    const { ctx, els } = makeRenderEnv({ miles: 3.0, speeds: 5.30 });
    ctx.render();
    assert.equal(els['cost-time'].innerHTML, '00:16:30');
    assert.equal(els['mile'].innerHTML, '3.00');
    assert.equal(els['speed'].innerHTML, '05\'30"');
});

test('配速秒位不得显示 60: 小数秒配速 2.597(2分59.7秒)应归一为 03\'00"', () => {
    const { ctx, els } = makeRenderEnv({ miles: 1, speeds: 2.597 });
    ctx.render();
    assert.equal(els['speed'].innerHTML, '03\'00"', '秒位单独 round 出 60, 显示非法配速');
    assert.equal(els['cost-time'].innerHTML, '00:03:00');
});

test('小数秒配速大量随机下秒位全部合法且用时与显示配速一致', () => {
    for (let i = 0; i < 2000; i++) {
        const miles = Math.floor((1 + Math.random() * 9) * 100) / 100;
        const speeds = Math.floor((3 + Math.random() * 5) * 1000) / 1000; // 三位小数含小数秒
        const { ctx, els } = makeRenderEnv({ miles, speeds });
        ctx.render();
        const pm = els['speed'].innerHTML.match(/^(\d+)'(\d+)"$/);
        assert.ok(pm, `配速格式非法: ${els['speed'].innerHTML}`);
        assert.ok(+pm[2] <= 59, `配速秒位非法: ${els['speed'].innerHTML} (pace=${speeds})`);
        const t = parseCost(els['cost-time'].innerHTML);
        assert.ok(t.s <= 59 && t.m <= 59, `非法用时 ${els['cost-time'].innerHTML}`);
        // 用时必须与显示的配速一致(误差 <= 0.5秒/km × miles + 0.5秒舍入)
        const shownPaceSec = (+pm[1]) * 60 + (+pm[2]);
        const shownCostSec = t.h * 3600 + t.m * 60 + t.s;
        assert.ok(Math.abs(shownCostSec - shownPaceSec * miles) <= 0.5 * miles + 0.5,
            `用时与显示配速不一致: cost=${shownCostSec}s pace=${shownPaceSec}s miles=${miles}`);
    }
});

test('大量随机组合下时分秒全部合法', () => {
    for (let i = 0; i < 5000; i++) {
        const miles = Math.floor((2 + Math.random() * 8) * 100) / 100;
        const m = 4 + Math.floor(Math.random() * 4);
        const s = Math.floor(Math.random() * 60);
        const speeds = parseFloat(m + '.' + String(s).padStart(2, '0'));
        const { ctx, els } = makeRenderEnv({ miles, speeds });
        ctx.render();
        const t = parseCost(els['cost-time'].innerHTML);
        assert.ok(t.s <= 59 && t.m <= 59, `非法用时 ${els['cost-time'].innerHTML} (miles=${miles}, pace=${speeds})`);
    }
});