// 轨迹绘制: 必须尊重用户的变色开关与概率设置; 本地生成器输出契约
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadScripts } = require('./helpers/load-scripts');

function makeFakeCtx() {
    const stats = { gradients: 0, strokes: 0, arcs: 0 };
    return {
        stats,
        beginPath() {}, moveTo() {}, lineTo() {}, stroke() { stats.strokes++; },
        arc() { stats.arcs++; }, fill() {}, save() {}, restore() {},
        createLinearGradient() { stats.gradients++; return { addColorStop() {} }; },
        set lineJoin(v) {}, set lineCap(v) {}, set lineWidth(v) {},
        set strokeStyle(v) {}, set fillStyle(v) {},
        set shadowBlur(v) {}, set shadowColor(v) {},
    };
}

function makeDrawEnv(globalsSrc) {
    const ctx = loadScripts(['js/drawMine.js'], {
        document: { getElementById: () => null, createElement: () => ({}) },
        Image: class Image {},
        alert: () => {},
    });
    if (globalsSrc) vm.runInContext(globalsSrc, ctx);
    return ctx;
}

test('generateLocalTrackData: 首点 down、末点 up、坐标全部有限', () => {
    const ctx = makeDrawEnv();
    for (let i = 0; i < 50; i++) {
        const data = ctx.generateLocalTrackData();
        assert.ok(data.length > 100, '多圈轨迹点数应充足');
        assert.equal(data[0].action, 'down');
        assert.equal(data[data.length - 1].action, 'up');
        for (const p of data) {
            assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), '坐标必须有限');
        }
    }
});

test('变色开关 bs=false 时不得出现任何渐变(用户关闭变色必须生效)', async () => {
    const ctx = makeDrawEnv('var bs = false; var bs_prob = 0.08; var bs_range_min = 30; var bs_range_max = 40;');
    const fake = makeFakeCtx();
    const data = ctx.generateLocalTrackData();
    await ctx.drawDataHighFidelity(fake, 360, 719, data);
    assert.equal(fake.stats.gradients, 0, 'bs=false 仍出现渐变 = 用户开关被忽略');
    assert.ok(fake.stats.strokes > 0);
    assert.equal(fake.stats.arcs, 4, '起终点各两个圆');
});

test('变色概率 bs_prob=0 时不得出现渐变(用户设置概率必须生效)', async () => {
    const ctx = makeDrawEnv('var bs = true; var bs_prob = 0; var bs_range_min = 30; var bs_range_max = 40;');
    const fake = makeFakeCtx();
    await ctx.drawDataHighFidelity(fake, 360, 719, ctx.generateLocalTrackData());
    assert.equal(fake.stats.gradients, 0, 'bs_prob=0 仍出现渐变 = 硬编码概率覆盖了用户设置');
});

test('变色概率 bs_prob=1 时必须出现渐变', async () => {
    const ctx = makeDrawEnv('var bs = true; var bs_prob = 1; var bs_range_min = 30; var bs_range_max = 40;');
    const fake = makeFakeCtx();
    await ctx.drawDataHighFidelity(fake, 360, 719, ctx.generateLocalTrackData());
    assert.ok(fake.stats.gradients > 0);
});

test('无全局设置时(独立调用)保持默认渐变行为不崩溃', async () => {
    const ctx = makeDrawEnv();
    const fake = makeFakeCtx();
    await ctx.drawDataHighFidelity(fake, 360, 719, ctx.generateLocalTrackData());
    assert.ok(fake.stats.strokes > 0);
});