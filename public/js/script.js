const state = {
  user: null,
  users: [],
  events: [],
  invites: [],
  messages: []
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error || 'Request failed')
  }

  return res.json()
}

function $(id) {
  return document.getElementById(id)
}

function showSection(id) {
  document.querySelectorAll('section').forEach(sec => (sec.style.display = 'none'))
  const section = $(id)
  if (section) section.style.display = 'block'
}

function setStatus(message, isError = false) {
  const el = $('status')
  el.innerText = message
  el.style.color = isError ? '#b91c1c' : '#047857'
  if (message) {
    setTimeout(() => {
      el.innerText = ''
    }, 4000)
  }
}

async function refresh() {
  try {
    const { user } = await api('/api/me')
    state.user = user
    if (user) {
      await Promise.all([loadUsers(), loadEvents(), loadInvites(), loadMessages()])
      renderDashboard()
      showSection('dashboard')
    } else {
      renderAuth()
      showSection('auth')
    }
  } catch (err) {
    console.error(err)
    setStatus(err.message, true)
  }
}

function renderAuth() {
  $('auth-welcome').innerText = 'Welcome to EventSphere — login or register to start building events.'
  const logout = $('logoutBtn')
  if (logout) logout.style.display = 'none'
}

function renderDashboard() {
  $('welcome').innerText = `Hello ${state.user.username}`
  const logout = $('logoutBtn')
  if (logout) logout.style.display = 'inline-flex'
  renderEvents()
  renderInvites()
  renderMessages()
  renderUsersForMessaging()
}

async function loadUsers() {
  const { users } = await api('/api/users')
  state.users = users.filter(u => u.id !== state.user.id)
}

async function loadEvents() {
  const { events } = await api('/api/events')
  state.events = events
}

async function loadInvites() {
  const { invites } = await api('/api/invites')
  state.invites = invites
}

async function loadMessages() {
  const { messages } = await api('/api/messages')
  state.messages = messages
}

async function onRegister(event) {
  event.preventDefault()
  const form = new FormData($('registerForm'))
  try {
    await api('/api/register', {
      method: 'POST',
      body: JSON.stringify({
        username: form.get('username'),
        email: form.get('email'),
        password: form.get('password')
      })
    })
    setStatus('Registration successful!')
    await refresh()
  } catch (err) {
    setStatus(err.message, true)
  }
}

async function onLogin(event) {
  event.preventDefault()
  const form = new FormData($('loginForm'))
  try {
    await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email: form.get('email'), password: form.get('password') })
    })
    setStatus('Logged in successfully!')
    await refresh()
  } catch (err) {
    setStatus(err.message, true)
  }
}

async function onLogout() {
  try {
    await api('/api/logout', { method: 'POST' })
    state.user = null
    setStatus('Logged out')
    showSection('auth')
  } catch (err) {
    setStatus(err.message, true)
  }
}

async function createEvent(event) {
  event.preventDefault()
  const form = new FormData($('createEventForm'))
  try {
    await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        title: form.get('title'),
        description: form.get('description'),
        date: form.get('date')
      })
    })
    setStatus('Event created')
    $('createEventForm').reset()
    await loadEvents()
    renderEvents()
  } catch (err) {
    setStatus(err.message, true)
  }
}

function renderEvents() {
  const container = $('eventsContainer')
  container.innerHTML = ''

  if (state.events.length === 0) {
    container.innerHTML = '<p>No events yet. Create one to get started!</p>'
    return
  }

  state.events.forEach(event => {
    const isHost = event.hostId === state.user.id

    const card = document.createElement('div')
    card.className = 'event-card'

    const title = document.createElement('h3')
    title.innerText = event.title
    card.appendChild(title)

    const host = document.createElement('p')
    host.innerHTML = `<strong>Host:</strong> ${event.hostName}`
    card.appendChild(host)

    const date = document.createElement('p')
    date.innerHTML = `<strong>Date:</strong> ${new Date(event.date).toLocaleDateString()}`
    card.appendChild(date)

    if (event.description) {
      const desc = document.createElement('p')
      desc.innerText = event.description
      card.appendChild(desc)
    }

    const rsvp = document.createElement('p')
    rsvp.innerHTML = `<strong>Your RSVP:</strong> ${event.rsvpStatus || 'Not invited / Not responded'}`
    card.appendChild(rsvp)

    const actions = document.createElement('div')
    actions.className = 'actions'

    if (event.rsvpStatus !== 'Accepted') {
      const accept = document.createElement('button')
      accept.innerText = 'Accept'
      accept.onclick = () => rsvpEvent(event.id, 'Accepted')
      actions.appendChild(accept)
    }
    if (event.rsvpStatus !== 'Declined') {
      const decline = document.createElement('button')
      decline.innerText = 'Decline'
      decline.onclick = () => rsvpEvent(event.id, 'Declined')
      actions.appendChild(decline)
    }

    if (isHost) {
      const inviteBtn = document.createElement('button')
      inviteBtn.innerText = 'Invite people'
      inviteBtn.onclick = () => showInviteModal(event)
      actions.appendChild(inviteBtn)
    }

    card.appendChild(actions)

    container.appendChild(card)
  })
}

