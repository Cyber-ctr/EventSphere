# EventSphere

A lightweight **Event Social Network** (mini Facebook for events) built with **Node.js**, **Express**, and **SQLite**.

## 🚀 Features

- ✅ User accounts with authentication (login/register)
- ✅ Create and manage events
- ✅ Invite other users via email
- ✅ RSVP (Accept / Decline) invitations
- ✅ Direct messaging between users
- ✅ Persistent storage using SQLite

## 🧰 Getting Started

### Requirements

- Node.js 16+ (recommended)

### Run locally

1. Install dependencies:

```bash
npm install
```

2. Start the server:

```bash
npm start
```

3. Open in browser:

```
http://localhost:3000
```

### Demo Account

- Email: `admin@example.com`
- Password: `password`

## 🗂 Project Structure

- `index.js` – Express server, API endpoints, SQLite schema
- `index.html` – Client UI
- `js/script.js` – Frontend logic (login, events, invites, messages)
- `css/style.css` – Frontend styling
- `data.sqlite` – Generated database file (created on first run)

## 🛠️ Notes

- This project stores data in `data.sqlite` in the project root.
- For a production deployment, you should:
  - Use an environment variable for the session secret
  - Use HTTPS
  - Use a production-grade database (PostgreSQL, MySQL, etc.)
