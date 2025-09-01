const express = require('express');
const budgetController = require('../lib/controllers/budgetController');
const { authenticateToken } = require('../lib/utils/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

router.post('/', budgetController.createBudget.bind(budgetController));
router.get('/', budgetController.getBudgets.bind(budgetController));
router.get('/overview', budgetController.getBudgetOverview.bind(budgetController));

// ใหม่: Advanced Budget Features
router.get('/analysis', budgetController.getBudgetAnalysis.bind(budgetController));
router.get('/recommendations', budgetController.getBudgetRecommendations.bind(budgetController));

router.get('/:id', budgetController.getBudget.bind(budgetController));
router.put('/:id', budgetController.updateBudget.bind(budgetController));
router.delete('/:id', budgetController.deleteBudget.bind(budgetController));

module.exports = router;
