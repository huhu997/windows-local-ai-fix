# AI 漫剧 / 本地视频生成（Wan / Hunyuan / FramePack / VHS）Windows 排错指南

本文档覆盖 Windows 本地跑 AI 漫剧与视频生成工作流最高频的 3 大拦路虎：`Triton` / `SageAttention` 编译报错、8G~16G 显存视频生成 OOM / 黑屏花屏、以及 `FFmpeg` / `VideoHelperSuite (VHS)` 合成无声音报错。

---

<a id="comic-triton-sageattention"></a>
## 11. [漫剧/视频] ComfyUI 跑 Wan2.1/Wan2.2/HunyuanVideo 报错 No module named 'triton' 或 SageAttention 编译失败

![Wan2.2 与 HunyuanVideo 报错 Triton 与 SageAttention 修复流程](../site/images/fix-11-wan-triton-sage.svg)

### 触发症状
- 在 Windows 上运行 Wan2.1 / Wan2.2 / HunyuanVideo / FramePack 等漫剧视频工作流（如 `ComfyUI-WanVideoWrapper`）开启加速节点时报错：
  - `ModuleNotFoundError: No module named 'triton'`
  - `ModuleNotFoundError: No module named 'sageattention'`
  - `RuntimeError: Cannot find compiler 'cl.exe' in PATH`
  - `ERROR: Failed building wheel for sageattention`

### 核心原因
1. OpenAI 官方 `triton` 仅原生支持 Linux，直接 `pip install triton` 在 Windows 下会失败或装不上；Windows 必须安装社区维护的 **`triton-windows`** 适配包。
2. `SageAttention` 强依赖 `triton-windows` 以及与当前 **Python 版本 + PyTorch 版本 + CUDA 版本** 严格匹配的预编译 wheel；若本地没有安装 Visual Studio C++ 编译工具（`cl.exe`），源码编译必定失败。
3. ComfyUI 便携包用户误把包安装到了系统全局 Python，而没有装到便携包自带的 `.\python_embeded\python.exe` 里。

### 分步解决命令（可直接复制）

**步骤 1：先查看 ComfyUI 内置 Python 与 PyTorch/CUDA 精确版本（切勿盲装）**
在 `ComfyUI_windows_portable` 根目录打开 PowerShell 执行：
```powershell
.\python_embeded\python.exe -c "import sys, torch; print('Python:', sys.version.split()[0], 'Torch:', torch.__version__, 'CUDA:', torch.version.cuda)"
```

**步骤 2：在内置 Python 中安装 Windows 专用 `triton-windows`（自动匹配当前 PyTorch）**
```powershell
.\python_embeded\python.exe -m pip install -U "triton-windows<3.4"
```
*标准 venv / Conda 环境直接执行：*
```powershell
pip install -U "triton-windows<3.4"
```

**步骤 3：安装 `sageattention`（若无 MSVC 编译器报错，先用官方 winget 补齐或改用节点内置 `sdpa` 兜底）**
```powershell
.\python_embeded\python.exe -m pip install sageattention --no-build-isolation
```
- **零编译最稳兜底方案（不折腾 C++ 环境也能立刻出片）**：在 WanVideoWrapper / Model Loader 节点中，把 `attention_mode` 从 `sageattn` 切换为 **`sdpa`**（PyTorch 原生内置加速，无需额外编译，稳定零报错，速度差距极小）。

### 验证成功标准
1. 在对应 Python 环境执行检测无报错且正常打印版本号：
   ```powershell
   .\python_embeded\python.exe -c "import triton; print('Triton OK:', triton.__version__)"
   ```
2. 回到 ComfyUI 运行漫剧视频工作流（使用 `sageattn` 或 `sdpa`），模型加载与采样不再报 `No module named 'triton'`。

---

<a id="comic-video-oom-black"></a>
## 12. [漫剧/视频] 8G~16G 显存生成漫剧视频显存爆炸 / 生成黑屏花屏 / 速度极慢防崩方案

![8G到16G显存跑本地漫剧视频 OOM 与黑屏修复三板斧](../site/images/fix-12-video-oom-black.svg)

### 触发症状
- 用 8G / 12G / 16G 独显本地跑 Wan2.1 / Wan2.2 / FramePack 漫剧生视频时：
  - `torch.OutOfMemoryError: CUDA out of memory`（尤其在加载 14B 大模型或最后 VAE 解码成帧时崩溃）
  - 跑完几分钟后导出的 MP4 画面**全黑、全绿或满屏噪点花屏**（`NaN` 数值溢出）
  - 单条 5 秒 480P 视频要跑 20 分钟以上。

### 核心原因
1. **模型体积远超显存**：14B 视频模型 FP16 完整权重超过 28GB，直接全量加载到 8G~16G 显存必爆；必须用 **GGUF (Q4_K_M / Q5_K_M) 或 FP8 量化权重** + **BlockSwap（分层显存/内存交换）**。
2. **黑屏/绿屏元凶**：部分老显卡（如 GTX 16 系 / RTX 20 系）或特定节点在 `fp16` 下发生精度下溢（NaN），导致 VAE 输出纯黑帧；或 VAE 模型版本选错（例如 Wan2.1 VAE 与 Wan2.2 混用）。
3. **一次性解码全部视频帧**：81 帧视频整块进普通 `VAE Decode` 会瞬间吃掉 10GB+ 显存。

