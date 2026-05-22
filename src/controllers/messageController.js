const { pool } = require('../config/db');

/**
 * POST /api/messages — Send a message
 */
async function sendMessage(req, res) {
  const { toUserId, content } = req.body;
  const fromUserId = req.session.userId;

  if (!toUserId || !content || !content.trim()) {
    return res.status(400).json({ error: 'Recipient and message content are required.' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO messages (from_user_id, to_user_id, content) VALUES ($1, $2, $3) RETURNING id',
      [fromUserId, toUserId, content.trim()]
    );

    res.json({ success: true, messageId: result.rows[0].id });
  } catch (err) {
    console.error('Send message error:', err);
    res.status(500).json({ error: 'Could not send message.' });
  }
}

/**
 * GET /api/messages — Get all messages for the current user
 */
async function listMessages(req, res) {
  const userId = req.session.userId;

  try {
    const result = await pool.query(`
      SELECT messages.*,
             sender.username AS "fromName",
             receiver.username AS "toName"
      FROM messages
      JOIN users sender ON messages.from_user_id = sender.id
      JOIN users receiver ON messages.to_user_id = receiver.id
      WHERE messages.from_user_id = $1 OR messages.to_user_id = $1
      ORDER BY messages.created_at DESC
    `, [userId]);

    res.json({ messages: result.rows });
  } catch (err) {
    console.error('List messages error:', err);
    res.status(500).json({ error: 'Database error.' });
  }
}

module.exports = { sendMessage, listMessages };
