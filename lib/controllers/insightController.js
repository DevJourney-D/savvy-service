const insightService = require('../services/insightService');

class InsightController {
  // ใหม่: แจ้งเตือนการใช้จ่ายผิดปกติ
  async getSpendingAnomalies(req, res) {
    try {
      const { period = 'monthly', sensitivity = 'medium' } = req.query;
      const anomalies = await insightService.detectSpendingAnomalies(
        req.user.userId, 
        period, 
        sensitivity
      );
      
      res.json({
        success: true,
        data: anomalies
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: สรุปพฤติกรรมรายสัปดาห์
  async getWeeklyBehaviorSummary(req, res) {
    try {
      const { weeks_back = 4 } = req.query;
      const summary = await insightService.getWeeklyBehaviorSummary(
        req.user.userId,
        parseInt(weeks_back)
      );
      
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

  // ใหม่: แนะนำหมวดหมู่อัตโนมัติ
  async suggestCategory(req, res) {
    try {
      const { description } = req.query;
      if (!description) {
        return res.status(400).json({
          success: false,
          message: 'Description is required'
        });
      }

      const suggestions = await insightService.suggestCategory(
        req.user.userId, 
        description
      );
      
      res.json({
        success: true,
        data: suggestions
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: ข้อมูลเชิงลึกส่วนตัว
  async getPersonalInsights(req, res) {
    try {
      const { period = 'monthly' } = req.query;
      const insights = await insightService.generatePersonalInsights(
        req.user.userId,
        period
      );
      
      res.json({
        success: true,
        data: insights
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: คะแนนสุขภาพการเงิน
  async getFinancialHealthScore(req, res) {
    try {
      const score = await insightService.calculateFinancialHealthScore(req.user.userId);
      
      res.json({
        success: true,
        data: score
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: คำแนะนำเพื่อปรับปรุงการเงิน
  async getImprovementSuggestions(req, res) {
    try {
      const suggestions = await insightService.getImprovementSuggestions(req.user.userId);
      
      res.json({
        success: true,
        data: suggestions
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: เปรียบเทียบกับเดือนที่แล้ว
  async getMonthComparison(req, res) {
    try {
      const { month, year } = req.query;
      const comparison = await insightService.getMonthComparison(
        req.user.userId,
        month ? parseInt(month) : undefined,
        year ? parseInt(year) : undefined
      );
      
      res.json({
        success: true,
        data: comparison
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: พยากรณ์การใช้จ่าย
  async getSpendingForecast(req, res) {
    try {
      const { months_ahead = 3 } = req.query;
      const forecast = await insightService.generateSpendingForecast(
        req.user.userId,
        parseInt(months_ahead)
      );
      
      res.json({
        success: true,
        data: forecast
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
}

module.exports = new InsightController();
