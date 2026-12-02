/**
 * Mi Huella UAM — Cargador compatible con file:// conectado a Firebase v10+ CDN (mi-huella-uam)
 * En servidores HTTP/HTTPS (GitHub Pages / Firebase Hosting / Live Server) se carga js/app.js como módulo ES6.
 */
(function () {
  'use strict';

/**
 * Mi Huella UAM — Configuración e Inicialización Modular de Firebase v10+
 * Universidad Americana (UAM) · Nicaragua
 *
 * Conectado al proyecto real de Firebase: "mi-huella-uam"
 * Usa exclusivamente importación modular por CDN ESM v10 (sin npm ni bundlers).
 */

const firebaseConfig = {
  apiKey: "AIzaSyDizdyAqz5mf-OZxiojuYf01tpXWqantJo",
  authDomain: "mi-huella-uam.firebaseapp.com",
  projectId: "mi-huella-uam",
  storageBucket: "mi-huella-uam.firebasestorage.app",
  messagingSenderId: "197383773057",
  appId: "1:197383773057:web:a5249d631929d031e92680",
  measurementId: "G-4YHBTHCWBT"
};

const COLLECTIONS = {
  USERS: 'users',
  ACTIONS_LOG: 'actions_log',
  TUPPER_LOANS: 'tupper_loans',
  COMMUNITY_ITEMS: 'community_items',
  CROWDFUNDING_PROJECTS: 'crowdfunding_projects',
  DONATIONS: 'donations'
};

/**
 * Verifica que las credenciales de Firebase estén presentes y no sean placeholders.
 */
function isFirebaseConfigured(cfg = firebaseConfig) {
  if (!cfg || typeof cfg !== 'object') return false;
  const requiredKeys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'appId'];
  return requiredKeys.every((key) => {
    const val = String(cfg[key] || '').trim();
    return (
      val.length > 5 &&
      !val.startsWith('TU_') &&
      !val.startsWith('YOUR_') &&
      !val.includes('PLACEHOLDER')
    );
  });
}

const FIREBASE_CDN_BASE = 'https://www.gstatic.com/firebasejs/10.14.1';

/**
 * Inicializa Firebase v10+ (Auth, Cloud Firestore y Firebase Storage) vía CDN ESM.
 */
async function initFirebaseServices() {
  if (!isFirebaseConfigured()) {
    return { enabled: false, reason: 'unconfigured' };
  }

  try {
    const [appMod, authMod, firestoreMod, storageMod] = await Promise.all([
      import(`${FIREBASE_CDN_BASE}/firebase-app.js`),
      import(`${FIREBASE_CDN_BASE}/firebase-auth.js`),
      import(`${FIREBASE_CDN_BASE}/firebase-firestore.js`),
      import(`${FIREBASE_CDN_BASE}/firebase-storage.js`)
    ]);

    const app = appMod.getApps().length
      ? appMod.getApp()
      : appMod.initializeApp(firebaseConfig);

    const auth = authMod.getAuth(app);
    const db = firestoreMod.getFirestore(app);
    const storage = storageMod.getStorage(app);

    // Evitar bloqueos largos de 2 min si el bucket de Storage aún no está inicializado en plan Spark
    storage.maxUploadRetryTime = 5000;
    storage.maxOperationRetryTime = 5000;

    return {
      enabled: true,
      projectId: firebaseConfig.projectId,
      app,
      auth,
      db,
      storage,
      authApi: authMod,
      fsApi: firestoreMod,
      storageApi: storageMod
    };
  } catch (error) {
    console.warn('[Mi Huella UAM] No se pudo inicializar Firebase CDN, activando respaldo local:', error);
    return { enabled: false, reason: 'init_error', error };
  }
}


/**
 * ============================================================================
 * Mi Huella UAM — Aplicación Principal Modular (ES6 + Firebase v10+)
 * Universidad Americana (UAM) · Iniciativa UAM Verde · Nicaragua
 * Elaborado por: Fernando Rodolfo Ortez González & José Javier Espinoza Mejía
 * ============================================================================
 */

/* --------------------------------------------------------------------------
   1. CONSTANTES ESTRICTAS DE GOBERNANZA E IMÁGENES LOCALES (assets/)
   -------------------------------------------------------------------------- */
const LOCAL_STORAGE_KEY = 'mi_huella_uam_prod_v2';
const POINTS_PER_HOUR = 100;         // 100 puntos = 1 hora laboral acreditada
const WEEKLY_DAILY_CAP = 100;        // Tope semanal acciones cotidianas: 100 pts (1h)
const DONATION_SEMESTER_CAP = 60;    // Regla de equidad: máx 60 pts/semestre (0.6h)
const SEMESTER_MAX_HOURS = 18;       // Techo semestral: 18 horas laborales
const SEMESTER_MAX_POINTS = 1800;    // 1,800 puntos por semestre
const TUPPER_LOAN_MS = 48 * 3600 * 1000;
const TUPPER_UNIT_COST = 60;         // C$ 60 por tóper reutilizable
const TUPPER_LIFE_CYCLES = 100;      // 100 ciclos = C$ 0.60 por uso

const ASSETS = {
  forestHero: './assets/image_4f948b.jpg',     // Bosque/sendero: Login Hero + Reforestación
  guardabarranco: './assets/image_4f94c9.jpg', // Guardabarranco: Dashboard + Huerto/Corredor
  cafeteriaUam: './assets/image_4f91a3.jpg',   // Cafetería UAM real: Banner Módulo B SDDR
  tuppersPhoto: './assets/image_4f9566.jpg',   // Tópers reutilizables: Guía Módulo B + Acciones 2 y 3
  greenBin: './assets/image_4f9815.png'        // Contenedor verde: Proyecto Reciclaje + Acción 6
};

/* Catálogo Oficial de las 14 Acciones Sostenibles Verificables */
const DAILY_ACTIONS = [
  {
    id: 'botella_termo',
    num: 1,
    nombre: 'Uso de botella, vaso o termo propio',
    puntos: 4,
    limiteDia: 2,
    validacion: 'Foto en estación de rellenado o kiosco',
    icono: 'cup-soda',
    thumb: null,
    impacto: { envases: 1, co2: 0.12, ahorroC: 15 }
  },
  {
    id: 'tupper_qr',
    num: 2,
    nombre: 'Uso de tóper retornable en cafetería UAM (QR)',
    puntos: 6,
    limiteDia: 2,
    validacion: 'Escaneo QR en puesto de comida (Módulo B)',
    icono: 'qr-code',
    linkedModule: 'sddr',
    thumb: ASSETS.tuppersPhoto,
    impacto: { envases: 1, co2: 0.28, ahorroC: 7 }
  },
  {
    id: 'recipiente_propio',
    num: 3,
    nombre: 'Llevar recipiente propio para comida (sin poroplás)',
    puntos: 5,
    limiteDia: 1,
    validacion: 'Foto del almuerzo en cafetería',
    icono: 'utensils',
    thumb: ASSETS.tuppersPhoto,
    impacto: { envases: 1, co2: 0.25, ahorroC: 10 }
  },
  {
    id: 'bolsa_reutilizable',
    num: 4,
    nombre: 'Rechazar bolsa plástica (bolsa reutilizable)',
    puntos: 3,
    limiteDia: 1,
    validacion: 'Foto de la compra sin plástico',
    icono: 'shopping-bag',
    thumb: null,
    impacto: { envases: 1, co2: 0.08, ahorroC: 5 }
  },
  {
    id: 'plato_limpio',
    num: 5,
    nombre: 'Consumo responsable sin desperdicio (plato limpio)',
    puntos: 4,
    limiteDia: 1,
    validacion: 'Foto del plato vacío tras almorzar',
    icono: 'sparkles',
    thumb: null,
    impacto: { envases: 0, co2: 0.45, ahorroC: 25 }
  },
  {
    id: 'puntos_verdes',
    num: 6,
    nombre: 'Separación de residuos en puntos verdes del campus',
    puntos: 6,
    limiteDia: 1,
    validacion: 'Foto depositando en contenedor correcto',
    icono: 'recycle',
    thumb: ASSETS.greenBin,
    thumbContain: true,
    impacto: { envases: 2, co2: 0.35, ahorroC: 0 }
  },
  {
    id: 'apuntes_digitales',
    num: 7,
    nombre: 'Apuntes digitales o impresión a doble cara',
    puntos: 3,
    limiteDia: 1,
    validacion: 'Captura de pantalla o foto del documento',
    icono: 'tablet',
    thumb: null,
    impacto: { envases: 0, co2: 0.15, ahorroC: 12 }
  },
  {
    id: 'reutilizacion_donacion',
    num: 8,
    nombre: 'Reutilización o donación de útiles, libros o ropa',
    puntos: 5,
    limiteDia: 1,
    validacion: 'Foto del artículo o publicación en tablero',
    icono: 'gift',
    linkedModule: 'board',
    thumb: null,
    impacto: { envases: 0, co2: 0.85, ahorroC: 80 }
  }
];

const TRANSPORT_MODES = [
  {
    id: 'transporte_bici_caminar',
    num: 9,
    nombre: 'Caminar / Bicicleta',
    subtitulo: 'Movilidad activa cero emisiones hacia UAM',
    puntos: 12,
    limiteDia: 1,
    esTransporte: true,
    validacion: 'Captura de ruta GPS o bicicleta en campus',
    icono: 'bike',
    impacto: { envases: 0, co2: 2.4, ahorroC: 45 }
  },
  {
    id: 'transporte_carpool',
    num: 9,
    nombre: 'Carpool (vehículo compartido)',
    subtitulo: '2 o más estudiantes UAM compartiendo ruta',
    puntos: 10,
    limiteDia: 1,
    esTransporte: true,
    validacion: 'Código de acompañantes o foto en parqueo UAM',
    icono: 'users',
    impacto: { envases: 0, co2: 1.6, ahorroC: 35 }
  },
  {
    id: 'transporte_bus',
    num: 9,
    nombre: 'Transporte público (Bus)',
    subtitulo: 'Ruta urbana o interlocal hacia el campus',
    puntos: 8,
    limiteDia: 1,
    esTransporte: true,
    validacion: 'Boleto, tarjeta TUC o captura de recorrido',
    icono: 'bus',
    impacto: { envases: 0, co2: 1.2, ahorroC: 30 }
  }
];

const ADVANCED_ACTIONS = [
  {
    id: 'adv_kit_reutilizable',
    num: 10,
    nombre: 'Adquisición de kit reutilizable completo (tóper, cubiertos y bolsa)',
    puntos: 16,
    validacion: 'Factura de compra y foto del kit',
    icono: 'package-check',
    impacto: { envases: 6, co2: 1.4, ahorroC: 60 }
  },
  {
    id: 'adv_focos_led',
    num: 11,
    nombre: 'Instalación de focos LED o regletas con apagador en el hogar',
    puntos: 20,
    validacion: 'Factura y evidencia fotográfica',
    icono: 'lightbulb',
    impacto: { envases: 0, co2: 8.5, ahorroC: 180 }
  },
  {
    id: 'adv_compostera',
    num: 12,
    nombre: 'Mantenimiento de compostera casera (4 semanas)',
    puntos: 25,
    validacion: 'Registro fotográfico de las 4 semanas',
    icono: 'sprout',
    impacto: { envases: 0, co2: 6.2, ahorroC: 0 }
  },
  {
    id: 'adv_jornada_limpieza',
    num: 13,
    nombre: 'Participación en jornada de limpieza o reforestación (mín. 3 horas)',
    puntos: 30,
    validacion: 'Lista de asistencia firmada por Vida Estudiantil / Club Ambiental',
    icono: 'trees',
    impacto: { envases: 12, co2: 5.5, ahorroC: 0 }
  },
  {
    id: 'adv_arbol_nativo',
    num: 14,
    nombre: 'Siembra y cuidado de árbol nativo durante 3 meses',
    puntos: 35,
    validacion: 'Factura del plantón y seguimiento fotográfico mensual',
    icono: 'tree-pine',
    impacto: { envases: 0, co2: 14.0, ahorroC: 0 }
  }
];

const ACTION_LOOKUP = {};
DAILY_ACTIONS.forEach((a) => { ACTION_LOOKUP[a.id] = { ...a, categoria: 'cotidiana' }; });
TRANSPORT_MODES.forEach((t) => { ACTION_LOOKUP[t.id] = { ...t, categoria: 'cotidiana' }; });
ADVANCED_ACTIONS.forEach((a) => { ACTION_LOOKUP[a.id] = { ...a, categoria: 'avanzada' }; });

const BOARD_CATEGORIES = ['Todos', 'Libros', 'Cuadernos', 'Tuppers', 'Ropa', 'Materiales'];
const CAFETERIA_STANDS = ['Cafetería Central UAM', 'Kiosco Facultad de Ingeniería', 'Comedor Edificio C', 'Plaza Verde UAM'];

const ROLE_CONFIG = {
  estudiante: {
    label: 'Estudiante',
    defaultView: 'dashboard',
    nav: [
      { id: 'dashboard', label: 'Inicio', short: 'Inicio', icon: 'layout-dashboard' },
      { id: 'actions', label: '14 Acciones', short: 'Acciones', icon: 'leaf' },
      { id: 'sddr', label: 'Cafetería SDDR', short: 'Tópers', icon: 'qr-code' },
      { id: 'board', label: 'Tablero Regalos', short: 'Tablero', icon: 'gift' },
      { id: 'crowdfunding', label: 'Crowdfunding', short: 'Proyectos', icon: 'sprout' }
    ]
  },
  moderador: {
    label: 'Moderador (Auditoría)',
    defaultView: 'moderator',
    nav: [
      { id: 'moderator', label: 'Cola de Auditoría', short: 'Auditoría', icon: 'shield-check' },
      { id: 'dashboard', label: 'Mi Huella', short: 'Inicio', icon: 'layout-dashboard' },
      { id: 'board', label: 'Tablero Regalos', short: 'Tablero', icon: 'gift' },
      { id: 'crowdfunding', label: 'Proyectos UAM', short: 'Proyectos', icon: 'sprout' }
    ]
  },
  cafeteria: {
    label: 'Cafetería UAM',
    defaultView: 'cafeteria_admin',
    nav: [
      { id: 'cafeteria_admin', label: 'Control Tópers QR', short: 'Control QR', icon: 'utensils' },
      { id: 'sddr', label: 'Vista Estudiante', short: 'Escáner', icon: 'qr-code' },
      { id: 'dashboard', label: 'Resumen UAM', short: 'Inicio', icon: 'layout-dashboard' }
    ]
  },
  admin: {
    label: 'Admin UAM',
    defaultView: 'admin_panel',
    nav: [
      { id: 'admin_panel', label: 'Impacto & Gestión', short: 'Admin UAM', icon: 'building-2' },
      { id: 'moderator', label: 'Auditoría Global', short: 'Auditoría', icon: 'shield-check' },
      { id: 'cafeteria_admin', label: 'Monitor SDDR', short: 'Cafetería', icon: 'utensils' },
      { id: 'crowdfunding', label: 'Crowdfunding', short: 'Proyectos', icon: 'sprout' },
      { id: 'dashboard', label: 'Vista Estudiante', short: 'Estudiante', icon: 'graduation-cap' }
    ]
  }
};

const VIEW_HEADERS = {
  dashboard: { title: 'Dashboard Principal', subtitle: 'Tu impacto protege nuestra biodiversidad · Iniciativa UAM Verde' },
  actions: { title: '14 Acciones Sostenibles Verificables', subtitle: 'Economía conductual con límites diarios, semanales (100 pts) y semestrales' },
  sddr: { title: 'Cafetería UAM — Tópers Retornables (SDDR)', subtitle: 'Escáner QR real con cámara, préstamos por 48h y viabilidad financiera' },
  board: { title: 'Tablero Comunitario de Regalos y Reutilización', subtitle: 'Intercambio gratuito entre estudiantes para evitar compras innecesarias' },
  crowdfunding: { title: 'Crowdfunding Ambiental Universitario', subtitle: 'Micro-proyectos avalados por facultades con regla de equidad (máx. 60 pts)' },
  moderator: { title: 'Auditoría Comunitaria (Club Ambiental)', subtitle: 'Revisión de evidencias fotográficas y donaciones mediante muestreo aleatorio' },
  cafeteria_admin: { title: 'Panel Operativo Cafetería UAM (SDDR)', subtitle: 'Gestión de entregas/retornos QR, control de 48h y rentabilidad del comedor' },
  admin_panel: { title: 'Dirección de Vida Estudiantil — Admin UAM', subtitle: 'Indicadores ISO 14001/50001, gestión de crowdfunding y validación de constancias' }
};

/* --------------------------------------------------------------------------
   2. UTILIDADES DE FECHA, FORMATO E IMÁGENES
   -------------------------------------------------------------------------- */
function pad2(n) {
  return String(n).padStart(2, '0');
}

function getTodayISO(dateObj = new Date()) {
  return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
}

function getISOWeekKey(dateObj = new Date()) {
  const d = new Date(dateObj.getTime());
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  const weekNo = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return `${d.getFullYear()}-W${pad2(weekNo)}`;
}

function formatCordobas(amount) {
  const num = Number(amount) || 0;
  const hasDec = Math.abs(num % 1) > 0.001;
  return 'C$ ' + num.toLocaleString('es-NI', {
    minimumFractionDigits: hasDec ? 2 : 0,
    maximumFractionDigits: 2
  });
}

function formatCountdown(ms) {
  if (ms <= 0) return '00:00:00';
  const sec = Math.floor(ms / 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

function formatRelative(ts) {
  const diff = Date.now() - Number(ts || Date.now());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Hace instantes';
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Hace ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return days === 1 ? 'Ayer' : `Hace ${days} días`;
}

function escapeHtml(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function genId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function getInitials(name) {
  const parts = String(name || 'UAM').trim().split(/\s+/);
  return ((parts[0] ? parts[0][0] : 'U') + (parts[1] ? parts[1][0] : 'A')).toUpperCase();
}

/* Niveles de gamificación según documento de soporte UAM Verde Points */
function getEcoLevel(totalPts) {
  if (totalPts >= 700) return { name: 'Bosque', next: 1800, icon: 'trees' };
  if (totalPts >= 300) return { name: 'Árbol', next: 700, icon: 'tree-pine' };
  if (totalPts >= 100) return { name: 'Brote', next: 300, icon: 'sprout' };
  return { name: 'Semilla', next: 100, icon: 'leaf' };
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

/**
 * Comprime cualquier fotografía en cliente antes de subirla a Firebase Storage
 * o guardarla en modo demo local.
 */
function compressImageClient(file, maxDim = 520, quality = 0.68) {
  return new Promise((resolve) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch (_e) {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = ev.target.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function createEvidencePlaceholderSvg(label, detail) {
  const safeL = escapeHtml((label || 'EVIDENCIA UAM').slice(0, 22));
  const safeD = escapeHtml((detail || 'Campus UAM Managua').slice(0, 36));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
    <rect width="320" height="180" fill="#ECFDF5"/>
    <rect x="14" y="14" width="292" height="152" rx="14" fill="#FFFFFF" stroke="#A7F3D0" stroke-width="2"/>
    <circle cx="58" cy="68" r="22" fill="#D1FAE5"/>
    <path d="M48 70l7 7 14-15" stroke="#059669" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="94" y="62" font-family="sans-serif" font-size="12" font-weight="800" fill="#059669">${safeL}</text>
    <text x="94" y="84" font-family="sans-serif" font-size="12" font-weight="700" fill="#0F172A">${safeD}</text>
    <text x="94" y="106" font-family="sans-serif" font-size="10" fill="#64748B">Sello GPS automático · UAM Verde</text>
    <rect x="36" y="128" width="248" height="12" rx="6" fill="#F1F5F9"/>
    <rect x="36" y="128" width="184" height="12" rx="6" fill="#0F766E" opacity="0.55"/>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

/* --------------------------------------------------------------------------
   3. DATOS SEMILLA INICIALES (ESQUEMA EXACTO DE LAS 6 COLECCIONES FIRESTORE)
   -------------------------------------------------------------------------- */
function createInitialSeedData() {
  const now = Date.now();
  const todayISO = getTodayISO(new Date(now));
  const weekISO = getISOWeekKey(new Date(now));

  const users = [
    {
      uid: 'u_fernando',
      nombre: 'Fernando Rodolfo Ortez González',
      correo: 'fernando.ortez@uamv.edu.ni',
      carne: '22011842',
      carrera: 'Ingeniería en Sistemas de Información',
      rol: 'estudiante',
      puntosBaseAnteriores: 240,
      puntosTotales: 312,
      puntosSemanaActual: 41,
      puntosDonacionSemestre: 15,
      bloqueadoTuper: false,
      fechaRegistro: now - 30 * 86400000
    },
    {
      uid: 'u_javier',
      nombre: 'José Javier Espinoza Mejía',
      correo: 'jose.espinoza@uamv.edu.ni',
      carne: '22011905',
      carrera: 'Ingeniería en Sistemas de Información',
      rol: 'moderador',
      puntosBaseAnteriores: 310,
      puntosTotales: 418,
      puntosSemanaActual: 58,
      puntosDonacionSemestre: 30,
      bloqueadoTuper: false,
      fechaRegistro: now - 28 * 86400000
    },
    {
      uid: 'u_sofia',
      nombre: 'Sofía Martínez Robleto',
      correo: 'sofia.martinez@uamv.edu.ni',
      carne: '23010412',
      carrera: 'Medicina y Cirugía',
      rol: 'estudiante',
      puntosBaseAnteriores: 190,
      puntosTotales: 265,
      puntosSemanaActual: 45,
      puntosDonacionSemestre: 30,
      bloqueadoTuper: false,
      fechaRegistro: now - 22 * 86400000
    }
  ];

  const actions_log = [
    {
      id: 'act_seed_adv1',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      actionId: 'adv_kit_reutilizable',
      nombreAccion: 'Adquisición de kit reutilizable completo (tóper, cubiertos y bolsa)',
      categoria: 'avanzada',
      puntos: 16,
      evidenciaUrl: ASSETS.tuppersPhoto,
      estado: 'aprobado',
      fecha: now - 9 * 86400000,
      diaISO: 'semestre_previo',
      semanaISO: 'semestre_previo',
      nota: 'Factura #004918 y kit personal libre de BPA'
    },
    {
      id: 'act_seed_w1',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      actionId: 'botella_termo',
      nombreAccion: 'Uso de botella, vaso o termo propio',
      categoria: 'cotidiana',
      puntos: 4,
      evidenciaUrl: createEvidencePlaceholderSvg('TERMO UAM', 'Oasis Edificio FIA'),
      estado: 'aprobado',
      fecha: now - 2 * 86400000,
      diaISO: 'previo_semana',
      semanaISO: weekISO,
      nota: 'Rellenado en dispensador FIA'
    },
    {
      id: 'act_seed_w2',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      actionId: 'transporte_bus',
      nombreAccion: 'Transporte sostenible: Transporte público (Bus)',
      categoria: 'cotidiana',
      puntos: 8,
      evidenciaUrl: createEvidencePlaceholderSvg('MOVILIDAD', 'Ruta 119 hacia Campus UAM'),
      estado: 'aprobado',
      fecha: now - 2 * 86400000 + 3600000,
      diaISO: 'previo_semana',
      semanaISO: weekISO,
      nota: 'Tarjeta TUC verificada'
    },
    {
      id: 'act_seed_w3',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      actionId: 'tupper_qr',
      nombreAccion: 'Uso de tóper retornable en cafetería UAM (QR)',
      categoria: 'cotidiana',
      puntos: 6,
      evidenciaUrl: ASSETS.tuppersPhoto,
      estado: 'aprobado',
      fecha: now - 86400000 - 10800000,
      diaISO: 'previo_semana',
      semanaISO: weekISO,
      nota: 'Escaneo QR TOP-UAM-019'
    },
    {
      id: 'act_seed_w4',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      actionId: 'plato_limpio',
      nombreAccion: 'Consumo responsable sin desperdicio (plato limpio)',
      categoria: 'cotidiana',
      puntos: 4,
      evidenciaUrl: createEvidencePlaceholderSvg('CERO DESPERDICIO', 'Almuerzo Cafetería Central'),
      estado: 'aprobado',
      fecha: now - 86400000 - 7200000,
      diaISO: 'previo_semana',
      semanaISO: weekISO,
      nota: 'Sin residuos orgánicos'
    },
    {
      id: 'act_seed_w5',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      actionId: 'puntos_verdes',
      nombreAccion: 'Separación de residuos en puntos verdes del campus',
      categoria: 'cotidiana',
      puntos: 6,
      evidenciaUrl: ASSETS.greenBin,
      estado: 'aprobado',
      fecha: now - 86400000 - 3600000,
      diaISO: 'previo_semana',
      semanaISO: weekISO,
      nota: 'Botellas PET en contenedor verde'
    },
    {
      id: 'act_seed_w6',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      actionId: 'apuntes_digitales',
      nombreAccion: 'Apuntes digitales o impresión a doble cara',
      categoria: 'cotidiana',
      puntos: 3,
      evidenciaUrl: createEvidencePlaceholderSvg('CERO PAPEL', 'Apuntes Educación Ambiental'),
      estado: 'aprobado',
      fecha: now - 86400000,
      diaISO: 'previo_semana',
      semanaISO: weekISO,
      nota: 'Cuaderno digital en tablet'
    },
    {
      id: 'act_seed_today1',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      actionId: 'botella_termo',
      nombreAccion: 'Uso de botella, vaso o termo propio',
      categoria: 'cotidiana',
      puntos: 4,
      evidenciaUrl: createEvidencePlaceholderSvg('TERMO HOY', 'Estación Edificio B'),
      estado: 'aprobado',
      fecha: now - 3 * 3600000,
      diaISO: todayISO,
      semanaISO: weekISO,
      nota: 'Termo metálico 750 ml'
    },
    {
      id: 'act_seed_today2',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      actionId: 'tupper_qr',
      nombreAccion: 'Uso de tóper retornable en cafetería UAM (QR)',
      categoria: 'cotidiana',
      puntos: 6,
      evidenciaUrl: ASSETS.tuppersPhoto,
      estado: 'aprobado',
      fecha: now - 2 * 3600000,
      diaISO: todayISO,
      semanaISO: weekISO,
      nota: 'Préstamo activo TOP-UAM-104'
    },
    /* Envíos pendientes de otros estudiantes para la cola del Moderador */
    {
      id: 'act_mod_peer1',
      uid: 'u_sofia',
      nombreUsuario: 'Sofía Martínez Robleto',
      carne: '23010412',
      actionId: 'puntos_verdes',
      nombreAccion: 'Separación de residuos en puntos verdes del campus',
      categoria: 'cotidiana',
      puntos: 6,
      evidenciaUrl: ASSETS.greenBin,
      estado: 'pendiente',
      fecha: now - 25 * 60000,
      diaISO: todayISO,
      semanaISO: weekISO,
      nota: 'Separación de aluminio y plástico frente a Biblioteca UAM'
    },
    {
      id: 'act_mod_peer2',
      uid: 'u_javier',
      nombreUsuario: 'José Javier Espinoza Mejía',
      carne: '22011905',
      actionId: 'transporte_bici_caminar',
      nombreAccion: 'Transporte sostenible: Caminar / Bicicleta',
      categoria: 'cotidiana',
      puntos: 12,
      evidenciaUrl: ASSETS.forestHero,
      estado: 'pendiente',
      fecha: now - 50 * 60000,
      diaISO: todayISO,
      semanaISO: weekISO,
      nota: 'Recorrido matutino de 3.8 km hacia Facultad de Ingeniería'
    },
    {
      id: 'act_mod_peer3',
      uid: 'u_sofia',
      nombreUsuario: 'Sofía Martínez Robleto',
      carne: '23010412',
      actionId: 'recipiente_propio',
      nombreAccion: 'Llevar recipiente propio para comida (sin poroplás)',
      categoria: 'cotidiana',
      puntos: 5,
      evidenciaUrl: ASSETS.tuppersPhoto,
      estado: 'pendiente',
      fecha: now - 95 * 60000,
      diaISO: todayISO,
      semanaISO: weekISO,
      nota: 'Almuerzo saludable en contenedor de vidrio en Cafetería Central'
    }
  ];

  const tupper_loans = [
    {
      id: 'loan_seed_1',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      codigoTuper: 'TOP-UAM-104',
      puesto: 'Cafetería Central UAM',
      fechaPrestamo: now - 2 * 3600000,
      fechaLimite48h: now + 46 * 3600000,
      estado: 'activo',
      puntosAcreditados: 6,
      semanaISO: weekISO,
      penalidadAplicada: false
    },
    {
      id: 'loan_seed_2',
      uid: 'u_javier',
      nombreUsuario: 'José Javier Espinoza Mejía',
      carne: '22011905',
      codigoTuper: 'TOP-UAM-088',
      puesto: 'Kiosco Facultad de Ingeniería',
      fechaPrestamo: now - 14 * 3600000,
      fechaLimite48h: now + 34 * 3600000,
      estado: 'activo',
      puntosAcreditados: 6,
      semanaISO: weekISO,
      penalidadAplicada: false
    },
    {
      id: 'loan_seed_3',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      codigoTuper: 'TOP-UAM-019',
      puesto: 'Cafetería Central UAM',
      fechaPrestamo: now - 30 * 3600000,
      fechaLimite48h: now + 18 * 3600000,
      fechaRetorno: now - 25 * 3600000,
      estado: 'devuelto',
      puntosAcreditados: 6,
      semanaISO: weekISO,
      penalidadAplicada: false
    }
  ];

  const community_items = [
    {
      id: 'item_seed_1',
      uidPublicador: 'u_javier',
      nombrePublicador: 'José Javier Espinoza Mejía',
      carreraPublicador: 'Ingeniería en Sistemas',
      titulo: 'Cálculo Trascendentes Tempranas (Stewart 8va Ed.)',
      categoria: 'Libros',
      estadoArticulo: 'Muy buen estado',
      descripcion: 'Sin páginas rayadas, forrado con plástico transparente. Entrega en edificio FIA o Biblioteca UAM.',
      imagenUrl: createEvidencePlaceholderSvg('LIBRO FIA', 'Cálculo Stewart 8va Edición'),
      estado: 'disponible',
      uidReclamante: null,
      nombreReclamante: null,
      fecha: now - 2 * 86400000
    },
    {
      id: 'item_seed_2',
      uidPublicador: 'u_sofia',
      nombrePublicador: 'Sofía Martínez Robleto',
      carreraPublicador: 'Medicina y Cirugía',
      titulo: 'Set de 2 tópers de vidrio herméticos con divisiones',
      categoria: 'Tuppers',
      estadoArticulo: 'Como nuevo',
      descripcion: 'Ideales para llevar almuerzo a la cafetería UAM y sumar puntos diarios evitando poroplás.',
      imagenUrl: ASSETS.tuppersPhoto,
      estado: 'disponible',
      uidReclamante: null,
      nombreReclamante: null,
      fecha: now - 20 * 3600000
    },
    {
      id: 'item_seed_3',
      uidPublicador: 'u_javier',
      nombrePublicador: 'Carlos Mendoza Rivas',
      carreraPublicador: 'Arquitectura',
      titulo: '3 Cuadernos universitarios cuadriculados sin estrenar',
      categoria: 'Cuadernos',
      estadoArticulo: 'Nuevo',
      descripcion: 'Sobraron del semestre pasado. 100 hojas cada uno, pasta dura.',
      imagenUrl: createEvidencePlaceholderSvg('CUADERNOS', 'Pack de 3 cuadernos 100 hojas'),
      estado: 'disponible',
      uidReclamante: null,
      nombreReclamante: null,
      fecha: now - 12 * 3600000
    },
    {
      id: 'item_seed_4',
      uidPublicador: 'u_sofia',
      nombrePublicador: 'Valeria Zelaya Blandón',
      carreraPublicador: 'Odontología',
      titulo: 'Gabacha blanca de laboratorio talla M + gafas protectoras',
      categoria: 'Ropa',
      estadoArticulo: 'Buen estado',
      descripcion: 'Lavada y desinfectada, lista para laboratorios de Química o Biología.',
      imagenUrl: createEvidencePlaceholderSvg('ROPA LAB', 'Gabacha talla M + Lentes'),
      estado: 'disponible',
      uidReclamante: null,
      nombreReclamante: null,
      fecha: now - 6 * 3600000
    }
  ];

  /* 3 Proyectos de Crowdfunding con la asignación exacta de imágenes locales */
  const crowdfunding_projects = [
    {
      id: 'proj_huerto_corredor',
      titulo: 'Huerto Urbano y Corredor Verde UAM',
      facultadAval: 'Avalado por Facultad de Ingeniería y Club Ambiental UAM Verde',
      descripcion: 'Creación de camas biointensivas y corredor biológico con plantas melíferas para proteger aves nativas como el Guardabarranco dentro del campus.',
      imagenUrl: ASSETS.guardabarranco,
      containStyle: false,
      metaCordobas: 14000,
      recaudadoCordobas: 9650,
      donantesCount: 46,
      estado: 'activo'
    },
    {
      id: 'proj_puntos_verdes',
      titulo: 'Estaciones de Puntos Verdes y Reciclaje UAM',
      facultadAval: 'Avalado por Dirección de Vida Estudiantil · Certificación ISO 14001',
      descripcion: 'Instalación de nuevas islas de contenedores diferenciados (plástico PET, aluminio, papel y orgánicos) con señalética QR en pasillos y cafetería.',
      imagenUrl: ASSETS.greenBin,
      containStyle: true, // Fondo #F0FDF4 con object-contain p-4
      metaCordobas: 18500,
      recaudadoCordobas: 12400,
      donantesCount: 61,
      estado: 'activo'
    },
    {
      id: 'proj_reforestacion',
      titulo: 'Campaña de Reforestación Campus UAM',
      facultadAval: 'Avalado por Facultad de Ciencias Médicas y Voluntariado UAM',
      descripcion: 'Jornada de siembra y riego de 150 árboles nativos de sombra (Cortés Amarillo, Madroño y Sacuanjoche) para reducir la huella térmica universitaria.',
      imagenUrl: ASSETS.forestHero,
      containStyle: false,
      metaCordobas: 11000,
      recaudadoCordobas: 7850,
      donantesCount: 38,
      estado: 'activo'
    }
  ];

  const donations = [
    {
      id: 'don_seed_1',
      projectId: 'proj_huerto_corredor',
      proyectoTitulo: 'Huerto Urbano y Corredor Verde UAM',
      uid: 'u_fernando',
      nombreUsuario: 'Fernando Rodolfo Ortez González',
      carne: '22011842',
      montoCordobas: 80,
      nivel: 'Donación Semilla',
      puntosOtorgados: 15,
      comprobanteUrl: createEvidencePlaceholderSvg('RECIBO C$ 80', 'Transferencia #UAM-4821'),
      estado: 'aprobado',
      fecha: now - 5 * 86400000
    },
    {
      id: 'don_seed_peer1',
      projectId: 'proj_puntos_verdes',
      proyectoTitulo: 'Estaciones de Puntos Verdes y Reciclaje UAM',
      uid: 'u_javier',
      nombreUsuario: 'José Javier Espinoza Mejía',
      carne: '22011905',
      montoCordobas: 150,
      nivel: 'Donación Impulsora',
      puntosOtorgados: 30,
      comprobanteUrl: createEvidencePlaceholderSvg('RECIBO C$ 150', 'Banca Móvil #BM-9012'),
      estado: 'pendiente',
      fecha: now - 40 * 60000
    }
  ];

  return {
    sessionUid: null, // Inicia en pantalla de Login/Registro con acceso de 1 clic
    users,
    actions_log,
    tupper_loans,
    community_items,
    crowdfunding_projects,
    donations
  };
}

/* --------------------------------------------------------------------------
   4. ESTADO DE LA APLICACIÓN Y CAPA DE DATOS (FIREBASE v10+ / LOCAL FALLBACK)
   -------------------------------------------------------------------------- */
let fbCtx = { enabled: false };
let unsubscribers = [];
let store = loadLocalStore();

const ui = {
  activeRole: 'estudiante',
  currentView: 'dashboard',
  actionsTab: 'cotidiana',
  boardCategory: 'Todos',
  boardSearch: '',
  modFilter: 'pendiente',
  sampledIds: [],
  disposableCostC: 6.0,
  selectedStand: CAFETERIA_STANDS[0],
  cafeQrMode: 'ENTREGA',
  certVerifyInput: '',
  certVerifyResult: null
};

let viabilityChartInstance = null;
let html5QrScanner = null;
let qrCameraActive = false;

function loadLocalStore() {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seed = createInitialSeedData();
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.crowdfunding_projects)) {
      const seed = createInitialSeedData();
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch (_e) {
    return createInitialSeedData();
  }
}

function persistLocalStore() {
  if (fbCtx.enabled) return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(store));
  } catch (_e) {
    // Almacenamiento restringido o lleno
  }
}

function getCurrentUser() {
  if (!store.sessionUid) return null;
  return store.users.find((u) => u.uid === store.sessionUid) || null;
}

/**
 * Sube una imagen comprimida (DataURL) a Firebase Storage si está habilitado,
 * o devuelve el DataURL directamente en Modo Demo Local.
 */
async function uploadMediaFile(folder, dataUrl) {
  if (!dataUrl) return null;
  const user = getCurrentUser();
  if (fbCtx.enabled && !fbCtx._storageUnavailable && user && dataUrl.startsWith('data:image/')) {
    try {
      const { ref, uploadString, getDownloadURL } = fbCtx.storageApi;
      const path = `evidences/${user.uid}/${folder}_${Date.now()}.jpg`;
      const fileRef = ref(fbCtx.storage, path);

      const uploadTask = (async () => {
        await uploadString(fileRef, dataUrl, 'data_url');
        return await getDownloadURL(fileRef);
      })();

      const timeoutTask = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('storage_timeout')), 5500)
      );

      return await Promise.race([uploadTask, timeoutTask]);
    } catch (err) {
      fbCtx._storageUnavailable = true;
      console.info('[Storage] Bucket pendiente de inicializar o en plan Spark; almacenando imagen optimizada en Firestore:', err.message || err);
      return dataUrl;
    }
  }
  return dataUrl;
}

/* --------------------------------------------------------------------------
   5. CÁLCULO ESTRICTO DE MÉTRICAS Y REGLAS DE GOBERNANZA
   -------------------------------------------------------------------------- */
function computeUserGovernance(uid) {
  const user = store.users.find((u) => u.uid === uid) || {
    uid: 'guest',
    nombre: 'Estudiante UAM',
    carne: '00000000',
    carrera: 'Ingeniería',
    puntosBaseAnteriores: 0
  };

  const todayISO = getTodayISO();
  const weekISO = getISOWeekKey();

  const myLogs = store.actions_log.filter((a) => a.uid === uid && a.estado !== 'rechazado');
  const myDonations = store.donations.filter((d) => d.uid === uid && d.estado !== 'rechazado');
  const myLoans = store.tupper_loans.filter((l) => l.uid === uid);

  let weekCotidianaPts = 0;
  let otherWeeksCotidianaPts = 0;
  let avanzadaPts = 0;
  const countsToday = {};
  let todayTransportLog = null;
  const completedAdvancedIds = new Set();

  let envases = Math.round((user.puntosBaseAnteriores || 0) * 0.16);
  let co2 = Number(((user.puntosBaseAnteriores || 0) * 0.11).toFixed(1));
  let ahorroC = Math.round((user.puntosBaseAnteriores || 0) * 1.75);

  myLogs.forEach((log) => {
    if (log.categoria === 'cotidiana') {
      if (log.semanaISO === weekISO) weekCotidianaPts += Number(log.puntos || 0);
      else otherWeeksCotidianaPts += Number(log.puntos || 0);

      if (log.diaISO === todayISO && log.puntos > 0) {
        countsToday[log.actionId] = (countsToday[log.actionId] || 0) + 1;
        const meta = ACTION_LOOKUP[log.actionId];
        if (meta && meta.esTransporte && !todayTransportLog) {
          todayTransportLog = log;
        }
      }
    } else if (log.categoria === 'avanzada') {
      avanzadaPts += Number(log.puntos || 0);
      completedAdvancedIds.add(log.actionId);
    }

    const meta = ACTION_LOOKUP[log.actionId];
    if (meta && meta.impacto && log.puntos > 0) {
      envases += meta.impacto.envases || 0;
      co2 += meta.impacto.co2 || 0;
      ahorroC += meta.impacto.ahorroC || 0;
    }
  });

  const rawDonPts = myDonations.reduce((acc, d) => acc + Number(d.puntosOtorgados || 0), 0);
  const puntosDonacionSemestre = Math.max(0, Math.min(DONATION_SEMESTER_CAP, rawDonPts));
  const donacionRestante = Math.max(0, DONATION_SEMESTER_CAP - puntosDonacionSemestre);

  const puntosSemanaActual = Math.max(0, Math.min(WEEKLY_DAILY_CAP, weekCotidianaPts));
  const semanaRestante = Math.max(0, WEEKLY_DAILY_CAP - puntosSemanaActual);

  const cotidianasSemestre = Math.max(0, (user.puntosBaseAnteriores || 0) + otherWeeksCotidianaPts + weekCotidianaPts);
  const puntosTotales = Math.max(0, Math.min(SEMESTER_MAX_POINTS, cotidianasSemestre + avanzadaPts + puntosDonacionSemestre));
  const semestreRestante = Math.max(0, SEMESTER_MAX_POINTS - puntosTotales);

  const horasAcreditadas = puntosTotales / POINTS_PER_HOUR;
  const horasCompletas = Math.floor(horasAcreditadas);
  const ptsSiguienteHora = puntosTotales % POINTS_PER_HOUR;
  const pctSemestre = Math.min(100, (puntosTotales / SEMESTER_MAX_POINTS) * 100);

  const activeLoans = myLoans.filter((l) => l.estado === 'activo');
  const overdueLoans = myLoans.filter((l) => l.estado === 'vencido');
  const bloqueadoTuper = overdueLoans.length > 0;

  // Sincronizar campos resumen en el objeto de usuario
  user.puntosTotales = puntosTotales;
  user.puntosSemanaActual = puntosSemanaActual;
  user.puntosDonacionSemestre = puntosDonacionSemestre;
  user.bloqueadoTuper = bloqueadoTuper;

  return {
    user,
    todayISO,
    weekISO,
    puntosTotales,
    horasAcreditadas,
    horasCompletas,
    ptsSiguienteHora,
    pctSemestre,
    semestreRestante,
    puntosSemanaActual,
    semanaRestante,
    puntosDonacionSemestre,
    donacionRestante,
    cotidianasSemestre,
    avanzadaPts,
    countsToday,
    todayTransportLog,
    completedAdvancedIds,
    activeLoans,
    overdueLoans,
    bloqueadoTuper,
    ecoLevel: getEcoLevel(puntosTotales),
    impacto: {
      envases,
      co2: Number(co2.toFixed(1)),
      ahorroC
    }
  };
}

/**
 * Control automático anti-pérdida SDDR: revisa si algún préstamo superó las 48h.
 */
async function checkExpiredTupperLoans(silent = true) {
  const now = Date.now();
  let changed = false;

  for (const loan of store.tupper_loans) {
    if (loan.estado === 'activo' && now >= Number(loan.fechaLimite48h) && !loan.penalidadAplicada) {
      loan.estado = 'vencido';
      loan.penalidadAplicada = true;
      changed = true;

      const penaltyPts = -Math.abs(Number(loan.puntosAcreditados || 6));
      const penaltyLog = {
        id: genId('pen'),
        uid: loan.uid,
        nombreUsuario: loan.nombreUsuario,
        carne: loan.carne || '',
        actionId: 'penalidad_tuper',
        nombreAccion: `Penalización SDDR: Tóper ${loan.codigoTuper} vencido (>48h)`,
        categoria: 'cotidiana',
        puntos: penaltyPts,
        evidenciaUrl: ASSETS.tuppersPhoto,
        estado: 'aprobado',
        fecha: now,
        diaISO: getTodayISO(),
        semanaISO: loan.semanaISO || getISOWeekKey(),
        nota: 'Descuento automático y bloqueo preventivo hasta devolución en cafetería.'
      };
      store.actions_log.unshift(penaltyLog);

      if (fbCtx.enabled) {
        try {
          const { doc, updateDoc, setDoc } = fbCtx.fsApi;
          await updateDoc(doc(fbCtx.db, COLLECTIONS.TUPPER_LOANS, loan.id), {
            estado: 'vencido',
            penalidadAplicada: true
          });
          await setDoc(doc(fbCtx.db, COLLECTIONS.ACTIONS_LOG, penaltyLog.id), penaltyLog);
        } catch (_e) { /* manejado por estado local */ }
      }

      if (!silent) {
        showToast(
          'error',
          `Plazo de 48h vencido (${loan.codigoTuper})`,
          `Se descontaron ${Math.abs(penaltyPts)} pts y se bloquearon nuevos préstamos hasta su retorno.`
        );
      }
    }
  }

  if (changed) {
    persistLocalStore();
  }
  return changed;
}

/* --------------------------------------------------------------------------
   6. AUTENTICACIÓN Y GESTIÓN DE SESIÓN / ROLES
   -------------------------------------------------------------------------- */
function formatFirebaseAuthError(err) {
  const code = (err && err.code) ? String(err.code) : '';
  if (code.includes('operation-not-allowed') || code.includes('configuration-not-found')) {
    return 'Habilita el proveedor "Correo electrónico/contraseña" en Firebase Console → Authentication → Sign-in method.';
  }
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'Correo o contraseña incorrectos (o registra la cuenta primero en la pestaña "Crear Cuenta UAM").';
  }
  if (code.includes('email-already-in-use')) {
    return 'Este correo ya está registrado en Firebase Auth. Usa la pestaña "Iniciar Sesión".';
  }
  if (code.includes('weak-password')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (code.includes('network-request-failed')) {
    return 'Sin conexión de red hacia Firebase. Verifica tu acceso a internet.';
  }
  return (err && err.message) ? err.message : 'Verifica tu configuración de Firebase Authentication.';
}

async function signInOrProvisionDemoFirebase(email, password, roleOverride = null) {
  const { signInWithEmailAndPassword, createUserWithEmailAndPassword } = fbCtx.authApi;
  if (roleOverride) ui._desiredQuickRole = roleOverride;

  try {
    await signInWithEmailAndPassword(fbCtx.auth, email, password);
    return true;
  } catch (err) {
    const code = String((err && err.code) || '');
    const isDemoAccount = email === 'fernando.ortez@uamv.edu.ni';
    if (isDemoAccount && (code.includes('user-not-found') || code.includes('invalid-credential'))) {
      ui._pendingRegistrationProfile = {
        nombre: 'Fernando Rodolfo Ortez González',
        correo: email,
        carne: '22011842',
        carrera: 'Ingeniería en Sistemas de Información',
        rol: roleOverride || 'estudiante',
        puntosBaseAnteriores: 240
      };
      await createUserWithEmailAndPassword(fbCtx.auth, email, password);
      return true;
    }
    throw err;
  }
}

async function handleLoginSubmit(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return;

  if (fbCtx.enabled) {
    try {
      await signInOrProvisionDemoFirebase(cleanEmail, password, null);
      showToast('success', 'Conectado a Firebase Auth', 'Sesión iniciada en el proyecto mi-huella-uam.');
      return;
    } catch (err) {
      showToast('error', 'No se pudo iniciar sesión en Firebase', formatFirebaseAuthError(err));
      return;
    }
  }

  // Modo Demo Local
  let existing = store.users.find((u) => u.correo.toLowerCase() === cleanEmail);
  if (!existing) {
    existing = {
      uid: genId('u'),
      nombre: cleanEmail.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      correo: cleanEmail,
      carne: '2401' + Math.floor(1000 + Math.random() * 8999),
      carrera: 'Ingeniería en Sistemas de Información',
      rol: 'estudiante',
      puntosBaseAnteriores: 120,
      puntosTotales: 120,
      puntosSemanaActual: 0,
      puntosDonacionSemestre: 0,
      bloqueadoTuper: false,
      fechaRegistro: Date.now()
    };
    store.users.unshift(existing);
  }

  store.sessionUid = existing.uid;
  ui.activeRole = existing.rol || 'estudiante';
  ui.currentView = ROLE_CONFIG[ui.activeRole].defaultView;
  persistLocalStore();
  syncScreenVisibility();
  showToast('success', `¡Bienvenido, ${existing.nombre.split(' ')[0]}!`, 'Sesión activa en Mi Huella UAM.');
}

async function handleRegisterSubmit({ nombre, carne, rol, carrera, correo, password }) {
  const cleanEmail = String(correo || '').trim().toLowerCase();

  if (fbCtx.enabled) {
    try {
      const { createUserWithEmailAndPassword } = fbCtx.authApi;
      const { doc, setDoc } = fbCtx.fsApi;
      ui._pendingRegistrationProfile = {
        nombre: nombre.trim(),
        correo: cleanEmail,
        carne: carne.trim(),
        carrera,
        rol: rol || 'estudiante',
        puntosBaseAnteriores: 0
      };
      const cred = await createUserWithEmailAndPassword(fbCtx.auth, cleanEmail, password);
      const profile = {
        uid: cred.user.uid,
        nombre: nombre.trim(),
        correo: cleanEmail,
        carne: carne.trim(),
        carrera,
        rol: rol || 'estudiante',
        puntosBaseAnteriores: 0,
        puntosTotales: 0,
        puntosSemanaActual: 0,
        puntosDonacionSemestre: 0,
        bloqueadoTuper: false,
        fechaRegistro: Date.now()
      };
      await setDoc(doc(fbCtx.db, COLLECTIONS.USERS, cred.user.uid), profile, { merge: true });
      showToast('success', 'Cuenta creada en Firebase', `Bienvenido a Mi Huella UAM, ${profile.nombre}.`);
      return;
    } catch (err) {
      ui._pendingRegistrationProfile = null;
      showToast('error', 'No se pudo registrar en Firebase', formatFirebaseAuthError(err));
      return;
    }
  }

  // Modo Demo Local
  if (store.users.some((u) => u.correo.toLowerCase() === cleanEmail)) {
    showToast('warning', 'Correo ya registrado', 'Usa la pestaña Iniciar Sesión para ingresar.');
    return;
  }

  const newUser = {
    uid: genId('u'),
    nombre: nombre.trim(),
    correo: cleanEmail,
    carne: carne.trim(),
    carrera,
    rol: rol || 'estudiante',
    puntosBaseAnteriores: 0,
    puntosTotales: 0,
    puntosSemanaActual: 0,
    puntosDonacionSemestre: 0,
    bloqueadoTuper: false,
    fechaRegistro: Date.now()
  };

  store.users.unshift(newUser);
  store.sessionUid = newUser.uid;
  ui.activeRole = newUser.rol;
  ui.currentView = ROLE_CONFIG[ui.activeRole].defaultView;
  persistLocalStore();
  syncScreenVisibility();
  showToast('success', 'Cuenta creada con éxito', `Bienvenido a UAM Verde, ${newUser.nombre}.`);
}

async function quickDemoEnterWithRole(roleKey) {
  const validRole = ROLE_CONFIG[roleKey] ? roleKey : 'estudiante';

  if (fbCtx.enabled) {
    try {
      if (fbCtx.auth.currentUser) {
        await switchRole(validRole, false);
        syncScreenVisibility();
      } else {
        await signInOrProvisionDemoFirebase('fernando.ortez@uamv.edu.ni', 'uamverde2026', validRole);
        showToast('success', `Firebase Activo · Rol ${ROLE_CONFIG[validRole].label}`, 'Conectado en tiempo real a mi-huella-uam.');
      }
      return;
    } catch (err) {
      showToast('warning', 'Aviso de Firebase Auth', formatFirebaseAuthError(err));
      return;
    }
  }

  if (!store.sessionUid) {
    store.sessionUid = store.users[0].uid; // Fernando Ortez
  }
  await switchRole(validRole, true);
  persistLocalStore();
  syncScreenVisibility();
}

async function switchRole(roleKey, silent = false) {
  if (!ROLE_CONFIG[roleKey]) return;
  await stopQrCamera();
  ui.activeRole = roleKey;
  ui.currentView = ROLE_CONFIG[roleKey].defaultView;

  const user = getCurrentUser();
  if (user) {
    user.rol = roleKey;
    if (fbCtx.enabled) {
      try {
        const { doc, updateDoc } = fbCtx.fsApi;
        await updateDoc(doc(fbCtx.db, COLLECTIONS.USERS, user.uid), { rol: roleKey });
      } catch (_e) { /* opcional */ }
    } else {
      persistLocalStore();
    }
  }

  renderApp();
  if (!silent) {
    showToast('info', `Rol activo: ${ROLE_CONFIG[roleKey].label}`, 'La navegación y permisos se adaptaron automáticamente.');
  }
}

async function handleLogout() {
  await stopQrCamera();
  if (fbCtx.enabled && fbCtx.auth) {
    try {
      await fbCtx.authApi.signOut(fbCtx.auth);
    } catch (_e) { /* noop */ }
  }
  store.sessionUid = null;
  persistLocalStore();
  syncScreenVisibility();
  showToast('info', 'Sesión cerrada', 'Has salido de Mi Huella UAM.');
}

async function resetLocalDemo() {
  await stopQrCamera();
  if (fbCtx.enabled && fbCtx.auth && fbCtx.auth.currentUser) {
    try {
      const { doc, setDoc } = fbCtx.fsApi;
      const seed = createInitialSeedData();
      for (const p of seed.crowdfunding_projects) {
        await setDoc(doc(fbCtx.db, COLLECTIONS.CROWDFUNDING_PROJECTS, p.id), p);
      }
      for (const item of seed.community_items) {
        await setDoc(doc(fbCtx.db, COLLECTIONS.COMMUNITY_ITEMS, item.id), {
          ...item,
          uidPublicador: fbCtx.auth.currentUser.uid
        });
      }
      closeModal();
      closeCertificateView();
      renderApp();
      showToast('success', 'Datos base restaurados en Firestore', 'Proyectos de crowdfunding y tablero comunitario actualizados en la nube.');
      return;
    } catch (err) {
      console.warn('[Firestore Reset]', err);
    }
  }

  const currentUid = 'u_fernando';
  store = createInitialSeedData();
  store.sessionUid = currentUid;
  ui.activeRole = 'estudiante';
  ui.currentView = 'dashboard';
  ui.actionsTab = 'cotidiana';
  ui.boardCategory = 'Todos';
  ui.boardSearch = '';
  ui.disposableCostC = 6.0;
  persistLocalStore();
  closeModal();
  closeCertificateView();
  syncScreenVisibility();
  showToast('info', 'Datos de demostración restaurados', 'Se reiniciaron puntos, préstamos SDDR, tablero y proyectos UAM.');
}

/* --------------------------------------------------------------------------
   7. OPERACIONES DE NEGOCIO (ACCIONES, SDDR, TABLERO, CROWDFUNDING, AUDITORÍA)
   -------------------------------------------------------------------------- */
async function submitSustainableAction(actionId, rawDataUrl, notaTexto) {
  const user = getCurrentUser();
  if (!user) return;
  const meta = ACTION_LOOKUP[actionId];
  if (!meta) return;

  const gov = computeUserGovernance(user.uid);
  if (gov.semestreRestante <= 0) {
    showToast('warning', 'Techo semestral alcanzado', 'Ya completaste el máximo de 18 horas laborales (1,800 pts) del semestre.');
    return;
  }

  if (meta.categoria === 'cotidiana') {
    if (meta.esTransporte && gov.todayTransportLog) {
      showToast('warning', 'Exclusividad diaria de transporte', `Hoy ya acreditaste "${gov.todayTransportLog.nombreAccion}". Solo se permite 1 modo por día.`);
      return;
    }
    const used = gov.countsToday[meta.id] || 0;
    if (used >= meta.limiteDia) {
      showToast('warning', 'Límite diario completado', `Esta acción permite un máximo de ${meta.limiteDia} registro(s) por día.`);
      return;
    }
    if (gov.semanaRestante <= 0) {
      showToast('warning', 'Tope semanal alcanzado (100/100 pts)', 'Alcanzaste 1 hora laboral esta semana en acciones cotidianas. ¡Vuelve la próxima semana o registra una Acción Avanzada!');
      return;
    }
  } else {
    if (gov.completedAdvancedIds.has(meta.id)) {
      showToast('warning', 'Acción ya acreditada este semestre', 'Las acciones avanzadas tienen límite estricto de 1 vez por semestre.');
      return;
    }
  }

  const maxCap = meta.categoria === 'cotidiana'
    ? Math.min(meta.puntos, gov.semanaRestante, gov.semestreRestante)
    : Math.min(meta.puntos, gov.semestreRestante);

  const evidenciaUrl = rawDataUrl
    ? await uploadMediaFile('actions', rawDataUrl)
    : (meta.thumb || createEvidencePlaceholderSvg('EVIDENCIA UAM', meta.nombre));

  const newLog = {
    id: genId('act'),
    uid: user.uid,
    nombreUsuario: user.nombre,
    carne: user.carne,
    actionId: meta.id,
    nombreAccion: meta.esTransporte ? `Transporte sostenible: ${meta.nombre}` : meta.nombre,
    categoria: meta.categoria,
    puntos: maxCap,
    evidenciaUrl,
    estado: 'pendiente',
    fecha: Date.now(),
    diaISO: gov.todayISO,
    semanaISO: gov.weekISO,
    nota: notaTexto || meta.validacion
  };

  store.actions_log.unshift(newLog);
  const updatedGov = computeUserGovernance(user.uid);

  if (fbCtx.enabled) {
    try {
      const { doc, setDoc, updateDoc } = fbCtx.fsApi;
      await setDoc(doc(fbCtx.db, COLLECTIONS.ACTIONS_LOG, newLog.id), newLog);
      await updateDoc(doc(fbCtx.db, COLLECTIONS.USERS, user.uid), {
        puntosTotales: updatedGov.puntosTotales,
        puntosSemanaActual: updatedGov.puntosSemanaActual
      });
    } catch (err) {
      console.warn('[Firestore] Error guardando acción:', err);
    }
  } else {
    persistLocalStore();
  }

  closeModal();
  renderApp();

  if (maxCap < meta.puntos) {
    showToast('warning', `+${maxCap} pts acreditados (tope alcanzado)`, `Se ajustaron los puntos para no exceder el límite semanal de 100 pts.`);
  } else {
    showToast('success', `¡+${maxCap} pts registrados!`, 'Tu evidencia quedó registrada y disponible para auditoría comunitaria.');
  }
}

async function handleTupperDeliveryQR(qrText = '') {
  const user = getCurrentUser();
  if (!user) return;
  await checkExpiredTupperLoans(true);
  const gov = computeUserGovernance(user.uid);

  if (gov.bloqueadoTuper) {
    showToast('error', 'Cuenta bloqueada por tóper vencido', 'Devuelve primero tu tóper pendiente (>48h) en cafetería para desbloquear préstamos.');
    return;
  }
  if ((gov.countsToday.tupper_qr || 0) >= 2) {
    showToast('warning', 'Límite diario de tópers alcanzado (2/2)', 'Ya acreditaste 2 préstamos de tóper retornable el día de hoy.');
    return;
  }
  if (gov.semanaRestante <= 0) {
    showToast('warning', 'Tope semanal cotidiano alcanzado (100 pts)', 'Ya sumaste 100 pts esta semana en acciones cotidianas.');
    return;
  }
  if (gov.semestreRestante <= 0) {
    showToast('warning', 'Techo semestral alcanzado (1,800 pts)', 'Ya completaste las 18 horas laborales del semestre.');
    return;
  }

  const pts = Math.min(6, gov.semanaRestante, gov.semestreRestante);
  const cleanCode = qrText && qrText.startsWith('TOP-')
    ? qrText.slice(0, 14)
    : `TOP-UAM-${Math.floor(105 + Math.random() * 890)}`;
  const now = Date.now();

  const loan = {
    id: genId('loan'),
    uid: user.uid,
    nombreUsuario: user.nombre,
    carne: user.carne,
    codigoTuper: cleanCode,
    puesto: ui.selectedStand,
    fechaPrestamo: now,
    fechaLimite48h: now + TUPPER_LOAN_MS,
    estado: 'activo',
    puntosAcreditados: pts,
    semanaISO: gov.weekISO,
    penalidadAplicada: false
  };

  const actionEntry = {
    id: genId('act'),
    uid: user.uid,
    nombreUsuario: user.nombre,
    carne: user.carne,
    actionId: 'tupper_qr',
    nombreAccion: 'Uso de tóper retornable en cafetería UAM (QR)',
    categoria: 'cotidiana',
    puntos: pts,
    evidenciaUrl: ASSETS.tuppersPhoto,
    estado: 'aprobado',
    fecha: now,
    diaISO: gov.todayISO,
    semanaISO: gov.weekISO,
    nota: `QR ${cleanCode} en ${ui.selectedStand}`
  };

  store.tupper_loans.unshift(loan);
  store.actions_log.unshift(actionEntry);
  const updatedGov = computeUserGovernance(user.uid);

  if (fbCtx.enabled) {
    try {
      const { doc, setDoc, updateDoc } = fbCtx.fsApi;
      await setDoc(doc(fbCtx.db, COLLECTIONS.TUPPER_LOANS, loan.id), loan);
      await setDoc(doc(fbCtx.db, COLLECTIONS.ACTIONS_LOG, actionEntry.id), actionEntry);
      await updateDoc(doc(fbCtx.db, COLLECTIONS.USERS, user.uid), {
        puntosTotales: updatedGov.puntosTotales,
        puntosSemanaActual: updatedGov.puntosSemanaActual,
        bloqueadoTuper: updatedGov.bloqueadoTuper
      });
    } catch (_e) { /* respaldo local activo */ }
  } else {
    persistLocalStore();
  }

  renderApp();
  showToast('success', `Tóper ${cleanCode} entregado (+${pts} pts)`, `Tienes 48 horas para devolverlo en recolección (${ui.selectedStand}).`);
}

async function handleTupperReturnQR(loanId = null) {
  const user = getCurrentUser();
  const pool = (ui.activeRole === 'cafeteria' || ui.activeRole === 'admin')
    ? store.tupper_loans
    : store.tupper_loans.filter((l) => user && l.uid === user.uid);

  const loan = loanId
    ? store.tupper_loans.find((l) => l.id === loanId)
    : (pool.find((l) => l.estado === 'vencido') || pool.find((l) => l.estado === 'activo'));

  if (!loan || (loan.estado !== 'activo' && loan.estado !== 'vencido')) {
    showToast('info', 'Sin préstamos pendientes', 'No hay ningún tóper activo o vencido pendiente de retorno.');
    return;
  }

  const wasOverdue = loan.estado === 'vencido';
  loan.estado = 'devuelto';
  loan.fechaRetorno = Date.now();
  const updatedGov = computeUserGovernance(loan.uid);

  if (fbCtx.enabled) {
    try {
      const { doc, updateDoc } = fbCtx.fsApi;
      await updateDoc(doc(fbCtx.db, COLLECTIONS.TUPPER_LOANS, loan.id), {
        estado: 'devuelto',
        fechaRetorno: loan.fechaRetorno
      });
      await updateDoc(doc(fbCtx.db, COLLECTIONS.USERS, loan.uid), {
        bloqueadoTuper: updatedGov.bloqueadoTuper
      });
    } catch (_e) { /* noop */ }
  } else {
    persistLocalStore();
  }

  renderApp();
  showToast(
    'success',
    `Tóper ${loan.codigoTuper} devuelto`,
    wasOverdue
      ? 'El recipiente vencido fue recibido y la cuenta quedó desbloqueada para nuevos préstamos.'
      : 'Devolución registrada antes de 48h sin penalización. ¡Gracias por reutilizar!'
  );
}

async function simulateLoan48hExpiry(loanId = null) {
  const user = getCurrentUser();
  const pool = (ui.activeRole === 'cafeteria' || ui.activeRole === 'admin')
    ? store.tupper_loans
    : store.tupper_loans.filter((l) => user && l.uid === user.uid);

  const loan = loanId
    ? store.tupper_loans.find((l) => l.id === loanId)
    : pool.find((l) => l.estado === 'activo');

  if (!loan || loan.estado !== 'activo') {
    showToast('info', 'No hay préstamo activo', 'Primero solicita un tóper con QR para simular el vencimiento de 48 horas.');
    return;
  }

  loan.fechaLimite48h = Date.now() - 60000;
  await checkExpiredTupperLoans(false);
  computeUserGovernance(loan.uid);
  renderApp();
}

async function publishCommunityItem({ titulo, categoria, estadoArticulo, descripcion, rawDataUrl, acreditarPuntos }) {
  const user = getCurrentUser();
  if (!user) return;

  const imagenUrl = rawDataUrl
    ? await uploadMediaFile('community', rawDataUrl)
    : createEvidencePlaceholderSvg(categoria.toUpperCase(), titulo);

  const item = {
    id: genId('item'),
    uidPublicador: user.uid,
    nombrePublicador: user.nombre,
    carreraPublicador: user.carrera,
    titulo: titulo.trim(),
    categoria,
    estadoArticulo,
    descripcion: descripcion.trim(),
    imagenUrl,
    estado: 'disponible',
    uidReclamante: null,
    nombreReclamante: null,
    fecha: Date.now()
  };

  store.community_items.unshift(item);

  let extraMsg = '';
  const gov = computeUserGovernance(user.uid);
  if (acreditarPuntos) {
    if ((gov.countsToday.reutilizacion_donacion || 0) >= 1) {
      extraMsg = ' (Ya usaste el cupo diario de +5 pts hoy; publicado gratis).';
    } else if (gov.semanaRestante <= 0 || gov.semestreRestante <= 0) {
      extraMsg = ' (Tope de puntos alcanzado; artículo publicado gratis).';
    } else {
      const pts = Math.min(5, gov.semanaRestante, gov.semestreRestante);
      const log = {
        id: genId('act'),
        uid: user.uid,
        nombreUsuario: user.nombre,
        carne: user.carne,
        actionId: 'reutilizacion_donacion',
        nombreAccion: 'Reutilización o donación de útiles, libros o ropa',
        categoria: 'cotidiana',
        puntos: pts,
        evidenciaUrl: imagenUrl,
        estado: 'pendiente',
        fecha: Date.now(),
        diaISO: gov.todayISO,
        semanaISO: gov.weekISO,
        nota: `Publicado en tablero: ${item.titulo}`
      };
      store.actions_log.unshift(log);
      if (fbCtx.enabled) {
        try {
          await fbCtx.fsApi.setDoc(fbCtx.fsApi.doc(fbCtx.db, COLLECTIONS.ACTIONS_LOG, log.id), log);
        } catch (_e) { /* noop */ }
      }
      extraMsg = ` (+${pts} pts acreditados por reutilización).`;
    }
  }

  computeUserGovernance(user.uid);

  if (fbCtx.enabled) {
    try {
      await fbCtx.fsApi.setDoc(fbCtx.fsApi.doc(fbCtx.db, COLLECTIONS.COMMUNITY_ITEMS, item.id), item);
    } catch (_e) { /* noop */ }
  } else {
    persistLocalStore();
  }

  closeModal();
  renderApp();
  showToast('success', 'Artículo publicado en el tablero', `"${item.titulo}" disponible para la comunidad UAM${extraMsg}`);
}

async function claimCommunityItem(itemId) {
  const user = getCurrentUser();
  if (!user) return;
  const item = store.community_items.find((i) => i.id === itemId);
  if (!item) return;

  if (item.estado === 'disponible') {
    item.estado = 'reservado';
    item.uidReclamante = user.uid;
    item.nombreReclamante = user.nombre;
    showToast('success', '¡Artículo reclamado gratis!', `Reservaste "${item.titulo}". Coordina entrega en campus con ${item.nombrePublicador}.`);
  } else if (item.uidReclamante === user.uid || ui.activeRole === 'admin') {
    item.estado = 'disponible';
    item.uidReclamante = null;
    item.nombreReclamante = null;
    showToast('info', 'Reserva liberada', `"${item.titulo}" volvió a quedar disponible.`);
  } else {
    return;
  }

  if (fbCtx.enabled) {
    try {
      const { doc, updateDoc } = fbCtx.fsApi;
      await updateDoc(doc(fbCtx.db, COLLECTIONS.COMMUNITY_ITEMS, item.id), {
        estado: item.estado,
        uidReclamante: item.uidReclamante,
        nombreReclamante: item.nombreReclamante
      });
    } catch (_e) { /* noop */ }
  } else {
    persistLocalStore();
  }
  renderApp();
}

function getCrowdfundingTier(monto) {
  const m = Number(monto) || 0;
  if (m >= 251) return { nivel: 'Donación Patrocinadora', puntos: 45, rango: 'C$ 251 o más' };
  if (m >= 101) return { nivel: 'Donación Impulsora', puntos: 30, rango: 'C$ 101 – C$ 250' };
  if (m >= 50) return { nivel: 'Donación Semilla', puntos: 15, rango: 'C$ 50 – C$ 100' };
  return null;
}

async function submitProjectDonation({ projectId, montoCordobas, rawReceiptDataUrl, referencia }) {
  const user = getCurrentUser();
  if (!user) return;
  const project = store.crowdfunding_projects.find((p) => p.id === projectId);
  if (!project) return;

  const amount = Math.round(Number(montoCordobas) || 0);
  const tier = getCrowdfundingTier(amount);
  if (!tier) {
    showToast('warning', 'Monto mínimo C$ 50', 'Los niveles de donación inician en C$ 50.');
    return;
  }

  const gov = computeUserGovernance(user.uid);
  const puntosOtorgados = Math.min(tier.puntos, gov.donacionRestante, gov.semestreRestante);

  const comprobanteUrl = rawReceiptDataUrl
    ? await uploadMediaFile('donations', rawReceiptDataUrl)
    : createEvidencePlaceholderSvg(`RECIBO ${formatCordobas(amount)}`, referencia || 'Aporte UAM Verde');

  const donation = {
    id: genId('don'),
    projectId: project.id,
    proyectoTitulo: project.titulo,
    uid: user.uid,
    nombreUsuario: user.nombre,
    carne: user.carne,
    montoCordobas: amount,
    nivel: tier.nivel,
    puntosOtorgados,
    comprobanteUrl,
    estado: 'pendiente',
    fecha: Date.now()
  };

  project.recaudadoCordobas += amount;
  project.donantesCount += 1;
  store.donations.unshift(donation);

  const updatedGov = computeUserGovernance(user.uid);

  if (fbCtx.enabled) {
    try {
      const { doc, setDoc, updateDoc } = fbCtx.fsApi;
      await setDoc(doc(fbCtx.db, COLLECTIONS.DONATIONS, donation.id), donation);
      await updateDoc(doc(fbCtx.db, COLLECTIONS.CROWDFUNDING_PROJECTS, project.id), {
        recaudadoCordobas: project.recaudadoCordobas,
        donantesCount: project.donantesCount
      });
      await updateDoc(doc(fbCtx.db, COLLECTIONS.USERS, user.uid), {
        puntosTotales: updatedGov.puntosTotales,
        puntosDonacionSemestre: updatedGov.puntosDonacionSemestre
      });
    } catch (_e) { /* noop */ }
  } else {
    persistLocalStore();
  }

  closeModal();
  renderApp();

  if (puntosOtorgados === 0) {
    showToast('info', `Aporte de ${formatCordobas(amount)} registrado (+0 pts)`, 'Regla de Equidad: ya alcanzaste el tope de 60 pts semestrales por donaciones, pero tu aporte impulsa el proyecto.');
  } else if (puntosOtorgados < tier.puntos) {
    showToast('warning', `${formatCordobas(amount)} donados (+${puntosOtorgados} pts)`, `Regla de Equidad: solo se acreditaron ${puntosOtorgados} pts hasta completar el máximo de 60 pts/semestre.`);
  } else {
    showToast('success', `¡Gracias! ${formatCordobas(amount)} donados (+${puntosOtorgados} pts)`, `${tier.nivel} registrada para "${project.titulo}".`);
  }
}

async function moderateAuditItem(kind, itemId, newStatus) {
  const collectionList = kind === 'donation' ? store.donations : store.actions_log;
  const target = collectionList.find((x) => x.id === itemId);
  if (!target) return;

  target.estado = newStatus;
  computeUserGovernance(target.uid);

  if (fbCtx.enabled) {
    try {
      const { doc, updateDoc } = fbCtx.fsApi;
      const colName = kind === 'donation' ? COLLECTIONS.DONATIONS : COLLECTIONS.ACTIONS_LOG;
      await updateDoc(doc(fbCtx.db, colName, target.id), { estado: newStatus });
    } catch (_e) { /* noop */ }
  } else {
    persistLocalStore();
  }

  renderApp();
  if (newStatus === 'aprobado') {
    showToast('success', 'Registro aprobado', `Validado para ${target.nombreUsuario}.`);
  } else {
    showToast('warning', 'Registro rechazado', `Se revirtieron los puntos asociados de ${target.nombreUsuario}.`);
  }
}

async function createNewCrowdfundingProject({ titulo, facultadAval, descripcion, metaCordobas, imagenKey }) {
  const imgMap = {
    forest: ASSETS.forestHero,
    bird: ASSETS.guardabarranco,
    bin: ASSETS.greenBin
  };
  const proj = {
    id: genId('proj'),
    titulo: titulo.trim(),
    facultadAval: facultadAval.trim(),
    descripcion: descripcion.trim(),
    imagenUrl: imgMap[imagenKey] || ASSETS.forestHero,
    containStyle: imagenKey === 'bin',
    metaCordobas: Math.max(1000, Number(metaCordobas) || 10000),
    recaudadoCordobas: 0,
    donantesCount: 0,
    estado: 'activo'
  };

  store.crowdfunding_projects.unshift(proj);
  if (fbCtx.enabled) {
    try {
      await fbCtx.fsApi.setDoc(fbCtx.fsApi.doc(fbCtx.db, COLLECTIONS.CROWDFUNDING_PROJECTS, proj.id), proj);
    } catch (_e) { /* noop */ }
  } else {
    persistLocalStore();
  }

  closeModal();
  renderApp();
  showToast('success', 'Proyecto creado por Admin UAM', `"${proj.titulo}" ya recibe aportes estudiantiles.`);
}

/* --------------------------------------------------------------------------
   8. ESCÁNER QR REAL CON CÁMARA (html5-qrcode) Y GRÁFICA CHART.JS
   -------------------------------------------------------------------------- */
async function startQrCamera(targetElementId, onDecodedCallback) {
  if (!window.Html5Qrcode) {
    showToast('warning', 'Librería QR no disponible sin red', 'Usa los botones de simulación QR debajo del visor.');
    return;
  }
  if (qrCameraActive) {
    await stopQrCamera();
  }

  try {
    html5QrScanner = new window.Html5Qrcode(targetElementId);
    qrCameraActive = true;
    await html5QrScanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 210, height: 210 } },
      async (decodedText) => {
        await stopQrCamera();
        onDecodedCallback(decodedText);
      },
      () => { /* escaneando cuadros */ }
    );
    const statusLabel = document.getElementById('qr-cam-status');
    if (statusLabel) statusLabel.textContent = 'Cámara activa: apunta al código QR de Cafetería UAM';
  } catch (err) {
    qrCameraActive = false;
    html5QrScanner = null;
    showToast(
      'warning',
      'Cámara no accesible en este entorno',
      'Permite el acceso a cámara (requiere HTTPS o localhost) o utiliza los botones de respaldo de simulación QR.'
    );
  }
}

