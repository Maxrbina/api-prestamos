const express = require('express');
const pool = require('./db');
const app = express();

// Para que Express entienda JSON
app.use(express.json());

// Para permitir peticiones desde Angular
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// Hola mundo
app.get('/hola-mundo', (req, res) => {
  res.send('Hello World! - API Prestamos')
})

/*
CREATE TABLE prestamos (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL,
  libro_id INT NOT NULL,
  fecha_prestamo DATE DEFAULT CURRENT_DATE,
  fecha_devolucion DATE
);
*/

// --- RUTAS ---

// 1. OBTENER TODOS LOS PRESTAMOS CON DETALLE
app.get('/prestamos', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM prestamos');

    // Consulta a api-usuarios y api-libros por cada prestamo
    const prestamosConDetalle = await Promise.all(
      resultado.rows.map(async (prestamo) => {
        try {
          const usuario = await fetch(`http://localhost:3001/usuarios/${prestamo.usuario_id}`).then(r => r.json());
          const libro   = await fetch(`http://localhost:3003/libros/${prestamo.libro_id}`).then(r => r.json());
          return {
            ...prestamo,
            nombre_usuario: usuario.nombre,
            titulo_libro: libro.titulo
          };
        } catch {
          return prestamo;
        }
      })
    );

    res.json(prestamosConDetalle);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. OBTENER UN PRESTAMO POR ID
app.get('/prestamos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const resultado = await pool.query('SELECT * FROM prestamos WHERE id = $1', [id]);
    if (resultado.rows.length === 0)
      return res.status(404).json({ error: 'Prestamo no encontrado' });
    res.json(resultado.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. CREAR UN PRESTAMO
app.post('/prestamos', async (req, res) => {
  try {
    const { usuario_id, libro_id, fecha_devolucion } = req.body;
    const nuevoPrestamo = await pool.query(
      'INSERT INTO prestamos (usuario_id, libro_id, fecha_devolucion) VALUES ($1, $2, $3) RETURNING *',
      [usuario_id, libro_id, fecha_devolucion]
    );
    res.status(201).json(nuevoPrestamo.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. ELIMINAR UN PRESTAMO
app.delete('/prestamos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM prestamos WHERE id = $1', [id]);
    res.json({ mensaje: 'Prestamo eliminado correctamente' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. ACTUALIZAR UN PRESTAMO DE MANERA TOTAL
app.put('/prestamos/:id', async (req, res) => {
  const { id } = req.params;
  const { usuario_id, libro_id, fecha_devolucion } = req.body;
  try {
    const query = 'UPDATE prestamos SET usuario_id = $1, libro_id = $2, fecha_devolucion = $3 WHERE id = $4 RETURNING *';
    const resultado = await pool.query(query, [usuario_id, libro_id, fecha_devolucion, id]);
    if (resultado.rows.length === 0) {
      return res.status(404).json({ error: 'Prestamo no encontrado' });
    }
    res.json({ mensaje: 'Actualizado con éxito', prestamo: resultado.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. ACTUALIZAR UN PRESTAMO DE MANERA PARCIAL
app.patch('/prestamos/:id', async (req, res) => {
  const { id } = req.params;
  const campos = req.body;
  if (Object.keys(campos).length === 0) {
    return res.status(400).json({ error: 'No se enviaron campos para actualizar' });
  }
  try {
    const llaves = Object.keys(campos);
    const valores = Object.values(campos);
    const setQuery = llaves
      .map((llave, index) => `${llave} = $${index + 1}`)
      .join(', ');
    const query = `UPDATE prestamos SET ${setQuery} WHERE id = $${llaves.length + 1} RETURNING *`;
    const resultado = await pool.query(query, [...valores, id]);
    if (resultado.rows.length === 0) {
      return res.status(404).json({ error: 'Prestamo no encontrado' });
    }
    res.json({
      mensaje: 'Campo(s) actualizado(s) con éxito',
      prestamo: resultado.rows[0]
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3004;
app.listen(PORT, () => {
  console.log(`API Prestamos corriendo en http://localhost:${PORT}`);
});
