const STORAGE_KEY = "pase_lista_3d_v2";
const LEGACY_STORAGE_KEY = "pase_lista_3d_v1";
const PROF_AUTH_KEY = "prof_auth_ok";
const ALUMNO_CODIGO_KEY = "alumno_codigo";
const ALUMNO_GRUPO_KEY = "alumno_grupo";
const DEFAULT_USER = "male";
const DEFAULT_PASS = "12345";
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDcIYnyCnL29F4BXK7Xkf7ZaFOLP3ZOJjs",
  authDomain: "asistencia-3d-dfd70.firebaseapp.com",
  databaseURL: "https://asistencia-3d-dfd70-default-rtdb.firebaseio.com",
  projectId: "asistencia-3d-dfd70",
  storageBucket: "asistencia-3d-dfd70.firebasestorage.app",
  messagingSenderId: "501931117587",
  appId: "1:501931117587:web:a36d9a3c9b16d601d803e6"
};
const FIREBASE_STATE_PATH = "asistencia3d/state";

const NOMBRES_INICIALES = [
  "ANTONIO MERCED JOSE MIGUEL",
  "CASIMIRO MARTINEZ IAN",
  "DE LA CRUZ DOMINGO DYLAN",
  "DE LA CRUZ GONZALEZ LITZY CATHAY",
  "DE LA CRUZ SEGUNDO MARIANA",
  "DURAN GABRIEL NASHLY VALERIA",
  "DURAN LOPEZ CARLOS IVAN",
  "ELEUTERIO FIDEL GAEL",
  "GONZALEZ CLAUDIO BRAYAN",
  "GONZALEZ MEJIA DIEGO",
  "HERNANDEZ CLAUDIO VIANNEY JOSABETH",
  "HERNANDEZ MARTINEZ MARIA GUADALUPE",
  "JULIAN CLAUDIO MERARI",
  "LOVERA CHIMAL XIMENA",
  "MARGARITO ALVAREZ SERGIO",
  "MARTINEZ FELIX CESAR JULIAN",
  "MARTINEZ HERNANDEZ BEZALEEL",
  "MARTINEZ LOVERA ALYN MAIRANY",
  "MATEO AGUILAR ERICK JOEL",
  "MATIAS ESCOBAR ABIGAIL MARGARITA",
  "MENDOZA MENDOZA JETHZAMANY",
  "NIETO ALTAMIRANO JARETH ALEXANDER",
  "NUNEZ PEREZ MARIA JOSE",
  "OLMOS MIRANDA RENATA",
  "PASCUAL ANTONIO JAIME",
  "REYES MARTINEZ MARCELINO",
  "SANCHEZ MARTINEZ GAEL AARON",
  "VEGA NIETO ANDRES LUCA"
];

let state = null;
const localClientId = `cli-${Math.random().toString(36).slice(2, 10)}`;
let firebaseReady = false;
let firebaseDb = null;
let firebaseStateRef = null;
let applyingRemote = false;

function hasFirebaseConfig() {
  const required = ["apiKey", "authDomain", "databaseURL", "projectId", "appId"];
  return required.every((k) => typeof FIREBASE_CONFIG[k] === "string" && FIREBASE_CONFIG[k] && !FIREBASE_CONFIG[k].startsWith("PEGA_AQUI_"));
}

function firebaseSdkDisponible() {
  return typeof window !== "undefined" && window.firebase && typeof window.firebase.initializeApp === "function";
}

async function initFirebase() {
  if (firebaseReady) return true;
  if (!firebaseSdkDisponible()) return false;
  if (!hasFirebaseConfig()) return false;
  try {
    if (!window.firebase.apps.length) {
      window.firebase.initializeApp(FIREBASE_CONFIG);
    }
    firebaseDb = window.firebase.database();
    firebaseStateRef = firebaseDb.ref(FIREBASE_STATE_PATH);
    firebaseReady = true;
    return true;
  } catch {
    firebaseReady = false;
    return false;
  }
}

function syncBadgeText() {
  if (!firebaseReady) return "Sincronizacion local";
  return "Sincronizacion en tiempo real";
}
function randomId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function randomToken() {
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

function hashSimple(text) {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) + hash) + text.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

function codigoPorIndice(index) {
  return `3D-${String(index + 1).padStart(3, "0")}`;
}

function crearGrupoInicial() {
  return {
    id: "grp-3d",
    nombre: "3D",
    horario: { inicio: "07:00", fin: "07:20", retardoFin: "07:35" },
    alumnos: NOMBRES_INICIALES.map((nombre, index) => ({
      id: `alu-${index + 1}`,
      nombre,
      codigo: codigoPorIndice(index),
      tokenBase: randomToken(),
      estado: "ausente",
      justificacion: "",
      nota: "",
      ultimoRegistro: ""
    }))
  };
}

function datosIniciales() {
  const grupo = crearGrupoInicial();
  return {
    meta: {
      escuela: "Martires De Cananea",
      docente: "Marialena Felix Armenta"
    },
    auth: {
      usuario: DEFAULT_USER,
      clave: DEFAULT_PASS
    },
    settings: {
      qrTtlMin: 20,
      ultimaActualizacion: new Date().toISOString()
    },
    grupoActivoId: grupo.id,
    grupos: [grupo],
    historial: {}
  };
}

function normalizarAlumno(a, index, prefijo) {
  return {
    id: a.id || `alu-${index + 1}`,
    nombre: a.nombre || `Alumno ${index + 1}`,
    codigo: a.codigo || `${prefijo}-${String(index + 1).padStart(3, "0")}`,
    tokenBase: a.tokenBase || randomToken(),
    estado: a.estado || "ausente",
    justificacion: a.justificacion || "",
    nota: a.nota || "",
    ultimoRegistro: a.ultimoRegistro || ""
  };
}

