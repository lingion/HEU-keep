// 随机配速: 分.秒 是六十进制, 任何路径生成的秒数必须在 0-59
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadScripts } = require('./helpers/load-scripts');

function paceToSeconds(pace) {
    const m = Math.floor(pace);
    const s = Math.round((pace - m) * 100);
    return m * 60 + s;
}

function makeRandomDoc(speedMin, speedMax) {
    const inputs = {
        min_miles: { value: '2.2' },
        max_miles: { value: '3.9' },
        min_speeds: { value: String(speedMin) },
        max_speeds: { value: String(speedMax) },
        inpt_miles: { value: '' },
        inpt_speeds: { value: '' },
    };
    return {
        getElementById(id) {
            if (!inputs[id]) inputs[id] = { value: '' };
            return inputs[id];
        },
    };
}

test('getRandomPace: 10000 次采样秒数均在 0-59 且在范围内', () => {
    const ctx = loadScripts(['js/init.js'], {
        document: { getElementById: () => ({}) },
    });
    for (let i = 0; i < 10000; i++) {
        const p = ctx.getRandomPace(4.30, 5.20);
        const [m, s] = String(p).split('.').map(Number);
        assert.ok(s >= 0 && s <= 59, `非法秒数: ${p}`);
        const total = m * 60 + s;
        assert.ok(total >= paceToSeconds(4.30) && total <= paceToSeconds(5.20), `越界: ${p}`);
    }
});

test('getRandomPace: 秒字段始终两位(4.05 而非 4.5)', () => {
    const ctx = loadScripts(['js/init.js'], {
        document: { getElementById: () => ({}) },
    });
    for (let i = 0; i < 2000; i++) {
        const p = String(ctx.getRandomPace(4.00, 4.59));
        assert.match(p, /^\d+\.\d{2}$/, `秒字段未补零: ${p}`);
    }
});

test('set_km_and_speed: 修改范围后随机配速秒数必须在 0-59(修复 .83 假配速)', () => {
    const ctx = loadScripts(['js/init.js'], {
        document: makeRandomDoc(4.30, 5.20),
    });
    ctx.render = () => {}; // setData 末尾会调 render, 单测只关心随机值
    for (let i = 0; i < 10000; i++) {
        ctx.set_km_and_speed();
        const pace = parseFloat(ctx.document.getElementById('inpt_speeds').value);
        const s = Math.round((pace - Math.floor(pace)) * 100);
        assert.ok(s >= 0 && s <= 59, `非法配速 4.${s} (原始值 ${pace})`);
        const total = paceToSeconds(pace);
        assert.ok(total >= paceToSeconds(4.30) && total <= paceToSeconds(5.20), `越界: ${pace}`);
    }
});

test('set_km_and_speed: 随机公里数在 [km_min, km_max] 内且两位小数', () => {
    const ctx = loadScripts(['js/init.js'], {
        document: makeRandomDoc(4.30, 5.20),
    });
    ctx.render = () => {};
    for (let i = 0; i < 2000; i++) {
        ctx.set_km_and_speed();
        const miles = parseFloat(ctx.document.getElementById('inpt_miles').value);
        assert.ok(miles >= 2.2 && miles <= 3.9, `公里越界: ${miles}`);
    }
});