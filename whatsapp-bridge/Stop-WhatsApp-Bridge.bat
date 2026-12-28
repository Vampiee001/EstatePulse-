@echo off
title Stop Vampiee WhatsApp Bridge
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Stop-WhatsApp-Bridge.ps1"
