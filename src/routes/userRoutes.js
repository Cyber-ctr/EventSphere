const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { listUsers } = require('../controllers/userController');

router.get('/', requireAuth, listUsers);

module.exports = router;
