<#
.SYNOPSIS
    批量将 issues/issues-data.json 中的 10 个本地 AI 排错主题发布为 GitHub Issues。
.DESCRIPTION
    默认处于 -DryRun 预览模式，仅打印将要创建的 Label 与 Issue 标题，不调用 GitHub 写入 API。
    传入 -Execute 参数后才会检查 gh 登录态、补建缺失 Label 并逐条发布（每条间隔 2 秒防限流）。
.EXAMPLE
    .\scripts\publish-issues.ps1
    .\scripts\publish-issues.ps1 -DryRun
    .\scripts\publish-issues.ps1 -Execute
#>
[CmdletBinding()]
param(
    [switch]$DryRun,
    [switch]$Execute,
    [string]$DataFile = "",
    [string]$Repo = ""
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($DataFile)) {
    $scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
    $DataFile = Join-Path (Split-Path $scriptDir -Parent) "issues\issues-data.json"
}

# 默认开启预览模式；仅当显式传入 -Execute 且未同时指定 -DryRun 时才真正执行
$isDryRun = $true
if ($Execute -and -not $DryRun) {
    $isDryRun = $false
}

if (-not (Test-Path -LiteralPath $DataFile)) {
    Write-Error "找不到数据文件: $DataFile"
    exit 1
}

$rawJson = Get-Content -LiteralPath $DataFile -Raw -Encoding UTF8
$issues = $rawJson | ConvertFrom-Json

if (-not $issues -or $issues.Count -eq 0) {
    Write-Error "issues-data.json 中没有可发布的 Issue 条目。"
    exit 1
}

$labelMeta = @{
    "Ollama"       = @{ Color = "0E8A16"; Description = "Ollama 模型部署、C盘迁移与网络拉取排查" }
    "ComfyUI"      = @{ Color = "1D76DB"; Description = "ComfyUI 启动闪退、显存优化与 Manager 插件排查" }
    "CUDA/PyTorch" = @{ Color = "D93F0B"; Description = "NVIDIA 显卡、CUDA 驱动与 PyTorch 兼容性排查" }
    "CherryStudio" = @{ Color = "5319E7"; Description = "Cherry Studio 连接本地模型与知识库 Embedding 排查" }
    "Python/Git"   = @{ Color = "006B75"; Description = "Windows Python、pip 镜像、HF 下载与 Git 环境排查" }
    "漫剧/视频"     = @{ Color = "C2185B"; Description = "AI 漫剧、Wan2.2/Hunyuan 视频生成、Triton 与 FFmpeg 排查" }
    "配音/角色"     = @{ Color = "8B5CF6"; Description = "GPT-SoVITS/CosyVoice 声音克隆与 InsightFace/PuLID 角色一致排查" }
    "数字人"        = @{ Color = "0284C7"; Description = "MuseTalk/LivePortrait/HeyGem 数字人口播、唇形同步与 Docker GPU 排查" }
    "AI编程/MCP"    = @{ Color = "0F766E"; Description = "Cursor/Claude Code/OpenClaw MCP Server、PowerShell 与 Git Bash 排查" }
}

$requiredLabels = New-Object System.Collections.Generic.HashSet[string]
foreach ($item in $issues) {
    foreach ($lbl in $item.labels) {
        [void]$requiredLabels.Add([string]$lbl)
    }
}

Write-Host "============================================================" -ForegroundColor Cyan
if ($isDryRun) {
    Write-Host "  [DRY-RUN 预览模式] 仅预览将要创建的标签和 Issue，不会修改 GitHub" -ForegroundColor Yellow
} else {
    Write-Host "  [EXECUTE 执行模式] 即将向 GitHub 仓库批量创建标签与 Issue" -ForegroundColor Green
}
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "数据文件: $DataFile (共 $($issues.Count) 条 Issue)"
Write-Host ""

Write-Host "将确保存在以下 Labels:" -ForegroundColor White
foreach ($lbl in ($requiredLabels | Sort-Object)) {
    $desc = if ($labelMeta.ContainsKey($lbl)) { $labelMeta[$lbl].Description } else { "Windows Local AI Fix" }
    Write-Host "  - $lbl : $desc"
}
Write-Host ""

