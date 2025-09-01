const recurringTransactionService = require('../services/recurringTransactionService');
const { validateRecurringTransaction } = require('../utils/validation');

class RecurringTransactionController {
  async createRecurringTransaction(req, res) {
    try {
      const { error } = validateRecurringTransaction(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const recurringTransaction = await recurringTransactionService.createRecurringTransaction(
        req.user.userId, 
        req.body
      );
      
      res.status(201).json({
        success: true,
        data: recurringTransaction
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async getRecurringTransactions(req, res) {
    try {
      const { is_active, frequency, type } = req.query;
      const filters = { is_active, frequency, type };
      
      // Remove undefined values
      Object.keys(filters).forEach(key => 
        filters[key] === undefined && delete filters[key]
      );
      
      const transactions = await recurringTransactionService.getUserRecurringTransactions(
        req.user.userId, 
        filters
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

  async getRecurringTransaction(req, res) {
    try {
      const transaction = await recurringTransactionService.getRecurringTransactionById(
        req.user.userId, 
        req.params.id
      );
      
      res.json({
        success: true,
        data: transaction
      });
    } catch (error) {
      res.status(404).json({
        success: false,
        message: error.message
      });
    }
  }

  async updateRecurringTransaction(req, res) {
    try {
      const transaction = await recurringTransactionService.updateRecurringTransaction(
        req.user.userId, 
        req.params.id, 
        req.body
      );
      
      res.json({
        success: true,
        data: transaction
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async deleteRecurringTransaction(req, res) {
    try {
      const result = await recurringTransactionService.deleteRecurringTransaction(
        req.user.userId, 
        req.params.id
      );
      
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

  // ใหม่: ตั้งค่าเป็นไม่ใช้งาน/ใช้งาน
  async toggleActiveStatus(req, res) {
    try {
      const transaction = await recurringTransactionService.toggleActiveStatus(
        req.user.userId, 
        req.params.id
      );
      
      res.json({
        success: true,
        data: transaction
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: ดูการทำงานของรายการประจำ
  async getExecutionHistory(req, res) {
    try {
      const { limit = 50, offset = 0 } = req.query;
      const history = await recurringTransactionService.getExecutionHistory(
        req.user.userId, 
        req.params.id,
        parseInt(limit),
        parseInt(offset)
      );
      
      res.json({
        success: true,
        data: history
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: ดูรายการที่จะเกิดขึ้นต่อไป
  async getUpcomingTransactions(req, res) {
    try {
      const { days = 30 } = req.query;
      const upcoming = await recurringTransactionService.getUpcomingTransactions(
        req.user.userId, 
        parseInt(days)
      );
      
      res.json({
        success: true,
        data: upcoming
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: บันทึกรายการประจำตามกำหนด (สำหรับ cron job)
  async executeScheduledTransactions(req, res) {
    try {
      const results = await recurringTransactionService.executeScheduledTransactions();
      
      res.json({
        success: true,
        data: {
          executed_count: results.length,
          transactions: results
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
}

module.exports = new RecurringTransactionController();
