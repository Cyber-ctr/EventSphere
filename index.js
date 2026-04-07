const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bodyParser = require('body-parser');
const session = require('express-session');

const app = express();
const db = new sqlite3.Database('./db.sqlite');

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(session({
  secret: 'eventsphere-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Set to true in production with HTTPS
}));
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));

// Serve frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// --- Database Initialization ---
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT,
    email TEXT UNIQUE,
    password TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    description TEXT,
    date TEXT,
    userId INTEGER,
    hostId INTEGER,
    hostName TEXT,
    FOREIGN KEY (userId) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS invites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eventId INTEGER,
    userId INTEGER,
    status TEXT DEFAULT 'Pending',
    FOREIGN KEY (eventId) REFERENCES events(id),
    FOREIGN KEY (userId) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS rsvps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eventId INTEGER,
    userId INTEGER,
    status TEXT,
    FOREIGN KEY (eventId) REFERENCES events(id),
    FOREIGN KEY (userId) REFERENCES users(id),
    UNIQUE(eventId, userId)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fromUserId INTEGER,
    toUserId INTEGER,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fromUserId) REFERENCES users(id),
    FOREIGN KEY (toUserId) REFERENCES users(id)
  )`);

  // Insert demo data
  db.get(`SELECT COUNT(*) as count FROM users`, [], (err, row) => {
    if (row.count === 0) {
      db.run(`INSERT INTO users (username, email, password) VALUES (?, ?, ?)`, ['admin', 'admin@example.com', 'password']);
      db.run(`INSERT INTO users (username, email, password) VALUES (?, ?, ?)`, ['user1', 'user1@example.com', 'password']);
      db.run(`INSERT INTO users (username, email, password) VALUES (?, ?, ?)`, ['user2', 'user2@example.com', 'password']);
    }
  });
});

// --- Auth Routes ---
app.post('/api/register', (req, res) => {
  const { username, email, password } = req.body;
  db.run(`INSERT INTO users (username, email, password) VALUES (?, ?, ?)`,
    [username, email, password],
    function (err) {
      if (err) return res.status(400).json({ error: 'Email already exists' });
      res.json({ success: true, userId: this.lastID });
    });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  db.get(`SELECT * FROM users WHERE email = ? AND password = ?`,
    [email, password],
    (err, row) => {
      if (row) {
        req.session.userId = row.id;
        req.session.username = row.username;
        res.json({ success: true, userId: row.id, username: row.username });
      } else {
        res.status(401).json({ error: 'Invalid credentials' });
      }
    });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/me', (req, res) => {
  if (req.session.userId) {
    res.json({ user: { id: req.session.userId, username: req.session.username } });
  } else {
    res.json({ user: null });
  }
});

// --- Event Routes ---
app.post('/api/events', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });

  const { title, description, date } = req.body;
  const userId = req.session.userId;

  db.get(`SELECT username FROM users WHERE id = ?`, [userId], (err, user) => {
    if (err) return res.status(500).json({ error: 'Database error' });

    db.run(`INSERT INTO events (title, description, date, userId, hostId, hostName) VALUES (?, ?, ?, ?, ?, ?)`,
      [title, description, date, userId, userId, user.username],
      function (err) {
        if (err) return res.status(400).json({ error: 'Could not create event' });
        res.json({ success: true, eventId: this.lastID });
      });
  });
});

app.get('/api/events', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });

  const userId = req.session.userId;

  // Get all events with RSVP status for current user
  db.all(`
    SELECT events.*, users.username as hostName,
           COALESCE(rsvps.status, 'Not invited') as rsvpStatus
    FROM events
    JOIN users ON events.hostId = users.id
    LEFT JOIN rsvps ON events.id = rsvps.eventId AND rsvps.userId = ?
    ORDER BY events.date ASC
  `, [userId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ events: rows });
  });
});

app.post('/api/events/:eventId/rsvp', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });

  const { eventId } = req.params;
  const { status } = req.body;
  const userId = req.session.userId;

  db.run(`INSERT OR REPLACE INTO rsvps (eventId, userId, status) VALUES (?, ?, ?)`,
    [eventId, userId, status],
    function (err) {
      if (err) return res.status(400).json({ error: 'Could not update RSVP' });
      res.json({ success: true });
    });
});

app.post('/api/events/:eventId/invite', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });

  const { eventId } = req.params;
  const { emails } = req.body;
  const invited = [];
  const errors = [];

  // Process each email
  const processEmails = emails.map(email => {
    return new Promise((resolve) => {
      db.get(`SELECT id FROM users WHERE email = ?`, [email.trim()], (err, user) => {
        if (err || !user) {
          errors.push(email.trim());
          resolve();
          return;
        }

        // Check if already invited
        db.get(`SELECT id FROM invites WHERE eventId = ? AND userId = ?`, [eventId, user.id], (err, invite) => {
          if (invite) {
            errors.push(`${email.trim()} (already invited)`);
            resolve();
            return;
          }

          db.run(`INSERT INTO invites (eventId, userId) VALUES (?, ?)`, [eventId, user.id], function (err) {
            if (err) {
              errors.push(email.trim());
            } else {
              invited.push({ email: email.trim(), userId: user.id });
            }
            resolve();
          });
        });
      });
    });
  });

  Promise.all(processEmails).then(() => {
    res.json({ invited, errors });
  });
});

// --- Users Routes ---
app.get('/api/users', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });

  db.all(`SELECT id, username, email FROM users WHERE id != ?`, [req.session.userId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ users: rows });
  });
});

// --- Invites Routes ---
app.get('/api/invites', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });

  const userId = req.session.userId;

  db.all(`
    SELECT invites.*, events.title as eventTitle, events.date as eventDate, events.hostName
    FROM invites
    JOIN events ON invites.eventId = events.id
    WHERE invites.userId = ?
    ORDER BY events.date ASC
  `, [userId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ invites: rows });
  });
});

// --- Messaging Routes ---
app.post('/api/messages', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });

  const { toUserId, content } = req.body;
  const fromUserId = req.session.userId;

  db.run(`INSERT INTO messages (fromUserId, toUserId, content) VALUES (?, ?, ?)`,
    [fromUserId, toUserId, content],
    function (err) {
      if (err) return res.status(400).json({ error: 'Could not send message' });
      res.json({ success: true, messageId: this.lastID });
    });
});

app.get('/api/messages', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });

  const userId = req.session.userId;

  db.all(`
    SELECT messages.*, 
           sender.username as fromName,
           receiver.username as toName
    FROM messages
    JOIN users sender ON messages.fromUserId = sender.id
    JOIN users receiver ON messages.toUserId = receiver.id
    WHERE messages.fromUserId = ? OR messages.toUserId = ?
    ORDER BY messages.created_at DESC
  `, [userId, userId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ messages: rows });
  });
});

// --- Start Server ---
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`EventSphere backend running at http://localhost:${PORT}`);
});