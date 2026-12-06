# 同类项目，抄有用的

只借实现，不把别人的产品气质一起搬过来。

## 已经用在第一轮

- [videojs-hotkeys](https://github.com/ctd1500/videojs-hotkeys)：热键动作划分清楚。这里吸收「命令白名单」和明确的动作边界，不引入 jQuery / Video.js 依赖。
- [webplayer-hotkeys](https://github.com/GabeDuarteM/webplayer-hotkeys)：网页媒体控制的快捷键组织方式有参考价值。本项目仍走 Electron 主进程全局钩子，不改成浏览器扩展。
- [web-media-controller](https://github.com/f1u77y/web-media-controller)：跨网站媒体会话的思路值得借，但本项目继续直接控制 webview 内的 `<video>`，不引入整套外部服务。

## 下一轮再借

- [bilimouse](https://github.com/xmexg/bilimouse)：侧键单击、双击、长按和松开的状态机很实用。它的长按 2 倍速可以作为可选功能；`0.0.0.0` WebSocket 监听和不受控线程不照搬。
- [Multi-Speed](https://github.com/DemoJ/Multi-Speed)：网页长按倍速交互可参考，但会做成默认关闭的选项，避免改变原来的手感。
- [yandex-music-hotkeys](https://github.com/valentderah/yandex-music-hotkeys)：全局媒体键与播放器联动的实现参考。

## 原则

能写小模块就不搬大框架。默认行为先不变，新功能放选项里。
