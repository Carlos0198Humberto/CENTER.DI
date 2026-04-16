@echo off
echo.
echo  ==========================================
echo   CENTER.DI - Instalador de dependencias
echo  ==========================================
echo.

:: Verificar Node.js
where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js no esta instalado.
    echo Descargalo en: https://nodejs.org  (version LTS)
    pause
    exit /b 1
)

for /f "tokens=*" %%i in ('node -v') do set NODE_VER=%%i
echo [OK] Node.js encontrado: %NODE_VER%
echo.

:: Eliminar carpeta de node_modules vieja si existe (limpieza)
if exist "node_modules\better-sqlite3" (
    echo [!] Eliminando instalacion anterior de better-sqlite3...
    rmdir /s /q "node_modules\better-sqlite3" 2>nul
)

:: Instalar dependencias raiz (--no-audit evita el codigo de error por vulnerabilidades)
echo Instalando dependencias del servidor...
call npm install --no-audit --no-fund
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] Fallo la instalacion. Revisa los mensajes de arriba.
    pause
    exit /b 1
)
echo [OK] Dependencias del servidor listas.
echo.

:: Instalar dependencias del cliente React
echo Instalando dependencias del cliente React...
cd client
call npm install --no-audit --no-fund
cd ..
echo [OK] Dependencias del cliente listas.
echo.

:: Crear carpetas de datos
if not exist "datos\beneficiarios" mkdir "datos\beneficiarios"
if not exist "datos\fotos" mkdir "datos\fotos"
if not exist "datos\fotos_beneficiarios" mkdir "datos\fotos_beneficiarios"
if not exist "datos\documentos" mkdir "datos\documentos"
if not exist "datos\documentos_generados" mkdir "datos\documentos_generados"
if not exist "datos\empleados" mkdir "datos\empleados"
echo [OK] Carpetas de datos creadas.
echo.

echo  ==========================================
echo   Instalacion completada con exito!
echo.
echo   Ahora ejecuta: iniciar-dev.bat
echo.
echo   Usuario inicial: admin
echo   Contrasena:      admin123
echo  ==========================================
echo.
pause
