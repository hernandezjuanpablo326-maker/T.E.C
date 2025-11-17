/* ================= Header shrink ================= */
(function(){
  const header = document.querySelector('.header');
  if(!header) return;
  window.addEventListener('scroll', () => {
    const y = window.scrollY || window.pageYOffset;
    if (y > 80) header.classList.add('shrink'); else header.classList.remove('shrink');
  }, { passive: true });
})();

/* ================= Modal video ================= */
(function(){
  const modal = document.getElementById('modalVideo');
  const video = document.getElementById('videoModal');
  const closeBtn = modal.querySelector('.cerrar');

  window.abrirVideo = function(num){
    video.src = `assets/videos/${num}.mp4`;
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
    video.play().catch(()=>{});
  };

  window.cerrarVideo = function(){
    video.pause();
    video.currentTime = 0;
    modal.classList.remove('show');
    document.body.style.overflow = '';
    setTimeout(() => { video.src = ""; }, 250);
  };

  closeBtn.addEventListener('click', cerrarVideo);
  modal.addEventListener('click', (e) => { if(e.target === modal) cerrarVideo(); });
})();

/* ================= Cards: open modal ================= */
document.querySelectorAll('.accion-card').forEach(card => {
  card.addEventListener('click', () => {
    const v = card.dataset.video;
    if(v) abrirVideo(v);
  });
});

/* ================= Geolocalización ================= */
document.getElementById("btnUbicar")?.addEventListener("click", obtenerUbicacion);

function obtenerUbicacion(){
  /* ============ GEOLOCALIZACIÓN AUTOMÁTICA =============== */
let geoAuto = null;

navigator.geolocation?.getCurrentPosition(
  pos => {
    geoAuto = {
      lat: pos.coords.latitude,
      lon: pos.coords.longitude
    };
    console.log("Ubicación automática:", geoAuto);
  },
  err => console.warn("No se obtuvo ubicación automática", err)
);

  const campo = document.getElementById('ubicacion');
  campo.value = "Obteniendo ubicación...";

  if(!navigator.geolocation){
    campo.value = "Geolocalización no soportada";
    return;
  }

  navigator.geolocation.getCurrentPosition(async (pos)=>{
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;

    campo.value = `Lat: ${lat}, Lon: ${lon}`;

    try{
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
      const data = await res.json();
      if(data?.display_name) campo.value = data.display_name;
    }catch{}
  }, ()=>{
    campo.value = "No se pudo obtener";
  });
}
/* ================= MULTI-IMAGEN BASE64 ================= */
let imagenesBase64 = [];

document.getElementById("foto")?.addEventListener("change", async function(){
  imagenesBase64 = [];
  const files = this.files;

  for (let file of files) {
      const base64 = await convertToBase64(file);
      imagenesBase64.push(base64);
  }

  console.log("Miniaturas generadas:", imagenesBase64);
});

// Función auxiliar
function convertToBase64(file){
  return new Promise((resolve, reject)=>{
    const reader = new FileReader();
    reader.onload = e=> resolve(e.target.result);
    reader.onerror = err=> reject(err);
    reader.readAsDataURL(file);
  });
}

/* ================= Foto preview ================= */
document.getElementById("foto")?.addEventListener("change", ()=>{
  const input = document.getElementById("foto");
  const preview = document.getElementById("previewFoto");
  preview.innerHTML = "";

  const file = input.files[0];
  if(!file) return;

  const reader = new FileReader();
  reader.onload = e=>{
    preview.innerHTML = `<img src="${e.target.result}" alt="Foto" style="max-width:100%;border-radius:10px;">`;
  };
  reader.readAsDataURL(file);
});
/* ================= CONTADOR ================= */
function contadorReportes(){
  const arr = JSON.parse(localStorage.getItem("tec_reportes")) || [];
  return arr.length + 1;
}

/* ===================================================
     🔥 SISTEMA COMPLETO DE ENVÍO PARA PANEL ADMIN
   =================================================== */

document.getElementById("formReporte")?.addEventListener("submit", function(e){
    e.preventDefault();

    const tipo = document.getElementById("tipo").value.trim();
    const descripcion = document.getElementById("descripcion").value.trim();
    const ubicacionManual = document.getElementById("ubicacion").value.trim();

    if(descripcion.length < 5){
      alert("Describe el hecho con al menos 5 caracteres.");
      return;
    }

    // Datos completos para el panel
    const reporte = {
        id: contadorReportes(),
        fecha: new Date().toISOString(),
        tipo,
        descripcion,
        ubicacion: ubicacionManual || geoAuto || null,
        adjuntos: imagenesBase64,  // <--- MINIATURAS
        clasificacionInicial: "ocupacion_indebida",
        responsable: { nombre:"", dependencia:"" },
        estado: "en_revision",
        historial: [],
        origen: "web"
    };

    // Guardar
    const KEY = "tec_reportes";
    const arr = JSON.parse(localStorage.getItem(KEY)) || [];
    arr.push(reporte);
    localStorage.setItem(KEY, JSON.stringify(arr));

    alert("✅ Reporte enviado. ID: " + reporte.id);

    // limpiar
    this.reset();
    imagenesBase64 = [];
    document.getElementById("previewFoto").innerHTML = "";
});
