# ComfyUI Windows 高频报错排错指南

本文档覆盖 Windows 本地运行 ComfyUI 最高频的 3 类报错：启动闪退 / CUDA 不可用、8G/12G 显存 OOM 崩溃、以及 ComfyUI-Manager 插件无法安装与 GitHub 连接超时。

---

<a id="comfyui-crash-nocuda"></a>
## 6. [ComfyUI] 启动闪退 / 终端一闪而过 / 报错 Torch not compiled with CUDA enabled

![ComfyUI 启动闪退与内置 PyTorch CUDA 修复三步图](../site/images/fix-06-comfyui-crash.svg)

### 触发症状
- 双击 `run_nvidia_gpu.bat` 后黑色终端窗口一闪而过，浏览器未自动弹出，也来不及看清报错内容。
- 手动在命令行运行后看到以下原始英文错误：
  - `AssertionError: Torch not compiled with CUDA enabled`
  - `RuntimeError: Found no NVIDIA driver on your system.`
  - `ModuleNotFoundError: No module named 'torch'` / 路径含中文或特殊字符导致嵌入式 Python 加载 DLL 失败。

### 核心原因
1. **闪退看不清报错**：直接双击 `.bat` 在进程异常退出时窗口自动关闭（如果末尾没执行到 `pause` 或触发了系统拦截）。
2. **CUDA 版 PyTorch 被污染**：安装第三方自定义节点时，某节点的 `requirements.txt` 未指定源，把原本内置的 CUDA 版 `torch` 覆盖成了 CPU 版。
3. **安装路径含中文/空格或解压不完整**：使用部分老旧解压工具解压官方 `.7z` 便携包，或路径层级过深/含中文导致编译扩展加载失败。

### 分步解决命令（可直接复制）

**步骤 1：在 ComfyUI 目录打开 PowerShell 手动运行，强制留住报错日志**
在 `ComfyUI_windows_portable` 文件夹地址栏输入 `powershell` 回车，执行：
```powershell
.\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build
```
此时报错会完整停留在窗口中不会闪退。

**步骤 2：若报错 `Torch not compiled with CUDA enabled`，在内置 Python 中重装 CUDA 版 PyTorch**
（RTX 20/30/40 系使用 `cu124`；RTX 50 系请将末尾 `cu124` 替换为 `cu128`）：
```powershell
.\python_embeded\python.exe -m pip uninstall -y torch torchvision torchaudio
.\python_embeded\python.exe -m pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124
```

**步骤 3：排查路径规范**
确保 ComfyUI 放在纯英文、无空格的短路径下，例如 `D:\AI\ComfyUI_windows_portable`，切勿放在带中文用户名或桌面嵌套路径下。

### 验证成功标准
1. 执行 `.\python_embeded\python.exe -c "import torch; print(torch.__version__, torch.cuda.is_available())"` 输出 `True`。
2. 重新运行 `run_nvidia_gpu.bat`，终端正常显示显卡名称、显存容量，并输出 `To see the GUI go to: http://127.0.0.1:8188`，浏览器可正常打开界面。

---

<a id="comfyui-oom-lowvram"></a>
## 7. [ComfyUI] 8G/12G 显存生图报错 CUDA out of memory（--lowvram / --medvram 防崩溃启动参数）

![ComfyUI 8G与12G显存防 OOM 参数档位与三板斧图解](../site/images/fix-07-comfyui-oom.svg)

### 触发症状
- 加载 SDXL、Flux、视频生成（Wan / Hunyuan）或高分辨率放大工作流时，走到 `KSampler` 或 `VAE Decode` 节点突然中断，弹窗/终端报：
  - `torch.OutOfMemoryError: CUDA out of memory. Tried to allocate 1.25 GiB. GPU 0 has a total capacity of 8.00 GiB of which 0 bytes is free.`
  - `Allocation on device ... would exceed allowed memory.`

### 核心原因
1. 大模型（如 Flux fp16 约 23GB、SDXL + 多 ControlNet）加上高分辨率潜空间解码，所需峰值显存超过 8G/12G 独显容量。
2. 浏览器（Chrome 硬件加速）、录屏软件、壁纸引擎同时占用了 1~2GB 显存。
3. 未启用 ComfyUI 提供的分层卸载参数与分块 VAE 解码（Tiled VAE），导致整张大图一次性压爆显存。

### 分步解决命令（可直接复制）

**步骤 1：为 `run_nvidia_gpu.bat` 配置分层显存保护启动参数**
右键编辑 `run_nvidia_gpu.bat`（建议先备份一份），根据你的显存大小替换启动命令行：

- **8G 显存（强力防爆显存推荐）**：
```bat
.\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build --lowvram --fp8_e4m3fn-unet --fp8_e4m3fn-text-enc --disable-smart-memory
pause
```

