# 漫剧角色一致性 / AI 声音克隆配音 / 模型下载排错指南

本文档覆盖 Windows 本地做 AI 漫剧时另外 3 个超高频卡点：角色一致性（`InsightFace` / `PuLID` / `IP-Adapter`）、配音声音克隆（`GPT-SoVITS` / `CosyVoice` / `IndexTTS`）、以及国内下载 HuggingFace 权重超时与 NumPy 2.x 依赖冲突。

---

<a id="comic-insightface-pulid"></a>
## 14. [角色一致] 跑 Flux / PuLID / IP-Adapter 装 InsightFace 报错 Microsoft Visual C++ 14.0 is required 或 ONNX 退回 CPU

![InsightFace 编译失败与 ONNX Runtime GPU 加速修复图解](../site/images/fix-14-insightface-pulid.svg)

### 触发症状
- 做 AI 漫剧为了固定主角脸型安装 `ComfyUI-PuLID`、`ReActor`、`InstantID` 或 `IP-Adapter FaceID` 时，安装 `insightface` 爆红失败：
  - `error: Microsoft Visual C++ 14.0 or greater is required. Get it with "Microsoft C++ Build Tools"`
  - `ERROR: Failed building wheel for insightface`
  - 装完后运行极慢，日志提示 `EP Error: CUDAExecutionProvider is not available`，`onnxruntime` 自动回退到纯 CPU 执行。

### 核心原因
1. PyPI 上的 `insightface` 源码包含 Cython C++ 扩展，Windows 默认没有安装 MSVC 编译器（C++ Build Tools），直接 `pip install insightface` 会卡死在源码编译。
2. `insightface` 默认依赖普通 CPU 版 `onnxruntime`，必须卸载 CPU 版并换装 **`onnxruntime-gpu`** 才能调用 NVIDIA 显卡加速人脸特征提取。

### 分步解决命令（可直接复制）

**步骤 1：核对你的 Python 小版本号（例如 `cp310` / `cp311` / `cp312`）**
```powershell
.\python_embeded\python.exe --version
```

**步骤 2：官方标准路线 A — 用 `winget` 安装轻量级 Microsoft Visual C++ Build Tools（一劳永逸，解决后续所有 C++ 节点编译）**
```powershell
winget install --id Microsoft.VisualStudio.2022.BuildTools -e --source winget --override "--quiet --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```
安装完毕后重启终端，再执行：
```powershell
.\python_embeded\python.exe -m pip install insightface
```

**步骤 3：把 `onnxruntime` 替换为 GPU 加速版（彻底解决人脸提取卡死）**
```powershell
.\python_embeded\python.exe -m pip uninstall -y onnxruntime onnxruntime-gpu
.\python_embeded\python.exe -m pip install onnxruntime-gpu
```

**步骤 4：如果已装 C++ 工具但仍缺 `cython`，补装后重试**
```powershell
.\python_embeded\python.exe -m pip install -U pip setuptools wheel cython
.\python_embeded\python.exe -m pip install insightface --no-build-isolation
```

### 验证成功标准
在对应 Python 环境中运行以下一行检测命令：
```powershell
.\python_embeded\python.exe -c "import insightface, onnxruntime as ort; print('InsightFace:', insightface.__version__); print('Providers:', ort.get_available_providers())"
```
输出版本号且 `Providers` 列表中包含 **`CUDAExecutionProvider`**，即代表角色一致性引擎与 GPU 加速全部打通。

---

<a id="voice-clone-cudnn-pynini"></a>
## 15. [配音克隆] GPT-SoVITS / CosyVoice / IndexTTS 启动报错缺 cudnn / cublas64_12.dll 或 pynini 编译失败

![GPT-SoVITS 与 CosyVoice 漫剧配音缺 DLL 与 pynini 编译失败排查图](../site/images/fix-15-tts-cudnn-pynini.svg)

### 触发症状
- 本地部署漫剧配音与声音克隆工具（`GPT-SoVITS`、`CosyVoice`、`IndexTTS`、`Fish-Speech`、`Faster-Whisper`）启动或推理时报错：
  - `Could not load library cudnn_ops64_9.dll` / `cublas64_12.dll not found` / `Library cublas64_12.dll is not found or cannot be loaded`
  - `ERROR: Failed building wheel for pynini` / `WeTextProcessing` 在 Windows 报 `OpenFst` 编译错误（`cl.exe` 不支持 Linux 宏）

### 核心原因
1. **缺 `cudnn` / `cublas` 动态库**：语音推理框架（如 `ctranslate2` / `onnxruntime-gpu` / `faster-whisper`）会在系统 PATH 或虚拟环境 `nvidia` 目录下寻找 CUDA 12 与 cuDNN 9 的 `.dll` 文件，未安装对应 `nvidia-cudnn-cu12` / `nvidia-cublas-cu12` 包就会直接崩溃。
2. **`pynini` 无法在 Windows 直接 pip 编译**：`CosyVoice` / `IndexTTS` 的中文数字读法正则化依赖 `WeTextProcessing` -> `pynini`，而 `pynini` 底层是 Linux C++ 库，**在 Windows 上必须通过 Conda (`conda-forge`) 安装预编译包**，纯 `pip install pynini` 99% 会失败。

