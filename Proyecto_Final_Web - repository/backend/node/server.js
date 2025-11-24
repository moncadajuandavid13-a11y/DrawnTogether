const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const db = require("./config/db");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Middleware
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

/* =====================================================
   🔐 SESIONES
===================================================== */
app.use(
  session({
    secret: "drawntogether_secret_key_2025",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000,
      httpOnly: true,
    },
  })
);

/* =====================================================
   🌐 FRONTEND (SERVIDO CORRECTAMENTE)
===================================================== */

// 📌 Aquí estaba el error: era "../../frontend" pero la carpeta está 1 nivel arriba → "../frontend"
app.use(express.static(path.join(__dirname, "../frontend")));

// Inicio del sitio
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/html/index.html"));
});

/* =====================================================
   🔐 AUTENTICACIÓN
===================================================== */

// REGISTRO
app.post("/api/registro", async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password)
    return res.status(400).json({ error: "Todos los campos son requeridos" });

  try {
    const [existe] = await db.query(
      "SELECT * FROM usuarios WHERE username = ? OR email = ?",
      [username, email]
    );

    if (existe.length > 0)
      return res.status(400).json({ error: "Usuario o email ya registrado" });

    const hashed = await bcrypt.hash(password, 10);

    await db.query(
      "INSERT INTO usuarios (username, email, password) VALUES (?, ?, ?)",
      [username, email, hashed]
    );

    res.json({ success: true });
  } catch (err) {
    console.error("Error en registro:", err);
    res.status(500).json({ error: "Error del servidor" });
  }
});

// LOGIN
app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;

  try {
    const [users] = await db.query(
      "SELECT * FROM usuarios WHERE username = ?",
      [username]
    );

    if (users.length === 0)
      return res.status(401).json({ error: "Usuario no encontrado" });

    const user = users[0];
    const coincide = await bcrypt.compare(password, user.password);

    if (!coincide)
      return res.status(401).json({ error: "Contraseña incorrecta" });

    req.session.userId = user.id;
    req.session.username = user.username;

    res.json({
      success: true,
      username: user.username,
      userId: user.id,
    });
  } catch (err) {
    console.error("Error en login:", err);
    res.status(500).json({ error: "Error del servidor" });
  }
});

// LOGOUT
app.post("/api/logout", (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

/* =====================================================
   🏠 SALAS
===================================================== */

app.post("/api/crear-sala", async (req, res) => {
  if (!req.session.userId)
    return res.status(401).json({ error: "Debes iniciar sesión" });

  const { nombre } = req.body;
  const codigo = Math.random().toString(36).substring(2, 8).toUpperCase();

  try {
    await db.query(
      "INSERT INTO salas (codigo, nombre, creador_id) VALUES (?, ?, ?)",
      [codigo, nombre, req.session.userId]
    );

    res.json({ success: true, codigo });
  } catch (err) {
    console.error("Error al crear sala:", err);
    res.status(500).json({ error: "Error al crear sala" });
  }
});

/* =====================================================
   🎨 DIBUJOS
===================================================== */

// GUARDAR DIBUJO
app.post("/api/guardar-dibujo", async (req, res) => {
  const { nombre, imagen, sala_codigo } = req.body;

  if (!req.session.username)
    return res.status(401).json({ error: "No has iniciado sesión" });

  if (!imagen)
    return res.status(400).json({ error: "Imagen faltante" });

  try {
    const base64 = imagen.replace(/^data:image\/\w+;base64,/, "");

    await db.query(
      "INSERT INTO dibujos (usuario, nombre, imagen_base64, sala_codigo) VALUES (?, ?, ?, ?)",
      [req.session.username, nombre || "Sin título", base64, sala_codigo || null]
    );

    res.json({ success: true });
  } catch (err) {
    console.error("Error al guardar dibujo:", err);
    res.status(500).json({ error: "Error al guardar dibujo" });
  }
});

// OBTENER MIS DIBUJOS
app.get("/api/mis-dibujos", async (req, res) => {
  if (!req.session.username)
    return res.status(401).json({ error: "No has iniciado sesión" });

  try {
    const [rows] = await db.query(
      `SELECT id, nombre, imagen_base64,
              DATE_FORMAT(fecha_guardado, '%Y-%m-%d %H:%i:%s') AS fecha_guardado
       FROM dibujos
       WHERE usuario = ?
       ORDER BY fecha_guardado DESC`,
      [req.session.username]
    );

    res.json(rows);
  } catch (err) {
    console.error("Error al obtener dibujos:", err);
    res.status(500).json({ error: "Error del servidor" });
  }
});

// OBTENER IMAGEN PNG
app.get("/api/dibujo-img/:id", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT imagen_base64 FROM dibujos WHERE id = ?",
      [req.params.id]
    );

    if (rows.length === 0) return res.status(404).send("No encontrado");

    const buffer = Buffer.from(rows[0].imagen_base64, "base64");

    res.writeHead(200, {
      "Content-Type": "image/png",
      "Content-Length": buffer.length,
    });

    res.end(buffer);
  } catch (err) {
    console.error("Error al mostrar imagen:", err);
    res.status(500).send("Error del servidor");
  }
});

// ELIMINAR DIBUJO
app.delete("/api/eliminar-dibujo/:id", async (req, res) => {
  if (!req.session.username)
    return res.status(401).json({ error: "Debes iniciar sesión" });

  try {
    const [result] = await db.query(
      "DELETE FROM dibujos WHERE id = ? AND usuario = ?",
      [req.params.id, req.session.username]
    );

    if (result.affectedRows === 0)
      return res.status(404).json({ error: "Dibujo no encontrado" });

    res.json({ success: true });
  } catch (err) {
    console.error("Error eliminando dibujo:", err);
    res.status(500).json({ error: "Error al eliminar dibujo" });
  }
});

/* =====================================================
   🔌 SOCKET.IO
===================================================== */

io.on("connection", (socket) => {
  console.log("Usuario conectado:", socket.id);

  socket.on("unirseSala", ({ sala }) => {
    socket.join(sala);
  });

  socket.on("inicioDibujo", (data) => {
    socket.to(data.sala).emit("inicioDibujo", data);
  });

  socket.on("dibujo", (data) => {
    socket.to(data.sala).emit("dibujo", data);
  });

  socket.on("limpiar", (sala) => {
    socket.to(sala).emit("limpiar");
  });

  socket.on("mensaje", ({ sala, username, mensaje }) => {
    io.to(sala).emit("mensaje", {
      username: username || "Invitado",
      mensaje,
    });
  });

  socket.on("disconnect", () =>
    console.log("Usuario desconectado:", socket.id)
  );
});

/* =====================================================
   🚀 SERVIDOR
===================================================== */

server.listen(3000, () => {
  console.log("🚀 Servidor corriendo en http://localhost:3000");
});
