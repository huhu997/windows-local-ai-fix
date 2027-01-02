# Windows Local AI Fix — Windows 本地 AI 环境排错与工具箱

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![CI](https://github.com/huhu997/windows-local-ai-fix/actions/workflows/ci.yml/badge.svg)](https://github.com/huhu997/windows-local-ai-fix/actions/workflows/ci.yml)

**简体中文** | [English](./README.en.md)

面向 Windows 用户的本地 AI（Ollama / ComfyUI / 漫剧视频 / 配音克隆 / 数字人口播 / AI 编程 MCP / CUDA & PyTorch / Cherry Studio）开源排错工具箱与图文报错知识库。

- **国内免代理极速镜像站（可直接检索报错 & 一键下载脚本）**：[https://aifix.us.ci/](https://aifix.us.ci/)
- **自媒体轻量工具箱（免年费本地买断）**：[https://aifix.us.ci/tools](https://aifix.us.ci/tools)
- **1v1 安全远程排错**：[https://aifix.us.ci/remote](https://aifix.us.ci/remote)
- **GitHub 开源仓库**：[https://github.com/huhu997/windows-local-ai-fix](https://github.com/huhu997/windows-local-ai-fix)

---

## 为什么做这个项目？

中文搜索本地 AI 报错时，充斥着大量过时教程、失效链接与夹带捆绑软件的“一键包”。本项目的原则只有三条：

1. **纯官方合规思路**：全部方案基于 NVIDIA、PyTorch、Ollama、Git、清华/阿里云 PyPI 等官方或合规开源渠道，不含任何违规、盗版或绕过代理内容。
2. **脚本开源可审查**：所有 `.bat` 脚本均为纯文本 UTF-8 + CRLF，右键记事本即可逐行查看源码，**绝不自动删除用户文件、绝不修改高危注册表、绝不调用 Win11 已废弃的 `wmic`**。
3. **直击高频真实报错**：聚焦 Windows 独显与打工人最常踩的 **60 个坑**（覆盖大模型、WebUI/LM Studio/Dify、生图、漫剧视频、声音克隆、角色一致、数字人口播、AI 编程 MCP 与本地知识库），每条均配有**高清矢量流程图解**、原始英文报错、核心原因、可直接复制的命令与验证标准。

---

## 免费排错脚本速查表（`scripts/`）

> 国内访问 GitHub 下载慢？请直接前往镜像站 [aifix.us.ci](https://aifix.us.ci/) 免代理秒下（与本仓 `scripts/` 内容完全一致）。

| 脚本文件 | 核心功能 | 安全机制 |
| :--- | :--- | :--- |
| [`scripts/check-ai-env.bat`](./scripts/check-ai-env.bat) | **一键环境体检**：依次输出 NVIDIA 显卡/驱动/显存、`nvcc`、全局 Python、Git、Ollama 及 `OLLAMA_MODELS`、C 盘剩余空间（GB） | 纯只读检测，无任何写入操作，结尾自动暂停方便截图 |
| [`scripts/move-ollama-models.bat`](./scripts/move-ollama-models.bat) | **安全迁移 Ollama 模型出 C 盘**：交互输入目标目录、写入 `OLLAMA_MODELS`、`robocopy` 安全复制旧模型 | **绝不自动删除原 C 盘目录**，验证无误后由用户手动清理 |
| [`scripts/set-pip-mirror.bat`](./scripts/set-pip-mirror.bat) | **pip 镜像源切换器**：1 清华源 / 2 阿里云源 / 3 恢复官方默认源，改完自动打印 `pip config list` 验证 | 先检测 pip 可用性，仅操作用户级 `pip config` |

---

## 60 大高频报错排查直达表（`docs/` + 独立站点详情页，全篇配高清图解）

| # | 分类 | 高频报错主题 | 文档直达 |
| :-: | :--- | :--- | :--- |
| 01 | `Ollama` | Windows 模型默认装在 C 盘爆满怎么迁移到 D 盘（`OLLAMA_MODELS` 不生效解决） | [在线图解](https://aifix.us.ci/fixes/fix-01) · [文档](./docs/ollama-fixes.md#ollama-move-models) |
| 02 | `Ollama` | 拉取模型下载速度慢 / 断流 / 报错 `EOF` 或 `connection reset` 解决方法 | [在线图解](https://aifix.us.ci/fixes/fix-02) · [文档](./docs/ollama-fixes.md#ollama-pull-eof) |
| 03 | `CUDA/PyTorch` | RTX 50 系显卡报错 `no kernel image is available for execution on the device`（`sm_120` / CUDA 12.8+） | [在线图解](https://aifix.us.ci/fixes/fix-03) · [文档](./docs/cuda-pytorch-fixes.md#pytorch-rtx50-sm120) |
| 04 | `CUDA/PyTorch` | 明明装了独显，为什么 `torch.cuda.is_available()` 返回 `False`？排查清单 | [在线图解](https://aifix.us.ci/fixes/fix-04) · [文档](./docs/cuda-pytorch-fixes.md#pytorch-cuda-false) |
| 05 | `Python/Git` | Windows 跑开源 AI 项目报错 `pip` 超时 / 找不到 `git` / 环境变量不生效一键修复 | [在线图解](https://aifix.us.ci/fixes/fix-05) · [文档](./docs/cuda-pytorch-fixes.md#python-git-pip-fix) |
| 06 | `ComfyUI` | 启动闪退 / 终端一闪而过 / 报错 `Torch not compiled with CUDA enabled` | [在线图解](https://aifix.us.ci/fixes/fix-06) · [文档](./docs/comfyui-fixes.md#comfyui-crash-nocuda) |
| 07 | `ComfyUI` | 8G/12G 显存生图报错 `CUDA out of memory`（`--lowvram` / `--medvram` 防崩溃参数） | [在线图解](https://aifix.us.ci/fixes/fix-07) · [文档](./docs/comfyui-fixes.md#comfyui-oom-lowvram) |
| 08 | `ComfyUI` | Manager 插件装不上 / GitHub 连接超时 `Failed to connect to github.com` | [在线图解](https://aifix.us.ci/fixes/fix-08) · [文档](./docs/comfyui-fixes.md#comfyui-manager-github) |
| 09 | `CherryStudio` | 接入本地 Ollama 报错 `Connection Refused` / 局域网无法访问（`OLLAMA_HOST=0.0.0.0`） | [在线图解](https://aifix.us.ci/fixes/fix-09) · [文档](./docs/cherry-studio-kb.md#cherrystudio-ollama-host) |
| 10 | `CherryStudio` | 普通电脑 Cherry Studio + Ollama 搭本地知识库，Embedding 报错与维度不匹配排查 | [在线图解](https://aifix.us.ci/fixes/fix-10) · [文档](./docs/cherry-studio-kb.md#cherrystudio-embedding-dim) |
| 11 | `漫剧/视频` | Wan2.1 / Wan2.2 / HunyuanVideo 报错 `No module named 'triton'` 或 `SageAttention` 编译失败 | [在线图解](https://aifix.us.ci/fixes/fix-11) · [文档](./docs/comic-video-fixes.md#comic-triton-sageattention) |
| 12 | `漫剧/视频` | 8G~16G 显存生成漫剧视频显存爆炸 / 黑屏花屏 / 速度极慢（GGUF + BlockSwap + 分块 VAE） | [在线图解](https://aifix.us.ci/fixes/fix-12) · [文档](./docs/comic-video-fixes.md#comic-video-oom-black) |
| 13 | `漫剧/视频` | `FFmpeg` 找不到 / 导出漫剧视频没声音 / `VideoHelperSuite (VHS)` 合成报错排查 | [在线图解](https://aifix.us.ci/fixes/fix-13) · [文档](./docs/comic-video-fixes.md#comic-ffmpeg-vhs) |
| 14 | `配音/角色` | 跑 Flux / PuLID / IP-Adapter 装 `InsightFace` 报错缺 `VC++ 14.0` 或 ONNX 退回 CPU | [在线图解](https://aifix.us.ci/fixes/fix-14) · [文档](./docs/voice-clone-fixes.md#comic-insightface-pulid) |
| 15 | `配音/角色` | GPT-SoVITS / CosyVoice / IndexTTS 漫剧配音报错缺 `cudnn`/`cublas64_12.dll` 或 `pynini` 编译失败 | [在线图解](https://aifix.us.ci/fixes/fix-15) · [文档](./docs/voice-clone-fixes.md#voice-clone-cudnn-pynini) |
| 16 | `Python/Git` | HuggingFace 下载权重超时 `MaxRetryError` 与 `NumPy 2.x` 多工具依赖冲突一键修复 | [在线图解](https://aifix.us.ci/fixes/fix-16) · [文档](./docs/voice-clone-fixes.md#hf-mirror-numpy-fix) |
| 17 | `数字人` | MuseTalk / LivePortrait / LatentSync 唇形同步报错缺 `dlib`/`mediapipe` 或对口型卡顿不同步 | [在线图解](https://aifix.us.ci/fixes/fix-17) · [文档](./docs/digital-human-fixes.md#digital-human-lipsync) |
| 18 | `数字人` | 本地数字人 Docker（HeyGem / Duix / Dify）报错 WSL 2 需更新 / GPU 显卡直通失败与 C 盘爆满 | [在线图解](https://aifix.us.ci/fixes/fix-18) · [文档](./docs/digital-human-fixes.md#digital-human-wsl-docker) |
| 19 | `AI编程/MCP` | Windows 配置 MCP Server（Cursor / Claude Code / Antigravity）报错 `spawn npx ENOENT` / 连接超时 | [在线图解](https://aifix.us.ci/fixes/fix-19) · [文档](./docs/ai-coding-mcp-fixes.md#ai-coding-mcp-npx) |
| 20 | `AI编程/MCP` | Windows 跑 Claude Code / OpenClaw / 本地 Agent 报错 PowerShell 禁止运行脚本 / 缺 Git Bash / 中文乱码 | [在线图解](https://aifix.us.ci/fixes/fix-20) · [文档](./docs/ai-coding-mcp-fixes.md#ai-coding-ps-gitbash) |
| 21 | `Ollama` | 明明有独显却只吃 CPU 不吃 GPU / 显存卸载不全 / 输出龟速排查（`ollama ps` + KV 量化） | [在线图解](https://aifix.us.ci/fixes/fix-21) · [文档](./docs/ollama-fixes.md#ollama-cpu-gpu-slow) |
| 22 | `Ollama` | Open WebUI / LM Studio / Dify 本地部署报错端口占用 `10048` 或 Docker 连不上本机 Ollama | [在线图解](https://aifix.us.ci/fixes/fix-22) · [文档](./docs/ollama-fixes.md#webui-port-docker-ollama) |
| 23 | `ComfyUI` | 显存够却提示 `Reconnecting` / `Error 500` 或算到一半进程崩溃消失（虚拟内存 + 显存锁死排查） | [在线图解 fix-23](https://aifix.us.ci/fixes/fix-23) |
| 24 | `CherryStudio` | Windows 配置内置 MCP 工具报 `Failed to install uv / bun` 或启动超时解决 | [在线图解 fix-24](https://aifix.us.ci/fixes/fix-24) |
| 25 | `ComfyUI` | 启动或导入 PyTorch 报错 `OSError: [WinError 1455]` 页面文件太小，无法完成操作排查 | [在线图解 fix-25](https://aifix.us.ci/fixes/fix-25) |
| 26 | `配音/角色` | GPT-SoVITS 报错 `RuntimeError: Failed to initialize Mecab` 或缺失 NLTK 词典解决 | [在线图解 fix-26](https://aifix.us.ci/fixes/fix-26) |
| 27 | `ComfyUI` | 导入工作流提示 `node types were not found` / 节点变红或 `IMPORT FAILED` 排查修复 | [在线图解 fix-27](https://aifix.us.ci/fixes/fix-27) |
| 28 | `AI编程/MCP` | Windows 下 Cursor / Claude Code 配好 MCP 却报 `fetch failed` / 没网络 / 证书校验失败排查 | [在线图解 fix-28](https://aifix.us.ci/fixes/fix-28) |
| 29 | `ComfyUI` | 提示 `VAE 无效` / 通道数不匹配（4 vs 16）或出图全黑花屏排查修复 | [在线图解 fix-29](https://aifix.us.ci/fixes/fix-29) |
| 30 | `配音/角色` | GPT-SoVITS 启动后 WebUI 网页打不开 / 报 `localhost is not accessible` 或 `0.0.0.0:9874` 拒连解决 | [在线图解 fix-30](https://aifix.us.ci/fixes/fix-30) |
| 31 | `ComfyUI` | DW 姿态预处理器（DWPose）报错下载超时、`INVALID_PROTOBUF` 或卡死不检测排查 | [在线图解 fix-31](https://aifix.us.ci/fixes/fix-31) |
| 32 | `AI编程/MCP` | Windows 装 Claude Code 报 WSL 启用失败 / Ubuntu 塞爆 C 盘迁移 D 盘与 Node 环境配置 | [在线图解 fix-32](https://aifix.us.ci/fixes/fix-32) |
| 33 | `ComfyUI` | KSampler（K采样器）报错 `mat1 and mat2 shapes cannot be multiplied` / 精度不匹配排查修复 | [在线图解 fix-33](https://aifix.us.ci/fixes/fix-33) |
| 34 | `Ollama` | 本地大模型 DeepSeek / Qwen 输出无限复读、思考停不下来或长文胡言乱语修复 | [在线图解 fix-34](https://aifix.us.ci/fixes/fix-34) |
| 35 | `ComfyUI` | 装在 D 盘为何 C 盘还是爆红？迁移 `HF_HOME` / `TORCH_HOME` 缓存与共享模型路径配置 | [在线图解 fix-35](https://aifix.us.ci/fixes/fix-35) |
| 36 | `AI编程/MCP` | Cursor / Claude Code 配本地数据库 MCP 报错 `ECONNREFUSED ::1` / `SQLITE_CANTOPEN` 排查 | [在线图解 fix-36](https://aifix.us.ci/fixes/fix-36) |
| 37 | `漫剧/视频` | ComfyUI 跑 Wan2.2 图生视频报错找不到 T5/ClipVision 或 8G~16G 显存卡死排查 | [在线图解 fix-37](https://aifix.us.ci/fixes/fix-37) |
| 38 | `AI编程/MCP` | VS Code / Cursor 配完 MCP 亮红灯 `0 tools` / `Client closed` / UTF-8 BOM 编码排查 | [在线图解 fix-38](https://aifix.us.ci/fixes/fix-38) |
| 39 | `Ollama` | Ollama 启动报 `could not connect` / 11434 端口被占(10013) 或 `ollama rm` 删模型不释放空间排查 | [在线图解 fix-39](https://aifix.us.ci/fixes/fix-39) |
| 40 | `AI编程/MCP` | Windows 原生装 Claude Code 报找不到 `claude` 命令 / npm `EPERM` 锁死与镜像部署 | [在线图解 fix-40](https://aifix.us.ci/fixes/fix-40) |
| 41 | `ComfyUI` | 24G/48G 显存报碎片假 OOM (`Allocation on device`) 或装新插件覆写 PyTorch CPU 版排查 | [在线图解 fix-41](https://aifix.us.ci/fixes/fix-41) |
| 42 | `配音/角色` | GPT-SoVITS / CosyVoice 参考音频报错 `torchaudio backend` / `AssertionError` / 中文路径排查 | [在线图解 fix-42](https://aifix.us.ci/fixes/fix-42) |
| 43 | `ComfyUI` | 黑框报错滚屏一闪而过怎么看？定位 `comfyui.log` 末尾栈与常见红字 3 步速查 | [在线图解 fix-43](https://aifix.us.ci/fixes/fix-43) |
| 44 | `CherryStudio` | 本地知识库上传 PDF / TXT 后检索空白、回答胡编或中文乱码排查 | [在线图解 fix-44](https://aifix.us.ci/fixes/fix-44) |
| 45 | `ComfyUI` | 高清放大 / Tiled Diffusion 报 CUDA OOM 与接缝格子纹排查修复 | [在线图解 fix-45](https://aifix.us.ci/fixes/fix-45) |
| 46 | `AI编程/MCP` | Claude Code 接第三方兼容 API 或本地 Ollama 报 `401/404` 与不读 `settings.json` 排查 | [在线图解 fix-46](https://aifix.us.ci/fixes/fix-46) |
| 47 | `漫剧/视频` | ComfyUI 加载 Wan2.2 双专家 GGUF 报架构不支持或第二阶段采样器卡死显存排查 | [在线图解 fix-47](https://aifix.us.ci/fixes/fix-47) |
| 48 | `配音/角色` | GPT-SoVITS FunASR 离线打标报错或训练报 `CUDA device-side assert` / `FP16 NaN` 排查修复 | [在线图解 fix-48](https://aifix.us.ci/fixes/fix-48) |
| 49 | `ComfyUI` | ComfyUI 接 Ollama 看图反推提示词后生图爆显存 OOM 或显存不释放排查（`keep_alive=0`） | [在线图解 fix-49](https://aifix.us.ci/fixes/fix-49) |
| 50 | `AI编程/MCP` | Windows Codex 客户端升级卡死在「完成 Windows 设置」/ OAuth 转圈与 `config.toml` 排查 | [在线图解 fix-50](https://aifix.us.ci/fixes/fix-50) |
| 51 | `ComfyUI` | 更新后启动报错 `No module named 'comfy_aimdo'`（缺 aimod / `comfy-aimdo`）一键修复 | [在线图解 fix-51](https://aifix.us.ci/fixes/fix-51) |
| 52 | `AI编程/MCP` | Windows 配置 OpenCode 接本地 Ollama 报模型未识别、上下文溢出与连接失败排查 | [在线图解 fix-52](https://aifix.us.ci/fixes/fix-52) |
| 53 | `Ollama` | Ollama 程序本体强制装在 C 盘 `AppData` 占满数 GB 与升级还原回 C 盘排查（`/DIR`） | [在线图解 fix-53](https://aifix.us.ci/fixes/fix-53) |
| 54 | `AI编程/MCP` | Claude Code 报错先跑 `claude doctor`：企业证书 `NODE_EXTRA_CA_CERTS` 与引导卡死排查 | [在线图解 fix-54](https://aifix.us.ci/fixes/fix-54) |
| 55 | `漫剧/视频` | MAGI-2 / Wan2GP 报 Profile OOM、`torch.compile` 爆显存与提交内存溢出排查 | [在线图解 fix-55](https://aifix.us.ci/fixes/fix-55) |
| 56 | `AI编程/MCP` | Claude Code 终端报错 `403 / 503`、`Socket closed` 长流断连与终端代理排查 | [在线图解 fix-56](https://aifix.us.ci/fixes/fix-56) |
| 57 | `数字人口播` | ComfyUI 跑 InfiniteTalk 报 `wav2vec2 output_attentions` SDPA 冲突与显存 OOM 排查 | [在线图解 fix-57](https://aifix.us.ci/fixes/fix-57) |
| 58 | `AI编程/MCP` | Windows 配 Claude Code Hook 与 `.sh` 报 `Permission denied` / `\r` 换行及 Git Bash 路径排查 | [在线图解 fix-58](https://aifix.us.ci/fixes/fix-58) |
| 59 | `Ollama` | 浏览器插件/前端调用 Ollama 本地 API 报 `403 Forbidden (CORS)` 与 `/v1` 接口 `404` 排查 | [在线图解 fix-59](https://aifix.us.ci/fixes/fix-59) |
| 60 | `ComfyUI` | Windows 用 `git clone`/Manager 装插件报 `Filename too long` / `dubious ownership` / `schannel` 排查 | [在线图解 fix-60](https://aifix.us.ci/fixes/fix-60) |

---

## 项目目录说明

```text
windows-local-ai-fix/
├── .github/workflows/ci.yml # CI 自动校验脚本安全规则与文档链接
├── .gitattributes           # 强制 .bat/.cmd 使用 CRLF，其余文本统一 LF
├── LICENSE                  # MIT 开源协议
├── CONTRIBUTING.md          # 贡献与脚本安全规范
├── README.md                # 中文项目总览与排错直达索引
├── README.en.md             # 英文项目总览
├── scripts/                 # 3 个 Windows 排错脚本 + Issue 批量发布脚本
├── docs/                    # 8 份深度排错文档（配高清图解）
├── issues/                  # 结构化 SEO GitHub Issue 模板数据
└── site/                    # Cloudflare Pages 零外部依赖静态镜像站（含 60 张高清 SVG 图解与 60 个独立详情页）
```

---

## 省事工具包 & 1v1 远程环境排错说明

如果不想自己逐条排查，或环境冲突较复杂希望直接一次跑通：

- **省事资料包 / 离线排错工具集（夸克网盘）**：https://pan.quark.cn/s/e7aa2368122e
- **自媒体免年费工具箱（双平台排版制卡器 / Media Toolkit）**：[https://aifix.us.ci/tools](https://aifix.us.ci/tools)
- **1v1 远程环境排错（透明价目与自助预约单）**：[https://aifix.us.ci/remote](https://aifix.us.ci/remote)

> **明确服务边界**：1v1 远程排错**仅限本地 AI 环境安装、报错修复与跑通首条对话 / 首张出图，不接定制开发与模型训练**。建议联系前先运行 `check-ai-env.bat` 截图留存，大幅缩短定位时间。
