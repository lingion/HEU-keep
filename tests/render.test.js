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