require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());          // read JSON from the request body
app.use(express.static('public')); // serve public/index.html

// connection to MySQL (the details come from .env)
const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: true, // MySQL 8 is on the same server, so this is safe
});

// check that the database answers
app.get('/api/health', async (req, res) => {
  await db.query('SELECT 1');
  res.json({ status: 'ok', database: 'connected' });
});

// READ: all tasks
app.get('/api/tasks', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM tasks ORDER BY id');
  res.json(rows);
});

// READ: one task
app.get('/api/tasks/:id', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Task not found' });
  res.json(rows[0]);
});

// CREATE: a new task
app.post('/api/tasks', async (req, res) => {
  const { title } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required' });
  const [result] = await db.query('INSERT INTO tasks (title) VALUES (?)', [title]);
  res.status(201).json({ id: result.insertId, title, done: 0 });
});

// UPDATE: change a task
app.put('/api/tasks/:id', async (req, res) => {
  const { title, done } = req.body;
  const [result] = await db.query(
    'UPDATE tasks SET title = ?, done = ? WHERE id = ?',
    [title, done ? 1 : 0, req.params.id]
  );
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Task not found' });
  res.json({ id: Number(req.params.id), title, done: done ? 1 : 0 });
});

// DELETE: remove a task
app.delete('/api/tasks/:id', async (req, res) => {
  const [result] = await db.query('DELETE FROM tasks WHERE id = ?', [req.params.id]);
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Task not found' });
  res.json({ message: 'Task deleted' });
});

// if something breaks (for example a wrong DB password), answer with a readable error
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: err.message });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
