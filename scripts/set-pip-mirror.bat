@echo off
chcp 65001 >nul
setlocal EnableExtensions

title Python pip 国内镜像源切换器 - windows-local-ai-fix

echo ============================================================
echo   Python pip 国内镜像源一键切换工具
echo ============================================================
echo.

set "PIP_CMD="
where pip >nul 2>&1
if %errorlevel%==0 (
    set "PIP_CMD=pip"
) else (
    where python >nul 2>&1
    if %errorlevel%==0 (
        python -m pip --version >nul 2>&1
        if %errorlevel%==0 (
            set "PIP_CMD=python -m pip"
        )
    )
)

if not defined PIP_CMD (
    echo [错误] 未检测到可用的 pip 或 python -m pip 命令！
    echo 请先安装 Python 并勾选 "Add Python to PATH"，然后重新运行本脚本。
    echo.
    pause
    exit /b 1
)

echo [检测通过] 使用命令: %PIP_CMD%
%PIP_CMD% --version
echo.
echo 请选择要执行的操作：
echo   1. 切换为清华大学 PyPI 镜像源 (推荐，国内高速稳定)
echo   2. 切换为阿里云 PyPI 镜像源 (国内高速备用)
echo   3. 恢复官方默认源（删除 global.index-url 配置）
echo.

set "CHOICE="
set /p "CHOICE=请输入选项编号 (1 / 2 / 3) 并按回车: "

if "%CHOICE%"=="1" (
    echo.
    echo 正在切换为清华大学 PyPI 镜像源...
    %PIP_CMD% config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple
    if errorlevel 1 (
        echo [错误] 设置清华源失败。
        echo.
        pause
        exit /b 1
    )
    echo [成功] 已切换为清华大学 PyPI 镜像源。
) else if "%CHOICE%"=="2" (
    echo.
    echo 正在切换为阿里云 PyPI 镜像源...
    %PIP_CMD% config set global.index-url https://mirrors.aliyun.com/pypi/simple/
    if errorlevel 1 (
        echo [错误] 设置阿里云源失败。
        echo.
        pause
        exit /b 1
    )
    echo [成功] 已切换为阿里云 PyPI 镜像源。
) else if "%CHOICE%"=="3" (
    echo.
    echo 正在恢复 pip 官方默认源（移除 global.index-url）...
    %PIP_CMD% config unset global.index-url >nul 2>&1
    echo [完成] 已尝试移除 global.index-url（若原本未配置则保持官方默认）。
) else (
    echo.
    echo [提示] 无效选项 "%CHOICE%"，未做任何修改。
    echo.
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   当前 pip 配置验证 (pip config list)
echo ============================================================
%PIP_CMD% config list
echo.
pause
endlocal
