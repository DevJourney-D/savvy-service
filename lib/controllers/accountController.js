const accountService = require('../services/accountService');
const { validateAccount, validateAccountUpdate } = require('../utils/validation');

class AccountController {
  async createAccount(req, res) {
    try {
      const { error } = validateAccount(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const account = await accountService.createAccount(req.user.userId, req.body);
      
      res.status(201).json({
        success: true,
        data: account
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async getAccounts(req, res) {
    try {
      const accounts = await accountService.getUserAccounts(req.user.userId);
      
      res.json({
        success: true,
        data: accounts
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  async getAccount(req, res) {
    try {
      const account = await accountService.getAccountById(req.user.userId, req.params.id);
      
      res.json({
        success: true,
        data: account
      });
    } catch (error) {
      res.status(404).json({
        success: false,
        message: error.message
      });
    }
  }

  async updateAccount(req, res) {
    try {
      const { error } = validateAccountUpdate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const account = await accountService.updateAccount(req.user.userId, req.params.id, req.body);
      
      res.json({
        success: true,
        data: account
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async deleteAccount(req, res) {
    try {
      const result = await accountService.deleteAccount(req.user.userId, req.params.id);
      
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async getAccountTransactions(req, res) {
    try {
      const { limit = 50, offset = 0 } = req.query;
      const transactions = await accountService.getAccountTransactions(
        req.user.userId, 
        req.params.id, 
        parseInt(limit), 
        parseInt(offset)
      );
      
      res.json({
        success: true,
        data: transactions
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
}

module.exports = new AccountController();