Write-Host "将发布的 Issue 列表:" -ForegroundColor White
$index = 1
foreach ($item in $issues) {
    $lblText = ($item.labels -join ", ")
    Write-Host ("  [{0:D2}] {1}  [Labels: {2}]" -f $index, $item.title, $lblText)
    $index++
}
Write-Host ""

if ($isDryRun) {
    Write-Host "[预览结束] 如确认无误，请运行以下命令正式发布：" -ForegroundColor Yellow
    Write-Host "  .\scripts\publish-issues.ps1 -Execute" -ForegroundColor Cyan
    exit 0
}

# 检查 gh CLI 与登录态
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Error "未检测到 GitHub CLI (gh)。请先安装 https://cli.github.com/ 并执行 gh auth login。"
    exit 1
}

Write-Host "正在检查 gh 登录状态..." -ForegroundColor Cyan
& gh auth status
if ($LASTEXITCODE -ne 0) {
    Write-Error "gh 未登录，请先运行 gh auth login。"
    exit 1
}

$repoArgs = @()
if (-not [string]::IsNullOrWhiteSpace($Repo)) {
    $repoArgs = @("--repo", $Repo)
}

# 获取现有 Label 列表并补建缺失标签
Write-Host "正在同步仓库 Labels..." -ForegroundColor Cyan
$existingJson = & gh label list --limit 100 --json name @repoArgs
if ($LASTEXITCODE -ne 0) {
    Write-Error "读取仓库 Label 失败。请确认当前目录已关联 GitHub 远程仓库，或通过 -Repo owner/repo 指定。"
    exit 1
}

$existingSet = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)
foreach ($obj in ($existingJson | ConvertFrom-Json)) {
    [void]$existingSet.Add([string]$obj.name)
}

foreach ($lbl in ($requiredLabels | Sort-Object)) {
    if (-not $existingSet.Contains($lbl)) {
        $color = if ($labelMeta.ContainsKey($lbl)) { $labelMeta[$lbl].Color } else { "0366D6" }
        $desc  = if ($labelMeta.ContainsKey($lbl)) { $labelMeta[$lbl].Description } else { "Windows Local AI Fix" }
        Write-Host "  创建缺失 Label: $lbl" -ForegroundColor Green
        & gh label create $lbl --color $color --description $desc @repoArgs
        if ($LASTEXITCODE -ne 0) {
            Write-Warning "创建 Label [$lbl] 失败，将继续尝试后续操作。"
        }
    } else {
        Write-Host "  Label 已存在: $lbl" -ForegroundColor DarkGray
    }
}

Write-Host ""
Write-Host "开始逐条发布 Issues（每条间隔 2 秒防限流）..." -ForegroundColor Cyan

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$count = 0
foreach ($item in $issues) {
    $count++
    $tempFile = [System.IO.Path]::GetTempFileName()
    try {
        [System.IO.File]::WriteAllText($tempFile, [string]$item.body, $utf8NoBom)

        $cmdArgs = @("issue", "create", "--title", [string]$item.title, "--body-file", $tempFile)
        foreach ($lbl in $item.labels) {
            $cmdArgs += @("--label", [string]$lbl)
        }
        $cmdArgs += $repoArgs

        Write-Host ("[{0:D2}/{1:D2}] 发布: {2}" -f $count, $issues.Count, $item.title) -ForegroundColor White
        $url = & gh @cmdArgs
        if ($LASTEXITCODE -ne 0) {
            Write-Warning "第 $count 条发布失败: $($item.title)"
        } else {
            Write-Host "  已发布: $url" -ForegroundColor Green
        }
    }
    finally {
        if (Test-Path -LiteralPath $tempFile) {
            Remove-Item -LiteralPath $tempFile -Force -ErrorAction SilentlyContinue
        }
    }

    if ($count -lt $issues.Count) {
        Start-Sleep -Seconds 2
    }
}

Write-Host ""
Write-Host "全部 Issue 批量发布流程执行完毕。" -ForegroundColor Green
