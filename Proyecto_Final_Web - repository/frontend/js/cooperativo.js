console.log("cooperativo.js cargado correctamente");

const socket = io();

// Obtener datos de sesión
let userId = sessionStorage.getItem('userId');
let username = sessionStorage.getItem('username');

// Obtener código de sala
let codigoSala = localStorage.getItem('codigoSala');
let nombreSala = localStorage.getItem('nombreSala');

// Si no hay código, pedirlo
if (!codigoSala) {
  codigoSala = prompt("Ingresa el código de la sala:");
  if (!codigoSala) {
    alert('Debes ingresar un código de sala');
    window.location.href = 'menu.html';
  }
  localStorage.setItem("codigoSala", codigoSala);
}

// Si no hay usuario, crear uno anónimo
if (!username) {
  username = 'Anónimo_' + Math.floor(Math.random() * 1000);
}

// Mostrar info de sala
if (document.getElementById("tituloSala")) {
  document.getElementById("tituloSala").textContent = `Sala: ${codigoSala}`;
}

// Unirse a la sala
socket.emit("unirseSala", { 
  sala: codigoSala, 
  userId: userId 
});

console.log('✅ Unido a la sala:', codigoSala);

// Canvas
const canvas = document.getElementById("tablero");
const ctx = canvas.getContext("2d");

let dibujando = false;
let color = document.getElementById("colorPicker").value;
let grosor = document.getElementById("grosor").value;

// Posición real del mouse
function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (canvas.width / rect.width),
    y: (e.clientY - rect.top) * (canvas.height / rect.height)
  };
}

// DIBUJO LOCAL
canvas.addEventListener("mousedown", (e) => {
  dibujando = true;
  const pos = getPos(e);
  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y);

  socket.emit("inicioDibujo", { x: pos.x, y: pos.y, sala: codigoSala });
});

canvas.addEventListener("mousemove", (e) => {
  if (!dibujando) return;

  const pos = getPos(e);
  ctx.strokeStyle = color;
  ctx.lineWidth = grosor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineTo(pos.x, pos.y);
  ctx.stroke();

  socket.emit("dibujo", { x: pos.x, y: pos.y, color, grosor, sala: codigoSala });
});

canvas.addEventListener("mouseup", () => dibujando = false);
canvas.addEventListener("mouseleave", () => dibujando = false);

// DIBUJO RECIBIDO
socket.on("inicioDibujo", (data) => {
  ctx.beginPath();
  ctx.moveTo(data.x, data.y);
});

socket.on("dibujo", (data) => {
  ctx.strokeStyle = data.color;
  ctx.lineWidth = data.grosor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineTo(data.x, data.y);
  ctx.stroke();
});

// LIMPIAR
function limpiar() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  socket.emit("limpiar", codigoSala);
}

socket.on("limpiar", () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
});

// COLOR Y GROSOR
document.getElementById("colorPicker").addEventListener("input", e => color = e.target.value);
document.getElementById("grosor").addEventListener("input", e => grosor = e.target.value);

// CHAT
const formChat = document.getElementById("formChat");
const inputMensaje = document.getElementById("inputMensaje") || document.getElementById("mensaje");
const contenedorMensajes = document.getElementById("mensajes");

formChat.addEventListener("submit", (e) => {
  e.preventDefault();
  const txt = inputMensaje.value.trim();
  if (txt === "") return;

  socket.emit("mensaje", { 
    mensaje: txt, 
    sala: codigoSala,
    userId: userId,
    username: username
  });
  
  inputMensaje.value = "";
});

socket.on("mensaje", (data) => {
  const p = document.createElement("div");
  p.className = "mensaje";
  p.innerHTML = `
    <span class="username">${data.username}</span>
    <span class="texto">${data.mensaje}</span>
  `;
  contenedorMensajes.appendChild(p);
  contenedorMensajes.scrollTop = contenedorMensajes.scrollHeight;
});

// Historial de mensajes
socket.on("historial", (mensajes) => {
  mensajes.forEach(msg => {
    const p = document.createElement("div");
    p.className = "mensaje";
    p.innerHTML = `
      <span class="username">${msg.username}</span>
      <span class="texto">${msg.mensaje}</span>
    `;
    contenedorMensajes.appendChild(p);
  });
  contenedorMensajes.scrollTop = contenedorMensajes.scrollHeight;
});