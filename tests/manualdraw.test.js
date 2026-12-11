// 手绘轨迹功能接线: README 宣称的手动绘制必须有可触发入口与完整 DOM;
// 手绘缩放必须与画布实际 CSS 显示尺寸一致(否则落笔位置错位)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadScripts, ROOT } = require('./helpers/load-scripts');

for (const page of ['index.html', 'liquid.html']) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');

    test(`${page}: 手绘入口按钮存在并接线 inpt_drawbtn_onClick`, () => {
        assert.ok(html.includes('inpt_drawbtn_onClick()'), '缺少手绘入口按钮(README 宣称的功能不可达)');
    });

    test(`${page}: 手绘弹层 DOM 完整(overlay/canvas_wrap/取消/重置/确定)`, () => {
        for (const id of ['drawpic_overlay', 'drawpic_canvas_wrap']) {
            assert.ok(html.includes(`id="${id}"`), `缺少 #${id}`);
        }
        for (const fn of ['drawpic_hidebtn_onClick()', 'drawpic_initbtn_onClick()', 'drawpic_yesbtn_onClick()']) {
            assert.ok(html.includes(fn), `缺少按钮接线 ${fn}`);
        }
    });

    test(`${page}: 手绘弹层样式可达(#drawpic_overlay 默认隐藏)`, () => {
        // 收集页面引用的本地 css
        const hrefs = [...html.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)"/g)].map((m) => m[1]);
        assert.ok(hrefs.length > 0);
        const css = hrefs.map((h) => fs.readFileSync(path.join(ROOT, h), 'utf8')).join('\n');
        assert.ok(css.includes('#drawpic_overlay'), '页面引用的 CSS 必须包含手绘弹层样式');
    });

    test(`${page}: 不再加载被覆盖的旧版 localTrackGen.js`, () => {
        assert.ok(!html.includes('js/localTrackGen.js'),
            'localTrackGen.js 的 generateLocalTrackData/Json2Draw 均被 drawMine.js 覆盖, 属死代码');
    });
}

// --- 手绘缩放一致性 ---
function makeManualDrawEnv(imgW, imgH) {
    const els = {};
    const listeners = {};
    function makeEl(id) {
        return {
            id, style: {}, innerHTML: '',
            addEventListener(t, fn) { (listeners[t] ||= []).push(fn); },
            removeEventListener() {},
            getContext: () => fakeCtx,
            width: 0, height: 0, offsetWidth: imgW, offsetHeight: imgH,
        };
    }
    const fakeCtx = {
        beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, drawImage() {},
        clearRect() {}, getImageData: () => ({}),
        createLinearGradient: () => ({ addColorStop() {} }),
        set lineJoin(v) {}, set lineCap(v) {}, set lineWidth(v) {}, set strokeStyle(v) {},
    };
    const ctx = loadScripts(['js/init.js', 'js/draw_personalization.js'], {
        document: {
            getElementById: (id) => (els[id] ||= makeEl(id)),
            body: { addEventListener() {}, removeEventListener() {} },
        },
        Image: class Image {
            set src(v) { this._src = v; if (this.onload) this.onload(); }
            get src() { return this._src; }
        },
    });
    ctx.current_img_width = imgW;
    ctx.current_img_height = imgH;
    ctx.use_default_bg = true;
    ctx.default_bgSRC = ['a.png', 'b.png'];
    ctx.bs = false;
    return { ctx, els, listeners };
}

test('竖图手绘: draw_suofang 与画布 CSS 显示比例一致(落笔不错位)', async () => {
    // 720x1438 竖图: 显示宽 300, 高 floor(1438*300/720)=599
    const { ctx } = makeManualDrawEnv(720, 1438);
    await ctx.inpt_drawbtn_onClick();
    const shownHeight = 599; // Math.floor(1438 * 300/720)
    const expectedScale = 1438 / shownHeight;
    assert.ok(Math.abs(ctx.draw_suofang - expectedScale) < 0.01,
        `draw_suofang=${ctx.draw_suofang} 应按显示尺寸 ${expectedScale} 计算, 否则纵向落笔偏移`);
});

test('宽图手绘: draw_suofang 与画布 CSS 显示比例一致', async () => {
    // 1080x1080 方图: 显示高 600, 宽 floor(1080*600/1080)=600
    const { ctx } = makeManualDrawEnv(1080, 1080);
    await ctx.inpt_drawbtn_onClick();
    const shownWidth = 600;
    const expectedScale = 1080 / shownWidth;
    assert.ok(Math.abs(ctx.draw_suofang - expectedScale) < 0.01,
        `draw_suofang=${ctx.draw_suofang} 应按显示尺寸 ${expectedScale} 计算`);
});