《苦逼牛马》美术与 UI 自定义说明

一、图片替换（推荐直接覆盖同名文件）
1. 首页吉祥物：assets/images/characters/cow-mascot.svg
2. 办公桌主角：assets/images/characters/main-worker.svg
3. 多人模式员工立绘：
   assets/images/characters/workers/worker-01.svg
   ...
   assets/images/characters/workers/worker-10.svg
4. 拼好饭食物插画：
   assets/images/food/meal-pig.svg
   assets/images/food/meal-set.svg
   assets/images/food/bengbu-bing.svg
   assets/images/food/apple-coffee.svg
5. 页面背景：
   assets/images/backgrounds/home-bg.svg       首页背景
   assets/images/backgrounds/office-bg.svg     电脑桌面背景
   assets/images/backgrounds/page-bg.svg       点餐、商城、聊天、多人页面背景
   assets/images/backgrounds/task-bg.svg       迷宫和连连看背景

替换建议：
- SVG / PNG / JPG / WebP 都可以；若换成 PNG 或 JPG，请在 assets/css/user-overrides.css 对应的 url() 里改扩展名。
- 角色图片建议透明背景、正面半身或 Q 版立绘。
- 背景图片建议 16:9 或 4:3，主体不要放在页面文字区域。
- 最简单的方式是保留文件名，直接覆盖同名文件，不需要修改 HTML。

二、统一 UI 修改入口
打开 assets/css/user-overrides.css，按文件内的 [UI-EDIT]、[IMG-EDIT] 注释修改：
- :root 中的 --anime-*：控制全游戏主色、圆角、边框与阴影。
- 页面背景图片替换区：控制不同界面的背景图。
- 按钮和卡片样式区：控制按钮、卡片、弹窗的统一外观。
- 手机适配区：控制窄屏下的元素尺寸。
无需修改游戏逻辑代码。

三、音效与背景音乐
- assets/audio/bgm.wav 是本项目自制的轻快 8-bit 循环背景音乐。
- 可以用自己的 WAV / MP3 替换它；若改了文件名或格式，请同步修改 index.html 中 id="bgmAudio" 的 src。
- 游戏音效由 index.html 的 sound() 函数通过 Web Audio API 实时合成，无需额外音效文件。
- 游戏右上角可分别开关背景音乐和游戏音效。
- 浏览器通常要求用户先点击页面，背景音乐才允许开始播放；进入游戏或点击音乐开关即可启动。

四、主要代码定位
- index.html：界面结构、游戏玩法、按钮事件、音效合成。
- assets/css/user-overrides.css：全游戏视觉统一和自定义入口。
- assets/images/：可替换的插画与背景。
- assets/audio/bgm.wav：可替换的背景音乐。
