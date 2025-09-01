const express = require('express');
const userController = require('../lib/controllers/userController');
const { authenticateToken } = require('../lib/utils/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

router.get('/profile', userController.getProfile.bind(userController));
router.put('/profile', userController.updateProfile.bind(userController));
router.delete('/deactivate', userController.deactivateAccount.bind(userController));
router.get('/stats', userController.getStats.bind(userController));

module.exports = router;
