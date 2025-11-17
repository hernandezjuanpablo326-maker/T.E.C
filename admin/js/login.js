/* ============================================================
    LOGIN DEL PANEL TEC
    Valida contra los usuarios guardados en localStorage
===============================================================*/

const KEY_USERS = "tec_usuarios";
const KEY_SESSION = "tec_session";  // indica que existe una sesión válida

document.getElementById("btnLogin").addEventListener("click", ()=>{
  
  const usuario = document.getElementById("login_user").value.trim();
  const pass    = document.getElementById("login_pass").value.trim();
  const msg     = document.getElementById("msgError");

  if(!usuario || !pass){
    msg.innerHTML = "Completa usuario y contraseña.";
    return;
  }

  const usuarios = JSON.parse(localStorage.getItem(KEY_USERS)) || [];

  const u = usuarios.find(x => x.usuario === usuario && x.pass === pass);

  if(!u){
    msg.innerHTML = "Usuario o contraseña incorrectos.";
    return;
  }

  // Crear sesión activa
  localStorage.setItem(KEY_SESSION, JSON.stringify({
    usuario: u.usuario,
    rol: u.rol,
    time: Date.now()
  }));

  // Redirigir al panel
  window.location.href = "index.html";
});