function normalizarDatos(data) {
  const base = datosIniciales();
  const source = data && typeof data === "object" ? data : {};
  const metaSrc = source.meta && typeof source.meta === "object" ? source.meta : {};
  const authSrc = source.auth && typeof source.auth === "object" ? source.auth : {};
  const settingsSrc = source.settings && typeof source.settings === "object" ? source.settings : {};

  if (Array.isArray(source.grupos) && source.grupos.length > 0) {
    const grupos = source.grupos.map((g, gi) => {
      const nombre = (g.nombre || `Grupo ${gi + 1}`).trim() || `Grupo ${gi + 1}`;
      const prefijo = nombre.replace(/\s+/g, "").toUpperCase() || `GRP${gi + 1}`;
      const alumnosRaw = Array.isArray(g.alumnos) ? g.alumnos : [];

      return {
        id: g.id || `grp-${gi + 1}`,
        nombre,
        horario: {
          inicio: g.horario?.inicio || "07:00",
          fin: g.horario?.fin || "07:20",
          retardoFin: g.horario?.retardoFin || "07:35"
        },
        alumnos: alumnosRaw.map((a, ai) => normalizarAlumno(a, ai, prefijo))
      };
    });

    const grupoActivoId = grupos.some((g) => g.id === source.grupoActivoId)
      ? source.grupoActivoId
      : grupos[0].id;

    return {
      meta: {
        escuela: metaSrc.escuela || base.meta.escuela,
        docente: metaSrc.docente || base.meta.docente
      },
      auth: {
        usuario: authSrc.usuario || DEFAULT_USER,
        clave: authSrc.clave || DEFAULT_PASS
      },
      settings: {
        qrTtlMin: Number(settingsSrc.qrTtlMin) > 0 ? Number(settingsSrc.qrTtlMin) : 20,
        ultimaActualizacion: settingsSrc.ultimaActualizacion || new Date().toISOString()
      },
      grupoActivoId,
      grupos,
      historial: source.historial && typeof source.historial === "object" ? source.historial : {}
    };
  }

  return base;
}

async function cargarDatos() {
  const guardado = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
  let localData = null;
  if (!guardado) {
    localData = datosIniciales();
  } else {
    try {
      localData = normalizarDatos(JSON.parse(guardado));
    } catch {
      localData = datosIniciales();
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(localData));

  if (await initFirebase()) {
    try {
      const snap = await firebaseStateRef.once("value");
      const payload = snap.val();
      if (payload && payload.state) {
        const remoteData = normalizarDatos(payload.state);
        const remoteTime = Number(payload.updatedAt || 0);
        const localTime = Date.parse(localData?.settings?.ultimaActualizacion || 0) || 0;
        if (remoteTime >= localTime) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(remoteData));
          return remoteData;
        }
        await firebaseStateRef.set({
          state: localData,
          updatedAt: Date.now(),
          updatedBy: localClientId
        });
      } else {
        await firebaseStateRef.set({
          state: localData,
          updatedAt: Date.now(),
          updatedBy: localClientId
        });
      }
    } catch {
      // fallback local
    }
  }
  return localData;
}

async function persistirDatos() {
  if (!state.settings) state.settings = {};
  state.settings.ultimaActualizacion = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (firebaseReady && firebaseStateRef && !applyingRemote) {
    try {
      await firebaseStateRef.set({
        state,
        updatedAt: Date.now(),
        updatedBy: localClientId
      });
    } catch {
      // fallback local
    }
  }
}

function fechaHoyISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function monthKeyFromDate(fecha) {
  return fecha.slice(0, 7);
}

function ensureHistorialBucket(fecha, grupoId) {
  if (!state.historial) state.historial = {};
  if (!state.historial[fecha]) state.historial[fecha] = {};
  if (!Array.isArray(state.historial[fecha][grupoId])) state.historial[fecha][grupoId] = [];
  return state.historial[fecha][grupoId];
}

function upsertRegistro(fecha, grupo, alumno, estado, justificacion = "") {
  const rows = ensureHistorialBucket(fecha, grupo.id);
  const idx = rows.findIndex((r) => r.alumnoId === alumno.id);
  const row = {
    alumnoId: alumno.id,
    nombre: alumno.nombre,
    codigo: alumno.codigo,
    estado,
    justificacion,
    nota: alumno.nota || "",
    registrado_en: fechaHoraAhora()
  };
  if (idx >= 0) rows[idx] = { ...rows[idx], ...row };
  else rows.push(row);
}

function getRowsFechaGrupo(fecha, grupo) {
  const rows = Array.isArray(state.historial?.[fecha]?.[grupo.id]) ? state.historial[fecha][grupo.id] : [];
  const byAlumno = new Map(rows.map((r) => [r.alumnoId, r]));
  return grupo.alumnos.map((a) => {
    const row = byAlumno.get(a.id);
    if (row) return row;
    return {
      alumnoId: a.id,
      nombre: a.nombre,
      codigo: a.codigo,
      estado: "ausente",
      justificacion: "",
      nota: a.nota || "",
      registrado_en: ""
    };
  });
}

function resumenPersonal(grupoId, alumnoId) {
  let presentes = 0;
  let retardos = 0;
  let faltas = 0;
  let justificados = 0;
  Object.keys(state.historial || {}).forEach((fecha) => {
    const rows = state.historial?.[fecha]?.[grupoId];
    if (!Array.isArray(rows)) return;
    const row = rows.find((r) => r.alumnoId === alumnoId);
    if (!row) return;
    if (row.estado === "presente") presentes += 1;
    else if (row.estado === "retardo") retardos += 1;
    else if (row.estado === "justificado") justificados += 1;
    else faltas += 1;
  });
  return { presentes, retardos, faltas, justificados };
}