### 分步解决命令（可直接复制）

**步骤 1：使用防黑屏与低显存兼容参数启动 ComfyUI（编辑 `run_nvidia_gpu.bat`）**
- **8G ~ 12G 显存跑漫剧视频推荐**：
```bat
.\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build --lowvram --reserve-vram 1.5 --disable-smart-memory
pause
```
- **若出现全黑/全绿画面（NaN 精度溢出），追加 `--fp32-vae` 强制高精度 VAE 解码**：
```bat
.\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build --lowvram --fp32-vae
pause
```

**步骤 2：工作流内 4 项必改参数（速度提 2 倍、显存降 50%）**
1. **权重选择**：8G~12G 优先用 **Wan 1.3B / 5B** 或 **14B GGUF `Q4_K_M`**（配合 `ComfyUI-GGUF` 节点），切勿硬塞 28GB FP16 原版。
2. **开启 BlockSwap（块卸载）**：在 `WanVideoBlockSwap` 节点中，8G 显存设 `blocks_to_swap = 25~35`，12G 显存设 `15~20`，用系统内存（建议 ≥32GB）换取稳定不崩。
3. **开启 TeaCache / 步数压缩**：接入 `TeaCache` 节点（阈值 `0.15~0.25`）或搭配官方 LightX2V / CausVid 加速 LoRA，把采样步数从 30 步降到 6~10 步。
4. **必换分块解码**：把 `VAE Decode` 换成 **`VAE Decode (Tiled)`**（`tile_size = 256`、`temporal_size = 32`），彻底杜绝最后 1 步爆显存。

**步骤 3：检查系统虚拟内存（页面文件）是否过小**
运行 BlockSwap 时若内存 + 虚拟内存不足会直接闪退，在 PowerShell 查看可用内存：
```powershell
Get-CimInstance Win32_OperatingSystem | Select-Object @{n='FreeRAM_GB';e={[math]::Round($_.FreePhysicalMemory/1MB,2)}}, @{n='FreeVirtual_GB';e={[math]::Round($_.FreeVirtualMemory/1MB,2)}}
```
建议物理内存 16GB 的电脑在 Windows 高级系统设置中为 D 盘额外设置 32GB 固定页面文件。

### 验证成功标准
1. 先用 `480×832`、33~49 帧短片测试，采样与分块 VAE 解码全程不报 `OutOfMemoryError`。
2. 导出视频画面清晰、色彩正常无黑屏/绿屏，单段 4 秒漫剧镜头在可接受时间内稳定出片。

---

<a id="comic-ffmpeg-vhs"></a>
## 13. [漫剧/合成] FFmpeg 找不到 / 导出漫剧视频没声音 / VideoHelperSuite (VHS) 报错排查

![FFmpeg 找不到与 ComfyUI VHS 导出视频无声音修复图解](../site/images/fix-13-ffmpeg-vhs-audio.svg)

### 触发症状
- 使用 ComfyUI 的 `VideoHelperSuite (VHS_VideoCombine)` 合成漫剧 MP4、或用 Python 脚本合并画面与配音/字幕时失败：
  - `FileNotFoundError: [WinError 2] The system cannot find the file specified`（调用 `ffmpeg` 失败）
  - `'ffmpeg' is not recognized as an internal or external command`
  - `RuntimeError: imageio_ffmpeg not found`
  - 视频导出了但**播放器打开完全没有声音**，或微信/剪映无法导入（编码不兼容）。

### 核心原因
1. Windows 系统默认不带 `ffmpeg.exe` 与 `ffprobe.exe`，且部分用户下载了压缩包但未把 `bin` 目录加入系统 `PATH`。
2. `VHS_VideoCombine` 节点忘记连接 `audio` 输入口，或输出格式误选了不支持音轨的 `image/gif` / `image/webp`。
3. 导出像素格式用了 `yuv444p` 或 `H.265 (hevc)`，导致部分手机/微信/老版剪辑软件黑屏或无声；跨平台通用必须使用 **`H.264 (libx264) + yuv420p + AAC`**。

### 分步解决命令（可直接复制）

**步骤 1：使用 Windows 官方 `winget` 一键安装完整版 FFmpeg 并自动注册 PATH**
```powershell
winget install --id Gyan.FFmpeg -e --source winget
```

**步骤 2：为 ComfyUI 内置 Python 同步补齐 `imageio-ffmpeg` 依赖**
```powershell
.\python_embeded\python.exe -m pip install -U imageio-ffmpeg
```

**步骤 3：新开一个 PowerShell 窗口，验证 FFmpeg 命令已全局生效**
```powershell
ffmpeg -version
ffprobe -version
```

**步骤 4：将漫剧无声/不兼容视频一键混入配音并转为全平台通吃标准 MP4（可直接复用）**
```powershell
ffmpeg -i video_silent.mp4 -i voice.wav -c:v libx264 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest output_ready.mp4
```

### 验证成功标准
1. 新终端运行 `ffmpeg -version` 正常打印版本信息（不再提示无法识别）。
2. ComfyUI `VHS_VideoCombine` 节点选择 `video/h264-mp4`、`pix_fmt = yuv420p` 并接好 `audio` 引脚，导出的 MP4 在 Windows 播放器、剪映和微信中均画面清晰且声音同步。