async function rsvpEvent(eventId, status) {
  try {
    await api(`/api/events/${eventId}/rsvp`, {
      method: 'POST',
      body: JSON.stringify({ status })
    })
    setStatus(`RSVP set to ${status}`)
    await loadEvents()
    renderEvents()
    await loadInvites()
    renderInvites()
  } catch (err) {
    setStatus(err.message, true)
  }
}

function showInviteModal(event) {
  const modal = $('inviteModal')
  $('inviteEventTitle').innerText = event.title
  $('inviteEventId').value = event.id
  $('inviteEmails').value = ''
  modal.style.display = 'block'
}

function hideInviteModal() {
  $('inviteModal').style.display = 'none'
}

async function sendInvites(event) {
  event.preventDefault()

  const eventId = $('inviteEventId').value
  const emails = $('inviteEmails').value
    .split(',')
    .map(e => e.trim())
    .filter(Boolean)

  try {
    const { invited, errors } = await api(`/api/events/${eventId}/invite`, {
      method: 'POST',
      body: JSON.stringify({ emails })
    })
    setStatus(`Invited ${invited.length} people${errors.length ? `, ${errors.length} failed` : ''}`)
    hideInviteModal()
    await loadEvents()
    renderEvents()
  } catch (err) {
    setStatus(err.message, true)
  }
}

function renderInvites() {
  const container = $('invitesContainer')
  container.innerHTML = ''

  if (state.invites.length === 0) {
    container.innerHTML = '<p>No pending invites. Browse events to join.</p>'
    return
  }

  state.invites.forEach(invite => {
    const card = document.createElement('div')
    card.className = 'event-card'
    card.innerHTML = `
      <h3>${invite.eventTitle}</h3>
      <p><strong>Host:</strong> ${invite.hostName}</p>
      <p><strong>Date:</strong> ${new Date(invite.eventDate).toLocaleDateString()}</p>
      <p><strong>Status:</strong> ${invite.status}</p>
    `
    container.appendChild(card)
  })
}

function renderUsersForMessaging() {
  const select = $('messageTo')
  select.innerHTML = '<option value="">Choose a user</option>'
  state.users.forEach(user => {
    const opt = document.createElement('option')
    opt.value = user.id
    opt.textContent = `${user.username} (${user.email})`
    select.appendChild(opt)
  })
}

function renderMessages() {
  const container = $('messagesContainer')
  container.innerHTML = ''

  if (state.messages.length === 0) {
    container.innerHTML = '<p>No messages yet. Send one to get started.</p>'
    return
  }

  state.messages.forEach(m => {
    const card = document.createElement('div')
    card.className = 'event-card'
    card.innerHTML = `
      <p><strong>From:</strong> ${m.fromName}</p>
      <p><strong>To:</strong> ${m.toName}</p>
      <p>${m.content}</p>
      <p class="meta">${new Date(m.created_at).toLocaleString()}</p>
    `
    container.appendChild(card)
  })
}

async function sendMessage(event) {
  event.preventDefault()
  const form = new FormData($('messageForm'))
  const toUserId = form.get('toUserId')
  const content = form.get('content')

  if (!toUserId || !content) {
    setStatus('Select a user and write a message', true)
    return
  }

  try {
    await api('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ toUserId, content })
    })
    setStatus('Message sent')
    $('messageForm').reset()
    await loadMessages()
    renderMessages()
  } catch (err) {
    setStatus(err.message, true)
  }
}

window.addEventListener('DOMContentLoaded', () => {
  $('registerForm')?.addEventListener('submit', onRegister)
  $('loginForm')?.addEventListener('submit', onLogin)
  $('logoutBtn')?.addEventListener('click', onLogout)
  $('createEventForm')?.addEventListener('submit', createEvent)
  $('inviteForm')?.addEventListener('submit', sendInvites)
  $('inviteCancel')?.addEventListener('click', hideInviteModal)
  $('messageForm')?.addEventListener('submit', sendMessage)

  refresh()
})
