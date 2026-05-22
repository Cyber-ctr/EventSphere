const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { sendMessage, listMessages } = require('../controllers/messageController');

router.post('/', requireAuth, sendMessage);
router.get('/', requireAuth, listMessages);

module.exports = router;
