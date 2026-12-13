# CUDA / PyTorch / Python / Git Windows 高频报错排错指南

本文档覆盖 RTX 50 系显卡 `sm_120` 架构兼容、`torch.cuda.is_available()` 为 False 排查、以及 Windows 下 pip/Git 环境变量异常共 3 个核心报错。

---

<a id="pytorch-rtx50-sm120"></a>
## 3. [PyTorch/CUDA] RTX 50系显卡报错 no kernel image is available for execution on the device

![RTX 50系 Blackwell sm_120 兼容对比与 CUDA 12.8 修复图](../site/images/fix-03-rtx50-sm120.svg)

### 触发症状
- 使用 RTX 5090 / 5080 / 5070 Ti / 5070 等 **Blackwell 架构（`sm_120`）** 显卡运行 ComfyUI、SD WebUI、Whisper 或 PyTorch 推理脚本时崩溃，终端报以下原始英文错误：
  - `RuntimeError: CUDA error: no kernel image is available for execution on the device`
  - `NVIDIA GeForce RTX 5090 with CUDA capability sm_120 is not compatible with the current PyTorch installation.`
  - `The current PyTorch install supports CUDA capabilities sm_50 sm_60 sm_70 sm_75 sm_80 sm_86 sm_90.`

### 核心原因
1. RTX 50 系显卡采用全新 Blackwell 架构，计算能力代号为 **`sm_120`**，必须依赖 **CUDA 12.8 及以上运行时**。
2. 绝大多数开源项目的默认 `requirements.txt` 仍锁定在旧版 PyTorch（基于 `cu118` / `cu121` / `cu124`），这些编译包最高仅包含到 `sm_90` 的算子内核，无法在 50 系显卡上执行。

### 分步解决命令（可直接复制）

**步骤 1：先更新 NVIDIA 官方显卡驱动至支持 CUDA 12.8+ 的版本**
运行 `nvidia-smi` 检查右上角 `CUDA Version` 必须 `>= 12.8`（若低于 12.8，请先前往 NVIDIA 官网更新最新 Game Ready 或 Studio 驱动）。

**步骤 2：激活项目对应的 Python 虚拟环境（如 `venv` 或 ComfyUI 的 `python_embeded`），卸载旧版 PyTorch 并安装官方 `cu128` 版本**

*标准 venv / Conda 环境执行：*
```powershell
pip uninstall -y torch torchvision torchaudio
pip install --upgrade torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu128
```

*若项目依赖最新的 PyTorch 预发布算子（或仍提示缺失 sm_120 算子），安装官方 Nightly cu128 版本：*
```powershell
pip install --pre --upgrade torch torchvision torchaudio --index-url https://download.pytorch.org/whl/nightly/cu128
```

*ComfyUI 官方便携包（在 `ComfyUI_windows_portable` 根目录执行）：*
```powershell
.\python_embeded\python.exe -m pip uninstall -y torch torchvision torchaudio
.\python_embeded\python.exe -m pip install --upgrade torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu128
```

### 验证成功标准
在对应 Python 环境中运行以下最小张量计算测试（**不仅要看 `is_available()`，必须实际做一次 GPU 矩阵乘法**）：
```powershell
python -c "import torch; print('PyTorch:', torch.__version__, 'CUDA:', torch.version.cuda, 'Arch:', torch.cuda.get_arch_list()); x = torch.randn(64, 64, device='cuda'); y = x @ x; print('GPU matmul OK:', y.shape)"
```
成功标准：`torch.version.cuda` 显示 `12.8` 或更高，`get_arch_list()` 包含 `sm_120`，且顺利打印 `GPU matmul OK: torch.Size([64, 64])` 无任何报错。

---

<a id="pytorch-cuda-false"></a>
## 4. [PyTorch] 明明装了独显，为什么 torch.cuda.is_available() 返回 False？排查清单

![torch.cuda.is_available 返回 False 排查决策树](../site/images/fix-04-cuda-false.svg)

### 触发症状
- 电脑已插 NVIDIA 独立显卡，任务管理器也能看到 GPU，但在 Python 中运行 `torch.cuda.is_available()` 却返回 `False`，模型被迫退回纯 CPU 龟速运行。
- 常见附带信息：
  - `AssertionError: Torch not compiled with CUDA enabled`
  - `torch.__version__` 打印出 `2.x.x+cpu` 或仅显示 `2.x.x` 且 `torch.version.cuda` 为 `None`

