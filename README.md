# MyStart New Tab

简洁、美观、本地优先的浏览器起始页扩展（基于 `anzhiyu-c/xiaoyu-newtab` 二开重构，功能与交互体验对齐青柠起始页核心特性，不含任何第三方闭源账号、商标或未授权壁纸素材）。

## 核心功能

- **全能搜索框**
  - 预设引擎：浏览器默认搜索引擎（Search API）、百度、必应、Google、Yandex、DuckDuckGo、GitHub + 自定义引擎
  - 拖拽排序、一键隐藏/显示、`Alt + 1~9` 快捷切换、`Tab / Shift+Tab` 切换行为自定义
  - 实时搜索联想建议（扩展环境经 Background Service Worker 代理）、搜索历史（支持单条删除与清空）
  - 快捷候选动作（`Alt + Enter` 一键触发）：安全算式计算器（无 `eval`，符合 MV3 CSP）、网址直达、本地捷径直达、一键翻译
  - 搜索框右键菜单（剪切 / 复制 / 粘贴 / 访问选中网址）
- **网站捷径与收纳夹**
  - 主网格 + 底部捷径坞（Dock）独立拖拽排序
  - **收纳夹（Folders）**：新建、3×3 缩略预览（空夹显示文件夹图标）、弹窗重命名、拖入/移出/解散
  - 自定义标题（留空自动取域名）、URL 协议安全校验、自动抓取 Favicon / Iconify / 图片 URL / 文字图标
  - 默认外部站点全部支持编辑与删除（可一键「重置预设捷径」），支持网格分页与滚轮翻页
- **Markdown 便笺与倒数日**
  - 分屏实时预览、全屏编辑、字数统计、切换前即时自动保存
  - 使用 `DOMPurify` 严格过滤 HTML，防 XSS；**固定到主屏幕的便笺同样支持 Markdown 与倒数日**
  - 支持 `[toTime yyyy-MM-dd]` 动态倒数/正数日语法与一键插入
  - 支持列表拖拽排序、`Ctrl/Cmd` 多选批量删除、固定上限提示
- **壁纸系统**
  - 本地图片/视频多选上传直存 **IndexedDB**（不占用 `storage.sync` 配额），支持**全局拖放文件设壁纸**
  - 8 款内置离线渐变壁纸 + 默认静态壁纸 + Bing 每日壁纸（联动语言与 `1080P / UHD` 分辨率设置）
  - 在线 URL 协议校验、失败自动回退默认壁纸、模糊度/亮度调节
- **天气、一言、飘雪与个性化**
  - **Open-Meteo 天气**（默认关闭）：二级界面右上角显示温度，弹窗含 24h、10 天预报、体感/湿度/降水/风速/气压/能见度/UV/日出日落/AQI 与城市搜索
  - **「一言」**：可开关、点击显出处/换一句、菜单含复制/搜索/收藏到便笺
  - **冬季飘雪 Canvas 动效**（尊重流畅模式与减弱动态效果）
  - **30+ 设置项**，支持按名称/分类/描述实时检索、自定义问候用户名、自定义页脚文字、重置全部设置
  - **全量离线 Remix Icon**（打包 `@iconify-json/ri`，无运行时外网图标请求）
- **本地优先备份与同步**
  - 所有功能**免登录本地可用**
  - 自动 UTF-8 安全分片的 `browser.storage.sync` 同步（仅同步轻量配置/捷径/便笺/引擎，不含本地壁纸）
  - **JSON 一键导出 / 导入备份**

## 品牌自定义

修改以下位置即可快速更换为你自己的品牌：

1. [src/config/brand.ts](src/config/brand.ts)：名称、仓库地址、反馈地址、存储/缓存命名空间
2. `manifest.json`（含 Firefox `gecko.id`）与 `_locales/*/messages.json`
3. `package.json` 中的 `name` / `version`（打包 zip 文件名与「关于」版本号会自动跟随）

## 开发与打包

```bash
pnpm install
pnpm type-check    # vue-tsc 类型检查
pnpm test          # Vitest 单元测试
pnpm build         # Chrome / Edge 扩展 -> dist/chrome
pnpm build:firefox # Firefox 扩展 -> dist/firefox
pnpm build:h5      # Web/H5 版 -> dist/h5
pnpm package       # 生成 Chrome / Edge / Firefox zip 包
```

## 关于上游 Git 历史体积

原上游仓库早期误提交了 `node_modules/` 和带大视频的 `dist/`，历史体积约 498 MB。发布到自己的新仓库时，建议只导出当前工作树创建一个干净的 orphan 初始提交：

```bash
git checkout --orphan clean-main
git add -A
git commit -m "feat: clean MyStart v2.0.0"
```

## 许可证

[MIT License](LICENSE)
