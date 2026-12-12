// IndexedDB 恢复链路: 数据库就绪早于监听注册时不得丢失恢复;
// 保存过 bs=false / auto_change=false 的用户, 重启后开关不得被复活
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadScripts } = require('./helpers/load-scripts');

function makeEl(extra = {}) {
    return {
        value: '', checked: false, style: {}, src: '', innerHTML: '',
        options: [], selectedIndex: 0,
        dispatchEvent() {}, addEventListener() {},
        ...extra,
    };
}

function makeEnv({ savedUserInfo, dbReadyBeforeOnload }) {
    const els = {};
    const docListeners = {};
    const doc = {
        getElementById: (id) => (els[id] ||= makeEl()),
        addEventListener(t, fn) { (docListeners[t] ||= []).push(fn); },
        dispatchEvent(ev) { (docListeners[ev.type] || []).forEach((fn) => fn(ev)); },
    };
    const ctx = loadScripts(['js/init.js', 'js/render.js', 'js/onload.js'], {
        document: doc,
        Event: class Event { constructor(type) { this.type = type; } },
        fetch: () => Promise.reject(new Error('offline')),
        Image: class Image {},
    });
    // 样式下拉的 value 是 JSON 数组字符串(onload 恢复时 eval 取背景)
    els['guiji_Select_1'] = makeEl({ value: '["a.png","b.png"]' });
    ctx.display_guijiSelect_id = 'guiji_Select_1'; // 真实初始化由 default_bgImgSelect_onChange 设置
    ctx.initInputData = () => {};
    ctx.init_portrait = () => {};
    ctx.default_bgImgSelect_onChange = () => {};
    ctx.inpt_colorchange_checkbox_onchange = () => {};
    ctx.setbgImg = () => Promise.resolve();
    ctx.drawMine = () => {};
    // 模拟 indexedDB.js: retrieveData 直接回调保存的数据
    ctx.retrieveData = (key, cb) => {
        if (key === 'user_info') cb(null, savedUserInfo);
        else cb(null, undefined);
    };
    if (dbReadyBeforeOnload) {
        // 真实时序: indexedDB open 成功可能在 onload 处理器注册监听之前发生
        ctx.dbReady = () => doc.dispatchEvent(new ctx.Event('dbReady'));
    } else {
        ctx.dbReady = () => doc.dispatchEvent(new ctx.Event('dbReady'));
    }
    return { ctx, els, docListeners };
}

const SAVED_FALSE = {
    username: '老用户', keep_title: '自定义标题',
    km_min: 3, km_max: 5, speed_min: 4.5, speed_max: 6,
    default_bgSRC: ['a.png', 'b.png'], display_guijiSelect_id: 'guiji_Select_1',
    bs: false, bs_prob: 0.2, bs_range_min: 15, bs_range_max: 25,
    savePic_width: 720, auto_change: false,
};

test('DB 恢复: 保存的 bs=false / auto_change=false 重启后不被复活', async () => {
    const { ctx, els } = makeEnv({ savedUserInfo: SAVED_FALSE });
    await ctx.window.onload();
    // 真实时序: indexedDB open 晚于 onload 完成, onsuccess 赋值 db 后派发 dbReady
    vm.runInContext('var db = { fake: true };', ctx);
    ctx.dbReady();
    await new Promise((r) => setImmediate(r));
    assert.equal(ctx.bs, false, '用户关闭的变色开关被 || 或裸赋值复活');
    assert.equal(ctx.auto_change, false, '用户关闭的自动绘制开关被复活');
    assert.equal(els['inpt_colorchange_checkbox'].checked, false);
    assert.equal(els['auto_draw_checkbox'].checked, false);
    assert.equal(ctx.username, '老用户');
});

test('DB 恢复: 旧库无 bs/auto_change 字段时回退默认 true(兼容旧数据)', async () => {
    const legacy = { username: '旧版用户', km_min: 2.2, km_max: 3.9 };
    const { ctx } = makeEnv({ savedUserInfo: legacy });
    await ctx.window.onload();
    await new Promise((r) => setImmediate(r));
    assert.equal(ctx.bs, true);
    assert.equal(ctx.auto_change, true);
});

test('DB 恢复: 冷启动 db 未就绪时 onload 不得提前触发恢复(避免 undefined.transaction)', async () => {
    const { ctx, els } = makeEnv({ savedUserInfo: SAVED_FALSE });
    const calls = [];
    // 贴近真实 retrieveData 语义: db 未打开时取 transaction 会抛 TypeError
    // (真实浏览器冷加载在 async restoreFromDB 内抛出, 成为 unhandled rejection)
    ctx.retrieveData = (key, cb) => {
        calls.push(key);
        if (!ctx.db) throw new TypeError("Cannot read properties of undefined (reading 'transaction')");
        if (key === 'user_info') cb(null, SAVED_FALSE);
        else cb(null, undefined);
    };
    // 冷启动: indexedDB.open 尚未回调, 全局 db 为 undefined
    await ctx.window.onload();
    await new Promise((r) => setImmediate(r));
    assert.equal(calls.length, 0, 'db 未就绪时 onload 提前派发了 dbReady, retrieveData 在 undefined db 上执行');
    // 模拟 indexedDB request.onsuccess: db 赋值后由 indexedDB.js 派发 dbReady
    vm.runInContext('var db = { fake: true };', ctx);
    ctx.dbReady();
    await new Promise((r) => setImmediate(r));
    assert.equal(ctx.username, '老用户', 'db 就绪事件到达后恢复必须执行');
    assert.equal(ctx.bs, false);
    assert.equal(ctx.auto_change, false);
});

test('DB 恢复: dbReady 事件早于监听注册时, 恢复仍必须执行(不得丢失)', async () => {
    const { ctx, els, docListeners } = makeEnv({ savedUserInfo: SAVED_FALSE });
    // 模拟 indexedDB.onsuccess 先于 window.onload 完成:
    // 全局 db 已赋值, dbReady 事件已派发但此刻没有任何监听者
    vm.runInContext('var db = { fake: true };', ctx);
    ctx.dbReady();
    assert.ok(!(docListeners['dbReady'] || []).length, '此刻还没有监听者');
    await ctx.window.onload();
    await new Promise((r) => setImmediate(r));
    assert.equal(ctx.username, '老用户', 'dbReady 先于监听发生时用户数据恢复被丢失');
});