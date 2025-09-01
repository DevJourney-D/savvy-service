const express = require('express');
const accountController = require('../lib/controllers/accountController');
const { authenticateToken } = require('../lib/utils/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

router.post('/', accountController.createAccount.bind(accountController));
router.get('/', accountController.getAccounts.bind(accountController));
router.get('/:id', accountController.getAccount.bind(accountController));
router.put('/:id', accountController.updateAccount.bind(accountController));
router.delete('/:id', accountController.deleteAccount.bind(accountController));
router.get('/:id/transactions', accountController.getAccountTransactions.bind(accountController));

module.exports = router;
