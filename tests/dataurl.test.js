// dataURLtoBlob: base64 解码必须逐字节保真, 且支持无 padding 的 dataURL
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadScripts } = require('./helpers/load-scripts');

// node 环境补 Blob/atob 全局(浏览器原生具备)
const ctx = loadScripts(['js/dataURLtoBlob.js'], { Blob, atob });

function bytesToDataURL(bytes, mime = 'image/png') {
    return `data:${mime};base64,` + Buffer.from(bytes).toString('base64');
}

async function blobBytes(blob) {
    return new Uint8Array(await blob.arrayBuffer());
}

test('PNG 魔数往返: 8 字节逐字节保真', async () => {
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const blob = ctx.dataURLtoBlob(bytesToDataURL(png));
    assert.equal(blob.type, 'image/png');
    assert.deepEqual([...(await blobBytes(blob))], png);
});

test('全字节域 0-255 往返保真', async () => {
    const all = Array.from({ length: 256 }, (_, i) => i);
    const blob = ctx.dataURLtoBlob(bytesToDataURL(all));
    assert.deepEqual([...(await blobBytes(blob))], all);
});

test('非 3 倍数长度(带 = padding)不丢尾字节', async () => {
    const four = [1, 2, 3, 4]; // base64 "AQIDBA=="
    const blob = ctx.dataURLtoBlob(bytesToDataURL(four));
    assert.deepEqual([...(await blobBytes(blob))], four);
});

test('无 padding 的 dataURL(canvas.toDataURL 省略 = 的场景)也能解码', async () => {
    const four = [1, 2, 3, 4];
    const url = bytesToDataURL(four).replace(/=+$/, '');
    const blob = ctx.dataURLtoBlob(url);
    assert.deepEqual([...(await blobBytes(blob))], four);
});

test('JPEG mime 类型正确解析', async () => {
    const blob = ctx.dataURLtoBlob(bytesToDataURL([0xff, 0xd8, 0xff], 'image/jpeg'));
    assert.equal(blob.type, 'image/jpeg');
    assert.deepEqual([...(await blobBytes(blob))], [0xff, 0xd8, 0xff]);
});