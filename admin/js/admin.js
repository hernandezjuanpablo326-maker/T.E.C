// admin.js — Panel TEC (modo LocalStorage, compatible con tu index.html)
// Reemplaza el archivo anterior por este (no requiere cambios en index.html).

(function () {
  'use strict';

  // --- Keys localStorage ---
  const KEY_PUBLIC_REPORTES = 'tec_reportes'; // reportes públicos (sincronizados)
  const KEY_RECEPCION = 'tec_recepcion';      // copia para recepción y trabajo
  const KEY_TRAT = 'tec_tratamientos';
  const KEY_MESAS = 'tec_mesas';
  const KEY_USER = 'tec_admin_user';
  const KEY_LAST_COUNT = 'tec_last_report_count'; // para notificaciones

  // --- Inicialización credenciales (demo) ---
  if (!localStorage.getItem(KEY_USER)) {
    localStorage.setItem(KEY_USER, JSON.stringify({ user: 'admin@tec.gov', pass: 'Tec2025!' }));
  }

  // --- Helpers ---
  const store = {
    get(k, fallback = null) {
      try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
    },
    set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
    push(k, item) { const arr = store.get(k, []) || []; arr.push(item); store.set(k, arr); return arr; },
    clearAll() {
      localStorage.removeItem(KEY_RECEPCION);
      localStorage.removeItem(KEY_TRAT);
      localStorage.removeItem(KEY_MESAS);
      // keep public reports (tec_reportes) as source of truth for public page
    }
  };

  const generarID = () => Math.random().toString(36).slice(2, 8).toUpperCase();
  const nowISO = () => new Date().toISOString();
  const esc = s => (s || '').toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // sound for notification
  const _notifAudio = (function(){
    const ctx = typeof Audio !== 'undefined' ? new Audio() : null;
    if(ctx) {
      // tiny beep in base64 (short silent fallback if blocked)
      ctx.src = 'data:audio/mpeg;base64,//uQZAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAACcQCA...'; // placeholder minimal (browsers may block autoplay)
    }
    return ctx;
  })();

  // --- DOM references (compatibles con tu index.html) ---
  const loginScreen = document.getElementById('login');
  const app = document.getElementById('app');
  const loginForm = document.getElementById('loginForm');
  const btnLogout = document.getElementById('btnLogout');

  const tablaBody = document.querySelector('#tablaReportes tbody');
  const btnNuevoReporte = document.getElementById('btnNuevoReporte');
  const filtroEstado = document.getElementById('filtroEstado');

  const modalDetalle = document.getElementById('modalDetalle');
  const btnCerrarDetalle = document.getElementById('btnCerrarDetalle');
  const btnGuardarDetalle = document.getElementById('btnGuardarDetalle');

  // tratamiento elements
  const t_clasificacion = document.getElementById('t_clasificacion');
  const t_prioridad = document.getElementById('t_prioridad');
  const t_analisis = document.getElementById('t_analisis');
  const t_insts = () => Array.from(document.querySelectorAll('.t_inst'));
  const t_radicado = document.getElementById('t_radicado');
  const t_estado = document.getElementById('t_estado');
  const t_observaciones = document.getElementById('t_observaciones');
  const btnGuardarTratamiento = document.getElementById('btnGuardarTratamiento');
  const btnGuardarObs = document.getElementById('btnGuardarObs');
  const caseHeader = document.getElementById('caseHeader');

  // mesa elements
  const m_entidades = document.getElementById('m_entidades');
  const m_nuevaEntidad = document.getElementById('m_nuevaEntidad');
  const btnAddEntidad = document.getElementById('btnAddEntidad');
  const m_tema = document.getElementById('m_tema');
  const m_fecha = document.getElementById('m_fecha');
  const m_invitados = document.getElementById('m_invitados');
  const btnProgramarReunion = document.getElementById('btnProgramarReunion');
  const m_reuniones = document.getElementById('m_reuniones');
  const m_archivos = document.getElementById('m_archivos');
  const m_archivosLista = document.getElementById('m_archivosLista');
  const m_comp_desc = document.getElementById('m_comp_desc');
  const m_comp_resp = document.getElementById('m_comp_resp');
  const m_comp_fecha = document.getElementById('m_comp_fecha');
  const btnAddCompromiso = document.getElementById('btnAddCompromiso');
  const m_compromisos = document.getElementById('m_compromisos');
  const m_stats = document.getElementById('m_stats');
  const m_resumen = document.getElementById('m_resumen');

  const btnExport = document.getElementById('btnExportJSON');
  const btnClear = document.getElementById('btnClearAll');

  // modal detalle fields
  const d_id = document.getElementById('d_id');
  const d_fecha = document.getElementById('d_fecha');
  const d_tipo = document.getElementById('d_tipo');
  const d_ubicacion = document.getElementById('d_ubicacion');
  const d_descripcion = document.getElementById('d_descripcion');
  const d_adjuntos = document.getElementById('d_adjuntos');
  const d_estado = document.getElementById('d_estado');
  const d_resp_nombre = document.getElementById('d_resp_nombre');
  const d_resp_dep = document.getElementById('d_resp_dep');

  // state
  let navigationEnabled = false;
  let currentCaseId = null;

  // --- Auth / mount ---
  function mountAuth() {
    if (loginScreen) loginScreen.style.display = 'grid';
    if (app) app.hidden = true;
    document.body.classList.add('login-active');
  }

  function enableNavigation() {
    navigationEnabled = true;
    document.body.classList.remove('login-active');
  }

  function doLogin(user, pass) {
    const cred = store.get(KEY_USER, { user: 'admin@tec.gov', pass: 'Tec2025!' });
    return user === cred.user && pass === cred.pass;
  }

  loginForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const u = document.getElementById('loginUser')?.value?.trim() ?? '';
    const p = document.getElementById('loginPass')?.value?.trim() ?? '';
    if (doLogin(u, p)) {
      if (loginScreen) loginScreen.style.display = 'none';
      if (app) app.hidden = false;
      enableNavigation();
      initialRender();
    } else {
      alert('Credenciales inválidas');
    }
  });

  btnLogout?.addEventListener('click', () => location.reload());
  mountAuth();

  // --- Navigation (menu buttons use data-nav already in HTML) ---
  document.querySelectorAll('.menu button').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!navigationEnabled) return;
      document.querySelectorAll('.menu button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const key = btn.dataset.nav;
      document.querySelectorAll('.section').forEach(sec => sec.classList.remove('visible'));
      const map = {
        recepcion: 'sec-recepcion',
        tratamiento: 'sec-tratamiento',
        mesa: 'sec-mesa',
        reportes: 'sec-reportes',
        config: 'sec-config'
      };
      const targetId = map[key];
      if (targetId) document.getElementById(targetId)?.classList.add('visible');
      const sectionTitle = document.getElementById('sectionTitle');
      if (sectionTitle) sectionTitle.textContent = btn.textContent;
      // update counter any time we switch
      updateSectionCounter();
    });
  });

  // --- Data seeding (ensure arrays exist) ---
  if (!store.get(KEY_RECEPCION, null)) store.set(KEY_RECEPCION, []);
  if (!store.get(KEY_TRAT, null)) store.set(KEY_TRAT, []);
  if (!store.get(KEY_MESAS, null)) store.set(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });

  // --- Notificaciones: solicitud permiso y helper ---
  function requestNotificationPermission() {
    if (!('Notification' in window)) return Promise.resolve(false);
    if (Notification.permission === 'granted') return Promise.resolve(true);
    if (Notification.permission === 'denied') return Promise.resolve(false);
    return Notification.requestPermission().then(p => p === 'granted');
  }

  async function sendNotification(title, body, data = {}) {
    const ok = await requestNotificationPermission();
    if (!ok) return;
    try {
      const n = new Notification(title, { body, icon: '', data });
      // try play sound
      try { _notifAudio && _notifAudio.play().catch(()=>{}); } catch(e){}
      // click handler (open panel)
      n.onclick = () => {
        window.focus();
        // open admin panel in case public page triggered it
        // if admin already open, nothing; otherwise user can open admin page
      };
    } catch(e){}
  }

  // --- CREAR REPORTE DESDE PÁGINA PÚBLICA O INTERNA ---
  function agregarReportePublico(data) {
    // leer todos los reportes públicos
    const lista = store.get(KEY_PUBLIC_REPORTES, []);

    // create object preserving id if provided by public side
    const nuevo = {
      id: (data && data.id) ? data.id : generarID(),
      fecha: data && data.fecha ? data.fecha : nowISO(),
      tipo: data.tipo || "General",
      descripcion: data.descripcion || "",
      ubicacion: data.ubicacion || "",
      adjuntos: data.adjuntos || [],
      estado: data.estado || "en_revision",
      responsable: data.responsable || { nombre: "", dependencia: "" },
      clasificacionInicial: data.clasificacionInicial || "",
      origen: data.origen || 'web'
    };

    // guardar
    lista.push(nuevo);
    store.set(KEY_PUBLIC_REPORTES, lista);

    // sincronizar automáticamente con recepción
    const added = syncPublicReports(); // returns number of new added if any
    renderTabla();
    // if new reports added -> notify
    if (added > 0) {
      sendNotification('Nuevo reporte recibido', `Hay ${added} reporte(s) nuevos en recepción.`);
      updateSectionCounter();
    }
    return nuevo;
  }

  // --- RECEPCIÓN: sincronizar reportes públicos con recepción ---
  // returns number of newly added receipts
  function syncPublicReports() {
    const publics = store.get(KEY_PUBLIC_REPORTES, []); // reports from public page
    const recep = store.get(KEY_RECEPCION, []);
    let added = 0;
    publics.forEach(r => {
      if (!recep.find(x => x.id === r.id)) {
        recep.push({
          id: r.id ?? generarID(),
          fecha: r.fecha ?? nowISO(),
          tipo: r.tipo ?? 'General',
          descripcion: r.descripcion ?? '',
          ubicacion: r.ubicacion ?? '',
          adjuntos: r.adjuntos ?? [],
          estado: r.estado ?? 'en_revision',
          responsable: r.responsable ?? { nombre: '', dependencia: '' },
          clasificacionInicial: r.clasificacionInicial ?? ''
        });
        added++;
      }
    });
    if (added > 0) store.set(KEY_RECEPCION, recep);
    // update last count store for notifications (persist)
    const prev = parseInt(localStorage.getItem(KEY_LAST_COUNT) || '0', 10);
    const nowCount = (recep || []).length;
    if (nowCount > prev) {
      localStorage.setItem(KEY_LAST_COUNT, String(nowCount));
    }
    return added;
  }

  // --- Update the section title with a counter (Recepción) ---
  function updateSectionCounter() {
    const st = document.getElementById('sectionTitle');
    if (!st) return;
    const recep = store.get(KEY_RECEPCION, []) || [];
    const total = recep.length;
    // show counter only for Recepción
    if (st.textContent && st.textContent.toLowerCase().includes('recepción')) {
      st.textContent = `Recepción (${total})`;
    } else {
      // if showing other section, still present control: append small badge
      // keep it simple: if current content doesn't already have (n) append total in parentheses
      if (!/\(\d+\)$/.test(st.textContent)) {
        st.textContent = `${st.textContent} (${total})`;
      } else {
        // replace count
        st.textContent = st.textContent.replace(/\(\d+\)$/, `(${total})`);
      }
    }
  }

  // --- renderTabla with thumbnail + geo extraction + robust delegation ---
  function renderTabla() {
    if (!tablaBody) return;
    const datos = store.get(KEY_RECEPCION, []);
    const estadoFilter = filtroEstado?.value ?? '';
    tablaBody.innerHTML = '';

    datos.filter(r => !estadoFilter || r.estado === estadoFilter).forEach(r => {
      const tr = document.createElement('tr');

      // build description cell with thumbnail (if present)
      let descHtml = '';
      if (r.adjuntos && r.adjuntos.length) {
        // assume first adjunto may be base64 image
        const first = r.adjuntos[0];
        if (typeof first === 'string' && first.startsWith('data:image')) {
          descHtml += `<img src="${first}" alt="mini" style="height:48px;width:48px;object-fit:cover;border-radius:6px;margin-right:8px;vertical-align:middle;">`;
        }
      }
      descHtml += `<span style="vertical-align:middle">${esc(r.descripcion).slice(0,200)}</span>`;

      // ubicación: if contains "Lat:" display as-is; otherwise display text
      let ubicHtml = esc(r.ubicacion || '');
      // try extract coords pattern "Lat: x, Lon: y"
      const latMatch = (r.ubicacion || '').match(/Lat[:\s]+([-+]?[0-9]*\.?[0-9]+)/i);
      const lonMatch = (r.ubicacion || '').match(/Lon[:\s]+([-+]?[0-9]*\.?[0-9]+)/i);
      if (latMatch && lonMatch) {
        ubicHtml += `<br><small style="color:#666">(${latMatch[1]}, ${lonMatch[1]})</small>`;
      }

      tr.innerHTML = `
        <td>${esc(r.id)}</td>
        <td>${new Date(r.fecha).toLocaleString()}</td>
        <td>${esc(r.tipo)}</td>
        <td>${descHtml}</td>
        <td>${ubicHtml}</td>
        <td>${esc(r.estado || 'en_revision')}</td>
        <td><button class="btn-ghost" data-ver="${esc(r.id)}" type="button">Ver</button></td>
      `;
      tablaBody.appendChild(tr);
    });

    updateSectionCounter();
  }

  // quick new report (admin) — same as before
  btnNuevoReporte?.addEventListener('click', () => {
    const id = generarID();
    const nuevo = {
      id,
      fecha: nowISO(),
      tipo: prompt('Tipo de reporte', 'Ocupación indebida') || 'General',
      descripcion: prompt('Descripción breve', '') || '',
      ubicacion: prompt('Ubicación', '') || '',
      adjuntos: [],
      clasificacionInicial: '',
      responsable: { nombre: '', dependencia: '' },
      estado: 'en_revision'
    };
    const recep = store.get(KEY_RECEPCION, []);
    recep.unshift(nuevo);
    store.set(KEY_RECEPCION, recep);
    renderTabla();
  });

  filtroEstado?.addEventListener('change', renderTabla);

  // Delegate clicks on table (robust)
  tablaBody?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-ver]');
    if (btn) {
      const id = btn.getAttribute('data-ver');
      abrirDetalle(id);
    }
  });

  // --- Modal detalle functions ---
  function abrirDetalle(id) {
    const datos = store.get(KEY_RECEPCION, []);
    const item = datos.find(x => x.id === id);
    if (!item) return;
    currentCaseId = id;

    if (d_id) d_id.value = item.id;
    if (d_fecha) d_fecha.value = new Date(item.fecha).toLocaleString();
    if (d_tipo) d_tipo.value = item.tipo || '';
    if (d_ubicacion) d_ubicacion.value = item.ubicacion || '';
    if (d_descripcion) d_descripcion.value = item.descripcion || '';
    if (d_adjuntos) d_adjuntos.value = (item.adjuntos || []).join(',');
    if (d_estado) d_estado.value = item.estado || 'en_revision';
    if (d_resp_nombre) d_resp_nombre.value = item.responsable?.nombre || '';
    if (d_resp_dep) d_resp_dep.value = item.responsable?.dependencia || '';

    modalDetalle?.classList.add('show');

    // also set case header in treatment section
    if (caseHeader) caseHeader.textContent = `Caso seleccionado: ${id}`;
  }

  function cerrarDetalle() {
    modalDetalle?.classList.remove('show');
  }

  btnCerrarDetalle?.addEventListener('click', cerrarDetalle);

  btnGuardarDetalle?.addEventListener('click', () => {
    if (!currentCaseId) return;
    const datos = store.get(KEY_RECEPCION, []);
    const idx = datos.findIndex(x => x.id === currentCaseId);
    if (idx < 0) return;
    datos[idx].tipo = d_tipo?.value?.trim() ?? datos[idx].tipo;
    datos[idx].ubicacion = d_ubicacion?.value?.trim() ?? datos[idx].ubicacion;
    datos[idx].descripcion = d_descripcion?.value?.trim() ?? datos[idx].descripcion;
    datos[idx].adjuntos = d_adjuntos?.value ? d_adjuntos.value.split(',').map(s => s.trim()).filter(Boolean) : datos[idx].adjuntos || [];
    datos[idx].estado = d_estado?.value ?? datos[idx].estado;
    datos[idx].responsable = {
      nombre: d_resp_nombre?.value?.trim() ?? datos[idx].responsable?.nombre ?? '',
      dependencia: d_resp_dep?.value?.trim() ?? datos[idx].responsable?.dependencia ?? ''
    };
    store.set(KEY_RECEPCION, datos);
    cerrarDetalle();
    renderTabla();
  });

  // --- TRATAMIENTO ---
  function renderTratamiento() {
    const recep = store.get(KEY_RECEPCION, []);
    let trat = store.get(KEY_TRAT, []);
    recep.forEach(r => {
      if (!trat.find(x => x.id === r.id)) {
        trat.push({
          id: r.id,
          fecha: r.fecha,
          clasificacion: r.clasificacionInicial || '',
          prioridad: 'media',
          analisis: '',
          instituciones: [],
          radicado: '',
          estado: r.estado || 'en_revision',
          observaciones: [],
          responsable: r.responsable || { nombre: '', dependencia: '' }
        });
      }
    });
    store.set(KEY_TRAT, trat);

    const listContainer = document.querySelector('#sec-tratamiento .list') || null;
    if (listContainer) {
      listContainer.innerHTML = trat.map(t => `
        <div class="card">
          <strong>${esc(t.id)}</strong> — ${esc(t.clasificacion)} — ${esc(t.estado)}
          <div style="margin-top:8px"><button class="btn-ghost" data-gest="${esc(t.id)}" type="button">Gestionar</button></div>
        </div>
      `).join('');
      // attach handlers (use delegation safe attach)
      listContainer.querySelectorAll('button[data-gest]').forEach(b => {
        b.addEventListener('click', (ev) => {
          const id = b.getAttribute('data-gest');
          gestionarCaso(id);
        });
      });
    }
  }

  function gestionarCaso(id) {
    currentCaseId = id;
    const trat = store.get(KEY_TRAT, []);
    const item = trat.find(x => x.id === id);
    if (!item) return;

    if (t_clasificacion) t_clasificacion.value = item.clasificacion || '';
    if (t_prioridad) t_prioridad.value = item.prioridad || 'media';
    if (t_analisis) t_analisis.value = item.analisis || '';
    if (t_radicado) t_radicado.value = item.radicado || '';
    if (t_estado) t_estado.value = item.estado || 'en_revision';

    t_insts().forEach(ch => ch.checked = item.instituciones?.includes(ch.value));

    document.getElementById('sec-tratamiento')?.classList.add('visible');
    document.getElementById('sectionTitle') && (document.getElementById('sectionTitle').textContent = 'Tratamiento');
    updateSectionCounter();
  }

  btnGuardarTratamiento?.addEventListener('click', () => {
    if (!currentCaseId) return alert('Selecciona un caso primero');
    const trat = store.get(KEY_TRAT, []);
    const idx = trat.findIndex(x => x.id === currentCaseId);
    if (idx < 0) return;
    trat[idx].clasificacion = t_clasificacion?.value ?? trat[idx].clasificacion;
    trat[idx].prioridad = t_prioridad?.value ?? trat[idx].prioridad;
    trat[idx].analisis = t_analisis?.value?.trim() ?? trat[idx].analisis;
    trat[idx].instituciones = t_insts().filter(x => x.checked).map(x => x.value);
    trat[idx].radicado = t_radicado?.value?.trim() ?? trat[idx].radicado;
    trat[idx].estado = t_estado?.value ?? trat[idx].estado;
    store.set(KEY_TRAT, trat);

    // update reception status too
    const recep = store.get(KEY_RECEPCION, []);
    const rIdx = recep.findIndex(x => x.id === currentCaseId);
    if (rIdx >= 0) {
      recep[rIdx].estado = trat[idx].estado;
      store.set(KEY_RECEPCION, recep);
      renderTabla();
    }

    alert('Tratamiento guardado');
    renderTratamiento();
  });

  btnGuardarObs?.addEventListener('click', () => {
    if (!currentCaseId) return alert('Selecciona un caso primero');
    const texto = t_observaciones?.value?.trim();
    if (!texto) return alert('Escribe una observación');
    const trat = store.get(KEY_TRAT, []);
    const item = trat.find(x => x.id === currentCaseId);
    if (!item) return;
    item.observaciones = item.observaciones || [];
    item.observaciones.push({ fecha: nowISO(), texto });
    store.set(KEY_TRAT, trat);
    if (t_observaciones) t_observaciones.value = '';
    alert('Observación guardada');
    renderTratamiento();
  });

  // --- MESA INTERINSTITUCIONAL ---
  function renderChips() {
    const mesas = store.get(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });
    if (m_entidades) m_entidades.innerHTML = (mesas.entidades || []).map(e => `<span class="chip">${esc(e)}</span>`).join('');
  }

  btnAddEntidad?.addEventListener('click', () => {
    const v = m_nuevaEntidad?.value?.trim();
    if (!v) return;
    const mesas = store.get(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });
    mesas.entidades = mesas.entidades || [];
    mesas.entidades.push(v);
    store.set(KEY_MESAS, mesas);
    if (m_nuevaEntidad) m_nuevaEntidad.value = '';
    renderChips();
  });

  btnProgramarReunion?.addEventListener('click', () => {
    const tema = m_tema?.value?.trim();
    const fecha = m_fecha?.value;
    const invitados = m_invitados?.value ? m_invitados.value.split(',').map(s => s.trim()).filter(Boolean) : [];
    if (!tema || !fecha) return alert('Tema y fecha obligatorios');
    const mesas = store.get(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });
    mesas.reuniones = mesas.reuniones || [];
    mesas.reuniones.push({ id: generarID(), tema, fecha, invitados, creada: nowISO() });
    store.set(KEY_MESAS, mesas);
    if (m_tema) m_tema.value = '';
    if (m_fecha) m_fecha.value = '';
    if (m_invitados) m_invitados.value = '';
    renderReuniones();
    renderChips();
  });

  function renderReuniones() {
    const mesas = store.get(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });
    if (m_reuniones) {
      m_reuniones.innerHTML = (mesas.reuniones || []).map(r => `
        <div class="card"><strong>${esc(r.tema)}</strong> — ${new Date(r.fecha).toLocaleString()}<br>
        Invitados: ${esc((r.invitados || []).join(', '))}
        </div>`).join('');
    }
  }

  m_archivos?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const mesas = store.get(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });
    mesas.archivos = mesas.archivos || [];
    files.forEach(f => {
      // optionally we could read base64; for now keep metadata
      mesas.archivos.push({ id: generarID(), name: f.name, type: f.type, size: f.size, fecha: nowISO() });
    });
    store.set(KEY_MESAS, mesas);
    renderArchivos();
  });

  function renderArchivos() {
    const mesas = store.get(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });
    if (m_archivosLista) {
      m_archivosLista.innerHTML = (mesas.archivos || []).map(a => `<div class="card">${esc(a.name)} <small>(${a.type || 'archivo'} - ${(a.size / 1024 | 0)} KB)</small></div>`).join('');
    }
  }

  btnAddCompromiso?.addEventListener('click', () => {
    const desc = m_comp_desc?.value?.trim();
    const resp = m_comp_resp?.value?.trim();
    const fecha = m_comp_fecha?.value;
    if (!desc || !resp || !fecha) return alert('Todos los campos son obligatorios');
    const mesas = store.get(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });
    mesas.compromisos = mesas.compromisos || [];
    mesas.compromisos.push({ id: generarID(), desc, resp, fecha, estado: 'abierto', creado: nowISO() });
    store.set(KEY_MESAS, mesas);
    if (m_comp_desc) m_comp_desc.value = '';
    if (m_comp_resp) m_comp_resp.value = '';
    if (m_comp_fecha) m_comp_fecha.value = '';
    renderCompromisos();
  });

  function renderCompromisos() {
    const mesas = store.get(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });
    if (m_compromisos) {
      m_compromisos.innerHTML = (mesas.compromisos || []).map(c => `
        <div class="card">${esc(c.desc)} — <em>${esc(c.resp)}</em> — ${new Date(c.fecha).toLocaleDateString()}
          <div style="margin-top:6px"><button data-done="${c.id}" class="btn-ghost" type="button">Marcar cumplido</button></div>
        </div>`).join('');
      // attach handlers
      m_compromisos.querySelectorAll('button[data-done]').forEach(b => {
        b.addEventListener('click', () => {
          const id = b.getAttribute('data-done');
          const mesas = store.get(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });
          const idx = (mesas.compromisos || []).findIndex(x => x.id === id);
          if (idx >= 0) { mesas.compromisos[idx].estado = 'cerrado'; store.set(KEY_MESAS, mesas); renderCompromisos(); renderStats(); }
        });
      });
    }
  }

  function renderStats() {
    const mesas = store.get(KEY_MESAS, { entidades: [], reuniones: [], archivos: [], compromisos: [] });
    const abiertos = (mesas.compromisos || []).filter(x => x.estado === 'abierto').length;
    const cerrados = (mesas.compromisos || []).filter(x => x.estado === 'cerrado').length;
    if (m_resumen) m_resumen.innerHTML = `Compromisos abiertos: ${abiertos} · Cerrados: ${cerrados} · Reuniones: ${(mesas.reuniones || []).length}`;
    if (m_stats && m_stats.getContext) {
      const ctx = m_stats.getContext('2d');
      ctx.clearRect(0, 0, m_stats.width, m_stats.height);
      const total = Math.max(1, abiertos + cerrados);
      const W = m_stats.width, H = m_stats.height, barW = W / 4;
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(barW * 0.5, H - (abiertos / total) * H, barW * 0.8, (abiertos / total) * H);
      ctx.fillStyle = '#10B981';
      ctx.fillRect(barW * 2, H - (cerrados / total) * H, barW * 0.8, (cerrados / total) * H);
    }
  }