### 核心原因
1. **最常见（占 80%）**：直接运行了 `pip install torch`（未加 `--index-url https://download.pytorch.org/whl/cu12x`），PyPI 默认源在 Windows 上拉取的是 **CPU-only 版本**。
2. **多 Python / 虚拟环境混淆**：在全局 Python 装了 GPU 版 PyTorch，实际运行脚本时却用了未装 CUDA 版的 venv/Conda 环境（或相反）。
3. **显卡驱动过旧**：系统 NVIDIA 驱动支持的最高 CUDA 版本低于当前 PyTorch 编译所需的 CUDA 版本。
4. **Python 版本过高**：使用了刚发布的新版 Python（例如 3.13/3.14 早期），导致无法命中 CUDA wheel 而回退到 CPU 版或安装失败（AI 本地项目强烈推荐 **Python 3.10 或 3.11**）。

### 分步解决命令（可直接复制）

**步骤 1：运行 1 行诊断命令，定位到底卡在哪一环**
```powershell
python -c "import sys, torch; print('Python:', sys.executable); print('Torch:', torch.__version__); print('Torch CUDA:', torch.version.cuda); print('Available:', torch.cuda.is_available())"
```
- 若 `Torch CUDA: None` 或版本号带 `+cpu` → 确认装成了 CPU 版，直接执行步骤 3。
- 若 `Torch CUDA` 有版本号但 `Available: False` → 执行步骤 2 检查驱动。

**步骤 2：核对驱动支持的最高 CUDA 版本**
```powershell
nvidia-smi
```
查看表格右上角 `CUDA Version: XX.X`，必须大于等于 `torch.version.cuda`；若驱动过低请升级 NVIDIA 官方驱动。

**步骤 3：彻底卸载 CPU 版并重装官方 CUDA 版 PyTorch（以通用稳定的 `cu124` 为例，RTX 50 系请用 `cu128`）**
```powershell
pip uninstall -y torch torchvision torchaudio
pip cache purge
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124
```

### 验证成功标准
运行以下命令，必须同时满足 `Available: True` 且正确打印出你的 NVIDIA 显卡型号：
```powershell
python -c "import torch; print('Available:', torch.cuda.is_available()); print('Device:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'NONE')"
```

---

<a id="python-git-pip-fix"></a>
## 5. [Python/Git] Windows 跑开源 AI 项目报错 pip 超时 / 找不到 git / 环境变量不生效一键修复

![Windows Python Git pip 环境变量一键修复图解](../site/images/fix-05-python-git-path.svg)

### 触发症状
- 克隆或安装开源 AI 项目依赖时频繁遇到以下英文报错：
  - `pip._vendor.urllib3.exceptions.ReadTimeoutError: HTTPSConnectionPool(host='files.pythonhosted.org', port=443): Read timed out.`
  - `'git' is not recognized as an internal or external command` / `git : 无法将“git”项识别为 cmdlet、函数、脚本文件或可运行程序的名称`
  - `'python' is not recognized as an internal or external command`
  - 明明刚装完 Python 或 Git，在已经打开的 CMD/PowerShell 里依然提示找不到命令。

### 核心原因
1. **pip 超时**：默认官方源 `pypi.org` / `files.pythonhosted.org` 在国内直连丢包率高，下载大型 AI 依赖包极易读超时。
2. **找不到 `python` / `git`**：安装 Python 时漏勾了底部 `Add python.exe to PATH`；或装完软件后**未重新打开终端**（已打开的命令行不会自动刷新系统 PATH）。
3. **Windows 应用执行别名劫持**：系统自带的 Microsoft Store `python.exe` 占位符优先级高于自装 Python，输入 `python` 会弹出微软商店。

### 分步解决命令（可直接复制）

> **一键切换 pip 镜像**：直接下载运行本仓库 [`scripts/set-pip-mirror.bat`](../scripts/set-pip-mirror.bat)，一键切清华源或阿里云源。

**步骤 1：切换 pip 至国内清华官方镜像源并延长默认超时**
```powershell
pip config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple
pip config set global.timeout 120
```

**步骤 2：快速安装缺失的 Git 与推荐版本 Python 3.11（使用 Windows 官方包管理器 winget）**
```powershell
winget install --id Git.Git -e --source winget
winget install --id Python.Python.3.11 -e --source winget
```

**步骤 3：关闭微软商店 Python 占位符干扰（如输入 `python` 会跳商店）**
打开 Windows **设置 → 应用 → 高级应用设置 → 应用执行别名**，关闭 `python.exe` 和 `python3.exe` 两个开关。

**步骤 4：在不重启电脑的情况下刷新当前 PowerShell 的 PATH（或直接新开一个终端）**
```powershell
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
```

### 验证成功标准
在新打开的 PowerShell 中依次运行以下 3 条命令，均正常返回版本号与镜像配置且无报错：
```powershell
python --version
git --version
pip config list
```
期望输出：`Python 3.10.x` 或 `3.11.x`、`git version 2.x.x.windows.x`、`global.index-url='https://pypi.tuna.tsinghua.edu.cn/simple'`。
