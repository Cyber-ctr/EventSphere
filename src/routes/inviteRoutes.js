const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { listInvites } = require('../controllers/inviteController');

router.get('/', requireAuth, listInvites);

module.exports = router;
