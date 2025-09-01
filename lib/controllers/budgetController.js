const budgetService = require('../services/budgetService');
const { validateBudget, validateBudgetUpdate } = require('../utils/validation');

class BudgetController {
  async createBudget(req, res) {
    try {
      const { error } = validateBudget(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const budget = await budgetService.createBudget(req.user.userId, req.body);
      
      res.status(201).json({
        success: true,
        data: budget
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async getBudgets(req, res) {
    try {
      const { is_active, month, year, category_id, status } = req.query;
      
      const filters = {};
      if (is_active === 'true') filters.is_active = true;
      if (is_active === 'false') filters.is_active = false;
      if (month) filters.month = parseInt(month);
      if (year) filters.year = parseInt(year);
      if (category_id) filters.category_id = category_id;
      if (status) filters.status = status;
      
      const budgets = await budgetService.getUserBudgets(req.user.userId, filters);
      
      res.json({
        success: true,
        data: budgets
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  async getBudget(req, res) {
    try {
      const budget = await budgetService.getBudgetById(req.user.userId, req.params.id);
      
      res.json({
        success: true,
        data: budget
      });
    } catch (error) {
      res.status(404).json({
        success: false,
        message: error.message
      });
    }
  }

  async updateBudget(req, res) {
    try {
      const { error } = validateBudgetUpdate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const budget = await budgetService.updateBudget(req.user.userId, req.params.id, req.body);
      
      res.json({
        success: true,
        data: budget
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async deleteBudget(req, res) {
    try {
      const result = await budgetService.deleteBudget(req.user.userId, req.params.id);
      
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

  async getBudgetOverview(req, res) {
    try {
      const { month, year } = req.query;
      const currentDate = new Date();
      const targetMonth = month || (currentDate.getMonth() + 1);
      const targetYear = year || currentDate.getFullYear();
      
      const overview = await budgetService.getBudgetOverview(
        req.user.userId, 
        targetMonth, 
        targetYear
      );
      
      res.json({
        success: true,
        data: overview
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: การวิเคราะห์งบประมาณ
  async getBudgetAnalysis(req, res) {
    try {
      const { period = 'monthly' } = req.query;
      const analysis = await budgetService.getBudgetAnalysis(req.user.userId, period);
      
      res.json({
        success: true,
        data: analysis
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: แนะนำการปรับงบประมาณ
  async getBudgetRecommendations(req, res) {
    try {
      const recommendations = await budgetService.getBudgetRecommendations(req.user.userId);
      
      res.json({
        success: true,
        data: recommendations
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
}

module.exports = new BudgetController();
