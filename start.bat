@echo off
chcp 65001 > nul
title NIKKE 超载洗词条最优建议软件 - 桌面启动器

echo ========================================================
echo   NIKKE 超载洗词条最优建议软件 (2026.09 最新机制版)
echo   正在启动原生桌面应用，请稍候...
echo ========================================================

where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [错误] 未在系统环境变量 PATH 中找到 Python 3.12+。
    echo 请确认 Python 已正确安装并勾选 Add Python to PATH。
    pause
    exit /b 1
)

cd /d "%~dp0"
python main.py

if %errorlevel% neq 0 (
    echo.
    echo 桌面窗体已退出或发生错误，按任意键关闭窗口...
    pause >nul
)
