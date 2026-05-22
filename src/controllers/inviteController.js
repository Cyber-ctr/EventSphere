const { pool } = require('../config/db');

/**
 * GET /api/invites — List invitations for the current user
 */
async function listInvites(req, res) {
  const userId = req.session.userId;

  try {
    const result = await pool.query(`
      SELECT invites.*,
             events.title AS "eventTitle",
             events.date AS "eventDate",
             events.host_name AS "hostName"
      FROM invites
      JOIN events ON invites.event_id = events.id
      WHERE invites.user_id = $1
      ORDER BY events.date ASC
    `, [userId]);

    res.json({ invites: result.rows });
  } catch (err) {
    console.error('List invites error:', err);
    res.status(500).json({ error: 'Database error.' });
  }
}

module.exports = { listInvites };
