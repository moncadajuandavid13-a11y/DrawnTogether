const mysql = require('mysql2');

// Configuración para XAMPP (por defecto sin contraseña)
const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',              // Usuario por defecto de XAMPP
  password: '',              // XAMPP viene sin contraseña por defecto
  database: 'drawntogether',
  port: 3306,                // Puerto por defecto de MySQL en XAMPP
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4'
});

// Probar la conexión
pool.getConnection((err, connection) => {
  if (err) {
    console.error('❌ Error conectando a MySQL:', err.message);
    console.error('   Verifica que MySQL esté corriendo en XAMPP');
    return;
  }
  console.log('✅ Conectado a MySQL (XAMPP)');
  connection.release();
});

// Usar promesas para async/await
const promisePool = pool.promise();

module.exports = promisePool;