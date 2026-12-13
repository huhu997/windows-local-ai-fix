# AI 编程助手 & MCP / Agent（Claude Code / OpenClaw / Cursor）Windows 排错指南

本文档覆盖 Windows 开发者与打工人折腾 AI 编程与智能体（`Cursor`、`Claude Code`、`OpenClaw`、`Antigravity`、`Windsurf`）最高频的 2 大卡点：MCP Server 启动报 `spawn npx ENOENT` / 超时，以及 PowerShell 禁止运行脚本、缺 Git Bash 与终端中文乱码。

---

<a id="ai-coding-mcp-npx"></a>
## 19. [AI编程/MCP] Windows 配置 MCP Server（Cursor / Claude Code / Antigravity）报错 spawn npx ENOENT / 连接超时

![Windows MCP Server 报错 spawn npx ENOENT 与 cmd 包装修复图解](../site/images/fix-19-mcp-npx-windows.svg)

### 触发症状
- 在 Cursor、Claude Desktop、Claude Code 或 Antigravity 中照搬 GitHub 官方文档（大多基于 macOS/Linux）粘贴 MCP JSON 配置后，服务一直亮红灯或日志报错：
  - `Error: spawn npx ENOENT` / `spawn uvx ENOENT`
  - `MCP error -32000: Connection closed`
  - `npm ERR! network request to https://registry.npmjs.org/... failed, reason: connect ETIMEDOUT`

### 核心原因
1. **Windows 经典陷阱**：在 Windows 上 `npx` 实际是批处理文件 `npx.cmd`，Node.js 子进程不带 shell 直接调用 `"command": "npx"` 时无法解析 `.cmd` 后缀，必然触发 `spawn npx ENOENT`。必须改为通过 **`"command": "cmd"` + `"args": ["/c", "npx", "-y", ...]`** 启动。
2. 本机未安装 Node.js LTS（或 Python `uv`），或安装后未重启 IDE 导致 PATH 未刷新。
3. 首次运行 `npx -y` 需要实时拉取 npm 包，国内直连官方 `registry.npmjs.org` 极易卡死触发 MCP 握手超时。

### 分步解决命令（可直接复制）

**步骤 1：核对 Node.js / npx 与 uvx 是否已安装（缺失直接用 winget 一键补齐）**
```powershell
node -v; npx -v
winget install --id OpenJS.NodeJS.LTS -e --source winget
winget install --id astral-sh.uv -e --source winget
```

**步骤 2：切换 npm 至国内阿里云官方合规镜像源（解决 `npx -y` 首次启动卡死超时）**
```powershell
npm config set registry https://registry.npmmirror.com
npm config get registry
```

**步骤 3：Windows 专用标准 MCP JSON 写法对比（把 macOS 写法改为 `cmd /c`）**
```json
{
  "mcpServers": {
    "example-server": {
      "command": "cmd",
      "args": ["/c", "npx", "-y", "@modelcontextprotocol/server-filesystem", "D:\\Work"]
    }
  }
}
```
> 提示：修改完配置后，请先在 PowerShell 手动运行一次 `npx -y <目标包名> --help` 提前把包缓存到本地，再重启编辑器，MCP 启动速度直接从 30 秒降到 1 秒。

### 验证成功标准
1. PowerShell 中 `npm config get registry` 输出 `https://registry.npmmirror.com/`，`node -v` 显示 `v20+` 或 `v22+`。
2. 编辑器 MCP 面板中服务状态由红灯变为**绿色 Connected**，并能正常列出工具列表。

---

<a id="ai-coding-ps-gitbash"></a>
## 20. [AI编程/Agent] Windows 跑 Claude Code / OpenClaw / 本地 Agent 报错 PowerShell 禁止运行脚本 / 缺 Git Bash / 中文乱码

![Windows Claude Code 与 OpenClaw 报错执行策略 Git Bash 与中文乱码修复图](../site/images/fix-20-agent-ps-gitbash.svg)

### 触发症状
- 在 Windows 安装或运行 `Claude Code`、`OpenClaw`、`Codex CLI` 等终端 AI Agent 时，刚敲命令就被拦下：
  - `无法加载文件 C:\Users\...\npm\claude.ps1，因为在此系统上禁止运行脚本。（PSSecurityException / UnauthorizedAccess）`
  - `Claude Code on Windows requires git-bash (https://git-scm.com/downloads/win)`
  - 终端输出或 Agent 读取的中文日志全部变成 `???` 或 `鍏ㄩ儴` 乱码。

### 核心原因
1. Windows 默认 PowerShell 执行策略为 `Restricted`，会直接拦截 npm 全局安装生成的 `.ps1` 命令入口脚本（如 `claude.ps1`、`openclaw.ps1`、`pnpm.ps1`）。
2. `Claude Code` 等跨平台终端 Agent 在 Windows 上依赖 Git for Windows 附带的 `bash.exe`，如果 Git 装在自定义盘符（如 `D:\Git`），工具自动探测不到路径。
3. Windows PowerShell 5.1 默认代码页为 GBK（936），与现代 AI Agent 统一的 UTF-8 输出编码冲突导致中文乱码。

### 分步解决命令（可直接复制）

**步骤 1：仅对当前用户安全放行本地签名脚本（无需管理员权限、不降低系统全局安全基线）**
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser -Force
Get-ExecutionPolicy -List
```

**步骤 2：自动定位本机 `bash.exe` 并永久写入 `CLAUDE_CODE_GIT_BASH_PATH` 环境变量**
```powershell
$gitExe = (Get-Command git -ErrorAction Stop).Source
$bashPath = Join-Path (Split-Path (Split-Path $gitExe -Parent) -Parent) "bin\bash.exe"
if (Test-Path $bashPath) {
    setx CLAUDE_CODE_GIT_BASH_PATH "$bashPath"
    Write-Host "已成功绑定 Git Bash:" $bashPath -ForegroundColor Green
} else {
    Write-Warning "未找到 bash.exe，请先安装 Git for Windows (winget install Git.Git)"
}
```

**步骤 3：统一当前终端输入输出为 UTF-8（彻底消除中文乱码，推荐升级至 PowerShell 7）**
```powershell
chcp 65001 > $null
[Console]::InputEncoding  = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding           = [System.Text.UTF8Encoding]::new($false)
```
*(如经常跑终端 AI Agent，强烈建议用 `winget install --id Microsoft.PowerShell -e` 安装微软官方 PowerShell 7 `pwsh`，原生全 UTF-8 兼容性远胜旧版 5.1)*

### 验证成功标准
1. `Get-ExecutionPolicy -Scope CurrentUser` 返回 `RemoteSigned`，运行 `claude --version` 或其他 npm 全局 CLI 不再报 `禁止运行脚本`。
2. 新开终端中 `[Environment]::GetEnvironmentVariable("CLAUDE_CODE_GIT_BASH_PATH", "User")` 返回有效 `bash.exe` 路径，且中文日志输出完全清晰无乱码。
