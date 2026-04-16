# CENTER.DI — Sistema de Gestión para Centro de Desarrollo Infantil

Aplicación de escritorio (.exe) con acceso complementario desde celular vía red WiFi local.
Construida con **Electron.js + React.js + Node.js/Express + SQLite**.

---

## Requisitos previos

- **Node.js** v18 o superior — [Descargar aquí](https://nodejs.org) (versión LTS)
- Windows 10 o superior
- Red WiFi local (para acceso desde celulares)

---

## Instalación paso a paso

### 1. Instalar dependencias
Haz doble clic en **`install.bat`** y espera a que termine.

Esto instalará automáticamente todos los paquetes necesarios.

### 2. Iniciar la aplicación (modo desarrollo)
Haz doble clic en **`iniciar-dev.bat`**

O desde la terminal:
```bash
npm run dev
```

### 3. Credenciales iniciales
| Campo      | Valor     |
|-----------|-----------|
| Usuario   | `admin`   |
| Contraseña| `admin123`|

**Importante:** Cambia la contraseña del administrador después del primer inicio de sesión.

---

## Estructura del proyecto

```
center-di/
├── electron/           ← Proceso principal de Electron
│   ├── main.js
│   └── preload.js
├── server/             ← Servidor Express (API REST)
│   ├── index.js
│   ├── database.js     ← SQLite + creación de tablas
│   ├── routes/         ← Endpoints de la API
│   └── middleware/
├── client/             ← Interfaz React (escritorio y móvil)
│   └── src/
│       ├── pages/
│       ├── components/
│       ├── context/
│       └── hooks/
├── datos/              ← Archivos locales (fotos, documentos)
├── install.bat         ← Instalador Windows
└── iniciar-dev.bat     ← Inicio rápido
```

---

## Acceso desde celular

Al iniciar la app, en el panel de inicio verás algo como:

```
📱 Acceso desde celular:
   http://192.168.1.45:3000
```

Los celulares deben estar conectados a la **misma red WiFi** que la PC.
Simplemente abren esa dirección en el navegador (Chrome, Firefox, etc.).

---

## Roles del sistema

| Rol          | Descripción                                        |
|--------------|----------------------------------------------------|
| `superadmin` | Control total, gestión de usuarios                 |
| `directora`  | Panel administrativo *(próximamente)*              |
| `patrocinio` | Módulo de compras y caja chica *(próximamente)*    |
| `tutor`      | Archivero de beneficiarios, planificación, tickets |
| `cocinera`   | Módulo de cocina *(próximamente)*                  |

---

## Base de datos

La base de datos es un archivo **SQLite** almacenado en:
```
datos/centerdi.db
```

Para hacer respaldo, copia la carpeta **`datos/`** completa a un lugar seguro.

---

## Generar instalador .exe

```bash
npm run build
```

El instalador quedará en la carpeta `dist-electron/`.

**Nota:** Para el build de producción necesitarás instalar primero las herramientas de compilación nativas de Node.js para `better-sqlite3`. Si hay errores, ejecuta:
```bash
npm install --global windows-build-tools
```

---

## Módulos incluidos

- **Autenticación** — Login con JWT, sesión de 8 horas
- **Archivero** — Gestión de 400+ beneficiarios con 4 pestañas (datos, salud, planificación, documentos)
- **Tickets** — Solicitudes de materiales del 1 al 5 de cada mes
- **Usuarios** — Gestión de personal (solo superadmin)
- **Perfil** — Foto y cambio de contraseña
- **IP + QR** — Código QR para acceso fácil desde celular

---

## Zona horaria

Toda la aplicación usa **`America/El_Salvador`** (UTC-6, sin horario de verano).

---

## Soporte

Sistema desarrollado específicamente para el CDI. Para reportar errores o solicitar mejoras, contacta al administrador del sistema.