- **12G 显存（速度与显存平衡推荐）**：
```bat
.\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build --normalvram --fp8_e4m3fn-unet
pause
```
> 说明：ComfyUI 内置自动显存管理（`--normalvram` 类似旧版 `--medvram` 策略），若 12G 跑超大工作流仍 OOM，直接改用 `--lowvram` 即可。

**步骤 2：在 PowerShell 检查是谁占用了额外显存**
```powershell
nvidia-smi
```
观察下方 `Processes` 列表，关闭闲置的 Ollama（或执行 `ollama stop <模型名>`）、视频渲染器和无关大型游戏/软件。

**步骤 3：工作流内必做 2 项优化（不改代码即可省 30%+ 显存）**
1. 把默认的 `VAE Decode` 节点替换为内置的 **`VAE Decode (Tiled)`**（分块解码，默认 `tile_size=512`），彻底消除最后一步解码爆显存。
2. 8G/12G 显存跑 Flux 优先选用 **FP8** 或 **GGUF (Q4/Q5)** 量化权重，而非完整 23GB 的 FP16 权重。

### 验证成功标准
1. 启动 ComfyUI 时终端打印出 `Set vram state to: LOW_VRAM`（使用 `--lowvram` 时）。
2. 跑通一张 1024×1024（SDXL / Flux FP8）图像生成全流程，从加载模型到 `VAE Decode` 顺利输出成图且无 `OutOfMemoryError`。

---

<a id="comfyui-manager-github"></a>
## 8. [ComfyUI] Manager 插件装不上 / GitHub 连接超时 Failed to connect to github.com

![ComfyUI-Manager 插件装不上与 GitHub 超时 4 步畅通链路图](../site/images/fix-08-comfyui-manager.svg)

### 触发症状
- 点击 ComfyUI-Manager 的 `Install Missing Custom Nodes` 或手动 `git clone` 节点时长时间转圈最终失败，日志出现：
  - `fatal: unable to access 'https://github.com/ltdrdata/ComfyUI-Manager.git/': Failed to connect to github.com port 443 after 21045 ms: Couldn't connect to server`
  - `ConnectionError: HTTPSConnectionPool(host='raw.githubusercontent.com', port=443): Max retries exceeded`
  - `[ComfyUI-Manager] Fetch failed` 或 `pip` 安装节点依赖超时。

### 核心原因
1. ComfyUI-Manager 启动和装插件时需要请求 `github.com`、`raw.githubusercontent.com` 以及 PyPI，国内网络直连易发生 TLS 握手超时或丢包。
2. Git 全局配置中残留了失效的本地代理端口（`http.proxy` / `https.proxy`），导致哪怕网络正常也无法连接。
3. 便携包自带的嵌入式 Python 没有配置国内 PyPI 镜像，导致节点目录克隆下来了但 `requirements.txt` 装依赖全部超时失败。

### 分步解决命令（可直接复制）

**步骤 1：检查并清理 Git 残留的失效代理配置**
```powershell
git config --global --list
```
如果看到已经不用的 `http.proxy` 或 `https.proxy`，执行以下命令清理：
```powershell
git config --global --unset http.proxy
git config --global --unset https.proxy
```

**步骤 2：调整 Git 网络缓冲与超限重试参数（减少大仓库克隆断流）**
```powershell
git config --global http.postBuffer 524288000
git config --global http.lowSpeedLimit 0
git config --global http.lowSpeedTime 999999
```

**步骤 3：为 ComfyUI 便携包内置 Python 单独配置国内清华 PyPI 镜像源**
在 `ComfyUI_windows_portable` 根目录执行，确保 Manager 安装节点依赖时秒速下载：
```powershell
.\python_embeded\python.exe -m pip config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple
.\python_embeded\python.exe -m pip config set global.timeout 120
```

**步骤 4：离线/手动安装缺失节点（最稳官方兜底方案）**
当在线点击安装不稳定时，直接把目标节点仓库的官方 Release `.zip` 下载解压到 `ComfyUI\custom_nodes\<节点目录名>`，然后用内置 Python 安装该节点依赖：
```powershell
.\python_embeded\python.exe -m pip install -r .\ComfyUI\custom_nodes\ComfyUI-Manager\requirements.txt
```

### 验证成功标准
1. 重启 ComfyUI，终端无 `IMPORT FAILED` 红色报错，右上角正常出现 **Manager** 按钮。
2. 打开 `ComfyUI\custom_nodes\ComfyUI-Manager` 目录完整且执行 `pip config list` 已显示国内镜像源。
3. 任意安装一个轻量节点（含 `requirements.txt`）可顺利完成并加载生效。
