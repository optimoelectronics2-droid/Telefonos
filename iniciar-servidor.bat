@echo off
title Catalogo Trifusion - Servidor
cd /d "%~dp0"
echo ============================================
echo   Servidor del catalogo - Trifusion
echo   Abre el navegador en: http://localhost:8080
echo   Cierra esta ventana para apagar el servidor
echo ============================================
echo.
node server.js
echo.
echo El servidor se cerro. Si ves un error de puerto
echo en uso, cierra la otra ventana del servidor.
pause
