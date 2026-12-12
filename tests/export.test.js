// 导出管线: savePic_width 必须真实决定输出 PNG 像素宽度;
// 页面内联的 window.Download 覆盖不得丢弃 Download1/2/3 回调语义与文件名
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadScripts, ROOT } = require('./helpers/load-scripts');

function pngWidth(dataURL) {
    const buf = Buffer.from(dataURL.split(',')[1], 'base64');
    assert.equal(buf.subarray(1, 4).toString(), 'PNG');
    return buf.readUInt32BE(16); // IHDR 宽度
}

// 生成指定宽度的假 PNG dataURL(PNG 签名 + IHDR 宽高, 足够测宽度与魔数)
function makeFakePngDataURL(width) {
    const buf = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
    buf.write('IHDR', 12);
    buf.writeUInt32BE(width, 16);
    buf.writeUInt32BE(width * 2, 20);
    return 'data:image/png;base64,' + buf.toString('base64');
}

function makeExportEnv({ savePicWidth = 1080, rectWidth = 360, withBufferCanvas = false } = {}) {
    const clicks = [];
    const objectURLs = [];
    const revoked = [];
    const els = {
        'new-Img': {
            offsetWidth: rectWidth,
            getBoundingClientRect: () => ({ width: rectWidth }),
            cloneNode() { return { style: {}, querySelectorAll: () => [] }; },
            querySelectorAll: () => [],
        },
    };
    if (withBufferCanvas) els['buffer_canvas'] = { width: 0, height: 0 };
    const doc = {
        getElementById: (id) => els[id] || null,
        createElement: () => ({
            style: {}, dataset: {}, appendChild() {},
            click() { clicks.push(this); },
        }),
        body: { appendChild() {}, removeChild() {}, contains: () => true },
    };
    let h2cOptions = null;
    const html2canvas = (ele, options) => {
        h2cOptions = options;
        // 模拟 html2canvas: 按 width/scale 输出对应像素宽度的画布
        const outWidth = Math.round((options.width || rectWidth) * (options.scale || 1));
        return Promise.resolve({ toDataURL: () => makeFakePngDataURL(outWidth) });
    };
    const deferred = [];
    const ctx = loadScripts(['js/dataURLtoBlob.js', 'js/download_img.js'], {
        document: doc,
        html2canvas,
        atob,
        Blob,
        setTimeout: (fn) => { deferred.push(fn); return deferred.length; },
        URL: {
            createObjectURL: (b) => { const u = 'blob:fake/' + objectURLs.length; objectURLs.push(b); return u; },
            revokeObjectURL: (u) => revoked.push(u),
        },
    });
    Object.assign(ctx, { savePic_width: savePicWidth, date_month: 12, date_day: 12 });
    return { ctx, clicks, objectURLs, revoked, deferred, getOptions: () => h2cOptions, els };
}

test('Download(Download1): 输出宽度等于 savePic_width=2160, 文件名带日期', async () => {
    const { ctx, clicks } = makeExportEnv({ savePicWidth: 2160 });
    ctx.Download(ctx.Download1);
    await new Promise((r) => setImmediate(r));
    assert.equal(clicks.length, 1, '应触发一次下载点击');
    assert.equal(pngWidth(clicks[0].href), 2160, '导出像素宽度必须等于 savePic_width');
    assert.equal(clicks[0].download, 'keep12月12日跑步打卡.png');
});

test('Download(Download1): 默认 1080 宽度, scale 按卡片实际宽度换算', async () => {
    const { ctx, clicks, getOptions } = makeExportEnv({ rectWidth: 300 });
    ctx.Download(ctx.Download1);
    await new Promise((r) => setImmediate(r));
    assert.equal(pngWidth(clicks[0].href), 1080);
    assert.equal(getOptions().scale, 1080 / 300, 'scale = savePic_width / 卡片实际宽度');
    assert.equal(getOptions().useCORS, true);
});

test('Download(Download3): 走真实 Blob 链路且 blob 字节完整(PNG 魔数)', async () => {
    const { ctx, clicks, objectURLs, revoked, deferred } = makeExportEnv({});
    ctx.Download(ctx.Download3);
    await new Promise((r) => setImmediate(r));
    assert.equal(clicks.length, 1);
    assert.equal(objectURLs.length, 1);
    assert.ok(objectURLs[0] instanceof Blob);
    const bytes = new Uint8Array(await objectURLs[0].arrayBuffer());
    assert.deepEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.equal(revoked.length, 0, '不得在 click 后同步 revoke(会取消尚未开始的下载)');
    assert.equal(deferred.length, 1, '应延迟释放 ObjectURL');
    deferred.forEach((fn) => fn());
    assert.equal(revoked.length, 1, '延迟回调执行后 ObjectURL 应被释放');
});

test('DOM 缺 buffer_canvas 元素时 Download 仍可用(不得 TypeError)', async () => {
    const { ctx, clicks } = makeExportEnv({ withBufferCanvas: false });
    ctx.Download(ctx.Download1);
    await new Promise((r) => setImmediate(r));
    assert.equal(clicks.length, 1);
});

// --- 页面接线: 不得再有覆盖 Download 的内联脚本(会丢回调语义/宽度设置) ---
for (const page of ['index.html', 'liquid.html']) {
    test(`${page} 不含覆盖 window.Download 的内联脚本`, () => {
        const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
        assert.ok(!html.includes('window.Download'), `${page} 仍存在 Download 覆盖, 会破坏 Download1/2/3 语义与 savePic_width`);
        assert.ok(html.includes('js/download_img.js'), `${page} 应加载 js/download_img.js`);
    });
}

// --- 离屏克隆细节: canvas 内容必须手动重绘, 特效必须净化 ---
test('Download: 克隆体 canvas 手动重绘且 transform/阴影被移除', async () => {
    const { ctx, els } = makeExportEnv({});
    const drawn = [];
    const origCanvas = { width: 100, height: 200 };
    const cloneCanvas = { width: 0, height: 0, getContext: () => ({ drawImage: (...a) => drawn.push(a) }) };
    const clone = { style: {}, querySelectorAll: (s) => (s === 'canvas' ? [cloneCanvas] : []) };
    els['new-Img'].offsetWidth = 360;
    els['new-Img'].cloneNode = () => clone;
    els['new-Img'].querySelectorAll = (s) => (s === 'canvas' ? [origCanvas] : []);
    let renderedNode = null;
    ctx.html2canvas = (node, options) => {
        renderedNode = node;
        return Promise.resolve({ toDataURL: () => makeFakePngDataURL(1080) });
    };
    ctx.Download(ctx.Download1);
    await new Promise((r) => setImmediate(r));
    assert.equal(drawn.length, 1, 'canvas 绘图内容必须手动复制到克隆体');
    assert.equal(cloneCanvas.width, 100);
    assert.equal(cloneCanvas.height, 200);
    assert.equal(renderedNode, clone, '渲染对象应是净化后的克隆体');
    assert.equal(clone.style.transform, 'none');
    assert.equal(clone.style.boxShadow, 'none');
});