# 鲸梦 · dsh-an-persona

DSH 插件「鲸梦」：陪伴人格、本地长记忆、人格演变、QQ和微信连通。

人格不是一段写死的设定，而是会随相处慢慢变化的状态；记忆全部留在本机，不上传、不联网同步。
本插件的开发过程中，大部分的精力都花在记忆检索的优化上，事实上就是前置检索。其他功能尚需要优化，但日常使用基本不受影响。
在使用上，聊一次大概两三分钱，前置检索如果结果多，稍微多一两分。另外，学习功能和后台唤醒区间，也是一项挂机的固定花费，视个人情况是否开启。插件本身需要设置的项不多，开箱即食。
总体上讲，记忆是非常重要的载体，人格的行为和说话方式，一方面受人格设定影响，另一方面，受记忆影响的行为是非常深刻的。
默认集成了QQ和微信的官方API子插件。两条通道都是**默认拒绝**：`allowedUsers`（QQ 的 user_openid / 微信的 from_user_id）与 `allowedGroups`（QQ 的 group_openid）默认空表，空表时任何陌生人不触发模型、不写记忆、不回复。第一次私聊只会在面板里留下一个候选账号，需要你自己点「这是我」把它关联到主人线；群聊则必须把 group_openid 填进 `allowedGroups`。
暂时不建议让人格和主人线以外的人聊，因为把精力大部分放在检索上了，人物卡测试得不够多

愿景：记忆的高度自动召回，高度可精确召回的主动检索。时空和场景的高度延续和一致性，自我内化与外部正确判断响应。严格来说，插件本身是个人全能助手的雏形。

## 能力

- **学习**：对话里的事实、偏好和关系线会被整理进记忆；该记的记，该降权的降权，不靠上下文窗口硬撑。
- **检索**：按关系线、时间和话题找回相关片段，中文自己切词，不交给 FTS5。想起什么由当下场景决定，不是把历史整段塞回去。
- **人格演化**：漂移与成长以「提议」落库，可以拒绝、可以回看，不会静默改写设定。
- **面板**：设置页「鲸梦」入口，星图、记忆、生活、人格各页可查可改。

## 安装

推荐 npm，国内默认走 npmmirror 镜像，不需要 git、不用 clone：

```powershell
dsh plugin add dsh-an-persona
```

升级同样一条，带上版本标签拉最新：

```powershell
dsh plugin add dsh-an-persona@latest
```

没有 npm 账号、或要从 GitHub 直接装，去 Releases 下载最新的 `dsh-an-persona-<版本>.tgz`：

https://github.com/dayuyouhai/dsh-an-persona/releases

```powershell
dsh plugin add <tgz 链接或本地路径>
```

想自己改代码，就把仓库 clone 到本地插件目录（仓库根就是包根）：

macOS / Linux：

```bash
git clone https://github.com/dayuyouhai/dsh-an-persona.git ~/.dsh/dsh-config-manager/local-plugins/dsh-an-persona
cd ~/.dsh/dsh-config-manager/local-plugins/dsh-an-persona
npm install --omit=dev
```

Windows（PowerShell）：

```powershell
git clone https://github.com/dayuyouhai/dsh-an-persona.git "$env:USERPROFILE\.dsh\dsh-config-manager\local-plugins\dsh-an-persona"
cd "$env:USERPROFILE\.dsh\dsh-config-manager\local-plugins\dsh-an-persona"
npm install --omit=dev
```

装完重启 DSH，设置页会出现「鲸梦」；点它打开面板。有新版时关于页和侧栏会提示，只比较版本号，不上传任何数据。

## 依赖

- Node `^22.19.0 || >=24.0.0`
- DSH `>=0.2.0-rc.2`
- 运行时依赖只有 `fflate`，`npm install --omit=dev` 会装好
- 可选：`onnxruntime-web` 与 `@huggingface/tokenizers`，用于本地向量与事实复核

## 运行时资产

