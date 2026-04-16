@echo off
echo.
echo  CENTER.DI - Iniciando modo desarrollo...
echo.

:: Verificar dependencias del servidor
if not exist "node_modules\express" (
    echo [!] Instalando dependencias del servidor...
    call npm install --no-audit --no-fund
    echo [OK] Servidor listo.
    echo.
)

:: Verificar dependencias del cliente
if not exist "client\node_modules\react" (
    echo [!] Instalando dependencias del cliente React...
    cd client
    call npm install --no-audit --no-fund
    cd ..
    echo [OK] Cliente listo.
    echo.
)

:: Crear carpetas de datos si no existen
if not exist "datos\fotos" mkdir "datos\fotos"
if not exist "datos\documentos" mkdir "datos\documentos"
if not exist "datos\empleados" mkdir "datos\empleados"
if not exist "datos\beneficiarios" mkdir "datos\beneficiarios"
if not exist "datos\fotos_beneficiarios" mkdir "datos\fotos_beneficiarios"
if not exist "datos\documentos_generados" mkdir "datos\documentos_generados"

:: Compilar React si no existe el build (necesario para acceso movil en puerto 3000)
if not exist "client\dist\index.html" (
    echo [!] Compilando cliente React...
    echo     Esto puede tardar 1-2 minutos la primera vez.
    cd client
    call npm run build
    cd ..
    if %ERRORLEVEL% neq 0 (
        echo [ADVERTENCIA] El build fallo, la app funcionara solo en ventana Electron.
    ) else (
        echo [OK] Cliente compilado. Acceso movil habilitado en puerto 3000.
    )
    echo.
)

echo [OK] Todo listo. Iniciando CENTER.DI...
echo (Espera unos segundos, se abrira una ventana de Electron)
echo.

set NODE_ENV=development
npm run dev
pause
