# Windows Local AI Fix

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![CI](https://github.com/huhu997/windows-local-ai-fix/actions/workflows/ci.yml/badge.svg)](https://github.com/huhu997/windows-local-ai-fix/actions/workflows/ci.yml)

**English** | [简体中文](./README.md)

An open-source diagnostic toolkit and structured troubleshooting knowledge base for running local AI stacks on Windows (**Ollama**, **ComfyUI**, **CUDA & PyTorch**, **Cherry Studio**, **AI video/audio pipelines**, **Digital Humans**, and **AI coding MCP servers**).

- **Live Mirror & Searchable Docs**: https://aifix.us.ci
- **Repository**: https://github.com/huhu997/windows-local-ai-fix

---

## Why This Project Exists

Running local AI tooling on Windows frequently breaks due to CUDA/driver mismatches (e.g., RTX 50-series `sm_120` kernels), low-VRAM OOM errors, C-drive model bloat, PowerShell execution policy / UTF-8 encoding glitches, and fragmented environment paths. Community searches are often cluttered with outdated posts or opaque third-party "one-click" installers.

This project enforces three strict engineering principles:

1. **Official & Transparent Solutions**: All fixes rely on official NVIDIA, PyTorch, Ollama, Git, and Python/PyPI workflows.
2. **Auditable, Non-Destructive Scripts**: Every `.bat` utility is plain UTF-8 text (`chcp 65001`, CRLF via `.gitattributes`), never deletes user files automatically, never writes destructive registry keys, and avoids the deprecated Windows 11 `wmic` utility.
3. **Structured Real-World Coverage**: Covers **36 high-frequency Windows local AI failures** with exact error strings, root causes, copy-paste commands, verification criteria, and SVG diagnostic flowcharts.

---

## Diagnostic & Utility Scripts (`scripts/`)

| Script | Purpose | Safety Guarantees |
| :--- | :--- | :--- |
| [`scripts/check-ai-env.bat`](./scripts/check-ai-env.bat) | **One-click environment audit**: inspects NVIDIA GPU/driver/VRAM, `nvcc`, Python, Git, Ollama & `OLLAMA_MODELS`, and free C: drive space | Strictly read-only; zero system mutations |
| [`scripts/move-ollama-models.bat`](./scripts/move-ollama-models.bat) | **Safe Ollama model migration**: sets `OLLAMA_MODELS` and copies existing models off `C:` using `robocopy` | Copy-only; never auto-deletes the original directory |
| [`scripts/set-pip-mirror.bat`](./scripts/set-pip-mirror.bat) | **PyPI mirror switcher**: switches between Tsinghua/Aliyun mirrors or resets to official PyPI, then verifies via `pip config list` | User-scoped `pip config` only |

---

## Troubleshooting Knowledge Base (`docs/`)

| Module | Covered Topics | Document |
| :--- | :--- | :--- |
| **Ollama** | Migrating models off `C:` (`OLLAMA_MODELS`), pull `EOF` / timeouts, GPU-offload vs CPU-only slowness, Open WebUI / LM Studio / Dify port conflicts | [`docs/ollama-fixes.md`](./docs/ollama-fixes.md) |
| **CUDA & PyTorch** | RTX 50-series `sm_120` (`no kernel image available`), `torch.cuda.is_available() == False`, Python/Git/pip PATH fixes | [`docs/cuda-pytorch-fixes.md`](./docs/cuda-pytorch-fixes.md) |
| **ComfyUI** | Startup crashes (`Torch not compiled with CUDA enabled`), 8GB/12GB VRAM OOM (`--lowvram`/`--medvram`), ComfyUI-Manager GitHub timeouts | [`docs/comfyui-fixes.md`](./docs/comfyui-fixes.md) |
| **Cherry Studio & Local KB** | `Connection Refused` (`OLLAMA_HOST=0.0.0.0`), local Embedding errors & dimension mismatches | [`docs/cherry-studio-kb.md`](./docs/cherry-studio-kb.md) |
| **AI Video Pipelines** | Wan2.1/2.2 & HunyuanVideo `triton`/`SageAttention` build issues, 8GB–16GB GGUF + BlockSwap + tiled VAE, FFmpeg / VHS audio export | [`docs/comic-video-fixes.md`](./docs/comic-video-fixes.md) |
| **Voice Clone & Character Consistency** | InsightFace / PuLID `VC++ 14.0` & ONNX GPU fallback, GPT-SoVITS / CosyVoice / IndexTTS `cudnn`/`pynini`, HuggingFace timeouts & NumPy 2.x conflicts | [`docs/voice-clone-fixes.md`](./docs/voice-clone-fixes.md) |
| **Digital Humans & Docker** | MuseTalk / LivePortrait / LatentSync lip-sync dependencies, WSL 2 GPU passthrough & Docker disk bloat | [`docs/digital-human-fixes.md`](./docs/digital-human-fixes.md) |
| **AI Coding & MCP on Windows** | MCP Server `spawn npx ENOENT` / connection timeouts (Cursor / Claude Code / Codex / Antigravity), PowerShell execution policies & UTF-8 encoding | [`docs/ai-coding-mcp-fixes.md`](./docs/ai-coding-mcp-fixes.md) |

---

## Repository Structure

```text
windows-local-ai-fix/
├── .github/workflows/ci.yml  # Automated script safety & docs link validation
├── .gitattributes            # Enforces CRLF for .bat/.cmd and LF for docs/web
├── LICENSE                   # MIT License
├── CONTRIBUTING.md           # Contribution & script safety guidelines
├── README.md                 # Chinese documentation index
├── README.en.md              # English documentation index
├── scripts/                  # Auditable Windows diagnostic & utility scripts
├── docs/                     # 8 deep-dive troubleshooting guides + 36 standalone fix pages in site/fixes/
├── issues/                   # Structured issue templates & diagnostic metadata
└── site/                     # Zero-dependency static site (Cloudflare Pages)
```

---

## Contributing

Contributions, new Windows error reports, and script improvements are welcome! Please read [`CONTRIBUTING.md`](./CONTRIBUTING.md) before opening a pull request. All PRs are validated by GitHub Actions to guarantee script safety rules and link integrity.

## License

Released under the [MIT License](./LICENSE).
