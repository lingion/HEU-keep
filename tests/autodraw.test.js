// 启动自动绘制: 本地生成器不得依赖已废弃的远程接口;
// 恢复默认背景/头像后, 旧上传缓存不得继续污染随机轨迹与保存配置
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadScripts } = require('./helpers/load-scripts');

function makeEl(extra = {}) {
    return {
        value: '', checked: false, style: {}, src: '',
        options: [], selectedIndex: 0,
        dispatchEvent() {}, addEventListener() {},
        ...extra,
    };
}

function makeOnloadEnv() {
    const els = {};
    const fetchCalls = [];
    const drawMineCalls = [];
    const ctx = loadScripts(['js/init.js', 'js/onload.js'], {
        document: {
            getElementById: (id) => (els[id] ||= makeEl()),
            addEventListener() {},
            dispatchEvent() {},
        },
        Event: class Event { constructor(type) { this.type = type; } },
        fetch: (url) => { fetchCalls.push(url); return Promise.reject(new Error('offline')); },
        Image: class Image { constructor() { this.onload = null; } },
    });
    // 桩掉与本页无关的初始化函数
    ctx.initInputData = () => {};
    ctx.init_portrait = () => {};
    ctx.default_bgImgSelect_onChange = () => {};
    ctx.inpt_colorchange_checkbox_onchange = () => {};
    ctx.dbReady = () => {};
    ctx.render = () => {};
    ctx.setbgImg = () => Promise.resolve();
    ctx.drawMine = (...a) => { drawMineCalls.push(a); };
    return { ctx, els, fetchCalls, drawMineCalls };
}

test('auto_change=true 且远程接口不可达时, 启动仍应本地生成轨迹', async () => {
    const { ctx, drawMineCalls, fetchCalls } = makeOnloadEnv();
    await ctx.window.onload();
    await new Promise((r) => setImmediate(r));
    assert.equal(drawMineCalls.length, 1, '本地生成器不应被废弃远程接口的失败阻塞');
    assert.ok(!fetchCalls.some((u) => String(u).includes('tool.joytion.cn')),
        '不应再请求已废弃的 tool.joytion.cn 轨迹接口');
});

test('自动绘制尊重 auto_change 开关(DB 恢复为 false 时不得自动绘制)', async () => {
    const { ctx, drawMineCalls } = makeOnloadEnv();
    // 模拟 indexedDB 恢复链路: dbReady 事件回调把 auto_change 置为 false
    // (onload 第 3 步会同步调用 dbReady, 早于天气 fetch 的 await)
    ctx.dbReady = () => { ctx.auto_change = false; };
    await ctx.window.onload();
    await new Promise((r) => setImmediate(r));
    assert.equal(drawMineCalls.length, 0, 'auto_change=false 时不得自动绘制');
});

test('init_bgimg: 恢复默认背景后必须清除旧上传缓存 tmp_bgimg_osrc', async () => {
    const els = { 'bg-img': makeEl() };
    const ctx = loadScripts(['js/init.js', 'js/dataURLtoBlob.js', 'js/img_both_inpt_set.js'], {
        document: { getElementById: (id) => (els[id] ||= makeEl()) },
        atob, Blob,
        URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
        Image: class Image {},
    });
    ctx.setbgImg = () => Promise.resolve();
    // let 声明的全局在 vm 中位于全局词法环境, 须经 runInContext 赋值才可见
    const vm = require('node:vm');
    vm.runInContext("tmp_bgimg_osrc = 'data:image/png;base64,OLD';", ctx);
    ctx.default_bgSRC = ['images/bg1_empty2.png', 'images/bg1_empty2.png'];
    ctx.init_bgimg();
    assert.equal(ctx.use_default_bg, true);
    assert.ok(!ctx.tmp_bgimg_osrc, '恢复默认后旧上传缓存必须清空, 否则随机轨迹仍画在旧上传图上');
});

test('init_portrait: 恢复默认头像后必须清除旧上传缓存 tmp_portrait_src', async () => {
    const els = {};
    const ctx = loadScripts(['js/init.js', 'js/dataURLtoBlob.js', 'js/img_both_inpt_set.js'], {
        document: { getElementById: (id) => (els[id] ||= makeEl()) },
        atob, Blob,
        URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
        Image: class Image {},
    });
    const vm = require('node:vm');
    vm.runInContext("tmp_portrait_src = 'data:image/png;base64,OLD';", ctx);
    ctx.init_portrait();
    assert.ok(!ctx.tmp_portrait_src, '恢复默认后旧头像缓存必须清空, 否则保存配置会存回旧头像');
});