const { pool } = require('../config/db');

/**
 * GET /api/users — List all users except the current one
 */
async function listUsers(req, res) {
  try {
    const result = await pool.query(
      'SELECT id, username, email FROM users WHERE id != $1 ORDER BY username ASC',
      [req.session.userId]
    );
    res.json({ users: result.rows });
  } catch (err) {
    console.error('List users error:', err);
    res.status(500).json({ error: 'Database error.' });
  }
}

module.exports = { listUsers };
