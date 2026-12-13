# Ollama Windows 高频报错排错指南

本文档覆盖 Windows 本地部署 Ollama 最高频的 2 类问题：C 盘模型目录迁移与拉取断流排查。所有命令均为纯官方合规方案，可直接复制执行。

---

<a id="ollama-move-models"></a>
## 1. [Ollama] Windows 模型默认装在 C 盘爆满怎么迁移到 D 盘（OLLAMA_MODELS 不生效解决）

![Ollama 模型安全移出 C 盘 4 步流程图](../site/images/fix-01-ollama-move.svg)

### 触发症状
- 下载 1~2 个大模型（如 `deepseek-r1:14b`、`qwen2.5:14b`）后，C 盘迅速飘红甚至报磁盘空间不足：
  - `write C:\Users\<用户名>\.ollama\models\blobs\sha256-xxxx: There is not enough space on the disk.`
  - `Error: pull model manifest: write ... no space left on device`
- 手动在系统环境变量中设置了 `OLLAMA_MODELS=D:\OllamaModels`，但运行 `ollama pull` 时文件依然往 C 盘写，或者重启后 `ollama list` 列表变空。

### 核心原因
1. Windows 版 Ollama 默认模型路径固定在 `%USERPROFILE%\.ollama\models`（C 盘）。
2. **`OLLAMA_MODELS` 不生效的最常见原因**：修改环境变量时 Ollama 托盘后台进程仍在运行，仅关闭命令行窗口不会刷新托盘进程的环境；或误将环境变量建在“系统变量”而被旧的“用户变量”覆盖（或路径末尾多写了多余引号/斜杠）。
3. 改完路径后原 C 盘模型不会自动移动，导致 `ollama list` 看起来为空。

### 分步解决命令（可直接复制）

> **一键方式**：直接下载并运行本仓库的 [`scripts/move-ollama-models.bat`](../scripts/move-ollama-models.bat)，自动完成设置环境变量与安全复制（绝不自动删原文件）。

如需手动在 PowerShell / CMD 中操作，请按以下顺序执行：

**步骤 1：彻底退出 Ollama 后台服务**
先在桌面右下角系统托盘右键 Ollama 图标点击 **Quit Ollama**，然后在 PowerShell 中确认进程已完全结束：
```powershell
Get-Process -Name "ollama","ollama app" -ErrorAction SilentlyContinue | Stop-Process -Force
```

**步骤 2：创建目标目录并写入用户级环境变量 `OLLAMA_MODELS`**
```powershell
New-Item -ItemType Directory -Path "D:\OllamaModels" -Force
setx OLLAMA_MODELS "D:\OllamaModels"
```

**步骤 3：使用 `robocopy` 安全复制已有模型（不删除原文件）**
```cmd
robocopy "%USERPROFILE%\.ollama\models" "D:\OllamaModels" /E /COPY:DAT /R:2 /W:3 /MT:4
```

**步骤 4：重新启动 Ollama 客户端并打开全新终端**
从“开始菜单”重新打开 Ollama 桌面程序，再新开一个 PowerShell 窗口（旧窗口不会读取新环境变量）。

### 验证成功标准
1. 在**新打开**的 PowerShell 中运行以下命令，确认输出为 `D:\OllamaModels`：
   ```powershell
   [Environment]::GetEnvironmentVariable("OLLAMA_MODELS", "User")
   ```
2. 运行 `ollama list`，能正常看到迁移前的全部模型列表且可以正常对话（如 `ollama run qwen2.5:7b`）。
3. **确认以上两步完全正常后**，再手动删除旧目录 `%USERPROFILE%\.ollama\models` 释放 C 盘空间。

---

<a id="ollama-pull-eof"></a>
## 2. [Ollama] 拉取模型下载速度慢/断流/报错 EOF 或 connection reset 解决方法

![Ollama 拉取断流 EOF 三路排查策略图](../site/images/fix-02-ollama-pull.svg)

### 触发症状
- 执行 `ollama pull` 时进度条卡在 99%、速度掉到几十 KB/s，或频繁中断并报以下英文错误：
  - `Error: pull model manifest: Get "https://registry.ollama.ai/v2/...": EOF`
  - `Error: unexpected EOF`
  - `Error: read tcp ...: wsarecv: An existing connection was forcibly closed by the remote host.`
  - `Error: context deadline exceeded (Client.Timeout exceeded while awaiting headers)`

### 核心原因
1. Ollama 模型单文件（GGUF/blob）通常在 4GB~20GB 之间，长连接下载过程中一旦网络抖动或 CDN 节点限速，单次拉取极易触发 `EOF` / `connection reset`。
2. Ollama 支持断点续传，但默认客户端遇到断流不会自动重试，且部分场景下系统残留失效的系统代理变量（`HTTP_PROXY` / `HTTPS_PROXY`）会导致连接直接被重置。
3. 未优先选择国内合规镜像站（如 ModelScope 魔搭社区官方 GGUF 仓）拉取热门开源模型。

### 分步解决命令（可直接复制）

**方案 A：利用 Ollama 断点续传 + 自动重试循环脚本（官方源直连稳拉）**
在 PowerShell 中执行以下官方命令循环（把 `qwen2.5:7b` 换成你要拉取的模型名），断流后自动续传直到成功：
```powershell
$model = "qwen2.5:7b"
for ($i = 1; $i -le 10; $i++) {
    Write-Host "第 $i 次尝试拉取 $model ..." -ForegroundColor Cyan
    ollama pull $model
    if ($LASTEXITCODE -eq 0) {
        Write-Host "拉取成功！" -ForegroundColor Green
        break
    }
    Write-Host "检测到断流，3 秒后自动断点续传..." -ForegroundColor Yellow
    Start-Sleep -Seconds 3
}
```

**方案 B：排查残留代理变量导致的瞬间 `connection reset`**
在 PowerShell 检查当前环境是否存在失效的代理变量：
```powershell
Get-ChildItem Env: | Where-Object { $_.Name -match "PROXY" }
```
如果输出了已经关闭软件残留的本地代理地址，可在当前终端临时清除后重新拉取：
```powershell
Remove-Item Env:HTTP_PROXY, Env:HTTPS_PROXY, Env:ALL_PROXY -ErrorAction SilentlyContinue
ollama pull qwen2.5:7b
```

**方案 C：通过国内合规开源平台 ModelScope 魔搭社区直接运行 GGUF（无需境外链路）**
Ollama 新版本原生支持通过 `modelscope.cn` 官方路径直接拉取社区托管的开源 GGUF 模型（以 Qwen2.5-7B-Instruct 为例）：
```powershell
ollama run modelscope.cn/Qwen/Qwen2.5-7B-Instruct-GGUF:Q4_K_M
```

### 验证成功标准
1. 终端完整输出 `verifying sha256 digest`、`writing manifest`、`success`。
2. 运行 `ollama list` 可以看到完整模型名称及体积（非 `0 B`）。
3. 运行 `ollama run <模型名>` 发送“你好”能够正常流式回复。
