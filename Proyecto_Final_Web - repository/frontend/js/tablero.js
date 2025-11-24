// Obtener elementos
const canvas = document.getElementById("tablero");
const ctx = canvas.getContext("2d");

const colorPicker = document.getElementById("colorPicker");
const grosorSlider = document.getElementById("grosor");

let dibujando = false;
let modo = "lapiz";
let color = colorPicker.value;
let grosor = grosorSlider.value;

// Convertir posición real del cursor a coordenadas internas del canvas
function getPosicion(event) {
  const rect = canvas.getBoundingClientRect();

  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height)
  };
}

// Cambiar entre lápiz y borrador
function cambiarModo(nuevoModo) {
  modo = nuevoModo;
}

// Iniciar dibujo
canvas.addEventListener("mousedown", (event) => {
  dibujando = true;
  const pos = getPosicion(event);

  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y);
});

// Dibujar
canvas.addEventListener("mousemove", (event) => {
  if (!dibujando) return;

  const pos = getPosicion(event);

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (modo === "borrador") {
    ctx.strokeStyle = "#ffffff"; // mismo fondo del canvas
    ctx.lineWidth = grosor * 2; // borrador más grande
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = grosor;
  }

  ctx.lineTo(pos.x, pos.y);
  ctx.stroke();
});

// Terminar dibujo
canvas.addEventListener("mouseup", () => (dibujando = false));
canvas.addEventListener("mouseleave", () => (dibujando = false));

// Limpiar tablero
function limpiar() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.beginPath(); // Reiniciar trazo
}

// Cambiar color
colorPicker.addEventListener("input", (e) => {
  color = e.target.value;
});

// Cambiar grosor
grosorSlider.addEventListener("input", (e) => {
  grosor = e.target.value;
});

// ===============================
// GUARDAR IMAGEN EN LA BD
// ===============================
async function guardarImagen() {
  const usuario = localStorage.getItem("usuario");

  if (!usuario) {
    alert("Debes iniciar sesión para guardar tus dibujos.");
    return;
  }

  // Convertir canvas a base64
  const imagenBase64 = canvas.toDataURL("image/png");

  try {
    const resp = await fetch("/api/guardar-dibujo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usuario: usuario,
        nombre: "Dibujo " + new Date().toLocaleString(),
        imagen: imagenBase64,
        sala_codigo: null
      })
    });

    const data = await resp.json();

    if (data.success) {
      alert("Dibujo guardado en tu cuenta ✔");
    } else {
      alert("Error al guardar: " + data.error);
    }
  } catch (err) {
    console.error("Error al guardar dibujo:", err);
    alert("Hubo un error al conectar con el servidor.");
  }
}
