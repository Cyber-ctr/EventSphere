const { pool } = require('../config/db');

/**
 * POST /api/events — Create a new event
 */
async function createEvent(req, res) {
  const { title, description, date } = req.body;
  const userId = req.session.userId;

  if (!title || !date) {
    return res.status(400).json({ error: 'Title and date are required.' });
  }

  try {
    const userResult = await pool.query('SELECT username FROM users WHERE id = $1', [userId]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const hostName = userResult.rows[0].username;
    const result = await pool.query(
      'INSERT INTO events (title, description, date, user_id, host_id, host_name) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [title.trim(), description || '', date, userId, userId, hostName]
    );

    res.json({ success: true, eventId: result.rows[0].id });
  } catch (err) {
    console.error('Create event error:', err);
    res.status(500).json({ error: 'Could not create event.' });
  }
}

/**
 * GET /api/events — List all events with RSVP status for current user
 */
async function listEvents(req, res) {
  const userId = req.session.userId;

  try {
    const result = await pool.query(`
      SELECT events.*, users.username AS "hostName",
             COALESCE(rsvps.status, 'Not invited') AS "rsvpStatus"
      FROM events
      JOIN users ON events.host_id = users.id
      LEFT JOIN rsvps ON events.id = rsvps.event_id AND rsvps.user_id = $1
      ORDER BY events.date ASC
    `, [userId]);

    // Map snake_case columns to camelCase for frontend compatibility
    const events = result.rows.map(row => ({
      id: row.id,
      title: row.title,
      description: row.description,
      date: row.date,
      userId: row.user_id,
      hostId: row.host_id,
      hostName: row.hostName,
      rsvpStatus: row.rsvpStatus,
      created_at: row.created_at,
    }));

    res.json({ events });
  } catch (err) {
    console.error('List events error:', err);
    res.status(500).json({ error: 'Database error.' });
  }
}

/**
 * POST /api/events/:eventId/rsvp — RSVP to an event
 */
async function rsvpEvent(req, res) {
  const { eventId } = req.params;
  const { status } = req.body;
  const userId = req.session.userId;

  if (!status || !['Accepted', 'Declined'].includes(status)) {
    return res.status(400).json({ error: 'Status must be "Accepted" or "Declined".' });
  }

  try {
    await pool.query(`
      INSERT INTO rsvps (event_id, user_id, status)
      VALUES ($1, $2, $3)
      ON CONFLICT (event_id, user_id)
      DO UPDATE SET status = $3
    `, [eventId, userId, status]);

    res.json({ success: true });
  } catch (err) {
    console.error('RSVP error:', err);
    res.status(500).json({ error: 'Could not update RSVP.' });
  }
}

/**
 * POST /api/events/:eventId/invite — Invite users by email
 */
async function inviteToEvent(req, res) {
  const { eventId } = req.params;
  const { emails } = req.body;

  if (!Array.isArray(emails) || emails.length === 0) {
    return res.status(400).json({ error: 'Provide an array of emails.' });
  }

  const invited = [];
  const errors = [];

  for (const rawEmail of emails) {
    const email = rawEmail.trim().toLowerCase();
    if (!email) continue;

    try {
      // Find user
      const userResult = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
      if (userResult.rows.length === 0) {
        errors.push(email);
        continue;
      }

      const userId = userResult.rows[0].id;

      // Check if already invited
      const existingInvite = await pool.query(
        'SELECT id FROM invites WHERE event_id = $1 AND user_id = $2',
        [eventId, userId]
      );

      if (existingInvite.rows.length > 0) {
        errors.push(`${email} (already invited)`);
        continue;
      }

      await pool.query(
        'INSERT INTO invites (event_id, user_id) VALUES ($1, $2)',
        [eventId, userId]
      );

      invited.push({ email, userId });
    } catch (err) {
      console.error(`Invite error for ${email}:`, err);
      errors.push(email);
    }
  }

  res.json({ invited, errors });
}

module.exports = { createEvent, listEvents, rsvpEvent, inviteToEvent };
