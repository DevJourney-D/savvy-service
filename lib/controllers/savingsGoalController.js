const savingsGoalService = require('../services/savingsGoalService');
const { validateSavingsGoal, validateGoalDeposit } = require('../utils/validation');

class SavingsGoalController {
  async createSavingsGoal(req, res) {
    try {
      const { error } = validateSavingsGoal(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const goal = await savingsGoalService.createSavingsGoal(req.user.userId, req.body);
      
      res.status(201).json({
        success: true,
        data: goal
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async getSavingsGoals(req, res) {
    try {
      const { status, category } = req.query;
      const filters = { status, category };
      
      // Remove undefined values
      Object.keys(filters).forEach(key => 
        filters[key] === undefined && delete filters[key]
      );
      
      const goals = await savingsGoalService.getUserSavingsGoals(req.user.userId, filters);
      
      res.json({
        success: true,
        data: goals
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  async getSavingsGoal(req, res) {
    try {
      const goal = await savingsGoalService.getSavingsGoalById(req.user.userId, req.params.id);
      
      res.json({
        success: true,
        data: goal
      });
    } catch (error) {
      res.status(404).json({
        success: false,
        message: error.message
      });
    }
  }

  async updateSavingsGoal(req, res) {
    try {
      const goal = await savingsGoalService.updateSavingsGoal(req.user.userId, req.params.id, req.body);
      
      res.json({
        success: true,
        data: goal
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async deleteSavingsGoal(req, res) {
    try {
      const result = await savingsGoalService.deleteSavingsGoal(req.user.userId, req.params.id);
      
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

  // ใหม่: เพิ่มเงินเข้าเป้าหมาย
  async addDeposit(req, res) {
    try {
      const { error } = validateGoalDeposit(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const deposit = await savingsGoalService.addGoalDeposit(
        req.user.userId, 
        req.params.id, 
        req.body
      );
      
      res.status(201).json({
        success: true,
        data: deposit
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: ภาพรวมเป้าหมายการออม
  async getSavingsOverview(req, res) {
    try {
      const overview = await savingsGoalService.getSavingsOverview(req.user.userId);
      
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

  // ใหม่: แผนการออมอัจฉริยะ
  async getSmartSavingsPlan(req, res) {
    try {
      const plan = await savingsGoalService.getSmartSavingsPlan(req.user.userId, req.params.id);
      
      res.json({
        success: true,
        data: plan
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }

  // ใหม่: แนะนำการลดรายจ่าย
  async getExpenseCutSuggestions(req, res) {
    try {
      const suggestions = await savingsGoalService.getExpenseCutSuggestions(
        req.user.userId, 
        req.params.id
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

  // ใหม่: ประวัติการฝากเงิน
  async getDepositHistory(req, res) {
    try {
      const { limit = 50, offset = 0 } = req.query;
      const history = await savingsGoalService.getGoalDepositHistory(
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
}

module.exports = new SavingsGoalController();
