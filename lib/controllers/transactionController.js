const transactionService = require('../services/transactionService');
const { validateTransaction, validateTransactionUpdate } = require('../utils/validation');

class TransactionController {
  async createTransaction(req, res) {
    try {
      const { error } = validateTransaction(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const transaction = await transactionService.createTransaction(req.user.userId, req.body);
      
      res.status(201).json({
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

  async getTransactions(req, res) {
    try {
      const { 
        type, 
        category_id, 
        account_id, 
        start_date, 
        end_date, 
        min_amount, 
        max_amount,
        search, // เพิ่มการค้นหาจากชื่อหรือหมายเหตุ
        sort_by = 'date',
        sort_order = 'desc',
        limit = 50, 
        offset = 0 
      } = req.query;
      
      const filters = {
        type,
        category_id,
        account_id,
        start_date,
        end_date,
        min_amount: min_amount ? parseFloat(min_amount) : undefined,
        max_amount: max_amount ? parseFloat(max_amount) : undefined,
        search, // เพิ่มการค้นหา
        sort_by,
        sort_order
      };
      
      // Remove undefined values
      Object.keys(filters).forEach(key => 
        filters[key] === undefined && delete filters[key]
      );
      
      const transactions = await transactionService.getUserTransactions(
        req.user.userId, 
        filters, 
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

  async getTransaction(req, res) {
    try {
      const transaction = await transactionService.getTransactionById(req.user.userId, req.params.id);
      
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

  async updateTransaction(req, res) {
    try {
      const { error } = validateTransactionUpdate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const transaction = await transactionService.updateTransaction(req.user.userId, req.params.id, req.body);
      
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

  async deleteTransaction(req, res) {
    try {
      const result = await transactionService.deleteTransaction(req.user.userId, req.params.id);
      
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

  async getTransactionSummary(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const filters = {};
      if (start_date) filters.start_date = start_date;
      if (end_date) filters.end_date = end_date;
      
      const summary = await transactionService.getTransactionSummary(req.user.userId, filters);
      
      res.json({
        success: true,
        data: summary
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  async getCategoryBreakdown(req, res) {
    try {
      const { type, start_date, end_date } = req.query;
      
      const filters = {};
      if (type) filters.type = type;
      if (start_date) filters.start_date = start_date;
      if (end_date) filters.end_date = end_date;
      
      const breakdown = await transactionService.getCategoryBreakdown(req.user.userId, filters);
      
      res.json({
        success: true,
        data: breakdown
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: สำหรับ Pie Chart
  async getPieChartData(req, res) {
    try {
      const { type = 'expense', start_date, end_date } = req.query;
      
      const filters = { type };
      if (start_date) filters.start_date = start_date;
      if (end_date) filters.end_date = end_date;
      
      const pieData = await transactionService.getPieChartData(req.user.userId, filters);
      
      res.json({
        success: true,
        data: pieData
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: สำหรับ Bar Chart
  async getBarChartData(req, res) {
    try {
      const { year } = req.query;
      const currentYear = year || new Date().getFullYear();
      
      const barData = await transactionService.getBarChartData(req.user.userId, currentYear);
      
      res.json({
        success: true,
        data: barData
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: สำหรับ Trend Analysis
  async getTrendAnalysis(req, res) {
    try {
      const { period = 'monthly', start_date, end_date } = req.query;
      
      const filters = { period };
      if (start_date) filters.start_date = start_date;
      if (end_date) filters.end_date = end_date;
      
      const trends = await transactionService.getTrendAnalysis(req.user.userId, filters);
      
      res.json({
        success: true,
        data: trends
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
}

module.exports = new TransactionController();
