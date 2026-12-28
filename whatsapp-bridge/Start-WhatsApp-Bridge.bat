@echo off
title Vampiee WhatsApp Bridge - KEEP OPEN
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-WhatsApp-Bridge.ps1"
pause
