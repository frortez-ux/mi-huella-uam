# Mi Huella UAM — Plataforma Digital de Sostenibilidad Universitaria

**Universidad Americana (UAM) · Nicaragua**  
*Facultad de Ingeniería · Educación Ambiental (Iniciativa UAM Verde — ISO 14001 & ISO 50001 · ODS 4, 11, 12 y 13)*  
**Elaborado por:** Fernando Rodolfo Ortez González y José Javier Espinoza Mejía  
**Docente:** María José Cabrales Pereira

---

## Descripción General

**Mi Huella UAM** es una aplicación web *Mobile-First* lista para producción que incentiva hábitos ambientales verificables en la comunidad estudiantil mediante **economía conductual**, **economía circular** (sistema SDDR de tópers retornables en cafetería y tablero comunitario de reutilización) y **crowdfunding ambiental universitario**, convirtiendo puntos ecológicos en **horas laborales universitarias** (`100 pts = 1 hora laboral`).

La arquitectura opera en **modo dual inteligente**:
1. **Producción en la nube con Firebase v10+:** Autenticación real (Email/Password), base de datos en tiempo real con **Cloud Firestore** y carga de evidencias comprimidas en **Firebase Storage**.
2. **Modo Demo Local Automático (Fallback):** Si `js/firebase-config.js` aún no tiene credenciales configuradas, la plataforma inicia instantáneamente al 100% usando `localStorage` con datos precargados para demostración en aula.

---

## Estructura del Proyecto

```text
proyecto-mi-huella-uam/
├── index.html              # Interfaz SPA responsiva, Auth, 4 roles y Constancia imprimible
├── css/
│   └── styles.css          # Estilos personalizados, animaciones QR y reglas @media print
├── js/
│   ├── firebase-config.js  # Credenciales y carga modular de Firebase v10+ (ESM CDN)
│   ├── app.js              # Lógica de negocio, gobernanza, roles, Chart.js y html5-qrcode
│   └── file-fallback.js    # Respaldo automático si se abre index.html con doble clic (file://)
├── assets/
│   ├── image_4f948b.jpg    # Sendero de bosque verde (Hero Auth y Proyecto Reforestación)
│   ├── image_4f94c9.jpg    # Guardabarranco (Banner Dashboard y Proyecto Huerto/Corredor)
│   ├── image_4f91a3.jpg    # Cafetería UAM real (Banner Módulo B SDDR)
│   ├── image_4f9566.jpg    # Tópers reutilizables (Guía SDDR y Acción Tóper/Recipiente)
│   └── image_4f9815.png    # Contenedor Punto Verde (Proyecto Reciclaje y Acción #6)
├── firestore.rules         # Reglas de seguridad para las 6 colecciones de Cloud Firestore
└── README.md               # Guía de instalación, Firebase y despliegue
```

---

## Cómo Conectar Firebase (Paso a Paso)

1. Ingresa a [Firebase Console](https://console.firebase.google.com/) y haz clic en **Crear un proyecto** (ej. `mi-huella-uam`).
2. Registra una **Aplicación Web** (`</>`) y copia el objeto `firebaseConfig`.
3. Abre `js/firebase-config.js` y pega tus credenciales reales:
   ```javascript
   export const firebaseConfig = {
     apiKey: "AIzaSy...",
     authDomain: "mi-huella-uam.firebaseapp.com",
     projectId: "mi-huella-uam",
     storageBucket: "mi-huella-uam.firebasestorage.app",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abcdef123456"
   };
   ```
4. En el menú lateral de Firebase Console activa estos 3 servicios:
   - **Authentication → Sign-in method:** Habilita **Correo electrónico/contraseña**.
   - **Firestore Database:** Haz clic en **Crear base de datos** (región recomendada `us-central1`), ve a la pestaña **Reglas** y pega el contenido completo de `firestore.rules`.
   - **Storage:** Haz clic en **Comenzar** y en la pestaña **Reglas** usa:
     ```text
     rules_version = '2';
     service firebase.storage {
       match /b/{bucket}/o {
         match /evidences/{userId}/{allPaths=**} {
           allow read: if true;
           allow write: if request.auth != null && request.auth.uid == userId
                        && request.resource.size < 5 * 1024 * 1024;
         }
       }
     }
     ```
5. Al abrir la aplicación por primera vez con Firebase conectado, se sembrarán automáticamente los 3 proyectos de crowdfunding UAM y los artículos iniciales del tablero comunitario si las colecciones están vacías.

---

## Despliegue en GitHub Pages o Firebase Hosting

### Opción A: GitHub Pages (Recomendado y Gratuito)
1. Sube todos los archivos de esta carpeta a un repositorio en GitHub.
2. Ve a **Settings → Pages**.
3. En **Source**, selecciona `Deploy from a branch` → rama `main` → carpeta `/ (root)` y guarda.
4. En 1 minuto tu plataforma estará publicada en `https://<tu-usuario>.github.io/<tu-repo>/` con HTTPS habilitado (requerido por los navegadores para usar la cámara en el escáner QR).
5. *(Si usas Firebase Auth)* Agrega `<tu-usuario>.github.io` en **Firebase Console → Authentication → Settings → Dominios autorizados**.

### Opción B: Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
firebase init hosting   # Directorio público: .  |  SPA: No
firebase deploy
```

---

## Reglas de Gobernanza Implementadas

- **Conversión oficial:** `100 puntos = 1 hora laboral universitaria acreditada`.
- **Tope semanal (Acciones Cotidianas):** Máximo `100 pts/semana` (`1 hora laboral/semana`).
- **Techo semestral:** `18 horas laborales` (`1,800 pts`).
- **Exclusividad de transporte:** Solo `1` modo sostenible por día (*Caminar/Bici `12 pts`*, *Carpool `10 pts`* o *Bus `8 pts`*).
- **Regla de Equidad (Crowdfunding):** Tope de `60 pts/semestre` (`0.6 hrs`); permite seguir donando `C$` sin sumar puntos extra.
- **Control Anti-Pérdida SDDR:** Préstamos de tópers con cuenta regresiva de `48 horas`; al vencer sin retorno, bloquea nuevos préstamos y descuenta automáticamente `-6 pts`.