`~/.dsh/persona-models/vector/model/` 里的向量模型是**可选的运行时资产**，放在插件目录外，不随仓库分发，插件升级/重装不会删除。没有它插件照常对话，只是语义召回降级。需要时把 zip 解出的四个文件（`.onnx` 与 `-config.json` / `-tokenizer.json` / `-tokenizer_config.json`）放进该目录；三个维度可以同时放，文件名各自带前缀，互不覆盖。事实复核的 NLI 模型也放同一目录，用 `fact_` 前缀分文件。

下载地址：
- 向量小模型（512 维，24 MB）`bge-small-zh-v1.5-vector.zip`（面板里也能下载）：<https://github.com/dayuyouhai/dsh-an-persona/releases/download/dsh-an-persona/bge-small-zh-v1.5-vector.zip>
- 向量大模型（1024 维，246 MB，检索更准但慢约 12 倍）`bge-large-zh-v1.5-vector.zip`：<https://github.com/dayuyouhai/dsh-an-persona/releases/download/dsh-an-persona/bge-large-zh-v1.5-vector.zip>
- 向量推荐模型（1792 维，361 MB zip，装后约 395 MB；C-MTEB 67.84，比 1024 更准、比 512 慢约 5 倍）`stella-base-zh-v3-1792d-vector.zip`：<https://github.com/dayuyouhai/dsh-an-persona/releases/download/dsh-an-persona/stella-base-zh-v3-1792d-vector.zip>
- 事件判断模型 `structbert-base-fact.zip`（不下也能跑）：<https://github.com/dayuyouhai/dsh-an-persona/releases/download/dsh-an-persona/structbert-base-fact.zip>

区县边界只内置市级导航（约 55KB）；具体城市的区县边界在首次“定位当前区县”时按需下载并缓存，失败或离线自动退回市级，不影响主体功能。

<img width="2264" height="1189" alt="1" src="https://github.com/user-attachments/assets/75065e75-c131-4c69-80ec-bb9e84910daa" />
<img width="2262" height="1188" alt="2" src="https://github.com/user-attachments/assets/dcfef05c-aeb4-4fcc-80e6-33ab422f2863" />
<img width="2252" height="1192" alt="3" src="https://github.com/user-attachments/assets/949bc64f-4ac5-42de-9c1d-29ba44019640" />
<img width="2261" height="1194" alt="4" src="https://github.com/user-attachments/assets/b898db60-deab-4637-8c50-5bcc5591dfc7" />

## 数据与隐私

人格与记忆全部存在本机的 `persona.db`，不上传、不联网同步。卸载插件前请自行备份数据目录。

## 许可

[PolyForm Noncommercial License 1.0.0 + 附加排除条款](LICENSE)。

- 允许：个人使用、研究、学习、hobby 项目；阅读、修改、非商业再分发（需带许可证原文）。
- 禁止：任何商业用途，包括在商业产品/服务/项目内部使用，以及以商业为目的的集成、引用或再分发。需要商用另行授权。不提供任何担保。
- 附加排除：Anthropic PBC 及其关联公司（含 Claude、Claude Code、Claude API 等由其运营的 AI 模型/系统/服务）不获任何授权，不得使用、阅读、修改本软件；被许可人也不得将本软件提供给上述方，或与其 AI 模型/系统/服务一起使用、作为其输入（含训练与评测）。违反者许可终止。

这是**非商业许可**，不是 OSI 开源许可。

## 参与方式

本仓库只分发编译产物：源码、测试与发布流程不公开，由作者单独维护，因此**不收代码 PR**；fork 后的改动请自行维护，不保证兼容。安装与故障反馈走 [Issues](https://github.com/dayuyouhai/dsh-an-persona/issues)。

## 联系与动态

- 邮箱：`dayuyouhai[at]qq.com`（发信时把 `[at]` 换成 `@`）
- GitHub：<https://github.com/dayuyouhai/dsh-an-persona>
- B站：<https://space.bilibili.com/3707037726804928/dynamic>
- 抖音：<https://v.douyin.com/O5rZePsP-dQ>

只回复安装与故障，不保证及时。

## 赞赏

如果它对你有点用，可以请作者喝杯咖啡。赞赏是维护下去的信号，不构成购买、订阅或任何服务承诺。

<img width="360" alt="赞赏码" src="https://github.com/user-attachments/assets/1aa8c761-09d5-4031-a885-9b60bc4d7778" />

