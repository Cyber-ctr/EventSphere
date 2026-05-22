const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { createEvent, listEvents, rsvpEvent, inviteToEvent } = require('../controllers/eventController');

router.post('/', requireAuth, createEvent);
router.get('/', requireAuth, listEvents);
router.post('/:eventId/rsvp', requireAuth, rsvpEvent);
router.post('/:eventId/invite', requireAuth, inviteToEvent);

module.exports = router;