function firmaLink(alumno, grupoId, fecha, exp) {
  return hashSimple(`${alumno.tokenBase}|${alumno.id}|${grupoId}|${fecha}|${exp}`);
}

function estadoConexionText() {
  const net = navigator.onLine ? "En linea" : "Sin internet";
  return `${net} | ${syncBadgeText()}`;
}

function pintarConexion() {
  const el = document.getElementById("estadoConexion");
  if (el) el.textContent = estadoConexionText();
}

function formatUltimaActualizacion() {
  const raw = state?.settings?.ultimaActualizacion;
  if (!raw) return "-";
  const dt = new Date(raw);
  return Number.isNaN(dt.getTime()) ? "-" : dt.toLocaleString("es-MX");
}

function notifyRemoteSync() {
  const aviso = document.getElementById("profAviso");
  if (aviso) aviso.textContent = "Datos actualizados en tiempo real.";
}

function attachFirebaseRealtimeListener() {
  if (!firebaseReady || !firebaseStateRef) return;
  firebaseStateRef.on("value", (snap) => {
    const payload = snap.val();
    if (!payload || !payload.state) return;
    if (payload.updatedBy === localClientId) return;
    applyingRemote = true;
    state = normalizarDatos(payload.state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    applyingRemote = false;
    if (typeof window.__renderAlumnoPage === "function") {
      window.__renderAlumnoPage();
    }
    if (typeof window.__renderProfesorPage === "function") {
      window.__renderProfesorPage();
    }
    notifyRemoteSync();
  });
}

async function sincronizarAsistenciasHoy(grupo) {
  if (!grupo) return;
}

function getGrupoActivo() {
  return state.grupos.find((g) => g.id === state.grupoActivoId) || state.grupos[0] || null;
}

function getAlumnoDesdeSesion() {
  const codigo = (sessionStorage.getItem(ALUMNO_CODIGO_KEY) || "").trim();
  const grupoId = (sessionStorage.getItem(ALUMNO_GRUPO_KEY) || "").trim();
  if (!codigo) return null;

  let grupo = null;
  if (grupoId) grupo = state.grupos.find((g) => g.id === grupoId) || null;
  if (!grupo) grupo = state.grupos.find((g) => g.alumnos.some((a) => a.codigo.toLowerCase() === codigo.toLowerCase())) || null;
  if (!grupo) return null;

  const alumno = grupo.alumnos.find((a) => a.codigo.toLowerCase() === codigo.toLowerCase()) || null;
  if (!alumno) return null;
  return { grupo, alumno };
}

async function cargarResumenPersonal(grupoId, codigo) {
  const grupo = state.grupos.find((g) => g.id === grupoId);
  if (!grupo) return { presentes: 0, retardos: 0, faltas: 0, justificados: 0 };
  const alumno = grupo.alumnos.find((a) => a.codigo === codigo);
  if (!alumno) return { presentes: 0, retardos: 0, faltas: 0, justificados: 0 };
  return resumenPersonal(grupoId, alumno.id);
}

function fechaHoy() {
  return new Date().toLocaleDateString("es-MX", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

function fechaHoraAhora() {
  return new Date().toLocaleString("es-MX", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function textoEstado(estado) {
  if (estado === "presente") return "Presente";
  if (estado === "retardo") return "Retardo";
  if (estado === "justificado") return "Justificado";
  return "Ausente";
}

function estadoAutoPorHorario(horario) {
  if (!horario || !horario.inicio || !horario.fin) return { ok: true, estado: "presente" };
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const actual = `${hh}:${mm}`;
  if (actual < horario.inicio) return { ok: false, error: `Aun no inicia (${horario.inicio}).` };
  if (actual <= horario.fin) return { ok: true, estado: "presente" };
  if (horario.retardoFin && actual <= horario.retardoFin) return { ok: true, estado: "retardo" };
  return { ok: false, error: `Horario cerrado (${horario.inicio} - ${horario.retardoFin || horario.fin}).` };
}

function qrUrlDesdeLink(link) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(link)}`;
}

function urlRegistro(alumno, grupoId) {
  const ttlMin = Math.max(1, Number(state.settings?.qrTtlMin || 20));
  const exp = Date.now() + (ttlMin * 60000);
  const fecha = fechaHoyISO();
  const token = firmaLink(alumno, grupoId, fecha, exp);
  const base = new URL("index.html", window.location.href);
  base.searchParams.set("vista", "alumno");
  base.searchParams.set("registro", alumno.codigo);
  base.searchParams.set("grupo", grupoId);
  base.searchParams.set("alumno", alumno.id);
  base.searchParams.set("fecha", fecha);
  base.searchParams.set("exp", String(exp));
  base.searchParams.set("token", token);
  return base.toString();
}

function setVista(vista) {
  const vAlumno = document.getElementById("vistaAlumno");
  const vProfesor = document.getElementById("vistaProfesor");
  const btnAlumno = document.getElementById("btnVistaAlumno");
  const btnProfesor = document.getElementById("btnVistaProfesor");
  if (!vAlumno || !vProfesor) return;
  const esAlumno = vista === "alumno";
  vAlumno.classList.toggle("oculto", !esAlumno);
  vProfesor.classList.toggle("oculto", esAlumno);
  if (btnAlumno) btnAlumno.classList.toggle("activo", esAlumno);
  if (btnProfesor) btnProfesor.classList.toggle("activo", !esAlumno);
}

function initVistas() {
  const params = new URLSearchParams(window.location.search);
  const porLink = Boolean(params.get("registro"));
  const inicial = porLink ? "alumno" : ((params.get("vista") || "profesor").toLowerCase() === "alumno" ? "alumno" : "profesor");
  setVista(inicial);

  const btnAlumno = document.getElementById("btnVistaAlumno");
  const btnProfesor = document.getElementById("btnVistaProfesor");
  if (btnAlumno) btnAlumno.addEventListener("click", () => {
    const u = new URL(window.location.href);
    u.searchParams.set("vista", "alumno");
    window.history.replaceState({}, "", u);
    setVista("alumno");
  });
  if (btnProfesor) btnProfesor.addEventListener("click", () => {
    const u = new URL(window.location.href);
    u.searchParams.set("vista", "profesor");
    window.history.replaceState({}, "", u);
    setVista("profesor");
  });
}

async function copiarTexto(texto) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(texto);
    return;
  }

  const temp = document.createElement("input");
  temp.value = texto;
  document.body.appendChild(temp);
  temp.select();
  document.execCommand("copy");
  temp.remove();
}

async function procesarRegistroAutomatico(avisoEl) {
  const params = new URLSearchParams(window.location.search);
  const codigo = (params.get("registro") || "").trim();
  const grupoId = (params.get("grupo") || "").trim();
  const alumnoId = (params.get("alumno") || "").trim();
  const fecha = (params.get("fecha") || "").trim();
  const exp = Number(params.get("exp") || "0");
  const token = (params.get("token") || "").trim();

  if (!codigo) {
    avisoEl.textContent = "";
    return;
  }
  const hoy = fechaHoyISO();
  if (fecha !== hoy) {
    avisoEl.textContent = "Enlace vencido por fecha.";
    return;
  }
  if (!exp || Date.now() > exp) {
    avisoEl.textContent = "Enlace vencido por tiempo.";
    return;
  }

  const grupo = state.grupos.find((g) => g.id === grupoId);
  if (!grupo) {
    avisoEl.textContent = "Grupo no valido.";
    return;
  }
  const alumno = grupo.alumnos.find((a) => a.id === alumnoId && a.codigo.toLowerCase() === codigo.toLowerCase());
  if (!alumno) {
    avisoEl.textContent = "Alumno no valido.";
    return;
  }
  if (token !== firmaLink(alumno, grupo.id, fecha, exp)) {
    avisoEl.textContent = "Token no valido.";
    return;
  }

  sessionStorage.setItem(ALUMNO_CODIGO_KEY, alumno.codigo);
  sessionStorage.setItem(ALUMNO_GRUPO_KEY, grupo.id);

  const check = estadoAutoPorHorario(grupo.horario);
  if (!check.ok) {
    avisoEl.textContent = check.error;
    return;
  }

  alumno.estado = check.estado;
  alumno.justificacion = "";
  alumno.ultimoRegistro = fechaHoraAhora();
  upsertRegistro(hoy, grupo, alumno, check.estado, "");

  state.grupoActivoId = grupo.id;
  await persistirDatos();
  await sincronizarAsistenciasHoy(grupo);

  avisoEl.textContent = `Registro correcto: ${alumno.nombre} (${textoEstado(check.estado)}).`;

  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete("registro");
  cleanUrl.searchParams.delete("grupo");
  cleanUrl.searchParams.delete("alumno");
  cleanUrl.searchParams.delete("fecha");
  cleanUrl.searchParams.delete("exp");
  cleanUrl.searchParams.delete("token");
  cleanUrl.searchParams.set("vista", "alumno");
  window.history.replaceState({}, "", cleanUrl);
}

async function renderAlumnoPage() {
  const escuelaEl = document.getElementById("escuela");
  const panelEl = document.getElementById("alumnoPanel");
  if (!escuelaEl || !panelEl) return;

  const docenteEl = document.getElementById("docente");
  const grupoEl = document.getElementById("grupo");
  const horarioEl = document.getElementById("horarioQr");
  const fechaEl = document.getElementById("fecha");
  const misPresenciasEl = document.getElementById("misPresencias");
  const misRetardosEl = document.getElementById("misRetardos");
  const misFaltasEl = document.getElementById("misFaltas");
  const misJustificadosEl = document.getElementById("misJustificados");
  const avisoEl = document.getElementById("avisoRegistro");

  const alumnoNombreEl = document.getElementById("alumnoNombre");
  const alumnoCodigoEl = document.getElementById("alumnoCodigo");
  const alumnoEstadoEl = document.getElementById("alumnoEstado");
  const alumnoFaltaEl = document.getElementById("alumnoFalta");
  const alumnoJustEl = document.getElementById("alumnoJustificacion");
  const alumnoNotaEl = document.getElementById("alumnoNota");
  const alumnoRegEl = document.getElementById("alumnoRegistro");
  const alumnoQrEl = document.getElementById("alumnoQr");
  const alumnoLinkEl = document.getElementById("alumnoLink");

  escuelaEl.textContent = state.meta.escuela;
  docenteEl.textContent = state.meta.docente;
  fechaEl.textContent = fechaHoy();

  const visible = getAlumnoDesdeSesion();
  if (!visible) {
    grupoEl.textContent = "-";
    horarioEl.textContent = "-";
    misPresenciasEl.textContent = "0";
    if (misRetardosEl) misRetardosEl.textContent = "0";
    misFaltasEl.textContent = "0";
    misJustificadosEl.textContent = "0";
    panelEl.style.display = "none";
    avisoEl.textContent = "Ingresa con tu enlace de asistencia personal para ver tu registro.";
    return;
  }

  panelEl.style.display = "grid";
  const { grupo, alumno } = visible;
  const linkAsistencia = urlRegistro(alumno, grupo.id);

  grupoEl.textContent = grupo.nombre;
  horarioEl.textContent = `${grupo.horario.inicio} - ${grupo.horario.retardoFin || grupo.horario.fin}`;
  alumnoNombreEl.textContent = alumno.nombre;
  alumnoCodigoEl.textContent = `Codigo: ${alumno.codigo}`;
  alumnoEstadoEl.className = `estado ${alumno.estado}`;
  alumnoEstadoEl.textContent = textoEstado(alumno.estado);
  alumnoFaltaEl.textContent = `Falta: ${alumno.estado === "ausente" ? "Si" : "No"}`;
  alumnoJustEl.textContent = `Justificacion: ${alumno.justificacion || "-"}`;
  if (alumnoNotaEl) alumnoNotaEl.textContent = `Nota: ${alumno.nota || "-"}`;
  alumnoRegEl.textContent = `Ultimo registro: ${alumno.ultimoRegistro || "Sin registro"}`;
  alumnoQrEl.src = qrUrlDesdeLink(linkAsistencia);
  alumnoLinkEl.href = linkAsistencia;

  const resumen = await cargarResumenPersonal(grupo.id, alumno.codigo);
  misPresenciasEl.textContent = String(resumen.presentes || 0);
  if (misRetardosEl) misRetardosEl.textContent = String(resumen.retardos || 0);
  misFaltasEl.textContent = String(resumen.faltas || 0);
  misJustificadosEl.textContent = String(resumen.justificados || 0);
}

function generarCodigoUnico(grupo) {
  const prefijo = (grupo.nombre || "GRUPO").replace(/\s+/g, "").toUpperCase();
  const existentes = new Set(grupo.alumnos.map((a) => a.codigo));
  let n = grupo.alumnos.length + 1;
  while (existentes.has(`${prefijo}-${String(n).padStart(3, "0")}`)) n += 1;
  return `${prefijo}-${String(n).padStart(3, "0")}`;
}

function renderProfesorPage() {
  const escuelaInput = document.getElementById("escuelaInput");
  if (!escuelaInput) return;

  const loginPanel = document.getElementById("loginPanel");
  const panelProfesor = document.getElementById("panelProfesor");
  const loginUsuario = document.getElementById("loginUsuario");
  const loginClave = document.getElementById("loginClave");
  const loginBtn = document.getElementById("loginBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const loginAviso = document.getElementById("loginAviso");

  const docenteInput = document.getElementById("docenteInput");
  const grupoInput = document.getElementById("grupoInput");
  const grupoSelect = document.getElementById("grupoSelect");
  const nuevoGrupoInput = document.getElementById("nuevoGrupoInput");
  const crearGrupoBtn = document.getElementById("crearGrupoBtn");
  const inicioInput = document.getElementById("inicioInput");
  const finInput = document.getElementById("finInput");
  const retardoInput = document.getElementById("retardoInput");
  const ttlInput = document.getElementById("ttlInput");
  const guardarConfigBtn = document.getElementById("guardarConfigBtn");
  const alumnoInput = document.getElementById("alumnoInput");
  const agregarAlumnoBtn = document.getElementById("agregarAlumnoBtn");
  const buscarAlumnoInput = document.getElementById("buscarAlumnoInput");
  const avisoEl = document.getElementById("profAviso");
  const listaEl = document.getElementById("profLista");

  const historialFechaInput = document.getElementById("historialFechaInput");
  const verHistorialBtn = document.getElementById("verHistorialBtn");
  const exportCsvBtn = document.getElementById("exportCsvBtn");
  const exportPdfBtn = document.getElementById("exportPdfBtn");
  const historialBody = document.getElementById("historialBody");

  const totalEl = document.getElementById("profTotal");
  const presentesEl = document.getElementById("profPresentes");
  const faltasEl = document.getElementById("profFaltas");
  const justificadosEl = document.getElementById("profJustificados");
  const btnFiltroTotal = document.getElementById("btnFiltroTotal");
  const btnFiltroPresentes = document.getElementById("btnFiltroPresentes");
  const retardosEl = document.getElementById("profRetardos");
  const btnFiltroRetardos = document.getElementById("btnFiltroRetardos");
  const btnFiltroFaltas = document.getElementById("btnFiltroFaltas");
  const btnFiltroJustificados = document.getElementById("btnFiltroJustificados");

  const authUserInput = document.getElementById("authUserInput");
  const authPassInput = document.getElementById("authPassInput");
  const authSaveBtn = document.getElementById("authSaveBtn");
  const exportJsonBtn = document.getElementById("exportJsonBtn");
  const importJsonBtn = document.getElementById("importJsonBtn");
  const importJsonInput = document.getElementById("importJsonInput");
  const resetAppBtn = document.getElementById("resetAppBtn");
  const ultimaActualizacionEl = document.getElementById("ultimaActualizacion");
  const reporteMesInput = document.getElementById("reporteMesInput");
  const verReporteBtn = document.getElementById("verReporteBtn");
  const reporteBody = document.getElementById("reporteBody");

  let filtro = "";
  let filtroEstado = "total";

  const grupoActivo = () => getGrupoActivo();

  const setAuthUI = () => {
    const ok = sessionStorage.getItem(PROF_AUTH_KEY) === "1";
    if (ok) {
      panelProfesor.classList.remove("oculto");
      loginPanel.classList.remove("oculto");
      loginAviso.textContent = "Sesion activa";
    } else {
      panelProfesor.classList.add("oculto");
      loginPanel.classList.remove("oculto");
      loginAviso.textContent = "Inicia sesion para administrar";
    }
  };

  const guardarYRender = async (mensaje) => {
    await persistirDatos();
    await sincronizarAsistenciasHoy(grupoActivo());
    render();
    if (mensaje) avisoEl.textContent = mensaje;
  };

  const setEstado = async (id, estado, justificacion = "") => {
    const grupo = grupoActivo();
    if (!grupo) return;

    const alumno = grupo.alumnos.find((a) => a.id === id);
    if (!alumno) return;
    alumno.estado = estado;
    alumno.justificacion = justificacion;
    alumno.ultimoRegistro = estado === "ausente" ? alumno.ultimoRegistro : fechaHoraAhora();
    upsertRegistro(fechaHoyISO(), grupo, alumno, estado, justificacion);
    await guardarYRender("Asistencia actualizada.");
  };

  const renderHistorial = (rows) => {
    historialBody.innerHTML = "";
    rows.forEach((r) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${r.nombre || ""}</td>
        <td>${r.codigo || ""}</td>
        <td>${textoEstado(r.estado || "ausente")}</td>
        <td>${r.justificacion || ""}</td>
        <td>${r.nota || ""}</td>
        <td>${r.registrado_en || ""}</td>
      `;
      historialBody.appendChild(tr);
    });
  };

  const cargarHistorial = async () => {
    const grupo = grupoActivo();
    if (!grupo) return;
    const fecha = historialFechaInput.value || fechaHoyISO();
    const rows = getRowsFechaGrupo(fecha, grupo);
    renderHistorial(rows);
  };

  const renderReporteMensual = () => {
    const grupo = grupoActivo();
    if (!grupo || !reporteBody) return;
    const mes = reporteMesInput?.value || monthKeyFromDate(fechaHoyISO());
    reporteBody.innerHTML = "";

    grupo.alumnos.forEach((a) => {
      let presentes = 0;
      let retardos = 0;
      let faltas = 0;
      let justificados = 0;

      Object.keys(state.historial || {}).forEach((fecha) => {
        if (!fecha.startsWith(mes)) return;
        const rows = state.historial?.[fecha]?.[grupo.id];
        if (!Array.isArray(rows)) return;
        const row = rows.find((r) => r.alumnoId === a.id);
        if (!row) return;
        if (row.estado === "presente") presentes += 1;
        else if (row.estado === "retardo") retardos += 1;
        else if (row.estado === "justificado") justificados += 1;
        else faltas += 1;
      });

      const total = presentes + retardos + faltas + justificados;
      const asistencia = total > 0 ? Math.round(((presentes + retardos + justificados) * 100) / total) : 0;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${a.nombre}</td>
        <td>${a.codigo}</td>
        <td>${presentes}</td>
        <td>${retardos}</td>
        <td>${faltas}</td>
        <td>${justificados}</td>
        <td>${asistencia}%</td>
      `;
      reporteBody.appendChild(tr);
    });
  };

  const render = () => {
    const grupo = grupoActivo();
    if (!grupo) return;

    escuelaInput.value = state.meta.escuela;
    docenteInput.value = state.meta.docente;
    grupoInput.value = grupo.nombre;
    inicioInput.value = grupo.horario.inicio;
    finInput.value = grupo.horario.fin;
    if (retardoInput) retardoInput.value = grupo.horario.retardoFin || grupo.horario.fin;
    if (ttlInput) ttlInput.value = String(state.settings?.qrTtlMin || 20);
    if (authUserInput) authUserInput.value = state.auth?.usuario || DEFAULT_USER;
    if (authPassInput) authPassInput.value = state.auth?.clave || DEFAULT_PASS;
    if (ultimaActualizacionEl) ultimaActualizacionEl.textContent = formatUltimaActualizacion();
    if (reporteMesInput && !reporteMesInput.value) reporteMesInput.value = monthKeyFromDate(fechaHoyISO());
    if (!historialFechaInput.value) historialFechaInput.value = fechaHoyISO();

    grupoSelect.innerHTML = "";
    state.grupos.forEach((g) => {
      const opt = document.createElement("option");
      opt.value = g.id;
      opt.textContent = g.nombre;
      if (g.id === state.grupoActivoId) opt.selected = true;
      grupoSelect.appendChild(opt);
    });

    const q = filtro.trim().toLowerCase();
    const alumnosFiltrados = grupo.alumnos.filter((a) => {
      const okEstado = filtroEstado === "total" ? true : a.estado === filtroEstado;
      if (!okEstado) return false;
      if (!q) return true;
      return a.nombre.toLowerCase().includes(q) || a.codigo.toLowerCase().includes(q) || a.id.toLowerCase().includes(q);
    });

    listaEl.innerHTML = "";
    alumnosFiltrados.forEach((alumno) => {
      const li = document.createElement("li");
      const info = document.createElement("div");
      info.className = "info";
      info.innerHTML = `
        <span class="nombre">${alumno.nombre}</span>
        <span class="meta-linea">Codigo: ${alumno.codigo}</span>
        <span class="estado ${alumno.estado}">${textoEstado(alumno.estado)}</span>
        <span class="meta-linea">Falta: ${alumno.estado === "ausente" ? "Si" : "No"}</span>
        <span class="meta-linea">Justificacion: ${alumno.justificacion || "-"}</span>
        <span class="meta-linea">Nota: ${alumno.nota || "-"}</span>
        <span class="meta-linea">Ultimo registro: ${alumno.ultimoRegistro || "Sin registro"}</span>
      `;

      const acciones = document.createElement("div");
      acciones.className = "acciones";
      const linkAsistencia = urlRegistro(alumno, grupo.id);

      const qr = document.createElement("img");
      qr.className = "qr-img";
      qr.src = qrUrlDesdeLink(linkAsistencia);
      qr.alt = `QR ${alumno.nombre}`;

      const enlace = document.createElement("a");
      enlace.className = "enlace";
      enlace.href = linkAsistencia;
      enlace.textContent = "Abrir link";

      const mkBtn = (txt, cls, fn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = cls;
        b.textContent = txt;
        b.addEventListener("click", fn);
        return b;
      };

      const btnCopiar = mkBtn("Copiar link", "btn-mid", async () => {
        try { await copiarTexto(linkAsistencia); avisoEl.textContent = "Link copiado."; }
        catch { avisoEl.textContent = "No se pudo copiar."; }
      });

      const btnPresente = mkBtn("Presente", "btn-ok", () => setEstado(alumno.id, "presente"));
      const btnRetardo = mkBtn("Retardo", "btn-mid", () => setEstado(alumno.id, "retardo"));
      const btnAusente = mkBtn("Ausente", "btn-warn", () => setEstado(alumno.id, "ausente", ""));
      const btnQuitar = mkBtn("Quitar falta", "btn-ok", () => setEstado(alumno.id, "presente", ""));
      const btnJust = mkBtn("Justificar", "btn-mid", async () => {
        const texto = prompt("Escribe justificacion:", alumno.justificacion || "");
        if (texto === null) return;
        await setEstado(alumno.id, "justificado", texto.trim());
      });
      const btnNota = mkBtn("Nota", "btn-mid", async () => {
        const texto = prompt("Escribe nota del alumno:", alumno.nota || "");
        if (texto === null) return;
        alumno.nota = texto.trim();
        await guardarYRender("Nota guardada.");
      });
      const btnEditar = mkBtn("Editar", "btn-mid", async () => {
        const nn = prompt("Editar nombre:", alumno.nombre);
        if (nn === null) return;
        const nc = prompt("Editar codigo unico:", alumno.codigo);
        if (nc === null) return;
        const nombre = nn.trim();
        const codigo = nc.trim();
        if (!nombre || !codigo) { avisoEl.textContent = "Nombre y codigo son obligatorios."; return; }

        grupo.alumnos = grupo.alumnos.map((a) => (a.id === alumno.id ? { ...a, nombre, codigo } : a));
        await guardarYRender("Alumno editado.");
      });
      const btnEliminar = mkBtn("Eliminar", "btn-danger", async () => {
        grupo.alumnos = grupo.alumnos.filter((a) => a.id !== alumno.id);
        await guardarYRender("Alumno eliminado.");
      });

      acciones.append(qr, enlace, btnCopiar, btnPresente, btnRetardo, btnAusente, btnQuitar, btnJust, btnNota, btnEditar, btnEliminar);
      li.append(info, acciones);
      listaEl.appendChild(li);
    });

    const presentes = grupo.alumnos.filter((a) => a.estado === "presente").length;
    const retardos = grupo.alumnos.filter((a) => a.estado === "retardo").length;
    const faltas = grupo.alumnos.filter((a) => a.estado === "ausente").length;
    const justificados = grupo.alumnos.filter((a) => a.estado === "justificado").length;

    totalEl.textContent = String(grupo.alumnos.length);
    presentesEl.textContent = String(presentes);
    if (retardosEl) retardosEl.textContent = String(retardos);
    faltasEl.textContent = String(faltas);
    justificadosEl.textContent = String(justificados);

    btnFiltroTotal.classList.toggle("activo", filtroEstado === "total");
    btnFiltroPresentes.classList.toggle("activo", filtroEstado === "presente");
    if (btnFiltroRetardos) btnFiltroRetardos.classList.toggle("activo", filtroEstado === "retardo");
    btnFiltroFaltas.classList.toggle("activo", filtroEstado === "ausente");
    btnFiltroJustificados.classList.toggle("activo", filtroEstado === "justificado");

    renderReporteMensual();
  };

  loginBtn.addEventListener("click", async () => {
    const usuario = (loginUsuario.value || "").trim();
    const clave = (loginClave.value || "").trim();
    if (!usuario || !clave) { loginAviso.textContent = "Escribe usuario y clave."; return; }

    if (usuario === (state.auth?.usuario || DEFAULT_USER) && clave === (state.auth?.clave || DEFAULT_PASS)) {
      sessionStorage.setItem(PROF_AUTH_KEY, "1");
      loginAviso.textContent = "Acceso correcto.";
      setAuthUI();
      render();
      await cargarHistorial();
    } else {
      loginAviso.textContent = "Usuario o clave incorrectos.";
    }
  });

  logoutBtn.addEventListener("click", () => {
    sessionStorage.removeItem(PROF_AUTH_KEY);
    setAuthUI();
  });

  guardarConfigBtn.addEventListener("click", async () => {
    const grupo = grupoActivo();
    const escuela = escuelaInput.value.trim();
    const docente = docenteInput.value.trim();
    const nombreGrupo = grupoInput.value.trim();
    const inicio = inicioInput.value;
    const fin = finInput.value;
    const retardoFin = (retardoInput?.value || fin).trim();
    const ttlMin = Math.max(1, Number(ttlInput?.value || 20));

    if (!escuela || !docente || !nombreGrupo) { avisoEl.textContent = "Escuela, docente y grupo son obligatorios."; return; }
    if (!inicio || !fin || inicio >= fin) { avisoEl.textContent = "Horario QR invalido."; return; }
    if (!retardoFin || retardoFin < fin) { avisoEl.textContent = "Fin de retardo invalido."; return; }

    state.meta = { escuela, docente };
    state.settings.qrTtlMin = ttlMin;
    grupo.nombre = nombreGrupo;
    grupo.horario = { inicio, fin, retardoFin };
    await guardarYRender("Configuracion guardada.");
  });

  grupoSelect.addEventListener("change", async (e) => {
    state.grupoActivoId = e.target.value;
    await persistirDatos();
    render();
    await cargarHistorial();
  });

  crearGrupoBtn.addEventListener("click", async () => {
    const nombre = (nuevoGrupoInput.value || "").trim();
    if (!nombre) { avisoEl.textContent = "Escribe el nombre del nuevo grupo."; return; }
    if (state.grupos.some((g) => g.nombre.toLowerCase() === nombre.toLowerCase())) { avisoEl.textContent = "Ese grupo ya existe."; return; }

    const baseHorario = grupoActivo()?.horario || { inicio: "07:00", fin: "07:20", retardoFin: "07:35" };
    const nuevo = {
      id: randomId("grp"),
      nombre,
      horario: { ...baseHorario },
      alumnos: []
    };

    state.grupos.push(nuevo);
    state.grupoActivoId = nuevo.id;
    nuevoGrupoInput.value = "";
    await guardarYRender("Nuevo grupo creado.");
    await cargarHistorial();
  });

  agregarAlumnoBtn.addEventListener("click", async () => {
    const grupo = grupoActivo();
    const nombre = alumnoInput.value.trim();
    if (!nombre) { avisoEl.textContent = "Escribe un nombre de alumno."; return; }

    grupo.alumnos.push({
      id: randomId("alu"),
      nombre,
      codigo: generarCodigoUnico(grupo),
      tokenBase: randomToken(),
      estado: "ausente",
      justificacion: "",
      nota: "",
      ultimoRegistro: ""
    });

    alumnoInput.value = "";
    await guardarYRender("Alumno agregado con ID, QR y enlace.");
  });

  alumnoInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") agregarAlumnoBtn.click();
  });

  buscarAlumnoInput.addEventListener("input", (e) => {
    filtro = e.target.value || "";
    render();
  });

  btnFiltroTotal.addEventListener("click", () => { filtroEstado = "total"; render(); });
  btnFiltroPresentes.addEventListener("click", () => { filtroEstado = "presente"; render(); });
  if (btnFiltroRetardos) btnFiltroRetardos.addEventListener("click", () => { filtroEstado = "retardo"; render(); });
  btnFiltroFaltas.addEventListener("click", () => { filtroEstado = "ausente"; render(); });
  btnFiltroJustificados.addEventListener("click", () => { filtroEstado = "justificado"; render(); });

  verHistorialBtn.addEventListener("click", cargarHistorial);

  exportCsvBtn.addEventListener("click", () => {
    const grupo = grupoActivo();
    const fecha = historialFechaInput.value || fechaHoyISO();
    const rows = getRowsFechaGrupo(fecha, grupo).map((r) => [
      r.nombre,
      r.codigo,
      textoEstado(r.estado),
      r.justificacion || "",
      r.nota || "",
      r.registrado_en || ""
    ]);
    const csv = [
      ["Nombre", "Codigo", "Estado", "Justificacion", "Nota", "Registrado en"],
      ...rows
    ].map((r) => r.map((v) => `"${String(v).replaceAll("\"", "\"\"")}"`).join(",")).join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `historial_${grupo.nombre}_${fecha}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  exportPdfBtn.addEventListener("click", () => {
    window.print();
  });

  if (authSaveBtn) {
    authSaveBtn.addEventListener("click", async () => {
      const user = (authUserInput.value || "").trim();
      const pass = (authPassInput.value || "").trim();
      if (user.length < 3 || pass.length < 4) {
        avisoEl.textContent = "Usuario minimo 3 y clave minimo 4.";
        return;
      }
      state.auth.usuario = user;
      state.auth.clave = pass;
      await guardarYRender("Credenciales actualizadas.");
    });
  }

  if (exportJsonBtn) {
    exportJsonBtn.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json;charset=utf-8;" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `respaldo_asistencia_${fechaHoyISO()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
  }

  if (importJsonBtn && importJsonInput) {
    importJsonBtn.addEventListener("click", () => importJsonInput.click());
    importJsonInput.addEventListener("change", async () => {
      const file = importJsonInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        state = normalizarDatos(JSON.parse(text));
        await persistirDatos();
        render();
        await cargarHistorial();
        avisoEl.textContent = "Respaldo restaurado.";
      } catch {
        avisoEl.textContent = "JSON invalido.";
      }
      importJsonInput.value = "";
    });
  }

  if (resetAppBtn) {
    resetAppBtn.addEventListener("click", async () => {
      const ok = confirm("Se borraran todos los datos de este navegador. Continuar?");
      if (!ok) return;
      if (firebaseReady && firebaseStateRef) {
        try { await firebaseStateRef.remove(); } catch { /* ignore */ }
      }
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      sessionStorage.removeItem(PROF_AUTH_KEY);
      sessionStorage.removeItem(ALUMNO_CODIGO_KEY);
      sessionStorage.removeItem(ALUMNO_GRUPO_KEY);
      window.location.reload();
    });
  }

  if (verReporteBtn) {
    verReporteBtn.addEventListener("click", renderReporteMensual);
  }

  window.__renderProfesorPage = async () => {
    render();
    await cargarHistorial();
  };

  setAuthUI();
  if (sessionStorage.getItem(PROF_AUTH_KEY) === "1") {
    render();
    cargarHistorial();
  }
}

async function init() {
  state = await cargarDatos();
  attachFirebaseRealtimeListener();
  pintarConexion();
  initVistas();
  window.addEventListener("online", pintarConexion);
  window.addEventListener("offline", pintarConexion);

  const avisoAlumnos = document.getElementById("avisoRegistro");
  if (avisoAlumnos) {
    window.__renderAlumnoPage = async () => {
      await renderAlumnoPage();
    };
    await procesarRegistroAutomatico(avisoAlumnos);
    await renderAlumnoPage();
  }

  renderProfesorPage();
}

init();





