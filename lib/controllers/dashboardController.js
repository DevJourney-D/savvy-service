const dashboardService = require('../services/dashboardService');

class DashboardController {
  async getDashboard(req, res) {
    try {
      const { month, year } = req.query;
      
      const dashboard = await dashboardService.getDashboardSummary(
        req.user.userId,
        month ? parseInt(month) : null,
        year ? parseInt(year) : null
      );
      
      res.json({
        success: true,
        data: dashboard
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  async getMonthlyTrend(req, res) {
    try {
      const { months = 6 } = req.query;
      
      const trend = await dashboardService.getMonthlyTrend(
        req.user.userId,
        parseInt(months)
      );
      
      res.json({
        success: true,
        data: trend
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  async getQuickStats(req, res) {
    try {
      const stats = await dashboardService.getQuickStats(req.user.userId);
      
      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  async getTopCategories(req, res) {
    try {
      const { 
        type = 'expense', 
        limit = 5, 
        period = 'current_month' 
      } = req.query;
      
      const categories = await dashboardService.getTopCategories(
        req.user.userId,
        type,
        parseInt(limit),
        period
      );
      
      res.json({
        success: true,
        data: categories
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
}

module.exports = new DashboardController();
