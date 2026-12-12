//dataURLtoBlob.js
//将 dataURL 解码为 Blob。base64 必须完整解码(旧实现剥掉末尾两个字符,
//会按 padding 数量截掉 1-2 个真实字节, 导致上传头像/背景生成的 ObjectURL 图片损坏)。
function dataURLtoBlob(dataurl) {
    var arr = dataurl.split(',');
    var mime = arr[0].match(/:(.*?);/)[1];
    var b64 = arr[1];
    // 兼容无 padding 的 dataURL: 补齐 = 到 4 的倍数
    while (b64.length % 4 !== 0) {
        b64 += '=';
    }
    var bstr = atob(b64),
        n = bstr.length,
        u8arr = new Uint8Array(n);
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], {
        type: mime
    });
}