# 原神指令助手 iOS 版（WKWebView 移植）

这是从 `原神指令助手（含7.3指令）.apk` 移植出来的 iOS 应用工程。它不是把 APK 转换成了 IPA，而是用 Swift 写了一个 iOS 原生外壳（本地网页服务 + WKWebView + 证书固定的 HTTPS 桥 + 账号/试用认证的 JavaScript 实现），加载从 APK 中还原出来的网页资源。

## 已实现

- 本地 HTTP 服务（`LocalServer.swift`）提供打包的网页资源，WKWebView 加载 `http://127.0.0.1:<port>/entrance.html`
- 证书固定的 HTTPS 请求（`PinnedHTTP.swift`，使用 APK 内置的 7.3 剧情服证书固定服务器证书）
- 注入 `window.AndroidBridge` 兼容层（`webroot/bridge-shim.js`）：
  - 设备密钥：EC P-256（签名）+ RSA-2048（加密公钥），保存在 WebView 本地存储
  - 认证签名：挑战 → 64 位 base64url 签名 → 请求 `/player-command/v1/{info,status,login,trial,logout}`
  - 试用（trial）、登录（login）、状态刷新（status，带 `X-Player-Session` 请求头）、登出（logout）
  - 会话计时 `commandWindowMillis()`，到期后页面自动隐藏
  - `copyText` / `readClipboard` / `saveFile`（文件导出通过 iOS 分享面板）
  - 指令库网页（`index.html`、`quick/`、`data/`、`lang/` 等）已离线打包，不需要联网解密
- 原 `web.pack` 的入口页、`catalogue.pack` 的完整指令库、`profile.pack` 的内置 7.3 剧情服配置都已还原并打包

## 不支持的 / 限制

- **换服务器 / 导入其他服务器连接配置**：未实现（证书固定和服务器配置写死在代码里）
- **assistantSignIn**：未实现（原功能依赖安卓助手登录）
- **文件导入**：`readFile` 未提供，主界面的导入走浏览器文件选择（如果该页面依赖原生桥则可能不可用）
- 服务器是否接受非安卓原版客户端：已验证「7.3 剧情服」的试用和状态刷新可用（2027-01-01）
- 试用会话只有 1 小时（服务器返回 `expiresAt - serverTime = 3600000`），到期需用已登记账号登录或联系服主续期
- 未在真机上完整测试

## 如何编译

推送到 GitHub 后，Actions 会自动在 macOS 机器上编译。也可手动触发 `Build IPA Intel`（使用 `macos-15-intel` 运行器，因为 macOS arm64 运行器排队很久）。

工作流会生成并上传两个 artifact：

- `GenshinHelper-unsigned-ipa-intel`：未签名 IPA（`GenshinHelper-unsigned.ipa`）
- `build-log-intel`：构建日志

## 如何安装到 iPhone

未签名 IPA 不能直接装，需要自己签名（任选其一）：

- **Sideloadly**（Windows）：用 Apple ID 登录并签名安装（免费 Apple ID 有效期约 7 天）
- **爱思助手**：工具箱 → IPA 签名/安装
- **AltStore** 等

## 本地开发

需要 macOS + Xcode 15+：

```bash
brew install xcodegen
xcodegen generate
open GenshinHelper.xcodeproj
```

把 `GenshinHelper/webroot` 复制到编译产物 `GenshinHelper.app/webroot` 后运行（Actions 里已经自动处理）。

## 免责声明

仅供学习交流与个人使用；请勿用于商业用途或二次分发。原应用及其服务器由原开发者/服主提供。
