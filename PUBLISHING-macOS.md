# 在 macOS 上发布 dsh-task-background（网页优先）

本手册用于把 `dsh-task-background@0.1.6` 发布到 npm，并提交到 DeepSeek Harness 插件市场。整个流程分为两个阶段：**npm 发布可安装包**、**向市场仓库提交 PR**。只上传 GitHub 不会出现在市场，只发布 npm 也不会自动进入市场。

## 你将用到的文件

- `dsh-task-background-0.1.6-source.zip`：GitHub 源码仓库使用。先在 Mac  Finder 中双击解压。
- `dsh-task-background-0.1.6.tgz`：npm 发布和本地安装验证使用。
- 插件版本：`0.1.6`
- 包名：`dsh-task-background`
- 作者：`谦山`
- 已验证 DSH：`0.2.2-rc.5`

下文用 `OWNER` 代表你的 GitHub 用户名。例如你的用户名是 `qianshan`，仓库全名就是 `qianshan/dsh-task-background`。

---

## 一、创建 GitHub 仓库（全部网页）

1. 登录 [GitHub](https://github.com/)。
2. 打开 [创建新仓库](https://github.com/new)。
3. 填写：
   - **Repository name**：`dsh-task-background`
   - **Description**：`Per-task conversation backgrounds for DeepSeek Harness`
   - **Visibility**：选择 **Public**（市场需要公开读取）
   - 不勾选 Add a README（避免与待上传文件重复）
   - .gitignore 和 license 都先不选，仓库里已经带了 `LICENSE`
4. 点击 **Create repository**。

### 上传源码

1. 将 `dsh-task-background-0.1.6-source.zip` 解压。
2. 在新仓库页面点击 **Add file → Upload files**。
3. 将解压后的**文件和文件夹全部**拖入网页。上传后应看到：
   - `package.json`
   - `lib/`、`assets/`、`locale/`、`docs/`、`test/`
   - `cordis.patch.yaml`
   - `README.md`、`README.en.md`、`LICENSE`
4. 在 **Commit changes** 中填写 `Initial release 0.1.6`，然后提交到 `main`。

> 网页上传不是上传整个 zip，而是上传 zip 解压后的内容。

### 补充仓库地址到 package.json

在仓库中点击 `package.json`，再点铅笔图标，在顶层加入下面三个字段（不要改变原有 `dsh`、`exports`、`dependencies` 等字段）：

```json
"repository": {
  "type": "git",
  "url": "git+https://github.com/OWNER/dsh-task-background.git"
},
"homepage": "https://github.com/OWNER/dsh-task-background#readme",
"bugs": {
  "url": "https://github.com/OWNER/dsh-task-background/issues"
},
```

把三处 `OWNER` 改成你的用户名，并确保逗号正确。提交修改。

---

## 二、发布到 npm（需要一次 Terminal）

npm 正式发布不能只靠 GitHub 网页完成，但只需在 Mac 上执行几条命令。

### 1. 安装 Node.js

如果 `node -v` 和 `npm -v` 都能显示版本，可以跳过。否则从 [Node.js 官网](https://nodejs.org/) 下载当前 LTS macOS 安装包并安装。

### 2. 检查包名和登录

在 Terminal 执行：

```bash
npm view dsh-task-background
```

如果返回 404，通常说明名称可用。再执行：

```bash
npm login
npm whoami
```

按提示完成网页登录和两步验证。不要在聊天、GitHub Issue 或源码中发送 npm token、密码或 OTP。

### 3. 本地验证待发布包

把 `dsh-task-background-0.1.6.tgz` 放到 Mac 的“下载”目录，然后执行：

```bash
cd ~/Downloads
npm pack ./dsh-task-background-0.1.6.tgz --dry-run
```

如果你使用源码目录，也可以在源码目录执行：

```bash
npm install
npm test
npm pack --dry-run
```

当前验证基线为 23 项测试。打包清单必须包含：`lib/`、`assets/`、`locale/`、`docs/`、`cordis.patch.yaml`、README 和 LICENSE。

### 4. 发布

在包含 `package.json` 的源码目录执行：

```bash
npm publish --access public
```

成功后可访问：

```text
https://www.npmjs.com/package/dsh-task-background
```

再检查：

```bash
npm view dsh-task-background version
npm view dsh-task-background repository.url
```

应分别显示 `0.1.6` 和你的 GitHub 仓库地址。

> 如果你不想公开源码中的 GitHub 用户信息，可以先不要发布。市场索引需要 npm 包的 repository 回指同一 GitHub 仓库。

---

## 三、提交插件市场 PR（网页 + Codespaces）

市场仓库：[dshworks/awesome-dsh-plugins](https://github.com/dshworks/awesome-dsh-plugins)。

不要直接修改线上 `market/index.json`，也不要改 `docs/market/index.json`，它们由工作流生成。你只需修改 `data/plugins.json` 并重新生成 README。

### 1. Fork 市场仓库

1. 打开市场仓库，点击右上角 **Fork → Create fork**。
2. 在自己的 fork 中打开 `data/plugins.json`，点击铅笔图标。
3. 在数组中加入下面这项，注意与前一项之间补逗号：

```json
{
  "name": "dsh-task-background",
  "repo": "OWNER/dsh-task-background",
  "npm": "dsh-task-background",
  "description": "Give each DeepSeek Harness conversation task its own blurred background with a shared image library and settings UI.",
  "category": "bundle",
  "tags": ["capabilities"],
  "added": "2026-11-27",
  "lastVerified": "2026-11-27",
  "verifiedAgainst": "0.2.2-rc.5",
  "status": "verified",
  "evidence": "package.json#dsh.bundle"
}
```

把 `OWNER` 替换为 GitHub 用户名。只有真实安装验证后才保留 `verified`；如果尚未验证，请先改成 `unverified`，不要虚报。

### 2. 用 Codespaces 在网页里运行校验

这样不需要在 Mac 上安装 Git：

1. 在自己的市场 fork 页面点击 **Code → Codespaces → Create codespace on main**。
2. 等网页版 VS Code 启动，打开其中的 Terminal，运行：

```bash
node scripts/validate.mjs
node scripts/render.mjs
```

3. 如果修改前 `data/plugins.json` 尚未提交，Codespaces 会带有该改动；也可以用网页编辑器在 Codespaces 中完成修改。
4. 确认 `data/plugins.json` 和 `README.md` 的变更，然后在 Codespaces 左侧 **Source Control** 中提交：
   - 提交信息：`Add dsh-task-background`
   - 如果当前在 main，请先按界面提示创建分支，例如 `add-dsh-task-background`
5. 将分支推送回你的 fork。

参考规范：[市场贡献指南](https://github.com/dshworks/awesome-dsh-plugins/blob/main/CONTRIBUTING.md) · [数据 schema](https://github.com/dshworks/awesome-dsh-plugins/blob/main/data/schema.json)。

### 3. 创建 Pull Request

1. 回到自己的 fork，点击 **Compare & pull request**。
2. 确认目标是 `dshworks/awesome-dsh-plugins:main`。
3. 标题填写 `Add dsh-task-background`。
4. 描述中粘贴：

```markdown
## Plugin

- npm: https://www.npmjs.com/package/dsh-task-background
- Repository: https://github.com/OWNER/dsh-task-background
- Version: 0.1.6
- Verified DSH: 0.2.2-rc.5

## Verification

- 23 automated tests passed
- `npm pack --dry-run` includes runtime, patch, locale, icon, docs, README and LICENSE
- Verified image upload, per-task selection, blur adjustment, restore-default and library deletion

## Notes

KV stores metadata only; original images are stored as individual local files. Legacy library records are migrated automatically.
```

5. 提交 PR，等待维护者审核和 CI。不要自行合并到上游仓库。

市场索引已核实为每天 **02:17 UTC** 重建，也可能由维护者手动触发。PR 合并后不一定立即出现在 Discover，请耐心等待。

---

## 四、发布后的安装验证

npm 与 PR 是不同步骤。npm 发布成功后，就可以先通过 npm 安装，不必等市场 PR 合并。

在 DSH 的插件管理中选择从 npm 添加：

```text
dsh-task-background
```

或者在终端使用对应 profile 的插件安装命令。安装后确认：

1. “设置 → 任务背景图”可以打开并上传图片。
2. 主任务输入框右侧出现图片按钮。
3. 选择图片后只影响当前任务，模糊调节和恢复默认有效。
4. 删除图库图片后，引用它的任务恢复默认背景。

---

## 常见问题

### npm 返回 403

通常是未登录、两步验证未完成、包名没有发布权，或账号/组织权限不足。先检查 `npm whoami` 和 `npm view dsh-task-background`。

### 市场上找不到插件

按顺序检查：npm 是否公开且未弃用、版本是否有效、repository 是否回指 GitHub、市场 PR 是否已合并、索引是否已到下一次重建时间。

### PR 的 render 检查失败

在 Codespaces 中重新运行：

```bash
node scripts/validate.mjs
node scripts/render.mjs
```

然后把 `data/plugins.json` 和 `README.md` 一起提交，不要只提交其中一个。

### 只想让别人通过 npm 安装

完成第二阶段 npm 发布即可。市场 PR 只是让插件出现在 Discover 中，不影响通过准确包名安装。