async function stopQrCamera() {
  if (html5QrScanner && qrCameraActive) {
    try {
      await html5QrScanner.stop();
      html5QrScanner.clear();
    } catch (_e) { /* noop */ }
  }
  html5QrScanner = null;
  qrCameraActive = false;
}

function mountOrUpdateViabilityChart(disposableCost) {
  const canvas = document.getElementById('sddr-viability-chart');
  if (!canvas || !window.Chart) return;

  const labels = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const disposableSeries = labels.map((cycles) => Number((cycles * disposableCost).toFixed(2)));
  const reusableSeries = labels.map((cycles) => (cycles === 0 ? 0 : TUPPER_UNIT_COST));

  if (viabilityChartInstance && viabilityChartInstance.canvas === canvas) {
    viabilityChartInstance.data.datasets[0].data = disposableSeries;
    viabilityChartInstance.data.datasets[0].label = `Envase poroplás (${formatCordobas(disposableCost)}/uso)`;
    viabilityChartInstance.update('none');
    return;
  }

  if (viabilityChartInstance) {
    viabilityChartInstance.destroy();
    viabilityChartInstance = null;
  }

  viabilityChartInstance = new window.Chart(canvas.getContext('2d'), {
    type: 'line',
    data: {
      labels: labels.map((n) => `${n} usos`),
      datasets: [
        {
          label: `Envase poroplás (${formatCordobas(disposableCost)}/uso)`,
          data: disposableSeries,
          borderColor: '#E11D48',
          backgroundColor: 'rgba(225, 29, 72, 0.08)',
          borderWidth: 3,
          tension: 0.15,
          pointRadius: 3
        },
        {
          label: 'Tóper reutilizable UAM (C$ 60 · C$ 0.60/uso)',
          data: reusableSeries,
          borderColor: '#059669',
          backgroundColor: 'rgba(5, 150, 105, 0.14)',
          fill: '-1',
          borderWidth: 3,
          tension: 0.05,
          pointRadius: 3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { usePointStyle: true, boxWidth: 8, font: { size: 11, weight: '600' } }
        },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: C$ ${ctx.parsed.y}`
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          max: 850,
          ticks: { callback: (val) => `C$ ${val}`, font: { size: 11 } },
          grid: { color: '#F1F5F9' }
        },
        x: {
          ticks: { font: { size: 11 } },
          grid: { display: false }
        }
      }
    }
  });
}

/* --------------------------------------------------------------------------
   9. CONSTANCIA OFICIAL IMPRIMIBLE (@media print -> window.print())
   -------------------------------------------------------------------------- */
function getVerificationCode(user, puntosTotales) {
  const cleanCarne = String(user.carne || '0000').replace(/\W/g, '');
  return `UAM-VERDE-${cleanCarne}-${puntosTotales}P-2026`;
}

function openCertificateView(targetUid = null) {
  const currentUser = getCurrentUser();
  const uid = targetUid || (currentUser ? currentUser.uid : null);
  if (!uid) return;

  const gov = computeUserGovernance(uid);
  const u = gov.user;
  const code = getVerificationCode(u, gov.puntosTotales);
  const fechaEmision = new Date().toLocaleDateString('es-NI', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const root = document.getElementById('print-certificate-root');
  if (!root) return;

  root.innerHTML = `
    <div class="max-w-3xl mx-auto my-2">
      <!-- Barra de herramientas (oculta al imprimir mediante .no-print) -->
      <div class="no-print mb-4 p-3.5 rounded-2xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shadow-xl">
        <div class="flex items-center gap-2 text-xs font-bold">
          <i data-lucide="file-badge" class="w-4 h-4 text-emerald-400"></i>
          <span>Vista previa lista para imprimir o guardar como PDF oficial</span>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" id="btn-trigger-print" class="px-4 py-2 rounded-xl bg-eco-emerald hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5">
            <i data-lucide="printer" class="w-4 h-4"></i>
            <span>Imprimir / Guardar PDF</span>
          </button>
          <button type="button" id="btn-close-certificate" class="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold">
            Cerrar
          </button>
        </div>
      </div>

      <!-- Hoja Oficial de Constancia -->
      <div id="print-certificate-sheet" class="bg-white rounded-3xl border-2 border-uam-petrol p-8 sm:p-11 shadow-2xl text-slate-900">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b-2 border-emerald-700/20">
          <div class="flex items-center gap-3.5">
            <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-eco-emerald to-uam-petrol text-white flex items-center justify-center font-extrabold text-xl shrink-0">
              UAM
            </div>
            <div>
              <p class="text-xs font-extrabold uppercase tracking-widest text-uam-petrol">Universidad Americana · Nicaragua</p>
              <h2 class="text-xl font-extrabold text-slate-900">Dirección de Vida Estudiantil · Iniciativa UAM Verde</h2>
              <p class="text-xs text-slate-500">Sistema Integrado de Gestión Ambiental y Energética (ISO 14001 &amp; ISO 50001)</p>
            </div>
          </div>
          <div class="text-left sm:text-right">
            <span class="inline-block px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-eco-emerald tabular-nums">
              Folio: ${escapeHtml(code)}
            </span>
            <p class="text-[11px] text-slate-500 mt-1">${escapeHtml(fechaEmision)}</p>
          </div>
        </div>

        <div class="my-7 text-center space-y-2">
          <p class="text-xs font-bold uppercase tracking-widest text-slate-400">Constancia Oficial de Acreditación Ambiental</p>
          <h3 class="text-2xl font-extrabold text-slate-900">ACREDITACIÓN DE HORAS LABORALES SOSTENIBLES</h3>
          <p class="text-sm text-slate-600 max-w-xl mx-auto">
            Por medio de la presente se certifica que el/la estudiante activo(a) de nuestra comunidad universitaria ha cumplido actividades ambientales verificadas en la plataforma <strong>Mi Huella UAM</strong>:
          </p>
        </div>

        <div class="p-5 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div class="sm:col-span-2">
            <p class="text-[11px] font-bold uppercase text-slate-400">Estudiante</p>
            <p class="text-lg font-extrabold text-slate-900">${escapeHtml(u.nombre)}</p>
            <p class="text-xs text-slate-600 mt-0.5">${escapeHtml(u.carrera)}</p>
          </div>
          <div>
            <p class="text-[11px] font-bold uppercase text-slate-400">Carné Institucional (CIF)</p>
            <p class="text-lg font-extrabold text-uam-petrol tabular-nums">${escapeHtml(u.carne)}</p>
            <p class="text-xs font-semibold text-eco-emerald mt-0.5">Nivel Ecológico: ${escapeHtml(gov.ecoLevel.name)}</p>
          </div>
        </div>

        <!-- Tabla de Desglose de Puntos y Conversión -->
        <div class="rounded-2xl border border-slate-200 overflow-hidden mb-6">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 text-slate-700">
                <th class="py-3 px-4 font-extrabold">Categoría de Participación</th>
                <th class="py-3 px-4 font-extrabold">Regla de Gobernanza</th>
                <th class="py-3 px-4 font-extrabold text-right">Puntos</th>
                <th class="py-3 px-4 font-extrabold text-right">Horas Equivalentes</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 tabular-nums">
              <tr>
                <td class="py-3 px-4 font-semibold text-slate-800">Acciones Cotidianas y Economía Circular (SDDR / Tablero)</td>
                <td class="py-3 px-4 text-slate-500">Tope 100 pts/semana</td>
                <td class="py-3 px-4 text-right font-bold">${gov.cotidianasSemestre} pts</td>
                <td class="py-3 px-4 text-right">${(gov.cotidianasSemestre / 100).toFixed(2)} hrs</td>
              </tr>
              <tr>
                <td class="py-3 px-4 font-semibold text-slate-800">Acciones Avanzadas e Inversión Ambiental</td>
                <td class="py-3 px-4 text-slate-500">Máximo 1 vez por semestre c/u</td>
                <td class="py-3 px-4 text-right font-bold">${gov.avanzadaPts} pts</td>
                <td class="py-3 px-4 text-right">${(gov.avanzadaPts / 100).toFixed(2)} hrs</td>
              </tr>
              <tr>
                <td class="py-3 px-4 font-semibold text-slate-800">Crowdfunding Ambiental Universitario</td>
                <td class="py-3 px-4 text-slate-500">Regla de Equidad: máx. 60 pts/sem</td>
                <td class="py-3 px-4 text-right font-bold">${gov.puntosDonacionSemestre} pts</td>
                <td class="py-3 px-4 text-right">${(gov.puntosDonacionSemestre / 100).toFixed(2)} hrs</td>
              </tr>
              <tr class="bg-emerald-50/80 font-extrabold text-slate-900 text-sm">
                <td class="py-3.5 px-4" colspan="2">TOTAL ACREDITADO (Conversión oficial: 100 puntos = 1 hora laboral)</td>
                <td class="py-3.5 px-4 text-right text-uam-petrol">${gov.puntosTotales} pts</td>
                <td class="py-3.5 px-4 text-right text-eco-emerald">${gov.horasAcreditadas.toFixed(2)} horas</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Huella Ambiental Positiva -->
        <div class="grid grid-cols-3 gap-3 mb-8 text-center">
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p class="text-base font-extrabold text-slate-900 tabular-nums">${gov.impacto.envases}</p>
            <p class="text-[11px] text-slate-500">Envases poroplás evitados</p>
          </div>
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p class="text-base font-extrabold text-eco-emerald tabular-nums">${gov.impacto.co2} kg</p>
            <p class="text-[11px] text-slate-500">CO₂ mitigado estimado</p>
          </div>
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p class="text-base font-extrabold text-uam-petrol tabular-nums">${formatCordobas(gov.impacto.ahorroC)}</p>
            <p class="text-[11px] text-slate-500">Ahorro circular estimado</p>
          </div>
        </div>

        <!-- Firmas y Código de Verificación -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6 mt-4 border-t border-slate-200 text-center text-xs">
          <div class="pt-8">
            <div class="w-48 mx-auto border-t border-slate-400 pt-2 font-bold text-slate-800">Dirección de Vida Estudiantil</div>
            <p class="text-[11px] text-slate-500">Universidad Americana (UAM)</p>
          </div>
          <div class="pt-8">
            <div class="w-48 mx-auto border-t border-slate-400 pt-2 font-bold text-slate-800">Coordinación UAM Verde / Club Ambiental</div>
            <p class="text-[11px] text-slate-500">Código verificable: ${escapeHtml(code)}</p>
          </div>
        </div>
      </div>
    </div>
  `;

  root.classList.remove('hidden');
  refreshIcons();

  document.getElementById('btn-trigger-print').addEventListener('click', () => window.print());
  document.getElementById('btn-close-certificate').addEventListener('click', closeCertificateView);
}

function closeCertificateView() {
  const root = document.getElementById('print-certificate-root');
  if (!root) return;
  root.classList.add('hidden');
  root.innerHTML = '';
}

/* --------------------------------------------------------------------------
   10. MODALES Y NOTIFICACIONES TOAST
   -------------------------------------------------------------------------- */
function showToast(type, title, message) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const map = {
    success: { border: 'border-emerald-200', badge: 'bg-emerald-100 text-emerald-700', icon: 'check-circle-2' },
    warning: { border: 'border-amber-200', badge: 'bg-amber-100 text-amber-700', icon: 'alert-triangle' },
    error: { border: 'border-rose-200', badge: 'bg-rose-100 text-rose-700', icon: 'shield-alert' },
    info: { border: 'border-teal-200', badge: 'bg-teal-100 text-teal-800', icon: 'info' }
  };
  const cfg = map[type] || map.info;

  const item = document.createElement('div');
  item.className = `pointer-events-auto toast-enter bg-white border ${cfg.border} rounded-2xl p-3.5 shadow-xl flex items-start gap-3`;
  item.innerHTML = `
    <div class="w-8 h-8 rounded-xl ${cfg.badge} flex items-center justify-center shrink-0">
      <i data-lucide="${cfg.icon}" class="w-4 h-4"></i>
    </div>
    <div class="min-w-0 flex-1">
      <p class="text-xs font-extrabold text-slate-900">${escapeHtml(title)}</p>
      ${message ? `<p class="text-xs text-slate-600 mt-0.5 leading-snug">${escapeHtml(message)}</p>` : ''}
    </div>
    <button type="button" class="text-slate-400 hover:text-slate-600 p-1" aria-label="Cerrar">
      <i data-lucide="x" class="w-3.5 h-3.5"></i>
    </button>
  `;

  const removeToast = () => {
    item.classList.remove('toast-enter');
    item.classList.add('toast-exit');
    setTimeout(() => { if (item.parentNode) item.parentNode.removeChild(item); }, 200);
  };
  item.querySelector('button').addEventListener('click', removeToast);
  container.appendChild(item);
  refreshIcons();
  setTimeout(removeToast, 4600);
}

function openModal(innerHtml) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `<div class="modal-enter relative w-full max-w-lg my-auto bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">${innerHtml}</div>`;
  root.classList.remove('hidden');
  root.classList.add('flex');
  root.setAttribute('aria-hidden', 'false');
  refreshIcons();
}

function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.classList.add('hidden');
  root.classList.remove('flex');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
}

function openActionRegistrationModal(actionId) {
  const user = getCurrentUser();
  if (!user) return;
  const meta = ACTION_LOOKUP[actionId];
  if (!meta) return;
  const gov = computeUserGovernance(user.uid);

  let compressedData = null;

  openModal(`
    <div class="px-6 py-5 bg-gradient-to-r from-eco-emerald to-uam-petrol text-white flex items-start justify-between gap-3">
      <div>
        <span class="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-extrabold uppercase tracking-wider mb-1">
          ${meta.categoria === 'avanzada' ? 'Acción Avanzada · 1/Semestre' : `Acción #${meta.num} · +${meta.puntos} pts`}
        </span>
        <h3 class="text-base sm:text-lg font-extrabold leading-snug">${escapeHtml(meta.nombre)}</h3>
      </div>
      <button type="button" data-close-modal class="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white">
        <i data-lucide="x" class="w-4 h-4"></i>
      </button>
    </div>

    <form id="form-submit-action" class="p-6 space-y-4">
      <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3">
        ${meta.thumb ? `<img src="${meta.thumb}" alt="" class="w-12 h-12 rounded-xl ${meta.thumbContain ? 'object-contain bg-[#F0FDF4] p-1' : 'object-cover'} shrink-0 border border-slate-200"/>` : `
          <div class="w-10 h-10 rounded-xl bg-eco-soft text-eco-emerald flex items-center justify-center shrink-0">
            <i data-lucide="camera" class="w-5 h-5"></i>
          </div>
        `}
        <div class="text-xs">
          <p class="font-bold text-slate-800">Requisito de validación</p>
          <p class="text-slate-600 mt-0.5">${escapeHtml(meta.validacion)}</p>
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1.5">Fotografía o factura (se comprime antes de subir a Storage)</label>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label class="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-eco-emerald bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer">
            <i data-lucide="upload-cloud" class="w-4 h-4 text-eco-emerald"></i>
            <span id="lbl-action-photo" class="truncate">Tomar / Subir foto</span>
            <input id="inp-action-photo" type="file" accept="image/*" capture="environment" class="hidden" />
          </label>
          <button type="button" id="btn-demo-photo" class="px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center justify-center gap-1.5">
            <i data-lucide="sparkles" class="w-4 h-4"></i>
            <span>Usar evidencia demo</span>
          </button>
        </div>
        <div id="box-action-preview" class="hidden mt-3"></div>
      </div>

      <div>
        <label for="inp-action-note" class="block text-xs font-bold text-slate-700 mb-1">Descripción / Folio / Código de ruta</label>
        <input id="inp-action-note" type="text" required placeholder="Ej. Punto verde frente a Cafetería Central UAM" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-eco-emerald" />
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button type="button" data-close-modal class="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600">Cancelar</button>
        <button type="submit" id="btn-confirm-action" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-eco-emerald to-uam-petrol text-white text-xs font-extrabold shadow-md">
          Confirmar (+${Math.min(meta.puntos, meta.categoria === 'cotidiana' ? gov.semanaRestante : gov.semestreRestante)} pts)
        </button>
      </div>
    </form>
  `);

  const fileInp = document.getElementById('inp-action-photo');
  const preview = document.getElementById('box-action-preview');
  const lbl = document.getElementById('lbl-action-photo');

  fileInp.addEventListener('change', async function () {
    const file = this.files && this.files[0];
    if (!file) return;
    lbl.textContent = file.name;
    compressedData = await compressImageClient(file);
    if (compressedData) {
      preview.classList.remove('hidden');
      preview.innerHTML = `<img src="${compressedData}" alt="Vista previa" class="h-32 w-full object-cover rounded-xl border border-emerald-200"/>`;
    }
  });

  document.getElementById('btn-demo-photo').addEventListener('click', () => {
    compressedData = meta.thumb || createEvidencePlaceholderSvg('VERIFICADO UAM', meta.nombre);
    lbl.textContent = 'Evidencia lista';
    const noteEl = document.getElementById('inp-action-note');
    if (!noteEl.value) noteEl.value = `Evidencia verificada en campus (${meta.validacion})`;
    preview.classList.remove('hidden');
    preview.innerHTML = `<img src="${compressedData}" alt="Demo" class="h-32 w-full ${meta.thumbContain ? 'object-contain bg-[#F0FDF4] p-2' : 'object-cover'} rounded-xl border border-emerald-200"/>`;
  });

  document.getElementById('form-submit-action').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-confirm-action');
    btn.disabled = true;
    btn.textContent = 'Guardando...';
    await submitSustainableAction(meta.id, compressedData, document.getElementById('inp-action-note').value.trim());
  });
}

function openBoardItemModal() {
  const user = getCurrentUser();
  if (!user) return;
  const gov = computeUserGovernance(user.uid);
  const eligiblePts = (gov.countsToday.reutilizacion_donacion || 0) < 1 && gov.semanaRestante > 0 && gov.semestreRestante > 0;
  let itemImage = null;

  openModal(`
    <div class="px-6 py-5 bg-gradient-to-r from-uam-petrol to-eco-emerald text-white flex items-center justify-between">
      <div>
        <p class="text-[11px] font-bold uppercase text-emerald-100">Tablero Comunitario UAM</p>
        <h3 class="text-lg font-extrabold">Publicar artículo gratuito</h3>
      </div>
      <button type="button" data-close-modal class="p-1.5 rounded-xl bg-white/15 text-white"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>

    <form id="form-board-item" class="p-6 space-y-3.5">
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Título del artículo *</label>
        <input id="bi-title" type="text" required placeholder="Ej. Libro Física Universitaria / Calculadora Casio" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Categoría</label>
          <select id="bi-cat" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
            ${BOARD_CATEGORIES.filter((c) => c !== 'Todos').map((c) => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Estado</label>
          <select id="bi-cond" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
            <option value="Como nuevo">Como nuevo</option>
            <option value="Nuevo">Nuevo</option>
            <option value="Muy buen estado">Muy buen estado</option>
            <option value="Buen estado">Buen estado</option>
          </select>
        </div>
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Descripción y lugar de entrega en campus *</label>
        <textarea id="bi-desc" rows="2" required placeholder="Ej. En excelente estado, entrego en Biblioteca UAM." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"></textarea>
      </div>
      <div>
        <label class="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-eco-emerald bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer">
          <i data-lucide="image-plus" class="w-4 h-4 text-eco-emerald"></i>
          <span id="bi-photo-lbl">Subir foto del artículo (Firebase Storage)</span>
          <input id="bi-photo" type="file" accept="image/*" class="hidden" />
        </label>
      </div>
      <label class="flex items-start gap-2.5 p-3 rounded-2xl bg-eco-soft border border-emerald-200 cursor-pointer text-xs">
        <input id="bi-pts" type="checkbox" ${eligiblePts ? 'checked' : ''} class="mt-0.5 rounded text-eco-emerald" />
        <span class="text-emerald-950">
          <strong>Acreditar automáticamente +5 pts</strong> (Acción #8: Reutilización o donación · 1/día).
          ${!eligiblePts ? '<span class="block text-[11px] text-amber-700">Cupo diario o semanal ya utilizado; se publicará gratis.</span>' : ''}
        </span>
      </label>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" data-close-modal class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600">Cancelar</button>
        <button type="submit" class="px-5 py-2 rounded-xl bg-eco-emerald hover:bg-emerald-700 text-white text-xs font-extrabold">Publicar artículo</button>
      </div>
    </form>
  `);

  document.getElementById('bi-photo').addEventListener('change', async function () {
    const f = this.files && this.files[0];
    if (!f) return;
    document.getElementById('bi-photo-lbl').textContent = f.name;
    itemImage = await compressImageClient(f);
  });

  document.getElementById('form-board-item').addEventListener('submit', async (e) => {
    e.preventDefault();
    await publishCommunityItem({
      titulo: document.getElementById('bi-title').value,
      categoria: document.getElementById('bi-cat').value,
      estadoArticulo: document.getElementById('bi-cond').value,
      descripcion: document.getElementById('bi-desc').value,
      rawDataUrl: itemImage,
      acreditarPuntos: document.getElementById('bi-pts').checked
    });
  });
}

function openCrowdfundingModal(projectId) {
  const user = getCurrentUser();
  if (!user) return;
  const project = store.crowdfunding_projects.find((p) => p.id === projectId);
  if (!project) return;
  const gov = computeUserGovernance(user.uid);
  let receiptData = null;

  openModal(`
    <div class="px-6 py-5 bg-gradient-to-r from-uam-petrol to-eco-emerald text-white flex items-start justify-between gap-3">
      <div>
        <span class="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold mb-1">Crowdfunding UAM Verde</span>
        <h3 class="text-base sm:text-lg font-extrabold leading-snug">${escapeHtml(project.titulo)}</h3>
      </div>
      <button type="button" data-close-modal class="p-1.5 rounded-xl bg-white/15 text-white"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>

    <form id="form-donate" class="p-6 space-y-4">
      <div class="p-3.5 rounded-2xl ${gov.donacionRestante === 0 ? 'bg-amber-50 border border-amber-200' : 'bg-uam-petrol-soft border border-teal-200'} text-xs">
        <div class="flex justify-between font-extrabold ${gov.donacionRestante === 0 ? 'text-amber-900' : 'text-uam-petrol-dark'}">
          <span>Regla de Equidad Semestral</span>
          <span class="tabular-nums">${gov.puntosDonacionSemestre} / ${DONATION_SEMESTER_CAP} pts</span>
        </div>
        <p class="mt-1 text-[11px] ${gov.donacionRestante === 0 ? 'text-amber-800' : 'text-slate-600'}">
          ${gov.donacionRestante === 0
            ? 'Alcanzaste los 60 pts máximos por semestre (0.6h). Puedes seguir aportando C$, pero sin sumar puntos extra.'
            : `Disponibles este semestre por donación: <strong>${gov.donacionRestante} pts</strong>.`}
        </p>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-2">Monto de aporte en Córdobas (C$)</label>
        <div class="grid grid-cols-4 gap-2 mb-2.5">
          ${[50, 100, 150, 300].map((amt) => `
            <button type="button" data-preset-c="${amt}" class="py-2 rounded-xl border border-slate-200 hover:border-eco-emerald text-xs font-extrabold text-slate-700 tabular-nums">C$ ${amt}</button>
          `).join('')}
        </div>
        <div class="relative">
          <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-extrabold text-slate-400">C$</span>
          <input id="don-amount" type="number" min="50" step="10" value="100" required class="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 text-base font-extrabold text-slate-900 tabular-nums" />
        </div>
      </div>

      <div id="don-tier-box" class="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs"></div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input id="don-ref" type="text" placeholder="Ref. transferencia / recibo" class="px-3.5 py-2 rounded-xl border border-slate-200 text-xs" />
        <label class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer">
          <i data-lucide="upload" class="w-3.5 h-3.5 text-eco-emerald"></i>
          <span id="don-file-lbl" class="truncate">Comprobante (opcional)</span>
          <input id="don-file" type="file" accept="image/*" class="hidden" />
        </label>
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button type="button" data-close-modal class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600">Cancelar</button>
        <button type="submit" id="btn-don-submit" class="px-5 py-2 rounded-xl bg-gradient-to-r from-eco-emerald to-uam-petrol text-white text-xs font-extrabold shadow-md">Confirmar aporte</button>
      </div>
    </form>
  `);

  const amtEl = document.getElementById('don-amount');
  const tierBox = document.getElementById('don-tier-box');
  const submitBtn = document.getElementById('btn-don-submit');

  const refreshTier = () => {
    const tier = getCrowdfundingTier(amtEl.value);
    if (!tier) {
      tierBox.innerHTML = `<span class="text-rose-600 font-bold">Ingresa al menos C$ 50 para aplicar a los niveles Semilla, Impulsora o Patrocinadora.</span>`;
      submitBtn.disabled = true;
      return;
    }
    submitBtn.disabled = false;
    const pts = Math.min(tier.puntos, gov.donacionRestante, gov.semestreRestante);
    tierBox.innerHTML = `
      <div class="flex items-center justify-between font-bold text-slate-800">
        <span>${tier.nivel} (${tier.rango})</span>
        <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold tabular-nums">+${pts} pts</span>
      </div>
      ${pts < tier.puntos ? `<p class="text-[11px] text-amber-700 mt-1">Tope de equidad aplicado: este nivel otorga ${tier.puntos} pts, se acreditarán +${pts} pts.</p>` : ''}
    `;
  };

  amtEl.addEventListener('input', refreshTier);
  document.querySelectorAll('[data-preset-c]').forEach((b) => {
    b.addEventListener('click', () => {
      amtEl.value = b.getAttribute('data-preset-c');
      refreshTier();
    });
  });
  refreshTier();

  document.getElementById('don-file').addEventListener('change', async function () {
    const f = this.files && this.files[0];
    if (!f) return;
    document.getElementById('don-file-lbl').textContent = f.name;
    receiptData = await compressImageClient(f);
  });

  document.getElementById('form-donate').addEventListener('submit', async (e) => {
    e.preventDefault();
    await submitProjectDonation({
      projectId: project.id,
      montoCordobas: amtEl.value,
      rawReceiptDataUrl: receiptData,
      referencia: document.getElementById('don-ref').value.trim()
    });
  });
}

function openNewProjectModal() {
  openModal(`
    <div class="px-6 py-4 bg-uam-navy text-white flex items-center justify-between">
      <h3 class="text-base font-extrabold">Nuevo Proyecto de Crowdfunding UAM</h3>
      <button type="button" data-close-modal class="p-1.5 rounded-xl bg-white/15 text-white"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form id="form-new-proj" class="p-6 space-y-3.5">
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Título del proyecto *</label>
        <input id="np-title" type="text" required placeholder="Ej. Paneles Solares para Kioscos Estudiantiles" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Facultad o Dirección que avala *</label>
        <input id="np-fac" type="text" required value="Avalado por Facultad de Ingeniería UAM" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Meta en Córdobas (C$)</label>
          <input id="np-goal" type="number" min="1000" step="500" value="15000" required class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm tabular-nums" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Portada institucional</label>
          <select id="np-img" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
            <option value="forest">Bosque / Sendero</option>
            <option value="bird">Biodiversidad (Guardabarranco)</option>
            <option value="bin">Punto Verde Reciclaje</option>
          </select>
        </div>
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">Descripción de impacto *</label>
        <textarea id="np-desc" rows="2" required placeholder="Describe el beneficio ambiental directo para el campus UAM..." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"></textarea>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" data-close-modal class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600">Cancelar</button>
        <button type="submit" class="px-5 py-2 rounded-xl bg-eco-emerald text-white text-xs font-extrabold">Publicar proyecto</button>
      </div>
    </form>
  `);

  document.getElementById('form-new-proj').addEventListener('submit', async (e) => {
    e.preventDefault();
    await createNewCrowdfundingProject({
      titulo: document.getElementById('np-title').value,
      facultadAval: document.getElementById('np-fac').value,
      descripcion: document.getElementById('np-desc').value,
      metaCordobas: document.getElementById('np-goal').value,
      imagenKey: document.getElementById('np-img').value
    });
  });
}

/* --------------------------------------------------------------------------
   11. VISTAS DE MÓDULOS Y ROLES
   -------------------------------------------------------------------------- */
function renderDashboardView(gov) {
  const u = gov.user;
  const recentLogs = store.actions_log.filter((l) => l.uid === u.uid).slice(0, 5);
  const myActiveLoans = [...gov.overdueLoans, ...gov.activeLoans];

  return `
    <div class="view-fade space-y-6">
      <!-- Banner Principal con image_4f94c9.jpg (Guardabarranco) -->
      <section class="relative rounded-3xl overflow-hidden shadow-card min-h-[235px] flex items-end">
        <img src="${ASSETS.guardabarranco}" alt="Guardabarranco — Ave Nacional de Nicaragua" class="absolute inset-0 w-full h-full object-cover object-center" />
        <div class="absolute inset-0 bg-gradient-to-r from-emerald-950/90 via-teal-950/75 to-emerald-900/40"></div>

        <div class="relative z-10 w-full p-6 sm:p-8 text-white flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div class="space-y-2 max-w-2xl">
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[11px] font-extrabold tracking-wide">
              <i data-lucide="feather" class="w-3.5 h-3.5 text-emerald-300"></i>
              <span>Tu impacto protege nuestra biodiversidad · Nivel ${escapeHtml(gov.ecoLevel.name)}</span>
            </div>
            <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight">¡Hola, ${escapeHtml(u.nombre.split(' ').slice(0, 2).join(' '))}!</h2>
            <p class="text-xs sm:text-sm text-emerald-50/90 leading-relaxed">
              CIF <strong>${escapeHtml(u.carne)}</strong> · ${escapeHtml(u.carrera)}. Cada <strong>100 puntos</strong> acreditan <strong>1 hora laboral universitaria</strong> respaldada por Dirección de Vida Estudiantil.
            </p>
          </div>

          <div class="flex flex-wrap gap-2.5 shrink-0">
            <button type="button" id="btn-hero-certificate" class="px-4 py-2.5 rounded-xl bg-white text-emerald-950 hover:bg-emerald-50 text-xs font-extrabold shadow-lg flex items-center gap-2 transition-colors">
              <i data-lucide="file-badge" class="w-4 h-4 text-eco-emerald"></i>
              <span>Generar Constancia de Horas Laborales UAM</span>
            </button>
            <button type="button" data-nav="actions" class="px-4 py-2.5 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-white/30 backdrop-blur-md text-white text-xs font-extrabold flex items-center gap-1.5">
              <i data-lucide="plus-circle" class="w-4 h-4"></i>
              <span>Registrar acción</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 4 KPI Cards en Tiempo Real -->
      <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article class="eco-card bg-white rounded-2xl p-5 border border-slate-200/85 shadow-soft">
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold text-slate-500">Puntos Acumulados</span>
            <span class="w-9 h-9 rounded-xl bg-eco-soft text-eco-emerald flex items-center justify-center"><i data-lucide="award" class="w-4 h-4"></i></span>
          </div>
          <p class="text-3xl font-extrabold text-slate-900 tabular-nums">${gov.puntosTotales} <span class="text-xs font-bold text-slate-400">pts</span></p>
          <p class="text-[11px] text-slate-500 mt-1.5">Techo semestral: ${gov.puntosTotales} / 1,800 pts</p>
        </article>

        <article class="eco-card bg-white rounded-2xl p-5 border border-slate-200/85 shadow-soft">
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold text-slate-500">Horas Laborales Acreditadas</span>
            <span class="w-9 h-9 rounded-xl bg-uam-petrol-soft text-uam-petrol flex items-center justify-center"><i data-lucide="clock" class="w-4 h-4"></i></span>
          </div>
          <p class="text-3xl font-extrabold text-eco-emerald tabular-nums">${gov.horasAcreditadas.toFixed(2)} <span class="text-xs font-bold text-slate-400">hrs</span></p>
          <div class="mt-2">
            <div class="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div class="h-full rounded-full bg-eco-emerald" style="width: ${gov.ptsSiguienteHora}%"></div>
            </div>
            <p class="text-[11px] text-slate-500 mt-1 tabular-nums">${gov.ptsSiguienteHora}/100 pts hacia la hora #${gov.horasCompletas + 1}</p>
          </div>
        </article>

        <article class="eco-card bg-white rounded-2xl p-5 border border-slate-200/85 shadow-soft">
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold text-slate-500">Progreso Semanal Cotidiano</span>
            <span class="w-9 h-9 rounded-xl ${gov.puntosSemanaActual >= 100 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-50 text-eco-emerald'} flex items-center justify-center"><i data-lucide="calendar-check" class="w-4 h-4"></i></span>
          </div>
          <p class="text-3xl font-extrabold text-slate-900 tabular-nums">${gov.puntosSemanaActual} <span class="text-xs font-bold text-slate-400">/ 100 pts</span></p>
          <div class="mt-2">
            <div class="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div class="h-full rounded-full ${gov.puntosSemanaActual >= 100 ? 'bg-amber-500' : 'bg-uam-petrol'}" style="width: ${gov.puntosSemanaActual}%"></div>
            </div>
            <p class="text-[11px] text-slate-500 mt-1">${gov.semanaRestante > 0 ? `Restan ${gov.semanaRestante} pts esta semana` : 'Tope semanal completado (1h)'}</p>
          </div>
        </article>

        <article class="eco-card bg-white rounded-2xl p-5 border border-slate-200/85 shadow-soft">
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-bold text-slate-500">Donaciones Semestre</span>
            <span class="w-9 h-9 rounded-xl bg-teal-50 text-uam-petrol flex items-center justify-center"><i data-lucide="heart-handshake" class="w-4 h-4"></i></span>
          </div>
          <p class="text-3xl font-extrabold text-slate-900 tabular-nums">${gov.puntosDonacionSemestre} <span class="text-xs font-bold text-slate-400">/ 60 pts</span></p>
          <div class="mt-2">
            <div class="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div class="h-full rounded-full bg-eco-emerald" style="width: ${Math.round((gov.puntosDonacionSemestre / 60) * 100)}%"></div>
            </div>
            <p class="text-[11px] text-slate-500 mt-1">Regla de equidad: máx. 0.6 hrs</p>
          </div>
        </article>
      </section>

      <!-- Barra de Techo Semestral General (18 horas / 1,800 pts) + Impacto Ecológico -->
      <section class="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/85 shadow-soft space-y-5">
        <div>
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
            <span class="font-extrabold text-slate-800 flex items-center gap-1.5">
              <i data-lucide="gauge" class="w-4 h-4 text-uam-petrol"></i>
              Progreso hacia el Techo Semestral Institucional (18 horas laborales · 1,800 pts)
            </span>
            <span class="font-extrabold text-uam-petrol tabular-nums">${gov.horasAcreditadas.toFixed(2)} / 18.00 hrs (${gov.pctSemestre.toFixed(1)}%)</span>
          </div>
          <div class="w-full h-3 rounded-full bg-slate-100 overflow-hidden border border-slate-200/70">
            <div class="h-full rounded-full bg-gradient-to-r from-eco-emerald to-uam-petrol transition-all duration-500" style="width: ${gov.pctSemestre.toFixed(1)}%"></div>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <div class="p-4 rounded-2xl bg-eco-soft/70 border border-emerald-200/70 flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-2xl bg-eco-emerald text-white flex items-center justify-center shrink-0"><i data-lucide="package-check" class="w-5 h-5"></i></div>
            <div>
              <p class="text-2xl font-extrabold text-slate-900 tabular-nums">${gov.impacto.envases}</p>
              <p class="text-xs font-semibold text-slate-600">Envases de poroplás evitados</p>
            </div>
          </div>
          <div class="p-4 rounded-2xl bg-uam-petrol-soft border border-teal-200/70 flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-2xl bg-uam-petrol text-white flex items-center justify-center shrink-0"><i data-lucide="wind" class="w-5 h-5"></i></div>
            <div>
              <p class="text-2xl font-extrabold text-uam-petrol tabular-nums">${gov.impacto.co2} kg</p>
              <p class="text-xs font-semibold text-slate-600">Emisiones de CO₂ mitigadas</p>
            </div>
          </div>
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-2xl bg-uam-navy text-white flex items-center justify-center shrink-0"><i data-lucide="coins" class="w-5 h-5"></i></div>
            <div>
              <p class="text-2xl font-extrabold text-slate-900 tabular-nums">${formatCordobas(gov.impacto.ahorroC)}</p>
              <p class="text-xs font-semibold text-slate-600">Ahorro circular estudiantil</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Préstamos SDDR Activos + Últimas Acciones -->
      <section class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/85 shadow-soft flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <i data-lucide="qr-code" class="w-4 h-4 text-uam-petrol"></i> Préstamos Tóper SDDR (48h)
              </h3>
              <button type="button" data-nav="sddr" class="text-xs font-bold text-eco-emerald hover:underline">Ir a Cafetería →</button>
            </div>

            ${myActiveLoans.length === 0 ? `
              <div class="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
                <p class="text-xs font-bold text-slate-700">No tienes préstamos activos</p>
                <p class="text-[11px] text-slate-500 mt-1">Solicita tu almuerzo en tóper retornable en Cafetería UAM (+6 pts).</p>
              </div>
            ` : `
              <div class="space-y-3">
                ${myActiveLoans.map((l) => {
                  const vencido = l.estado === 'vencido';
                  const rem = Math.max(0, Number(l.fechaLimite48h) - Date.now());
                  return `
                    <div class="p-4 rounded-2xl border ${vencido ? 'bg-rose-50 border-rose-200' : 'bg-amber-50/60 border-amber-200'}">
                      <div class="flex items-center justify-between">
                        <span class="px-2.5 py-0.5 rounded-lg bg-white border text-xs font-extrabold tabular-nums">${escapeHtml(l.codigoTuper)}</span>
                        <span class="text-xs font-extrabold tabular-nums ${vencido ? 'text-rose-700' : 'text-amber-800'}">
                          ${vencido ? 'VENCIDO (-6 pts)' : `<span data-countdown-ms="${l.fechaLimite48h}">${formatCountdown(rem)}</span>`}
                        </span>
                      </div>
                      <p class="text-xs text-slate-600 mt-1.5">${escapeHtml(l.puesto)}</p>
                      <div class="mt-3 flex gap-2">
                        <button type="button" data-return-loan="${l.id}" class="flex-1 py-1.5 px-3 rounded-xl bg-eco-emerald text-white text-xs font-bold">Devolver QR</button>
                        ${!vencido ? `<button type="button" data-expire-loan="${l.id}" class="py-1.5 px-3 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-bold">Simular 48h</button>` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </div>

        <div class="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/85 shadow-soft">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <i data-lucide="history" class="w-4 h-4 text-eco-emerald"></i> Últimas Acciones Registradas
            </h3>
            <button type="button" data-nav="actions" class="text-xs font-bold text-eco-emerald hover:underline">Catálogo completo →</button>
          </div>
          <div class="divide-y divide-slate-100">
            ${recentLogs.length === 0 ? `<p class="text-xs text-slate-500 py-6 text-center">Aún no registras acciones ambientales.</p>` : recentLogs.map((log) => `
              <div class="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-xs sm:text-sm font-bold text-slate-800 truncate">${escapeHtml(log.nombreAccion)}</p>
                  <p class="text-[11px] text-slate-500">${formatRelative(log.fecha)} · Estado: <strong class="${log.estado === 'aprobado' ? 'text-eco-emerald' : 'text-amber-700'}">${escapeHtml(log.estado)}</strong></p>
                </div>
                <span class="px-2.5 py-1 rounded-xl text-xs font-extrabold tabular-nums shrink-0 ${log.puntos < 0 ? 'bg-rose-100 text-rose-700' : 'bg-eco-soft text-eco-emerald'}">
                  ${log.puntos < 0 ? log.puntos : '+' + log.puntos} pts
                </span>
              </div>
            `).join('')}
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderActionsView(gov) {
  const capFull = gov.semanaRestante <= 0;
  const isDaily = ui.actionsTab === 'cotidiana';

  return `
    <div class="view-fade space-y-6">
      <!-- Control de Tope Semanal -->
      <section class="p-5 rounded-3xl border ${capFull ? 'bg-amber-50 border-amber-300' : 'bg-white border-slate-200/85'} shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 class="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
            <i data-lucide="${capFull ? 'alert-triangle' : 'shield-check'}" class="w-5 h-5 ${capFull ? 'text-amber-600' : 'text-eco-emerald'}"></i>
            Tope Semanal de Acciones Cotidianas: 100 pts (1 hora laboral/semana)
          </h2>
          <p class="text-xs text-slate-600 mt-0.5">
            ${capFull
              ? '¡Alcanzaste los 100 pts semanales! Las acciones cotidianas están bloqueadas hasta la próxima semana, pero puedes acreditar Acciones Avanzadas.'
              : `Te quedan ${gov.semanaRestante} puntos cotidianos disponibles esta semana.`}
          </p>
        </div>
        <div class="md:w-64 shrink-0">
          <div class="flex justify-between text-xs font-extrabold mb-1 tabular-nums">
            <span>Semana actual</span>
            <span class="text-uam-petrol">${gov.puntosSemanaActual} / 100 pts</span>
          </div>
          <div class="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div class="h-full rounded-full ${capFull ? 'bg-amber-500' : 'bg-gradient-to-r from-eco-emerald to-uam-petrol'}" style="width: ${gov.puntosSemanaActual}%"></div>
          </div>
        </div>
      </section>

      <!-- Pestañas -->
      <div class="inline-flex p-1.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
        <button type="button" data-act-tab="cotidiana" class="px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${isDaily ? 'bg-eco-emerald text-white shadow-sm' : 'text-slate-600'}">
          Acciones Cotidianas (1–9)
        </button>
        <button type="button" data-act-tab="avanzada" class="px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${!isDaily ? 'bg-eco-emerald text-white shadow-sm' : 'text-slate-600'}">
          Acciones Avanzadas (10–14)
        </button>
      </div>

      ${isDaily ? `
        <!-- Acciones 1 a 8 -->
        <section class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          ${DAILY_ACTIONS.map((a) => {
            const used = gov.countsToday[a.id] || 0;
            const doneToday = used >= a.limiteDia;
            const disabled = doneToday || capFull || gov.semestreRestante <= 0;
            return `
              <article class="eco-card bg-white rounded-2xl p-5 border ${doneToday ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200/85'} shadow-soft flex flex-col justify-between gap-4">
                <div>
                  <div class="flex items-start justify-between gap-2 mb-3">
                    ${a.thumb ? `
                      <img src="${a.thumb}" alt="${escapeHtml(a.nombre)}" class="w-12 h-12 rounded-xl ${a.thumbContain ? 'object-contain bg-[#F0FDF4] p-1 mix-blend-multiply' : 'object-cover'} border border-slate-200 shrink-0"/>
                    ` : `
                      <div class="w-11 h-11 rounded-2xl bg-eco-soft text-eco-emerald flex items-center justify-center shrink-0">
                        <i data-lucide="${a.icono}" class="w-5 h-5"></i>
                      </div>
                    `}
                    <div class="flex items-center gap-1.5">
                      <span class="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold tabular-nums">${used}/${a.limiteDia} hoy</span>
                      <span class="px-2.5 py-1 rounded-lg bg-eco-soft text-eco-emerald text-xs font-extrabold tabular-nums">+${a.puntos} pts</span>
                    </div>
                  </div>
                  <p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Acción #${a.num}</p>
                  <h3 class="text-sm font-extrabold text-slate-900 mt-0.5 leading-snug">${escapeHtml(a.nombre)}</h3>
                  <p class="text-xs text-slate-500 mt-1.5">${escapeHtml(a.validacion)}</p>
                </div>

                ${a.linkedModule === 'sddr' ? `
                  <button type="button" data-nav="sddr" class="w-full py-2.5 px-4 rounded-xl bg-uam-petrol hover:bg-uam-petrol-dark text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
                    <i data-lucide="qr-code" class="w-4 h-4"></i>
                    <span>Abrir Escáner QR Cafetería</span>
                  </button>
                ` : `
                  <button type="button" data-open-action="${a.id}" ${disabled ? 'disabled' : ''} class="w-full py-2.5 px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${disabled ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-eco-emerald hover:bg-emerald-700 text-white shadow-sm'}">
                    <i data-lucide="${doneToday ? 'check-circle-2' : 'camera'}" class="w-4 h-4"></i>
                    <span>${doneToday ? 'Completada hoy' : (capFull ? 'Tope semanal alcanzado' : 'Subir evidencia')}</span>
                  </button>
                `}
              </article>
            `;
          }).join('')}
        </section>

        <!-- Acción 9: Transporte Sostenible Excluyente -->
        <section class="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/85 shadow-soft">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <span class="px-2.5 py-0.5 rounded-full bg-uam-petrol text-white text-[11px] font-extrabold">Acción #9 · Exclusividad Diaria (1/día)</span>
              <h3 class="text-base font-extrabold text-slate-900 mt-1">Transporte Sostenible Universitario</h3>
              <p class="text-xs text-slate-500">Solo se permite registrar <strong>un modo sostenible por día</strong>. Al registrar uno, los demás quedan bloqueados hoy.</p>
            </div>
            ${gov.todayTransportLog ? `
              <span class="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-eco-emerald flex items-center gap-1.5">
                <i data-lucide="lock" class="w-3.5 h-3.5"></i> Ya registraste transporte hoy
              </span>` : ''}
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${TRANSPORT_MODES.map((m) => {
              const selected = gov.todayTransportLog && gov.todayTransportLog.actionId === m.id;
              const lockedOther = Boolean(gov.todayTransportLog && !selected);
              const disabled = Boolean(gov.todayTransportLog) || capFull || gov.semestreRestante <= 0;
              return `
                <article class="p-5 rounded-2xl border flex flex-col justify-between gap-4 ${selected ? 'bg-emerald-50/70 border-emerald-300' : (lockedOther ? 'bg-slate-50 border-slate-200 opacity-65' : 'bg-white border-slate-200')}">
                  <div>
                    <div class="flex items-center justify-between mb-2.5">
                      <span class="w-10 h-10 rounded-xl bg-uam-petrol-soft text-uam-petrol flex items-center justify-center"><i data-lucide="${m.icono}" class="w-5 h-5"></i></span>
                      <span class="px-2.5 py-1 rounded-lg bg-eco-soft text-eco-emerald text-xs font-extrabold tabular-nums">+${m.puntos} pts</span>
                    </div>
                    <h4 class="text-sm font-extrabold text-slate-900">${escapeHtml(m.nombre)}</h4>
                    <p class="text-xs text-slate-500 mt-1">${escapeHtml(m.subtitulo)}</p>
                  </div>
                  <button type="button" data-open-action="${m.id}" ${disabled ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl text-xs font-extrabold ${selected ? 'bg-eco-emerald text-white' : (disabled ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800 text-white')}">
                    ${selected ? 'Registrado hoy' : (lockedOther ? 'Bloqueado (exclusividad)' : 'Registrar recorrido')}
                  </button>
                </article>
              `;
            }).join('')}
          </div>
        </section>
      ` : `
        <!-- Acciones Avanzadas 10 a 14 -->
        <section class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          ${ADVANCED_ACTIONS.map((a) => {
            const done = gov.completedAdvancedIds.has(a.id);
            const disabled = done || gov.semestreRestante <= 0;
            return `
              <article class="eco-card bg-white rounded-2xl p-5 border ${done ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200/85'} shadow-soft flex flex-col justify-between gap-4">
                <div>
                  <div class="flex items-center justify-between mb-3">
                    <span class="w-11 h-11 rounded-2xl bg-uam-petrol text-white flex items-center justify-center"><i data-lucide="${a.icono}" class="w-5 h-5"></i></span>
                    <span class="px-3 py-1 rounded-lg bg-eco-soft text-eco-emerald text-xs font-extrabold tabular-nums">+${a.puntos} pts · 1/sem</span>
                  </div>
                  <p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Acción Avanzada #${a.num}</p>
                  <h3 class="text-sm font-extrabold text-slate-900 mt-0.5">${escapeHtml(a.nombre)}</h3>
                  <p class="text-xs text-slate-500 mt-1.5">${escapeHtml(a.validacion)}</p>
                </div>
                <button type="button" data-open-action="${a.id}" ${disabled ? 'disabled' : ''} class="w-full py-2.5 px-4 rounded-xl text-xs font-extrabold ${done ? 'bg-emerald-100 text-emerald-800 cursor-not-allowed' : 'bg-gradient-to-r from-eco-emerald to-uam-petrol text-white shadow-sm'}">
                  ${done ? 'Acreditada este semestre' : 'Registrar inversión ambiental'}
                </button>
              </article>
            `;
          }).join('')}
        </section>
      `}
    </div>
  `;
}

function renderSddrFinancialBlock() {
  const disp = ui.disposableCostC;
  const breakEven = Math.ceil(TUPPER_UNIT_COST / disp);
  const netSaveOne = disp * TUPPER_LIFE_CYCLES - TUPPER_UNIT_COST;

  return `
    <section class="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/85 shadow-soft space-y-5">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span class="px-2.5 py-0.5 rounded-full bg-eco-soft text-eco-emerald text-[11px] font-extrabold">Viabilidad Financiera Comedor UAM</span>
          <h3 class="text-lg font-extrabold text-slate-900 mt-1">Calculadora y Curva de Equilibrio (Chart.js)</h3>
          <p class="text-xs text-slate-500">Envase desechable de poroplás (C$ 5–8) frente a tóper reutilizable (C$ 60 · 100 ciclos = C$ 0.60/uso).</p>
        </div>

        <div class="lg:w-80 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
          <div class="flex justify-between text-xs font-bold mb-1.5">
            <span>Costo poroplás unitario:</span>
            <span id="lbl-disp-cost" class="font-extrabold text-rose-600 tabular-nums">${formatCordobas(disp)} / servicio</span>
          </div>
          <input id="inp-disp-slider" type="range" min="5" max="8" step="0.5" value="${disp}" class="uam-slider" />
          <div class="flex justify-between text-[10px] text-slate-400 font-bold mt-1 tabular-nums">
            <span>C$ 5.00</span><span>C$ 6.00 (Eq. #10)</span><span>C$ 8.00</span>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <p class="text-[11px] font-bold text-slate-500 uppercase">Costo Tóper por Ciclo</p>
          <p class="text-xl font-extrabold text-uam-petrol tabular-nums mt-0.5">C$ 0.60 <span class="text-xs font-normal text-slate-500">/ uso</span></p>
        </div>
        <div class="p-4 rounded-2xl bg-uam-petrol-soft border border-teal-200">
          <p class="text-[11px] font-bold text-uam-petrol uppercase">Punto de Equilibrio</p>
          <p id="kpi-breakeven" class="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">Uso #${breakEven}</p>
        </div>
        <div class="p-4 rounded-2xl bg-eco-soft border border-emerald-200">
          <p class="text-[11px] font-bold text-eco-emerald uppercase">Ahorro Neto (100 usos)</p>
          <p id="kpi-netsave" class="text-xl font-extrabold text-eco-emerald tabular-nums mt-0.5">${formatCordobas(netSaveOne)} / tóper</p>
        </div>
      </div>

      <div class="h-64 sm:h-72 w-full p-3 rounded-2xl bg-slate-50/70 border border-slate-200/80">
        <canvas id="sddr-viability-chart"></canvas>
      </div>
    </section>
  `;
}

function renderSddrView(gov) {
  const myLoans = store.tupper_loans.filter((l) => l.uid === gov.user.uid && (l.estado === 'activo' || l.estado === 'vencido'));

  return `
    <div class="view-fade space-y-6">
      <!-- Banner Cafetería UAM Real (image_4f91a3.jpg) -->
      <section class="relative rounded-3xl overflow-hidden shadow-card min-h-[205px] flex items-end">
        <img src="${ASSETS.cafeteriaUam}" alt="Cafetería Universidad Americana UAM" class="absolute inset-0 w-full h-full object-cover object-center" />
        <div class="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-teal-950/75 to-emerald-950/45"></div>
        <div class="relative z-10 p-6 sm:p-8 text-white max-w-2xl space-y-1.5">
          <span class="px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-[11px] font-extrabold text-emerald-200">Módulo B · Modelo SDDR Cafetería UAM</span>
          <h2 class="text-2xl sm:text-3xl font-extrabold">Sistema de Tópers Retornables</h2>
          <p class="text-xs sm:text-sm text-slate-200">Escanea el código QR en caja para recibir tu comida sin poroplás (+6 pts inmediatos) y retorna el envase en menos de 48 horas.</p>
        </div>
      </section>

      ${gov.bloqueadoTuper ? `
        <div class="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <i data-lucide="shield-alert" class="w-6 h-6 text-rose-600 shrink-0"></i>
            <p class="text-xs font-bold text-rose-900">Control Anti-Pérdida Activo: Tienes un préstamo vencido (>48h). Se descontaron 6 pts y los nuevos préstamos están bloqueados hasta devolverlo.</p>
          </div>
          <button type="button" id="btn-sim-qr-return-banner" class="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold">Simular QR Devolución</button>
        </div>
      ` : ''}

      <!-- Escáner QR Real con Cámara + Tarjeta Explicativa con image_4f9566.jpg -->
      <section class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/85 shadow-soft space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-extrabold text-slate-900">Escáner QR de Cafetería</h3>
            <span class="text-xs font-bold text-uam-petrol tabular-nums">Hoy: ${gov.countsToday.tupper_qr || 0}/2</span>
          </div>

          <!-- Contenedor Cámara html5-qrcode -->
          <div class="relative rounded-2xl bg-slate-900 min-h-[220px] flex flex-col items-center justify-center p-4 overflow-hidden">
            <div id="qr-reader" class="w-full max-w-xs"></div>
            <div id="qr-idle-placeholder" class="text-center text-white space-y-2 py-4">
              <div class="qr-laser-line"></div>
              <i data-lucide="scan-line" class="w-12 h-12 text-emerald-400 mx-auto"></i>
              <p id="qr-cam-status" class="text-xs font-semibold text-slate-300">Usa la cámara de tu celular/laptop o los botones rápidos de demostración</p>
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            <button type="button" id="btn-start-qr-cam" class="flex-1 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
              <i data-lucide="camera" class="w-4 h-4 text-emerald-400"></i>
              <span>Activar Cámara QR</span>
            </button>
            <select id="sel-sddr-stand" class="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50">
              ${CAFETERIA_STANDS.map((s) => `<option value="${s}" ${ui.selectedStand === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>

          <!-- Botones de respaldo solicitados -->
          <div class="pt-2 border-t border-slate-100 space-y-2">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Controles interactivos de demostración</p>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button type="button" id="btn-sim-qr-delivery" class="py-2.5 px-3 rounded-xl bg-eco-emerald hover:bg-emerald-700 text-white text-xs font-extrabold">
                Simular QR Entrega (+6 pts)
              </button>
              <button type="button" id="btn-sim-qr-return" class="py-2.5 px-3 rounded-xl bg-uam-petrol hover:bg-uam-petrol-dark text-white text-xs font-extrabold">
                Simular QR Devolución
              </button>
              <button type="button" id="btn-sim-qr-expire" class="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold">
                Simular vencimiento 48h
              </button>
            </div>
          </div>
        </div>

        <!-- Tarjeta Visual Explicativa (image_4f9566.jpg) + Préstamos Activos -->
        <div class="lg:col-span-6 space-y-5">
          <article class="bg-white rounded-3xl overflow-hidden border border-slate-200/85 shadow-soft grid grid-cols-1 sm:grid-cols-12">
            <div class="sm:col-span-5 h-44 sm:h-auto">
              <img src="${ASSETS.tuppersPhoto}" alt="Tópers reutilizables UAM" class="w-full h-full object-cover" />
            </div>
            <div class="sm:col-span-7 p-5 flex flex-col justify-center space-y-2">
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-eco-emerald">¿Cómo funciona el préstamo?</span>
              <h3 class="text-base font-extrabold text-slate-900">Ciclo Circular de 3 Pasos</h3>
              <ol class="text-xs text-slate-600 space-y-1.5 list-decimal list-inside">
                <li><strong>Pide en tóper UAM:</strong> Escanea el QR en caja y suma <strong>+6 pts</strong> al instante.</li>
                <li><strong>Disfruta sin poroplás:</strong> Envase hermético higienizado de grado alimenticio.</li>
                <li><strong>Retorna en &lt;48h:</strong> Deposítalo en el buzón de recolección para evitar bloqueo y descuento.</li>
              </ol>
            </div>
          </article>

          <div class="bg-white rounded-3xl p-5 border border-slate-200/85 shadow-soft">
            <h3 class="text-sm font-extrabold text-slate-900 mb-3">Tus Tópers en Curso (${myLoans.length})</h3>
            ${myLoans.length === 0 ? `<p class="text-xs text-slate-500">Sin préstamos abiertos actualmente.</p>` : `
              <div class="space-y-2.5">
                ${myLoans.map((l) => {
                  const vencido = l.estado === 'vencido';
                  const rem = Math.max(0, Number(l.fechaLimite48h) - Date.now());
                  return `
                    <div class="p-3.5 rounded-2xl border ${vencido ? 'bg-rose-50 border-rose-200' : 'bg-slate-50 border-slate-200'} flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="text-xs font-extrabold text-slate-900 tabular-nums">${escapeHtml(l.codigoTuper)}</span>
                        <span class="text-xs text-slate-500"> · ${escapeHtml(l.puesto)}</span>
                      </div>
                      <span class="px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums ${vencido ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-800'}">
                        ${vencido ? 'Vencido (-6 pts)' : `<span data-countdown-ms="${l.fechaLimite48h}">${formatCountdown(rem)}</span>`}
                      </span>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </div>
      </section>

      ${renderSddrFinancialBlock()}
    </div>
  `;
}

function renderBoardView() {
  const user = getCurrentUser();
  const q = ui.boardSearch.trim().toLowerCase();
  const items = store.community_items.filter((i) => {
    const catOk = ui.boardCategory === 'Todos' || i.categoria === ui.boardCategory;
    const txtOk = !q || i.titulo.toLowerCase().includes(q) || i.descripcion.toLowerCase().includes(q);
    return catOk && txtOk;
  });

  return `
    <div class="view-fade space-y-6">
      <section class="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/85 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 class="text-lg font-extrabold text-slate-900">Catálogo Gratuito de Reutilización UAM</h2>
          <p class="text-xs text-slate-500">Regala libros, cuadernos, tuppers, ropa o materiales de estudio (+5 pts) o reclama sin costo lo que necesites.</p>
        </div>
        <button type="button" id="btn-publish-board" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-eco-emerald to-uam-petrol text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-2 shrink-0">
          <i data-lucide="plus" class="w-4 h-4"></i>
          <span>Publicar artículo</span>
        </button>
      </section>

      <section class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="flex flex-wrap gap-1.5">
          ${BOARD_CATEGORIES.map((c) => `
            <button type="button" data-board-cat="${c}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold ${ui.boardCategory === c ? 'bg-uam-petrol text-white' : 'bg-white border border-slate-200 text-slate-600'}">
              ${c}
            </button>
          `).join('')}
        </div>
        <input id="inp-board-search" type="search" value="${escapeHtml(ui.boardSearch)}" placeholder="Buscar título o descripción..." class="w-full lg:w-72 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs" />
      </section>

      <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        ${items.map((item) => {
          const disp = item.estado === 'disponible';
          const mine = user && item.uidReclamante === user.uid;
          return `
            <article class="eco-card bg-white rounded-3xl border border-slate-200/85 shadow-soft overflow-hidden flex flex-col">
              <div class="relative h-40 bg-slate-100">
                <img src="${item.imagenUrl}" alt="${escapeHtml(item.titulo)}" class="w-full h-full object-cover" />
                <span class="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/95 text-[11px] font-extrabold text-slate-800">${escapeHtml(item.categoria)}</span>
                <span class="absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${disp ? 'bg-eco-emerald text-white' : 'bg-amber-500 text-white'}">
                  ${disp ? 'Disponible' : 'Reservado'}
                </span>
              </div>
              <div class="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p class="text-[11px] font-bold text-slate-400">${escapeHtml(item.estadoArticulo)} · ${formatRelative(item.fecha)}</p>
                  <h3 class="text-sm font-extrabold text-slate-900 mt-0.5">${escapeHtml(item.titulo)}</h3>
                  <p class="text-xs text-slate-600 mt-1 line-clamp-3">${escapeHtml(item.descripcion)}</p>
                </div>
                <div class="pt-3 border-t border-slate-100 space-y-2">
                  <p class="text-[11px] text-slate-500">Por <strong class="text-slate-700">${escapeHtml(item.nombrePublicador)}</strong></p>
                  ${disp ? `
                    <button type="button" data-claim-item="${item.id}" class="w-full py-2 px-3 rounded-xl bg-eco-emerald hover:bg-emerald-700 text-white text-xs font-extrabold">
                      Reclamar gratis
                    </button>
                  ` : `
                    <div class="flex items-center gap-1.5">
                      <span class="flex-1 py-2 px-2.5 rounded-xl bg-amber-50 text-amber-900 text-[11px] font-bold text-center truncate">Reservado (${escapeHtml(item.nombreReclamante || 'UAM')})</span>
                      ${mine ? `<button type="button" data-claim-item="${item.id}" class="px-2.5 py-2 rounded-xl border border-slate-200 text-[11px] font-bold">Liberar</button>` : ''}
                    </div>
                  `}
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </section>
    </div>
  `;
}

function renderCrowdfundingView(gov) {
  return `
    <div class="view-fade space-y-6">
      <section class="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/85 shadow-soft space-y-4">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 class="text-base sm:text-lg font-extrabold text-slate-900">Proyectos Verdes Avalados por Facultades UAM</h2>
            <p class="text-xs text-slate-500">Regla de Equidad: máximo <strong>60 puntos por semestre</strong> (0.6 hrs laborales) por donaciones para garantizar igualdad estudiantil.</p>
          </div>
          <div class="flex items-center gap-3">
            <span class="px-3.5 py-2 rounded-xl bg-uam-petrol-soft border border-teal-200 text-xs font-extrabold text-uam-petrol tabular-nums">
              Tus puntos por donación: ${gov.puntosDonacionSemestre} / 60 pts
            </span>
            ${ui.activeRole === 'admin' ? `
              <button type="button" id="btn-admin-new-proj" class="px-4 py-2 rounded-xl bg-uam-navy text-white text-xs font-extrabold">+ Nuevo Proyecto</button>
            ` : ''}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div class="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex justify-between items-center">
            <span><strong>Semilla:</strong> C$ 50 – C$ 100</span>
            <span class="font-extrabold text-eco-emerald">+15 pts</span>
          </div>
          <div class="p-3 rounded-2xl bg-uam-petrol-soft border border-teal-200 flex justify-between items-center">
            <span><strong>Impulsora:</strong> C$ 101 – C$ 250</span>
            <span class="font-extrabold text-uam-petrol">+30 pts</span>
          </div>
          <div class="p-3 rounded-2xl bg-slate-100 border border-slate-200 flex justify-between items-center">
            <span><strong>Patrocinadora:</strong> C$ 251+</span>
            <span class="font-extrabold text-uam-navy">+45 pts</span>
          </div>
        </div>
      </section>

      <section class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        ${store.crowdfunding_projects.map((p) => {
          const pct = Math.min(100, Math.round((p.recaudadoCordobas / p.metaCordobas) * 100));
          return `
            <article class="eco-card bg-white rounded-3xl border border-slate-200/85 shadow-soft overflow-hidden flex flex-col">
              <!-- Asignación exacta de portadas: image_4f9815.png usa #F0FDF4 con object-contain p-4 -->
              <div class="relative h-48 ${p.containStyle ? 'bg-[#F0FDF4]' : 'bg-slate-900'} overflow-hidden">
                <img
                  src="${p.imagenUrl}"
                  alt="${escapeHtml(p.titulo)}"
                  class="w-full h-full ${p.containStyle ? 'object-contain p-4 mix-blend-multiply' : 'object-cover'}"
                />
                ${!p.containStyle ? '<div class="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent"></div>' : ''}
                <span class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/95 text-xs font-extrabold text-eco-emerald shadow-sm tabular-nums">${pct}%</span>
              </div>

              <div class="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <p class="text-[11px] font-bold text-uam-petrol">${escapeHtml(p.facultadAval)}</p>
                  <h3 class="text-base font-extrabold text-slate-900 mt-1">${escapeHtml(p.titulo)}</h3>
                  <p class="text-xs text-slate-600 mt-1.5 leading-relaxed">${escapeHtml(p.descripcion)}</p>
                </div>

                <div class="space-y-3 pt-2 border-t border-slate-100">
                  <div>
                    <div class="flex justify-between items-baseline mb-1 tabular-nums">
                      <span class="text-lg font-extrabold text-slate-900">${formatCordobas(p.recaudadoCordobas)}</span>
                      <span class="text-xs text-slate-500">Meta: ${formatCordobas(p.metaCordobas)}</span>
                    </div>
                    <div class="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div class="h-full rounded-full bg-gradient-to-r from-eco-emerald to-uam-petrol" style="width: ${pct}%"></div>
                    </div>
                    <p class="text-[11px] text-slate-500 mt-1 tabular-nums">${p.donantesCount} donantes universitarios</p>
                  </div>

                  <button type="button" data-open-donate="${p.id}" class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-eco-emerald to-uam-petrol hover:opacity-95 text-white text-xs font-extrabold shadow-sm">
                    Apoyar con Córdobas (C$)
                  </button>
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </section>
    </div>
  `;
}

function renderModeratorView() {
  const combined = [
    ...store.actions_log.filter((a) => a.puntos > 0).map((a) => ({
      kind: 'action',
      id: a.id,
      usuario: a.nombreUsuario,
      carne: a.carne || 'UAM',
      titulo: a.nombreAccion,
      subtitulo: a.nota || a.categoria,
      puntos: a.puntos,
      evidencia: a.evidenciaUrl,
      estado: a.estado,
      fecha: a.fecha
    })),
    ...store.donations.map((d) => ({
      kind: 'donation',
      id: d.id,
      usuario: d.nombreUsuario,
      carne: d.carne || 'UAM',
      titulo: `${d.nivel} (${formatCordobas(d.montoCordobas)}) — ${d.proyectoTitulo}`,
      subtitulo: 'Comprobante de aporte crowdfunding',
      puntos: d.puntosOtorgados,
      evidencia: d.comprobanteUrl,
      estado: d.estado,
      fecha: d.fecha
    }))
  ].sort((a, b) => b.fecha - a.fecha);

  const pendings = combined.filter((x) => x.estado === 'pendiente');
  let list = combined;
  if (ui.modFilter === 'pendiente') list = pendings;
  else if (ui.modFilter === 'muestra') list = pendings.filter((x) => ui.sampledIds.includes(x.id));
  else if (ui.modFilter === 'aprobado') list = combined.filter((x) => x.estado === 'aprobado');
  else if (ui.modFilter === 'rechazado') list = combined.filter((x) => x.estado === 'rechazado');

  return `
    <div class="view-fade space-y-6">
      <section class="rounded-3xl bg-gradient-to-r from-uam-petrol to-eco-emerald text-white p-6 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span class="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">Rol Moderador · Club Ambiental UAM</span>
          <h2 class="text-xl font-extrabold mt-1">Cola de Auditoría Comunitaria y Antifraude</h2>
          <p class="text-xs text-emerald-50/90 mt-0.5">Verifica evidencias fotográficas y donaciones mediante muestreo aleatorio para resguardar la integridad de las horas laborales.</p>
        </div>
        <button type="button" id="btn-mod-sample" class="px-4 py-2.5 rounded-xl bg-white text-uam-petrol-dark text-xs font-extrabold shadow-md shrink-0 flex items-center gap-2">
          <i data-lucide="shuffle" class="w-4 h-4"></i>
          <span>Muestreo Aleatorio (30%)</span>
        </button>
      </section>

      <div class="flex flex-wrap gap-2">
        ${[
          { k: 'pendiente', l: `Pendientes (${pendings.length})` },
          { k: 'muestra', l: `Muestra Aleatoria (${ui.sampledIds.length})` },
          { k: 'aprobado', l: 'Aprobados' },
          { k: 'rechazado', l: 'Rechazados' }
        ].map((t) => `
          <button type="button" data-mod-tab="${t.k}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold ${ui.modFilter === t.k ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'}">
            ${t.l}
          </button>
        `).join('')}
      </div>

      ${list.length === 0 ? `
        <div class="bg-white rounded-3xl p-10 border border-slate-200 text-center text-xs text-slate-500">
          No hay registros en este filtro actualmente.
        </div>
      ` : `
        <section class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${list.map((item) => `
            <article class="bg-white rounded-3xl p-5 border border-slate-200/85 shadow-soft flex flex-col justify-between gap-4">
              <div class="space-y-3">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <p class="text-sm font-extrabold text-slate-900">${escapeHtml(item.usuario)} <span class="text-xs font-normal text-slate-400">· ${escapeHtml(item.carne)}</span></p>
                    <p class="text-[11px] text-slate-500">${formatRelative(item.fecha)}</p>
                  </div>
                  <span class="px-2.5 py-1 rounded-lg bg-eco-soft text-eco-emerald text-xs font-extrabold tabular-nums">+${item.puntos} pts</span>
                </div>
                <p class="text-xs font-bold text-slate-800">${escapeHtml(item.titulo)}</p>
                <div class="h-36 rounded-2xl bg-slate-50 border border-slate-200 overflow-hidden">
                  <img src="${item.evidencia}" alt="Evidencia" class="w-full h-full object-cover" />
                </div>
                <p class="text-xs text-slate-500">${escapeHtml(item.subtitulo)}</p>
              </div>
              <div class="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span class="px-2.5 py-1 rounded-full text-[11px] font-extrabold ${item.estado === 'pendiente' ? 'bg-amber-100 text-amber-800' : (item.estado === 'aprobado' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800')}">
                  ${escapeHtml(item.estado.toUpperCase())}
                </span>
                ${item.estado === 'pendiente' ? `
                  <div class="flex gap-2">
                    <button type="button" data-mod-decide="${item.kind}|${item.id}|rechazado" class="px-3.5 py-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-extrabold">Rechazar</button>
                    <button type="button" data-mod-decide="${item.kind}|${item.id}|aprobado" class="px-3.5 py-1.5 rounded-xl bg-eco-emerald hover:bg-emerald-700 text-white text-xs font-extrabold">Aprobar</button>
                  </div>
                ` : ''}
              </div>
            </article>
          `).join('')}
        </section>
      `}
    </div>
  `;
}

function renderCafeteriaAdminView() {
  const activos = store.tupper_loans.filter((l) => l.estado === 'activo');
  const devueltos = store.tupper_loans.filter((l) => l.estado === 'devuelto');
  const vencidos = store.tupper_loans.filter((l) => l.estado === 'vencido');
  const totalCiclos = store.tupper_loans.length + 140; // histórico operativo campus

  return `
    <div class="view-fade space-y-6">
      <section class="relative rounded-3xl overflow-hidden shadow-card min-h-[185px] flex items-end">
        <img src="${ASSETS.cafeteriaUam}" alt="Cafetería UAM" class="absolute inset-0 w-full h-full object-cover" />
        <div class="absolute inset-0 bg-gradient-to-r from-slate-950/90 to-teal-900/70"></div>
        <div class="relative z-10 p-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4 w-full">
          <div>
            <span class="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-[11px] font-extrabold">Rol Aliado · Cafetería UAM</span>
            <h2 class="text-2xl font-extrabold mt-1">Centro de Control de Tópers Retornables</h2>
            <p class="text-xs text-slate-200">Administra entregas en caja, recepciones en buzón de lavado y ahorro frente al poroplás.</p>
          </div>
          <div class="flex gap-2">
            <button type="button" id="btn-cafe-new-delivery" class="px-4 py-2.5 rounded-xl bg-eco-emerald text-white text-xs font-extrabold shadow-md">+ Entregar Tóper QR</button>
          </div>
        </div>
      </section>

      <section class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-soft">
          <p class="text-xs font-bold text-slate-500">En Circulación (&lt;48h)</p>
          <p class="text-2xl font-extrabold text-uam-petrol tabular-nums mt-1">${activos.length}</p>
        </div>
        <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-soft">
          <p class="text-xs font-bold text-slate-500">Retornados e Higienizados</p>
          <p class="text-2xl font-extrabold text-eco-emerald tabular-nums mt-1">${devueltos.length + 140}</p>
        </div>
        <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-soft">
          <p class="text-xs font-bold text-slate-500">Vencidos / Bloqueados</p>
          <p class="text-2xl font-extrabold text-rose-600 tabular-nums mt-1">${vencidos.length}</p>
        </div>
        <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-soft">
          <p class="text-xs font-bold text-slate-500">Ahorro Neto Comedor</p>
          <p class="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">${formatCordobas(totalCiclos * 5.4)}</p>
        </div>
      </section>

      <!-- Tabla de Préstamos en Vivo -->
      <section class="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/85 shadow-soft">
        <h3 class="text-base font-extrabold text-slate-900 mb-4">Bitácora de Préstamos SDDR de Estudiantes</h3>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="border-b border-slate-200 text-slate-500">
                <th class="py-2.5 px-3">Código QR</th>
                <th class="py-2.5 px-3">Estudiante</th>
                <th class="py-2.5 px-3">Puesto</th>
                <th class="py-2.5 px-3">Estado / Tiempo</th>
                <th class="py-2.5 px-3 text-right">Acción en Caja</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${store.tupper_loans.map((l) => {
                const rem = Math.max(0, Number(l.fechaLimite48h) - Date.now());
                return `
                  <tr>
                    <td class="py-3 px-3 font-extrabold tabular-nums">${escapeHtml(l.codigoTuper)}</td>
                    <td class="py-3 px-3">${escapeHtml(l.nombreUsuario)}</td>
                    <td class="py-3 px-3 text-slate-500">${escapeHtml(l.puesto)}</td>
                    <td class="py-3 px-3 tabular-nums">
                      ${l.estado === 'devuelto'
                        ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">Devuelto</span>'
                        : (l.estado === 'vencido'
                          ? '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">Vencido (&gt;48h)</span>'
                          : `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold" data-countdown-ms="${l.fechaLimite48h}">${formatCountdown(rem)}</span>`)}
                    </td>
                    <td class="py-3 px-3 text-right space-x-1.5">
                      ${l.estado !== 'devuelto' ? `
                        <button type="button" data-return-loan="${l.id}" class="px-3 py-1 rounded-lg bg-eco-emerald text-white font-bold">Recibir retorno</button>
                      ` : '<span class="text-slate-400">Cerrado</span>'}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>

      ${renderSddrFinancialBlock()}
    </div>
  `;
}

function renderAdminPanelView() {
  const allUsersGov = store.users.map((u) => computeUserGovernance(u.uid)).sort((a, b) => b.puntosTotales - a.puntosTotales);
  const totalCampusPts = allUsersGov.reduce((s, g) => s + g.puntosTotales, 0);
  const totalCampusHrs = totalCampusPts / POINTS_PER_HOUR;
  const totalCrowdfundingC = store.crowdfunding_projects.reduce((s, p) => s + Number(p.recaudadoCordobas || 0), 0);
  const totalContainers = allUsersGov.reduce((s, g) => s + g.impacto.envases, 0);

  return `
    <div class="view-fade space-y-6">
      <!-- Resumen Ejecutivo UAM Verde -->
      <section class="rounded-3xl bg-gradient-to-r from-uam-navy via-uam-petrol to-eco-emerald text-white p-6 sm:p-7 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="space-y-1">
          <span class="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">Dirección de Vida Estudiantil · ISO 14001 &amp; ISO 50001</span>
          <h2 class="text-2xl font-extrabold">Panel Ejecutivo Admin UAM Verde</h2>
          <p class="text-xs text-emerald-50/90">Monitoreo institucional de horas laborales acreditadas, proyectos ambientales y validación de constancias.</p>
        </div>
        <button type="button" id="btn-admin-create-project" class="px-4 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-extrabold shadow-md shrink-0 flex items-center gap-2">
          <i data-lucide="plus-circle" class="w-4 h-4 text-eco-emerald"></i>
          <span>Nuevo Proyecto Crowdfunding</span>
        </button>
      </section>

      <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft">
          <p class="text-xs font-bold text-slate-500">Estudiantes Activos</p>
          <p class="text-3xl font-extrabold text-slate-900 tabular-nums mt-1">${store.users.length}</p>
        </div>
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft">
          <p class="text-xs font-bold text-slate-500">Horas Laborales Emitidas</p>
          <p class="text-3xl font-extrabold text-eco-emerald tabular-nums mt-1">${totalCampusHrs.toFixed(2)} hrs</p>
        </div>
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft">
          <p class="text-xs font-bold text-slate-500">Poroplás Evitado Global</p>
          <p class="text-3xl font-extrabold text-uam-petrol tabular-nums mt-1">${totalContainers} u.</p>
        </div>
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft">
          <p class="text-xs font-bold text-slate-500">Fondos Verdes Recaudados</p>
          <p class="text-3xl font-extrabold text-slate-900 tabular-nums mt-1">${formatCordobas(totalCrowdfundingC)}</p>
        </div>
      </section>

      <!-- Validador Oficial de Constancias + Ranking y Emisión -->
      <section class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200/85 shadow-soft space-y-4">
          <h3 class="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <i data-lucide="badge-check" class="w-5 h-5 text-eco-emerald"></i> Validador de Constancias UAM
          </h3>
          <p class="text-xs text-slate-500">Ingresa el folio impreso en la constancia (ej. <code class="bg-slate-100 px-1.5 py-0.5 rounded">${getVerificationCode(allUsersGov[0].user, allUsersGov[0].puntosTotales)}</code>) para verificar su autenticidad.</p>
          <div class="flex gap-2">
            <input id="inp-verify-folio" type="text" value="${escapeHtml(ui.certVerifyInput)}" placeholder="UAM-VERDE-22011842-..." class="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold uppercase" />
            <button type="button" id="btn-verify-folio" class="px-4 py-2 rounded-xl bg-uam-petrol text-white text-xs font-extrabold">Validar</button>
          </div>
          ${ui.certVerifyResult ? `
            <div class="p-3.5 rounded-2xl text-xs ${ui.certVerifyResult.ok ? 'bg-emerald-50 border border-emerald-200 text-emerald-900' : 'bg-rose-50 border border-rose-200 text-rose-800'}">
              <strong>${escapeHtml(ui.certVerifyResult.title)}</strong>
              <p class="mt-0.5">${escapeHtml(ui.certVerifyResult.detail)}</p>
            </div>
          ` : ''}
        </div>

        <div class="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/85 shadow-soft">
          <h3 class="text-base font-extrabold text-slate-900 mb-4">Padrón de Estudiantes y Emisión de Constancias</h3>
          <div class="divide-y divide-slate-100">
            ${allUsersGov.map((g, idx) => `
              <div class="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                  <span class="w-7 h-7 rounded-full bg-eco-soft text-eco-emerald text-xs font-extrabold flex items-center justify-center">#${idx + 1}</span>
                  <div>
                    <p class="text-xs sm:text-sm font-extrabold text-slate-900">${escapeHtml(g.user.nombre)}</p>
                    <p class="text-[11px] text-slate-500">CIF ${escapeHtml(g.user.carne)} · ${escapeHtml(g.user.carrera)}</p>
                  </div>
                </div>
                <div class="flex items-center gap-2.5">
                  <span class="text-xs font-extrabold text-uam-petrol tabular-nums">${g.puntosTotales} pts (${g.horasAcreditadas.toFixed(2)}h)</span>
                  <button type="button" data-emit-cert="${g.user.uid}" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1">
                    <i data-lucide="printer" class="w-3 h-3"></i> Constancia
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </section>
    </div>
  `;
}

/* --------------------------------------------------------------------------
   12. RENDER PRINCIPAL, NAVEGACIÓN Y EVENTOS DE INTERFAZ
   -------------------------------------------------------------------------- */
function renderNavigationMenus() {
  const roleCfg = ROLE_CONFIG[ui.activeRole] || ROLE_CONFIG.estudiante;
  const pendingCount = store.actions_log.filter((a) => a.estado === 'pendiente').length +
    store.donations.filter((d) => d.estado === 'pendiente').length;

  const sidebarNav = document.getElementById('sidebar-nav-items');
  if (sidebarNav) {
    sidebarNav.innerHTML = `
      <p class="px-3 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Menú · ${escapeHtml(roleCfg.label)}</p>
      ${roleCfg.nav.map((item) => `
        <button type="button" data-nav="${item.id}" class="sidebar-nav-btn ${ui.currentView === item.id ? 'is-active' : ''} w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors text-left">
          <i data-lucide="${item.icon}" class="w-5 h-5 shrink-0"></i>
          <span class="flex-1">${escapeHtml(item.label)}</span>
          ${item.id === 'moderator' && pendingCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold tabular-nums">${pendingCount}</span>` : ''}
        </button>
      `).join('')}
    `;
  }

  const mobileNav = document.getElementById('mobile-nav-items');
  if (mobileNav) {
    const cols = Math.min(5, roleCfg.nav.length);
    mobileNav.className = `grid grid-cols-${cols} h-16 px-1`;
    mobileNav.innerHTML = roleCfg.nav.slice(0, 5).map((item) => `
      <button type="button" data-nav="${item.id}" class="mobile-nav-btn ${ui.currentView === item.id ? 'is-active' : ''} flex flex-col items-center justify-center gap-0.5 text-slate-500 text-[10px] font-semibold">
        <span class="mobile-nav-pill px-3 py-1 rounded-full transition-colors">
          <i data-lucide="${item.icon}" class="w-4 h-4"></i>
        </span>
        <span class="truncate max-w-[64px]">${escapeHtml(item.short)}</span>
      </button>
    `).join('');
  }
}

function updateShellHeaderAndProfile(gov) {
  const meta = VIEW_HEADERS[ui.currentView] || VIEW_HEADERS.dashboard;
  const titleEl = document.getElementById('topbar-title');
  const subEl = document.getElementById('topbar-subtitle');
  if (titleEl) titleEl.textContent = meta.title;
  if (subEl) subEl.textContent = meta.subtitle;

  document.querySelectorAll('[data-role-selector]').forEach((sel) => {
    sel.value = ui.activeRole;
  });

  const rolePill = document.getElementById('sidebar-role-pill');
  if (rolePill) rolePill.textContent = `Rol: ${ROLE_CONFIG[ui.activeRole].label}`;

  const ptsText = document.getElementById('topbar-pts-text');
  if (ptsText) ptsText.textContent = `${gov.puntosTotales} pts · ${gov.horasAcreditadas.toFixed(2)} hrs`;

  const mobPts = document.getElementById('mobile-points-pill');
  if (mobPts) mobPts.textContent = `${gov.puntosTotales} pts`;

  const semHrs = document.getElementById('sidebar-sem-hours');
  const semBar = document.getElementById('sidebar-sem-bar');
  const semPts = document.getElementById('sidebar-sem-pts');
  const ecoLvl = document.getElementById('sidebar-eco-level');
  if (semHrs) semHrs.textContent = `${gov.horasAcreditadas.toFixed(2)} / 18 hrs`;
  if (semBar) semBar.style.width = `${gov.pctSemestre.toFixed(1)}%`;
  if (semPts) semPts.textContent = `${gov.puntosTotales} / 1,800 pts`;
  if (ecoLvl) ecoLvl.textContent = `Nivel ${gov.ecoLevel.name}`;

  const uName = document.getElementById('sidebar-user-name');
  const uMeta = document.getElementById('sidebar-user-meta');
  const uAv = document.getElementById('sidebar-avatar');
  const mSub = document.getElementById('mobile-user-subtitle');
  if (uName) uName.textContent = gov.user.nombre;
  if (uMeta) uMeta.textContent = `CIF ${gov.user.carne} · ${gov.user.carrera}`;
  if (uAv) uAv.textContent = getInitials(gov.user.nombre);
  if (mSub) mSub.textContent = `${gov.user.nombre.split(' ')[0]} · ${ROLE_CONFIG[ui.activeRole].label}`;
}

function renderApp() {
  const user = getCurrentUser();
  if (!user) return;

  const gov = computeUserGovernance(user.uid);
  renderNavigationMenus();
  updateShellHeaderAndProfile(gov);

  const main = document.getElementById('app-main');
  if (!main) return;

  if (ui.currentView === 'dashboard') main.innerHTML = renderDashboardView(gov);
  else if (ui.currentView === 'actions') main.innerHTML = renderActionsView(gov);
  else if (ui.currentView === 'sddr') main.innerHTML = renderSddrView(gov);
  else if (ui.currentView === 'board') main.innerHTML = renderBoardView();
  else if (ui.currentView === 'crowdfunding') main.innerHTML = renderCrowdfundingView(gov);
  else if (ui.currentView === 'moderator') main.innerHTML = renderModeratorView();
  else if (ui.currentView === 'cafeteria_admin') main.innerHTML = renderCafeteriaAdminView();
  else if (ui.currentView === 'admin_panel') main.innerHTML = renderAdminPanelView();

  bindDynamicViewControls();
  refreshIcons();

  if (ui.currentView === 'sddr' || ui.currentView === 'cafeteria_admin') {
    mountOrUpdateViabilityChart(ui.disposableCostC);
  }
}

function bindDynamicViewControls() {
  const heroCertBtn = document.getElementById('btn-hero-certificate');
  if (heroCertBtn) heroCertBtn.addEventListener('click', () => openCertificateView());

  const standSel = document.getElementById('sel-sddr-stand');
  if (standSel) standSel.addEventListener('change', (e) => { ui.selectedStand = e.target.value; });

  const startCamBtn = document.getElementById('btn-start-qr-cam');
  if (startCamBtn) {
    startCamBtn.addEventListener('click', () => {
      const idle = document.getElementById('qr-idle-placeholder');
      if (idle) idle.classList.add('hidden');
      startQrCamera('qr-reader', (decoded) => {
        if (String(decoded).toUpperCase().includes('RETORNO') || String(decoded).toUpperCase().includes('DEVOL')) {
          handleTupperReturnQR();
        } else {
          handleTupperDeliveryQR(decoded);
        }
      });
    });
  }

  const simDel = document.getElementById('btn-sim-qr-delivery');
  if (simDel) simDel.addEventListener('click', () => handleTupperDeliveryQR());

  const simRet = document.getElementById('btn-sim-qr-return');
  if (simRet) simRet.addEventListener('click', () => handleTupperReturnQR());

  const simRetBanner = document.getElementById('btn-sim-qr-return-banner');
  if (simRetBanner) simRetBanner.addEventListener('click', () => handleTupperReturnQR());

  const simExp = document.getElementById('btn-sim-qr-expire');
  if (simExp) simExp.addEventListener('click', () => simulateLoan48hExpiry());

  const slider = document.getElementById('inp-disp-slider');
  if (slider) {
    slider.addEventListener('input', function () {
      ui.disposableCostC = parseFloat(this.value);
      const breakEven = Math.ceil(TUPPER_UNIT_COST / ui.disposableCostC);
      const netSave = ui.disposableCostC * TUPPER_LIFE_CYCLES - TUPPER_UNIT_COST;
      const lbl = document.getElementById('lbl-disp-cost');
      const kBe = document.getElementById('kpi-breakeven');
      const kNs = document.getElementById('kpi-netsave');
      if (lbl) lbl.textContent = `${formatCordobas(ui.disposableCostC)} / servicio`;
      if (kBe) kBe.textContent = `Uso #${breakEven}`;
      if (kNs) kNs.textContent = `${formatCordobas(netSave)} / tóper`;
      mountOrUpdateViabilityChart(ui.disposableCostC);
    });
  }

  const pubBoard = document.getElementById('btn-publish-board');
  if (pubBoard) pubBoard.addEventListener('click', openBoardItemModal);

  const searchBoard = document.getElementById('inp-board-search');
  if (searchBoard) {
    searchBoard.addEventListener('input', function () {
      const pos = this.selectionStart;
      ui.boardSearch = this.value;
      renderApp();
      const next = document.getElementById('inp-board-search');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });
  }

  const modSample = document.getElementById('btn-mod-sample');
  if (modSample) {
    modSample.addEventListener('click', () => {
      const pendIds = [
        ...store.actions_log.filter((a) => a.estado === 'pendiente' && a.puntos > 0).map((a) => a.id),
        ...store.donations.filter((d) => d.estado === 'pendiente').map((d) => d.id)
      ];
      if (!pendIds.length) {
        showToast('info', 'Sin pendientes', 'No hay registros pendientes para muestrear.');
        return;
      }
      const count = Math.max(1, Math.ceil(pendIds.length * 0.3));
      ui.sampledIds = pendIds.sort(() => Math.random() - 0.5).slice(0, count);
      ui.modFilter = 'muestra';
      renderApp();
      showToast('info', 'Muestreo aleatorio aplicado', `Seleccionados ${count} registro(s) pendientes para auditoría.`);
    });
  }

  const cafeNewDel = document.getElementById('btn-cafe-new-delivery');
  if (cafeNewDel) cafeNewDel.addEventListener('click', () => handleTupperDeliveryQR());

  const adminNewProj = document.getElementById('btn-admin-create-project');
  if (adminNewProj) adminNewProj.addEventListener('click', openNewProjectModal);

  const adminNewProj2 = document.getElementById('btn-admin-new-proj');
  if (adminNewProj2) adminNewProj2.addEventListener('click', openNewProjectModal);

  const verifyBtn = document.getElementById('btn-verify-folio');
  if (verifyBtn) {
    verifyBtn.addEventListener('click', () => {
      const val = document.getElementById('inp-verify-folio').value.trim().toUpperCase();
      ui.certVerifyInput = val;
      const match = store.users
        .map((u) => computeUserGovernance(u.uid))
        .find((g) => getVerificationCode(g.user, g.puntosTotales).toUpperCase() === val);

      ui.certVerifyResult = match
        ? {
            ok: true,
            title: 'Constancia Oficial Válida — UAM Verde',
            detail: `${match.user.nombre} (CIF ${match.user.carne}) · ${match.puntosTotales} pts = ${match.horasAcreditadas.toFixed(2)} horas laborales.`
          }
        : {
            ok: false,
            title: 'Folio no encontrado o desactualizado',
            detail: 'Verifica que el código coincida exactamente con la última constancia emitida del estudiante.'
          };
      renderApp();
    });
  }
}

function syncScreenVisibility() {
  const authScreen = document.getElementById('auth-screen');
  const appShell = document.getElementById('app-shell');
  const user = getCurrentUser();

  if (!user) {
    authScreen.classList.remove('hidden');
    appShell.classList.add('hidden');
    refreshIcons();
  } else {
    authScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
    renderApp();
  }
}

/* --------------------------------------------------------------------------
   13. CONEXIÓN EN TIEMPO REAL CON CLOUD FIRESTORE (SI ESTÁ CONFIGURADO)
   -------------------------------------------------------------------------- */
async function attachFirestoreListeners(firebaseUser) {
  unsubscribers.forEach((fn) => fn());
  unsubscribers = [];

  const { collection, doc, getDoc, setDoc, updateDoc, getDocs, onSnapshot } = fbCtx.fsApi;
  const isFernandoDemo = String(firebaseUser.email || '').toLowerCase() === 'fernando.ortez@uamv.edu.ni';
  const pendingProf = ui._pendingRegistrationProfile;
  ui._pendingRegistrationProfile = null;

  const fallbackProfile = {
    uid: firebaseUser.uid,
    nombre: (pendingProf && pendingProf.nombre) || firebaseUser.displayName || (isFernandoDemo ? 'Fernando Rodolfo Ortez González' : firebaseUser.email.split('@')[0]),
    correo: firebaseUser.email,
    carne: (pendingProf && pendingProf.carne) || (isFernandoDemo ? '22011842' : '24010001'),
    carrera: (pendingProf && pendingProf.carrera) || 'Ingeniería en Sistemas de Información',
    rol: ui._desiredQuickRole || (pendingProf && pendingProf.rol) || 'estudiante',
    puntosBaseAnteriores: isFernandoDemo ? 240 : 0,
    puntosTotales: isFernandoDemo ? 312 : 0,
    puntosSemanaActual: isFernandoDemo ? 41 : 0,
    puntosDonacionSemestre: isFernandoDemo ? 15 : 0,
    bloqueadoTuper: false,
    fechaRegistro: Date.now()
  };

  // Mantener perfil en memoria de inmediato para transición instantánea sin parpadeo
  store.sessionUid = firebaseUser.uid;
  const idx = store.users.findIndex((u) => u.uid === firebaseUser.uid);
  if (idx >= 0) store.users[idx] = { ...store.users[idx], ...fallbackProfile };
  else store.users.unshift(fallbackProfile);

  if (ui._desiredQuickRole && ROLE_CONFIG[ui._desiredQuickRole]) {
    ui.activeRole = ui._desiredQuickRole;
    ui.currentView = ROLE_CONFIG[ui.activeRole].defaultView;
    ui._roleInitialized = true;
    ui._desiredQuickRole = null;
  }

  try {
    const userRef = doc(fbCtx.db, COLLECTIONS.USERS, firebaseUser.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, fallbackProfile);
    } else if (ui._roleInitialized) {
      await updateDoc(userRef, { rol: ui.activeRole });
    }

    // Sembrar proyectos, tablero y datos iniciales si Cloud Firestore está recién creado
    const projSnap = await getDocs(collection(fbCtx.db, COLLECTIONS.CROWDFUNDING_PROJECTS));
    if (projSnap.empty) {
      const seed = createInitialSeedData();
      for (const p of seed.crowdfunding_projects) {
        await setDoc(doc(fbCtx.db, COLLECTIONS.CROWDFUNDING_PROJECTS, p.id), p);
      }
      for (const item of seed.community_items) {
        await setDoc(doc(fbCtx.db, COLLECTIONS.COMMUNITY_ITEMS, item.id), {
          ...item,
          uidPublicador: firebaseUser.uid
        });
      }
      if (isFernandoDemo) {
        for (const log of seed.actions_log.filter((a) => a.uid === 'u_fernando')) {
          await setDoc(doc(fbCtx.db, COLLECTIONS.ACTIONS_LOG, log.id), { ...log, uid: firebaseUser.uid });
        }
        for (const loan of seed.tupper_loans.filter((l) => l.uid === 'u_fernando')) {
          await setDoc(doc(fbCtx.db, COLLECTIONS.TUPPER_LOANS, loan.id), { ...loan, uid: firebaseUser.uid });
        }
        for (const don of seed.donations.filter((d) => d.uid === 'u_fernando')) {
          await setDoc(doc(fbCtx.db, COLLECTIONS.DONATIONS, don.id), { ...don, uid: firebaseUser.uid });
        }
      }
    }
  } catch (fsErr) {
    console.warn('[Firestore] Aviso al inicializar documentos (verifica Reglas en Firebase Console):', fsErr);
    showToast(
      'warning',
      'Verifica las Reglas de Cloud Firestore',
      'Publica el archivo firestore.rules (o activa modo prueba) en Firebase Console → Firestore Database → Reglas.'
    );
    syncScreenVisibility();
  }

  let warnedSnapshotError = false;
  const watchCol = (colName, targetKey) => {
    const unsub = onSnapshot(
      collection(fbCtx.db, colName),
      (qs) => {
        const docs = qs.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (targetKey === 'actions_log' || targetKey === 'community_items' || targetKey === 'donations') {
          docs.sort((a, b) => Number(b.fecha || 0) - Number(a.fecha || 0));
        } else if (targetKey === 'tupper_loans') {
          docs.sort((a, b) => Number(b.fechaPrestamo || 0) - Number(a.fechaPrestamo || 0));
        }

        if (targetKey === 'users') {
          // Asegurar que el usuario autenticado siempre permanezca presente
          if (!docs.some((u) => u.uid === firebaseUser.uid)) {
            docs.unshift(fallbackProfile);
          }
          store.users = docs;
          const me = getCurrentUser();
          if (me && me.rol && ROLE_CONFIG[me.rol] && !ui._roleInitialized) {
            ui.activeRole = me.rol;
            ui.currentView = ROLE_CONFIG[me.rol].defaultView;
            ui._roleInitialized = true;
          }
        } else {
          store[targetKey] = docs;
        }
        syncScreenVisibility();
      },
      (err) => {
        console.warn(`[Firestore Snapshot: ${colName}]`, err);
        if (!warnedSnapshotError) {
          warnedSnapshotError = true;
          showToast(
            'warning',
            'Permisos pendientes en Cloud Firestore',
            'Revisa que Cloud Firestore esté creado y con firestore.rules publicadas en tu consola de Firebase.'
          );
        }
        syncScreenVisibility();
      }
    );
    unsubscribers.push(unsub);
  };

  watchCol(COLLECTIONS.USERS, 'users');
  watchCol(COLLECTIONS.ACTIONS_LOG, 'actions_log');
  watchCol(COLLECTIONS.TUPPER_LOANS, 'tupper_loans');
  watchCol(COLLECTIONS.COMMUNITY_ITEMS, 'community_items');
  watchCol(COLLECTIONS.CROWDFUNDING_PROJECTS, 'crowdfunding_projects');
  watchCol(COLLECTIONS.DONATIONS, 'donations');
}

/* --------------------------------------------------------------------------
   14. EVENTOS GLOBALES E INICIALIZACIÓN
   -------------------------------------------------------------------------- */
function setupGlobalListeners() {
  // Tabs Login / Registro
  document.addEventListener('click', async (e) => {
    const authTab = e.target.closest('[data-auth-tab]');
    if (authTab) {
      const isLogin = authTab.getAttribute('data-auth-tab') === 'login';
      document.getElementById('form-login').classList.toggle('hidden', !isLogin);
      document.getElementById('form-register').classList.toggle('hidden', isLogin);
      document.getElementById('tab-auth-login').className = `py-2 rounded-xl text-xs font-extrabold transition-all ${isLogin ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`;
      document.getElementById('tab-auth-register').className = `py-2 rounded-xl text-xs font-extrabold transition-all ${!isLogin ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`;
      return;
    }

    const demoRoleBtn = e.target.closest('[data-quick-demo-role]');
    if (demoRoleBtn) {
      quickDemoEnterWithRole(demoRoleBtn.getAttribute('data-quick-demo-role'));
      return;
    }

    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      const nextView = navBtn.getAttribute('data-nav');
      if (VIEW_HEADERS[nextView]) {
        await stopQrCamera();
        ui.currentView = nextView;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        renderApp();
      }
      return;
    }

    if (e.target.closest('[data-close-modal]') || e.target.id === 'modal-root') {
      closeModal();
      return;
    }

    const actTab = e.target.closest('[data-act-tab]');
    if (actTab) {
      ui.actionsTab = actTab.getAttribute('data-act-tab');
      renderApp();
      return;
    }

    const openAct = e.target.closest('[data-open-action]');
    if (openAct && !openAct.disabled) {
      openActionRegistrationModal(openAct.getAttribute('data-open-action'));
      return;
    }

    const retLoan = e.target.closest('[data-return-loan]');
    if (retLoan) {
      await handleTupperReturnQR(retLoan.getAttribute('data-return-loan'));
      return;
    }

    const expLoan = e.target.closest('[data-expire-loan]');
    if (expLoan) {
      await simulateLoan48hExpiry(expLoan.getAttribute('data-expire-loan'));
      return;
    }

    const bCat = e.target.closest('[data-board-cat]');
    if (bCat) {
      ui.boardCategory = bCat.getAttribute('data-board-cat');
      renderApp();
      return;
    }

    const claimBtn = e.target.closest('[data-claim-item]');
    if (claimBtn) {
      await claimCommunityItem(claimBtn.getAttribute('data-claim-item'));
      return;
    }

    const donBtn = e.target.closest('[data-open-donate]');
    if (donBtn) {
      openCrowdfundingModal(donBtn.getAttribute('data-open-donate'));
      return;
    }

    const modTab = e.target.closest('[data-mod-tab]');
    if (modTab) {
      ui.modFilter = modTab.getAttribute('data-mod-tab');
      renderApp();
      return;
    }

    const modDecide = e.target.closest('[data-mod-decide]');
    if (modDecide) {
      const [kind, id, decision] = modDecide.getAttribute('data-mod-decide').split('|');
      await moderateAuditItem(kind, id, decision);
      return;
    }

    const emitCert = e.target.closest('[data-emit-cert]');
    if (emitCert) {
      openCertificateView(emitCert.getAttribute('data-emit-cert'));
    }
  });

  // Formularios de Auth
  const loginForm = document.getElementById('form-login');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleLoginSubmit(
        document.getElementById('login-email').value,
        document.getElementById('login-password').value
      );
    });
  }

  const regForm = document.getElementById('form-register');
  if (regForm) {
    regForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleRegisterSubmit({
        nombre: document.getElementById('reg-name').value,
        carne: document.getElementById('reg-carne').value,
        rol: document.getElementById('reg-role').value,
        carrera: document.getElementById('reg-career').value,
        correo: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value
      });
    });
  }

  // Selector Rápido de Rol (Escritorio y Móvil)
  document.querySelectorAll('[data-role-selector]').forEach((sel) => {
    sel.addEventListener('change', (e) => switchRole(e.target.value));
  });

  // Botones de sesión y constancia superior
  ['btn-logout-sidebar', 'btn-logout-mobile'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', handleLogout);
  });

  ['btn-reset-demo-sidebar', 'btn-reset-demo-mobile'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', resetLocalDemo);
  });

  const topCert = document.getElementById('btn-open-certificate-top');
  if (topCert) topCert.addEventListener('click', () => openCertificateView());

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      closeCertificateView();
    }
  });

  // Reloj en tiempo real (1s) para cuentas regresivas de 48h sin re-renderizar la vista
  setInterval(async () => {
    const newlyExpired = await checkExpiredTupperLoans(false);
    if (newlyExpired) {
      renderApp();
      return;
    }
    const now = Date.now();
    document.querySelectorAll('[data-countdown-ms]').forEach((el) => {
      const target = Number(el.getAttribute('data-countdown-ms'));
      el.textContent = formatCountdown(Math.max(0, target - now));
    });
  }, 1000);
}

async function bootApp() {
  setupGlobalListeners();

  // Mostrar pantalla inicial de inmediato mientras resuelve el SDK CDN v10
  const authScreen = document.getElementById('auth-screen');
  if (authScreen && !getCurrentUser()) {
    authScreen.classList.remove('hidden');
    refreshIcons();
  }

  fbCtx = await initFirebaseServices();

  const statusText = document.getElementById('firebase-status-text');
  const statusDot = document.getElementById('firebase-status-dot');
  const authBackend = document.getElementById('auth-backend-status');

  if (fbCtx.enabled) {
    const projLabel = fbCtx.projectId || 'mi-huella-uam';
    if (statusText) statusText.textContent = `Conectado en vivo a Firebase (${projLabel}) · Auth, Cloud Firestore y Storage activos`;
    if (statusDot) statusDot.className = 'w-2 h-2 rounded-full bg-eco-emerald';
    if (authBackend) authBackend.textContent = `Firebase v10 Conectado: ${projLabel} (Auth · Firestore · Storage)`;

    fbCtx.authApi.onAuthStateChanged(fbCtx.auth, async (fbUser) => {
      if (fbUser) {
        await attachFirestoreListeners(fbUser);
      } else {
        store.sessionUid = null;
        syncScreenVisibility();
      }
    });
  } else {
    if (statusText) statusText.textContent = 'Modo Demo Local (conecta Firebase en js/firebase-config.js)';
    if (statusDot) statusDot.className = 'w-2 h-2 rounded-full bg-amber-500';
    if (authBackend) authBackend.textContent = 'Modo Demo Local Activo (conecta Firebase en js/firebase-config.js)';

    await checkExpiredTupperLoans(true);
    const current = getCurrentUser();
    if (current && current.rol && ROLE_CONFIG[current.rol]) {
      ui.activeRole = current.rol;
      ui.currentView = ROLE_CONFIG[current.rol].defaultView;
    }
    syncScreenVisibility();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootApp);
} else {
  bootApp();
}


})();