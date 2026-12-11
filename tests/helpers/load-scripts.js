// 测试加载器: 在 vm 沙箱中按浏览器全局脚本语义加载 js 源码
// 用法: const ctx = loadScripts(['js/onload.js'], { document: fakeDoc });
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');

function loadScripts(files, sandboxExtras = {}) {
    const sandbox = {
        console,
        Math,
        Date,
        setTimeout: () => 0,
        clearTimeout: () => {},
        ...sandboxExtras,
    };
    // window 指向全局对象自身, 模拟浏览器 window === globalThis
    sandbox.window = sandbox;
    sandbox.self = sandbox;
    const context = vm.createContext(sandbox);
    for (const file of files) {
        const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
        vm.runInContext(code, context, { filename: file });
    }
    return context;
}

module.exports = { loadScripts, ROOT };