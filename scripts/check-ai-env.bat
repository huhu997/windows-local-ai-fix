@echo off
chcp 65001 >nul
setlocal EnableExtensions

title Windows 本地 AI 环境一键体检 - windows-local-ai-fix

echo ============================================================
echo   Windows 本地 AI 环境一键体检工具 (只读检测，无任何修改)
echo ============================================================
echo.

echo [1/6] NVIDIA 显卡型号 / 驱动版本 / 总显存
where nvidia-smi >nul 2>&1
if %errorlevel%==0 (
    nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader
) else (
    echo   未检测到 nvidia-smi。请确认已安装 NVIDIA 独显并正确安装官方显卡驱动。
)
echo.

echo [2/6] CUDA Toolkit (nvcc --version)
where nvcc >nul 2>&1
if %errorlevel%==0 (
    nvcc --version
) else (
    echo   未检测到 nvcc（未安装系统级 CUDA Toolkit 或未加入 PATH）。
    echo   说明：若仅使用 PyTorch 自带 CUDA 运行时，通常无需单独装完整 CUDA Toolkit。
)
echo.

echo [3/6] 全局 Python 版本
where python >nul 2>&1
if %errorlevel%==0 (
    python --version
    for /f "delims=" %%i in ('where python 2^>nul') do echo   路径: %%i
) else (
    echo   未检测到全局 python 命令（请检查是否勾选 Add Python to PATH）。
)
echo.

echo [4/6] Git 版本
where git >nul 2>&1
if %errorlevel%==0 (
    git --version
) else (
    echo   未检测到 git 命令（请安装 Git for Windows 并重新打开终端）。
)
echo.

echo [5/6] Ollama 版本及 OLLAMA_MODELS 环境变量
where ollama >nul 2>&1
if %errorlevel%==0 (
    ollama --version
) else (
    echo   未检测到 ollama 命令（如刚安装请重启终端或确认已安装 Ollama）。
)
for /f "usebackq delims=" %%m in (`powershell -NoProfile -Command "$v = [Environment]::GetEnvironmentVariable('OLLAMA_MODELS','User'); if ([string]::IsNullOrWhiteSpace($v)) { $v = [Environment]::GetEnvironmentVariable('OLLAMA_MODELS','Machine') }; if ([string]::IsNullOrWhiteSpace($v)) { Write-Output '__UNSET__' } else { Write-Output $v }"`) do set "OLLAMA_DIR=%%m"
if "%OLLAMA_DIR%"=="__UNSET__" (
    echo   OLLAMA_MODELS: 未设置（当前将使用默认 C 盘路径：%USERPROFILE%\.ollama\models）
) else (
    echo   OLLAMA_MODELS: %OLLAMA_DIR%
)
echo.

echo [6/6] C 盘剩余可用空间
powershell -NoProfile -Command "$drive = Get-PSDrive -Name C; $freeGB = [math]::Round($drive.Free / 1GB, 2); $totalGB = [math]::Round(($drive.Used + $drive.Free) / 1GB, 2); Write-Output ('  C 盘剩余可用空间: ' + $freeGB + ' GB / 总容量约 ' + $totalGB + ' GB')"
echo.

echo ============================================================
echo   体检完成！你可以直接截图当前窗口，用于自查报错或寻求远程排查。
echo ============================================================
echo.
pause
endlocal
