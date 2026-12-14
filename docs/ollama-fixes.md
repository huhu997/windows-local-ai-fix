# Ollama / WebUI Windows 高频报错排错指南

本文档覆盖 Windows 本地部署 Ollama 与常见前端（Open WebUI / LM Studio / Dify）最高频的 4 类问题：C 盘模型迁移、拉取断流排查、只吃 CPU 不吃 GPU 龟速排查、以及端口占用 `10048` / Docker 容器连接宿主机 Ollama 失败修复。所有命令均为纯官方合规方案，可直接复制执行。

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

---

<a id="ollama-cpu-gpu-slow"></a>
## 21. [Ollama/显卡] 明明有独显却只吃 CPU 不吃 GPU / 显存卸载不全 / 输出龟速排查

![Ollama 跑模型只吃 CPU 不吃 GPU 与显存卸载不全排查图](../site/images/fix-21-ollama-cpu-gpu.svg)

### 触发症状
- 电脑配有 RTX 30/40/50 系独立显卡，但用 Ollama 对话时风扇狂转、任务管理器里 **CPU 占用 100%、GPU 利用率几乎为 0%**，每秒只吐 1~2 个字。
- 查看服务日志出现以下信息：
  - `offloaded 0/33 layers to GPU` / `model requires more system memory than is available`
  - `ollama ps` 输出的 `PROCESSOR` 列显示 `100% CPU` 或 `40% GPU / 60% CPU`。

### 核心原因
1. **上下文窗口（`num_ctx`）开太大**：部分客户端默认把上下文拉到 `32768` 甚至 `131072`，KV Cache 缓存直接把 8G~12G 显存撑爆，迫使 Ollama 把整层权重退回 CPU 内存运行。
2. **模型量化体积超出可用显存**：例如 8G 显存硬跑 14B 模型（仅权重就约 9GB），必然发生半卸载（CPU/GPU 混跑），速度暴跌 5 倍以上。
3. **笔记本双显卡识别异常或 Ollama 版本过旧**：集显+独显共存时未锁定 NVIDIA 显卡，或旧版 Ollama 不认识新型号显卡（如 RTX 50 系）而静默回退到纯 CPU 模式。

### 分步解决命令（可直接复制）

**步骤 1：在模型对话运行时新开一个 PowerShell，1 秒查看真实硬件分配占比**
```powershell
ollama ps
```
重点看右侧 **`PROCESSOR`** 一列：若不是 `100% GPU`，立即执行下面步骤。

**步骤 2：退出右下角托盘 Ollama 后，锁定独显并开启 Flash Attention + KV 缓存量化（省近一半显存）**
```powershell
Get-Process -Name "ollama","ollama app" -ErrorAction SilentlyContinue | Stop-Process -Force
setx CUDA_VISIBLE_DEVICES "0"
setx OLLAMA_FLASH_ATTENTION "1"
setx OLLAMA_KV_CACHE_TYPE "q8_0"
setx OLLAMA_NUM_PARALLEL "1"
```
*(提示：如机器有两张独显，先运行 `nvidia-smi -L` 确认你的主力卡编号再填 `CUDA_VISIBLE_DEVICES`)*

**步骤 3：重启 Ollama 客户端并核对模型尺寸与客户端上下文上限**
- 8G 显存优选 `7B / 8B` 的 `Q4_K_M` 版本，客户端（Cherry Studio / Open WebUI）上下文长度建议设为 `4096 ~ 8192`。
- 如使用 RTX 50 系显卡，请务必升级至最新版 Windows Ollama 官方客户端。

### 验证成功标准
1. 重新打开 Ollama 并发送一条对话测试，随后运行 `ollama ps`，看到 **`PROCESSOR` 列稳定显示 `100% GPU`**。
2. 任务管理器中 NVIDIA GPU 显存正常上升，回答生成速度恢复到每秒 30~80+ tokens。

---

<a id="webui-port-docker-ollama"></a>
## 22. [WebUI/本地部署] Open WebUI / LM Studio / Dify 本地部署报错端口占用 10048 或 Docker 连不上本机 Ollama

![Open WebUI LM Studio Dify 端口占用 10048 与 Docker 连本机 Ollama 修复图](../site/images/fix-22-webui-port-docker.svg)

### 触发症状
- 启动 Open WebUI / Dify / LM Studio 本地服务或其它 AI WebUI 时直接报错退出：
  - `OSError: [Errno 10048] error while attempting to bind on address ('0.0.0.0', 8080): only one usage of each socket address`
  - `WinError 10013: An attempt was made to access a socket in a way forbidden by its access permissions`
- Docker 启动了 Open WebUI 或 Dify 后页面能打开，但配置 `http://127.0.0.1:11434` 完全连不上宿主机正在运行的 Ollama（提示 `Connection refused`）；或 LM Studio 加载模型报错 `Model load failed`。

### 核心原因
1. **端口冲突或被 Windows Hyper-V 保留**：`8080`、`3000`、`1234` 极易被代理客户端、Docker、IIS 或 Windows 系统保留端口段占用。
2. **Docker 网络隔离（最高发）**：在 Docker 容器内部填写 `127.0.0.1:11434` 访问的是“容器自己”，不是外面的 Windows 宿主机；必须改用 **`http://host.docker.internal:11434`** 且宿主机 Ollama 须监听 `0.0.0.0`。
3. **LM Studio 内存/显存保护**：勾选了过长的 Context Length 或旧版运行时未匹配当前显卡。

### 分步解决命令（可直接复制）

**步骤 1：排查谁占用了端口，或是否落入 Windows 保留端口段**
```powershell
netstat -ano | findstr :8080
netsh interface ipv4 show excludedportrange protocol=tcp
```
最快绕过方法——启动 Open WebUI 时直接换一个空闲端口（例如 `8088`）：
```powershell
open-webui serve --port 8088
```

**步骤 2：修复 Docker 版 Open WebUI / Dify 连不上宿主机 Ollama（两步打通）**
先在宿主机托盘退出 Ollama 后配置监听所有内网接口并重启 Ollama：
```powershell
setx OLLAMA_HOST "0.0.0.0:11434"
setx OLLAMA_ORIGINS "*"
```
然后使用 `--add-host=host.docker.internal:host-gateway` 启动 Open WebUI 容器（Dify 后台模型地址同样填 `http://host.docker.internal:11434`）：
```powershell
docker run -d -p 3000:8080 --add-host=host.docker.internal:host-gateway -e OLLAMA_BASE_URL=http://host.docker.internal:11434 -v open-webui:/app/backend/data --name open-webui ghcr.io/open-webui/open-webui:main
```

**步骤 3：放行 Windows 防火墙专用网络入站 11434 端口（管理员 PowerShell 执行）**
```powershell
New-NetFirewallRule -DisplayName "Ollama Local LAN 11434" -Direction Inbound -Protocol TCP -LocalPort 11434 -Action Allow -Profile Private
```

### 验证成功标准
1. 浏览器打开 `http://127.0.0.1:8088`（或 `http://127.0.0.1:3000`）正常渲染界面，无 `10048` 绑定失败错误。
2. Open WebUI / Dify 模型下拉列表成功拉取出宿主机 Ollama 已下载的全部本地模型并能正常流式对话。