// ===================================================
// CONFIGURACIÓN DEL SISTEMA (activable desde panel)
// ===================================================
const KEY_CONFIG = "tec_config";

// valores por defecto
let config = store.get(KEY_CONFIG, {
  miniaturas: true,
  contador: true,
  geo: true,
  notif: true
});

// sincronizar switches
function cargarConfigUI(){
  document.getElementById("cfg_miniaturas").checked = config.miniaturas;
  document.getElementById("cfg_contador").checked   = config.contador;
  document.getElementById("cfg_geo").checked        = config.geo;
  document.getElementById("cfg_notif").checked      = config.notif;
}

cargarConfigUI();

// Guardar configuración
document.getElementById("btnGuardarConfig").onclick = ()=>{
  config.miniaturas = document.getElementById("cfg_miniaturas").checked;
  config.contador   = document.getElementById("cfg_contador").checked;
  config.geo        = document.getElementById("cfg_geo").checked;
  config.notif      = document.getElementById("cfg_notif").checked;

  store.set(KEY_CONFIG, config);

  notif("Configuración", "Los cambios han sido guardados");
};

  // --- EXPORT y CLEAR ---
  btnExport?.addEventListener('click', () => {
    const data = { recepcion: store.get(KEY_RECEPCION, []), tratamientos: store.get(KEY_TRAT, []), mesas: store.get(KEY_MESAS, {}) };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `tec_admin_export_${Date.now()}.json`; a.click(); URL.revokeObjectURL(url);
  });

  btnClear?.addEventListener('click', () => {
    if (confirm('¿Borrar todos los datos del panel (demo)?')) {
      store.clearAll();
      initialRender();
    }
  });

  // --- Load functions for reception/tratamiento/mesas/reportes ---
  function loadRecepcion() { syncPublicReports(); renderTabla(); }
  function loadTratamiento() { renderTratamiento(); }
  function loadMesas() { renderChips(); renderReuniones(); renderArchivos(); renderCompromisos(); renderStats(); }
  function loadReportes() { /* reserved */ }

  function initialRender() {
    loadRecepcion();
    loadTratamiento();
    loadMesas();
    loadReportes();
    // check for new reports and notify if admin open and new items
    const recep = store.get(KEY_RECEPCION, []);
    const prev = parseInt(localStorage.getItem(KEY_LAST_COUNT) || '0', 10);
    if (recep.length > prev) {
      // show a subtle notice in console and ask for permission to notify
      console.info(`Nueva(s) ${recep.length - prev} reporte(s) desde última visita.`);
      // request permission but do not spam; only if user wants
      requestNotificationPermission();
      localStorage.setItem(KEY_LAST_COUNT, String(recep.length));
    }
    updateSectionCounter();
  }

  // --- Expose helper so public page can push directly (if desired) ---
  window.TEC_ADMIN = window.TEC_ADMIN || {};
  window.TEC_ADMIN.agregarReportePublico = agregarReportePublico;
  window.TEC_ADMIN.renderTabla = renderTabla;

  // Initial silent render (in case admin is already logged)
  initialRender();

})();
/* ===================================================
    SISTEMA DE USUARIOS – LocalStorage
   =================================================== */

