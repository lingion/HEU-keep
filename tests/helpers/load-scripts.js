// 测试加载器: 在 vm 沙箱中按浏览器全局脚本语义加载 js 源码
// 用法: const ctx = loadScripts(['js/onload.js'], { document: fakeDoc });
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');

function loadScripts(files, sandboxExtras = {}) {
    // 用真实 vm 全局(自带 Math/Date/JSON/parseInt/parseFloat 等标准内建),
    // 只补 node 侧宿主对象; 沙箱内脚本语义与浏览器全局脚本一致
    const context = vm.createContext({
        console,
        setTimeout: () => 0,
        clearTimeout: () => {},
        ...sandboxExtras,
    });
    vm.runInContext('window = globalThis; self = globalThis;', context);
    for (const file of files) {
        const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
        vm.runInContext(code, context, { filename: file });
    }
    return context;
}

module.exports = { loadScripts, ROOT };