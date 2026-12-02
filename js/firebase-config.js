/**
 * Mi Huella UAM — Configuración e Inicialización Modular de Firebase v10+
 * Universidad Americana (UAM) · Nicaragua
 *
 * Conectado al proyecto real de Firebase: "mi-huella-uam"
 * Usa exclusivamente importación modular por CDN ESM v10 (sin npm ni bundlers).
 */

export const firebaseConfig = {
  apiKey: "AIzaSyDizdyAqz5mf-OZxiojuYf01tpXWqantJo",
  authDomain: "mi-huella-uam.firebaseapp.com",
  projectId: "mi-huella-uam",
  storageBucket: "mi-huella-uam.firebasestorage.app",
  messagingSenderId: "197383773057",
  appId: "1:197383773057:web:a5249d631929d031e92680",
  measurementId: "G-4YHBTHCWBT"
};

export const COLLECTIONS = {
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
export function isFirebaseConfigured(cfg = firebaseConfig) {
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
export async function initFirebaseServices() {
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
