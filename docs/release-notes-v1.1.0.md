# HEU-keep v1.1.0

> Card-generator correctness release plus the full hand-drawn track flow.

## What's New

### Hand-drawn tracks

The hand-drawn track flow advertised in the README now has a complete entry path: draw a track on the canvas and generate a card from it. Dead code that shadowed the flow was removed.

## Fixes

- Base64 image decoding no longer truncates the tail, so uploaded pictures are not corrupted.
- Editing the pace range no longer produces illegal seconds (e.g. 4'75").
- Elapsed time renders correctly instead of showing 60 seconds.
- High-resolution export works again: the callback is no longer misused as a filename, scaling honors the requested factor, and object URLs are revoked after the download starts.
- Auto-draw no longer blocks on a retired remote endpoint; the page works offline.
- Generated tracks respect the color-change toggle.
- Config restore no longer races, and boolean fields from old databases are not resurrected.

## Verification

- Tests: node --test 42 pass, 0 fail (each fix landed red-first); all JS passes node --check; page event wiring statically verified.

---

# HEU-keep v1.1.0

> 卡片生成器正确性版本,并补全手绘轨迹完整链路。

## 新增

### 手绘轨迹

README 宣称的手绘轨迹现在有完整入口:在画布上画一条轨迹即可生成卡片。覆盖该链路的死代码已清理。

## 修复

- base64 图片解码不再截尾,上传图片不再损坏。
- 修改配速范围不再产生非法秒数(如 4'75")。
- 用时正确显示,不再显示 60 秒。
- 高清导出恢复:回调不再被误作文件名、缩放尊重请求倍率、对象 URL 在下载开始后才释放。
- 自动绘制不再被废弃远程接口阻塞;页面离线可用。
- 生成轨迹尊重变色开关。
- 配置恢复不再竞态,旧库布尔字段不再复活。

## 验证

- 测试:node --test 42 通过 0 失败(每项修复先红后绿);全部 JS 过 node --check;页面事件接线静态校验无缺失。