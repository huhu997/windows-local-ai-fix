@echo off
chcp 65001 >nul
setlocal EnableExtensions

title Ollama 模型安全迁移工具 (移出 C 盘) - windows-local-ai-fix

echo ============================================================
echo   Ollama 模型安全迁移工具（只复制，绝不自动删除原目录）
echo ============================================================
echo.
echo [重要提醒]
echo   开始前请务必在 Windows 右下角任务栏托盘中，
echo   右键 Ollama 图标并点击 "Quit Ollama" 彻底退出后台服务！
echo   否则模型文件可能被占用，导致复制不完整或环境变量不生效。
echo.

powershell -NoProfile -Command "if (Get-Process -Name 'ollama','ollama app' -ErrorAction SilentlyContinue) { Write-Output '[提示] 检测到 Ollama 进程仍在运行！建议先彻底退出 Ollama 再继续。' } else { Write-Output '[检测通过] 当前未发现运行中的 Ollama 进程。' }"
echo.

set "TARGET_DIR="
set /p "TARGET_DIR=请输入新的模型存放目录（例如 D:\OllamaModels），直接回车取消: "

if not defined TARGET_DIR (
    echo.
    echo [已取消] 输入为空，未做任何修改。
    echo.
    pause
    exit /b 0
)

:: 去除用户输入可能包含的双引号
set "TARGET_DIR=%TARGET_DIR:"=%"

:: 校验去除空白后是否为空
for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "$p = '%TARGET_DIR%'.Trim().TrimEnd('\'); if ([string]::IsNullOrWhiteSpace($p)) { Write-Output '__EMPTY__' } elseif ($p -match '^[A-Za-z]:$') { Write-Output '__ROOT__' } else { Write-Output $p }"`) do set "CLEAN_DIR=%%i"

if "%CLEAN_DIR%"=="__EMPTY__" (
    echo.
    echo [错误] 目标目录不能为空，已中止操作。
    echo.
    pause
    exit /b 1
)

if "%CLEAN_DIR%"=="__ROOT__" (
    echo.
    echo [错误] 请指定具体的子文件夹（例如 D:\OllamaModels），不要直接填盘符根目录。
    echo.
    pause
    exit /b 1
)

set "TARGET_DIR=%CLEAN_DIR%"
set "SOURCE_DIR=%USERPROFILE%\.ollama\models"

if /I "%TARGET_DIR%"=="%SOURCE_DIR%" (
    echo.
    echo [提示] 目标目录与当前默认目录一致，无需迁移。
    echo.
    pause
    exit /b 0
)

echo.
echo [步骤 1/3] 检查并创建目标目录: %TARGET_DIR%
if not exist "%TARGET_DIR%" (
    mkdir "%TARGET_DIR%"
    if errorlevel 1 (
        echo [错误] 无法创建目标目录 "%TARGET_DIR%"，请检查盘符是否存在或权限是否足够。
        echo.
        pause
        exit /b 1
    )
    echo   已成功创建目录。
) else (
    echo   目标目录已存在，将直接复用。
)

echo.
echo [步骤 2/3] 写入用户环境变量 OLLAMA_MODELS
setx OLLAMA_MODELS "%TARGET_DIR%" >nul
if errorlevel 1 (
    echo [错误] 写入环境变量 OLLAMA_MODELS 失败。
    echo.
    pause
    exit /b 1
)
echo   已成功设置用户环境变量: OLLAMA_MODELS=%TARGET_DIR%

echo.
echo [步骤 3/3] 检查默认 C 盘模型目录并执行安全复制
if exist "%SOURCE_DIR%" (
    echo   检测到默认模型目录: %SOURCE_DIR%
    echo   正在使用 robocopy 安全复制到 %TARGET_DIR%（过程保留原文件）...
    echo.
    robocopy "%SOURCE_DIR%" "%TARGET_DIR%" /E /COPY:DAT /R:2 /W:3 /MT:4
    if errorlevel 8 (
        echo.
        echo [警告] 复制过程中出现错误（robocopy 返回码 ^>= 8）。
        echo   请确认已彻底退出 Ollama，且目标磁盘剩余空间充足后重试。
        echo   原目录 %SOURCE_DIR% 未做任何删除，请放心。
        echo.
        pause
        exit /b 1
    )
    echo.
    echo ============================================================
    echo   迁移复制完成！（原 C 盘目录未自动删除，保障数据安全）
    echo ============================================================
    echo   后续验证步骤：
    echo   1. 重新启动 Ollama 客户端（务必重新打开，让新环境变量生效）。
    echo   2. 打开新终端执行命令: ollama list
    echo   3. 确认模型列表完整且运行对话正常后，再手动删除旧目录释放空间：
    echo      %SOURCE_DIR%
) else (
    echo   未检测到默认旧目录 %SOURCE_DIR%，无需复制旧文件。
    echo.
    echo ============================================================
    echo   环境变量配置完成！
    echo ============================================================
    echo   请重启 Ollama 客户端，之后新拉取的模型将直接下载到：
    echo      %TARGET_DIR%
)

echo.
pause
endlocal
