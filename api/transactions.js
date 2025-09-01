const express = require('express');
const transactionController = require('../lib/controllers/transactionController');
const { authenticateToken } = require('../lib/utils/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

router.post('/', transactionController.createTransaction.bind(transactionController));
router.get('/', transactionController.getTransactions.bind(transactionController));
router.get('/summary', transactionController.getTransactionSummary.bind(transactionController));
router.get('/breakdown', transactionController.getCategoryBreakdown.bind(transactionController));

// ใหม่: Data Visualization endpoints
router.get('/pie-chart', transactionController.getPieChartData.bind(transactionController));
router.get('/bar-chart', transactionController.getBarChartData.bind(transactionController));
router.get('/trends', transactionController.getTrendAnalysis.bind(transactionController));

router.get('/:id', transactionController.getTransaction.bind(transactionController));
router.put('/:id', transactionController.updateTransaction.bind(transactionController));
router.delete('/:id', transactionController.deleteTransaction.bind(transactionController));

module.exports = router;
