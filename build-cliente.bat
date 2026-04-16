@echo off
echo.
echo  ==========================================
echo   CENTER.DI - Compilar para acceso movil
echo  ==========================================
echo.
echo  Esto compilara el cliente React para que
echo  puedas acceder desde celulares via WiFi.
echo.

cd /d "%~dp0client"

echo [1/2] Compilando React...
call npm run build
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] Fallo la compilacion. Revisa los mensajes de arriba.
    pause
    exit /b 1
)

echo.
echo [2/2] Build completado exitosamente.
echo.
echo  ==========================================
echo   LISTO! Ahora puedes acceder desde:
echo.
echo   Escritorio:  http://localhost:3000
echo   Celulares:   http://TU-IP-LOCAL:3000
echo                (misma red WiFi)
echo.
echo   Reinicia la aplicacion para aplicar
echo   los cambios.
echo  ==========================================
echo.
pause
