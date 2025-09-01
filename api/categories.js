const express = require('express');
const categoryController = require('../lib/controllers/categoryController');
const { authenticateToken } = require('../lib/utils/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

router.post('/', categoryController.createCategory.bind(categoryController));
router.get('/', categoryController.getCategories.bind(categoryController));
router.get('/default', categoryController.getDefaultCategories.bind(categoryController));
router.get('/:id', categoryController.getCategory.bind(categoryController));
router.put('/:id', categoryController.updateCategory.bind(categoryController));
router.patch('/:id/archive', categoryController.archiveCategory.bind(categoryController));

// ใหม่: Advanced category management
router.get('/:id/stats', categoryController.getCategoryStats.bind(categoryController));
router.patch('/:id/restore', categoryController.restoreCategory.bind(categoryController));

router.get('/:id/transactions', categoryController.getCategoryTransactions.bind(categoryController));

module.exports = router;
