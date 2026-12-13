# 数字人口播 & 本地 Docker GPU（MuseTalk / LivePortrait / HeyGem）Windows 排错指南

本文档覆盖 Windows 本地部署数字人口播与对口型工具最高频的 2 类卡点：`dlib` / `mediapipe` 编译失败与音画口型漂移，以及本地数字人 Docker（HeyGem / Duix / Dify）在 Windows 上的 WSL2 显卡直通失败与 C 盘爆满排查。

---

<a id="digital-human-lipsync"></a>
## 17. [数字人口播] MuseTalk / LivePortrait / LatentSync 唇形同步报错缺 dlib / mediapipe 或对口型卡顿不同步

![数字人口播 MuseTalk LivePortrait 唇形同步报错与25fps预处理图解](../site/images/fix-17-digital-human-lipsync.svg)

### 触发症状
- 部署本地数字人口播 / 对口型工具（`MuseTalk`、`LivePortrait`、`LatentSync`、`EchoMimic`）时安装失败或推理异常：
  - `ERROR: Failed building wheel for dlib` / `RuntimeError: CMake must be installed to build dlib`
  - `ModuleNotFoundError: No module named 'mediapipe'`（Python 3.13+ 不兼容）
  - 生成出来的数字人口播视频**嘴型延迟、音画不同步、头部抽搐或最后几秒静音**。

### 核心原因
1. `dlib` 在 Windows 上直接 `pip install` 需要同时具备 `CMake` 和 `Visual Studio C++ Build Tools`，极易编译失败；用 Conda 的 `conda-forge` 通道可直接秒装预编译版。
2. `mediapipe` 官方预编译轮子对最新 Python 版本滞后，**数字人项目必须锁定在 Python 3.10**。
3. 绝大多数对口型模型（MuseTalk / LatentSync / Wav2Lip）底层音频特征按 **25 FPS 视频 + 16kHz 单声道 WAV** 设计，直接喂入手机拍的 29.97fps/60fps 可变帧率（VFR）视频必导致口型越到后面越漂移。

### 分步解决命令（可直接复制）

**步骤 1：使用 Python 3.10 独立 Conda 环境并通过 `conda-forge` 零编译安装 `dlib` 与 `cmake`**
```powershell
conda create -n digital_human python=3.10 -y
conda activate digital_human
conda install -y -c conda-forge dlib cmake
pip install mediapipe onnxruntime-gpu
```

**步骤 2：推理前必做！用 FFmpeg 将原始底片与配音标准化为 25fps CFR + 16kHz 单声道（根治口型漂移）**
```powershell
ffmpeg -i raw_avatar.mp4 -r 25 -c:v libx264 -pix_fmt yuv420p -an avatar_25fps.mp4
ffmpeg -i raw_voice.mp3 -ar 16000 -ac 1 -c:a pcm_s16le voice_16k.wav
```

**步骤 3：排查底片人脸构图规范（防止面部检测漏帧抽搐）**
- 底片人物正面出镜、面部占比建议 20%~45%，避免手部频繁遮挡嘴部或大幅度转头超过 45°。

### 验证成功标准
1. 在 `digital_human` 环境中运行以下命令均无报错且包含 GPU 加速：
   ```powershell
   python -c "import dlib, mediapipe, onnxruntime as ort; print('dlib:', dlib.__version__, 'GPU:', 'CUDAExecutionProvider' in ort.get_available_providers())"
   ```
2. 使用预处理后的 `avatar_25fps.mp4` 与 `voice_16k.wav` 生成一段 10 秒口播视频，口型开合与声音节拍全程严丝合缝，无抽搐与延迟。

---

<a id="digital-human-wsl-docker"></a>
## 18. [数字人口播] 本地数字人 Docker（HeyGem / Duix / Dify）报错 WSL 2 需更新 / GPU 显卡直通失败与 C 盘爆满

![Windows 本地数字人 Docker WSL2 显卡直通与防C盘爆满排查图](../site/images/fix-18-docker-wsl-gpu.svg)

### 触发症状
- 在 Windows 安装 Docker Desktop 运行本地数字人（如 HeyGem / Duix.Avatar）或 AI 工作流（Dify / Open WebUI）时报错：
  - `WSL 2 installation is incomplete` / `WSL 2 requires an update to its kernel component`
  - `docker: Error response from daemon: could not select device driver "" with capabilities: [[gpu]]`
  - 拉取完数字人镜像后 C 盘瞬间少了 30~80GB（`docker_data.vhdx` 撑爆系统盘）。

### 核心原因
1. Windows 未启用 WSL2 虚拟化组件，或 WSL 内核版本过旧，Docker Desktop 无法启动后端引擎。
2. 未安装支持 WSL2 CUDA 直通的最新版 NVIDIA 驱动，或 Docker Desktop 未勾选 **Use the WSL 2 based engine**（注意：Windows 下只需装宿主机最新版 NVIDIA 驱动，**不需要**在 WSL2 内部重复装 Linux 显卡驱动）。
3. Docker Desktop 默认将虚拟磁盘文件 `docker_data.vhdx` 放在 C 盘 `%LOCALAPPDATA%\Docker\wsl`，大型数字人容器镜像极易把 C 盘写满。

### 分步解决命令（可直接复制）

**步骤 1：管理员 PowerShell 一键升级 WSL2 内核并设为默认版本**
```powershell
wsl --update
wsl --set-default-version 2
wsl --status
```
*(若首次安装未开启 WSL，先执行 `wsl --install --no-distribution` 并重启电脑一次)*

**步骤 2：一行官方命令实测 Docker 是否已成功打通宿主机 NVIDIA 独显**
```powershell
docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubuntu22.04 nvidia-smi
```
如果容器内能正常打印出你的 NVIDIA 显卡型号与显存，即说明 GPU 直通完全成功！

**步骤 3：把 Docker 数据盘从 C 盘迁移到 D 盘（防止数字人镜像撑爆 C 盘）**
- 打开 **Docker Desktop → Settings（右上角齿轮）→ Resources → Advanced → Disk image location**，点击 Browse 改为 `D:\DockerData`，点击 **Apply & Restart**，Docker 会自动安全迁移虚拟磁盘。

### 验证成功标准
1. `wsl --status` 显示默认版本为 `2` 且内核正常。
2. `docker run --rm --gpus all ... nvidia-smi` 成功输出本机显卡信息，不再报 `could not select device driver`。
3. Docker Desktop 的 `Disk image location` 已指向非系统盘（如 `D:\DockerData`），数字人容器顺利启动。
