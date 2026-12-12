//download_img.js
//下载截图: 离屏克隆渲染管线
//1. 克隆预览卡片到屏幕外容器, 移除 transform/阴影/过渡等会让 html2canvas 崩溃或错位的特效
//2. cloneNode 不复制 canvas 绘图内容, 手动重绘
//3. scale = savePic_width / 卡片实际宽度, 保证"导出宽度"设置真实生效
//4. 渲染结果交给 Download1/2/3 等回调, 保留日期文件名/预览/备用下载语义
function Download(func = Download1) {
    const targetNode = document.getElementById("new-Img");
    if (!targetNode) return;

    const rectWidth = targetNode.getBoundingClientRect().width || targetNode.offsetWidth || 360;
    const outWidth = parseInt(savePic_width) || 1080;
    const scale = outWidth / rectWidth;

    // 1. 幽灵容器: 位于屏幕外, 锁定宽度防止内容换行
    const ghostWrapper = document.createElement('div');
    ghostWrapper.style.position = 'fixed';
    ghostWrapper.style.top = '-9999px';
    ghostWrapper.style.left = '-9999px';
    ghostWrapper.style.zIndex = '-1000';
    ghostWrapper.style.width = targetNode.offsetWidth + 'px';
    document.body.appendChild(ghostWrapper);

    // 2. 深度克隆节点
    const clonedNode = targetNode.cloneNode(true);

    // 3. cloneNode 不会复制 canvas 的绘图状态, 必须手动把原图画过去
    const originalCanvases = targetNode.querySelectorAll('canvas');
    const clonedCanvases = clonedNode.querySelectorAll('canvas');
    originalCanvases.forEach((orig, index) => {
        if (clonedCanvases[index]) {
            const destCtx = clonedCanvases[index].getContext('2d');
            clonedCanvases[index].width = orig.width;
            clonedCanvases[index].height = orig.height;
            destCtx.drawImage(orig, 0, 0);
        }
    });

    // 4. 净化克隆体样式, 移除导致 html2canvas 崩溃/错位的特效
    clonedNode.style.transform = 'none';
    clonedNode.style.boxShadow = 'none';
    clonedNode.style.margin = '0';
    clonedNode.style.transition = 'none';

    ghostWrapper.appendChild(clonedNode);

    // 5. 离屏渲染, 输出像素宽度 = savePic_width
    html2canvas(clonedNode, {
        useCORS: true,
        backgroundColor: null,
        logging: false,
        scale: scale,
    }).then(renderedCanvas => {
        document.body.removeChild(ghostWrapper);
        func(renderedCanvas);
    }).catch(err => {
        console.error("生成失败:", err);
        if (document.body.contains(ghostWrapper)) {
            document.body.removeChild(ghostWrapper);
        }
        alert("生成失败，请检查网络或图片跨域设置");
    });
}
// 使用a元素
function Download1(buffer_canvas) {
    let dataurl = buffer_canvas.toDataURL('image/png');
    let donwLink = document.createElement('a');
    donwLink.download = "keep" + (date_month) + "月" + (date_day) + "日" + "跑步打卡.png";
    donwLink.href = dataurl;
    donwLink.style = 'display: none';
    donwLink.dataset.downloadurl = ["image/png", donwLink.download, donwLink.href].join(':');
    document.body.appendChild(donwLink);
    donwLink.click();
    document.body.removeChild(donwLink);
}


function Download2(buffer_canvas) {
    let dataurl = buffer_canvas.toDataURL('image/png');
    window.open('about:blank', 'image').document.write("<img src='" + dataurl + "' alt='from canvas'/>");
}


// ObjectURL
function Download3(buffer_canvas) {
    let dataurl = buffer_canvas.toDataURL('image/png');
    let picURL = URL.createObjectURL(dataURLtoBlob(dataurl));
    let donwLink = document.createElement('a');
    donwLink.download = "keep" + (date_month) + "月" + (date_day) + "日" + "跑步打卡.png";
    donwLink.href = picURL;
    donwLink.style = 'display: none';
    donwLink.dataset.downloadurl = ["image/png", donwLink.download, donwLink.href].join(':');
    document.body.appendChild(donwLink);
    donwLink.click();
    document.body.removeChild(donwLink);
    // 延迟释放: 立即 revoke 会取消尚未开始的下载(Safari/Firefox 实测会失败)
    setTimeout(function () {
        URL.revokeObjectURL(picURL);
    }, 10000);
}
// window.location.href
function Download4(buffer_canvas) {
    window.location.href = buffer_canvas.toDataURL("image/png").replace("image/png", "image/octet-stream");
}