const KEY_USERS = "tec_usuarios";

/* ---------- Cargar usuarios existentes ---------- */
function cargarUsuarios(){
  const lista = JSON.parse(localStorage.getItem(KEY_USERS)) || [];
  const tbody = document.getElementById("listaUsuarios");
  if(!tbody) return;

  tbody.innerHTML = "";

  lista.forEach((u, i)=>{
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${u.nombre}</td>
      <td>${u.usuario}</td>
      <td>${u.rol}</td>
      <td>
        <button class="btn-eliminar-user" data-id="${i}">Eliminar</button>
      </td>
    `;

    tbody.appendChild(tr);
  });

  // Botones eliminar
  document.querySelectorAll(".btn-eliminar-user").forEach(btn=>{
    btn.onclick = eliminarUsuario;
  });
}

/* ---------- Registrar un nuevo usuario ---------- */
document.getElementById("formNuevoUsuario")?.addEventListener("submit", e=>{
  e.preventDefault();

  const nombre = document.getElementById("nuevoNombre").value.trim();
  const usuario = document.getElementById("nuevoUsuario").value.trim();
  const pass = document.getElementById("nuevoPass").value.trim();
  const rol = document.getElementById("nuevoRol").value;

  if(!nombre || !usuario || !pass){
    alert("Todos los campos son obligatorios");
    return;
  }

  const lista = JSON.parse(localStorage.getItem(KEY_USERS)) || [];

  // Validar usuario repetido
  if(lista.some(u => u.usuario.toLowerCase() === usuario.toLowerCase())){
    alert("⚠️ Ya existe un usuario con ese nombre de acceso.");
    return;
  }

  lista.push({
    id: Math.random().toString(36).slice(2),
    nombre,
    usuario,
    pass,
    rol
  });

  localStorage.setItem(KEY_USERS, JSON.stringify(lista));

  alert("✅ Usuario registrado correctamente.");

  e.target.reset();
  cargarUsuarios();
});

/* ---------- Eliminar usuario ---------- */
function eliminarUsuario(){
  const id = this.dataset.id;

  if(!confirm("¿Eliminar usuario?")) return;

  const lista = JSON.parse(localStorage.getItem(KEY_USERS)) || [];
  lista.splice(id, 1);
  localStorage.setItem(KEY_USERS, JSON.stringify(lista));

  cargarUsuarios();
}

/* ---------- Inicializar ---------- */
document.addEventListener("DOMContentLoaded", cargarUsuarios);