### 分步解决命令（可直接复制）

**步骤 1：修复 `pynini` / `WeTextProcessing` 编译报错（必须走 Conda 预编译通道）**
```powershell
conda create -n voice_ai python=3.10 -y
conda activate voice_ai
conda install -y -c conda-forge pynini==2.1.5
pip install WeTextProcessing
```

**步骤 2：一键补齐缺失的 `cudnn` 与 `cublas64_12.dll` 官方运行时包**
```powershell
pip install -U nvidia-cublas-cu12 nvidia-cudnn-cu12
```

**步骤 3：将当前环境 `nvidia\*\bin` 自动注册到当前会话 PATH（解决“装了包却找不到 DLL”）**
在启动语音项目前，在 PowerShell 中运行：
```powershell
$sitePkg = python -c "import site; print(site.getsitepackages()[-1])"
$nvBins = Get-ChildItem -Path (Join-Path $sitePkg "nvidia") -Filter "bin" -Directory -Recurse -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }
if ($nvBins) { $env:Path = ($nvBins -join ";") + ";" + $env:Path }
Write-Host "已注入 CUDA/cuDNN DLL 路径数:" $nvBins.Count
```

### 验证成功标准
运行以下命令均无报错且能打印出库路径与可用 GPU：
```powershell
python -c "import pynini, torch; print('pynini OK, CUDA:', torch.cuda.is_available())"
```
启动 GPT-SoVITS / CosyVoice / IndexTTS WebUI，输入一段含数字与标点的中文台词（如“2026年共节省3.5小时”），能够流畅合成自然配音音频。

---

<a id="hf-mirror-numpy-fix"></a>
## 16. [模型下载/环境] HuggingFace 下载权重超时 MaxRetryError 与 NumPy 2.x 依赖冲突一键修复

![HuggingFace 国内合规镜像加速与 NumPy 2.x 冲突修复图解](../site/images/fix-16-hf-mirror-numpy.svg)

### 触发症状
- 跑任何漫剧/视频/配音/大模型开源项目首次自动拉取权重时卡死报错：
  - `requests.exceptions.ConnectTimeout` / `MaxRetryError: HTTPSConnectionPool(host='huggingface.co', port=443)`
  - `LocalEntryNotFoundError: An error happened while trying to locate the file on the Hub`
- 装完新节点或新配音工具后，原来正常的工具突然报错崩溃：
  - `A module that was compiled using NumPy 1.x cannot be run in NumPy 2.x as it may crash.`
  - `OSError: [Errno 10048] Only one usage of each socket address`（多个 WebUI 同时抢占 `7860` / `8188` 端口）

### 核心原因
1. 开源项目底层 `huggingface_hub` 默认请求 `huggingface.co`，国内直连极易超时，且未开启 `HF_ENDPOINT` 国内开源镜像变量或 `modelscope` 下载通道。
2. 某新装依赖默认拉取了破坏性升级的 **NumPy 2.x**，导致大量基于 NumPy 1.26 编译的 AI 视觉/音频扩展（如 OpenCV、InsightFace、SoVITS 组件）集体崩溃。
3. 多个漫剧工具共用全局 Python 环境，互相覆盖依赖版本。

### 分步解决命令（可直接复制）

**步骤 1：设置用户级 `HF_ENDPOINT` 国内开源镜像并开启多线程加速（全项目通用）**
```powershell
setx HF_ENDPOINT "https://hf-mirror.com"
setx HF_HUB_ENABLE_HF_TRANSFER "1"
```
*同时在新终端中给常用环境安装加速组件与国内魔搭官方下载 CLI：*
```powershell
pip install -U huggingface_hub hf_transfer modelscope
```

**步骤 2：使用国内合规魔搭社区 `modelscope` 高速拉取大型漫剧/配音模型到本地目录**
```powershell
modelscope download --model Wan-AI/Wan2.1-T2V-1.3B --local_dir D:\AIModels\Wan2.1-T2V-1.3B
```

**步骤 3：一键修复 `NumPy 2.x` 引起的依赖大面积崩溃**
```powershell
pip install "numpy<2" --force-reinstall
```
*(ComfyUI 便携包请改用 `.\python_embeded\python.exe -m pip install "numpy<2"`)*

**步骤 4：多工具共存铁律（彻底防打架）**
- ComfyUI、GPT-SoVITS、CosyVoice **各自独立文件夹 / 独立 Conda 环境**（例如 `conda create -n cosyvoice`、`conda create -n sovits`），绝不共用全局 Python。
- 遇到端口被占用（如 `7860` 冲突），启动时显式指定不同端口（如 `--port 7861`、`--port 8189`）。

### 验证成功标准
1. 新开 PowerShell 执行 `[Environment]::GetEnvironmentVariable("HF_ENDPOINT", "User")` 输出 `https://hf-mirror.com`。
2. 执行 `python -c "import numpy; print(numpy.__version__)"` 输出 **`1.26.x`**（小于 2.0），各漫剧与配音项目均可独立稳定启动且权重下载满速。
