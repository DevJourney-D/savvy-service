const categoryService = require('../services/categoryService');
const { validateCategory, validateCategoryUpdate } = require('../utils/validation');

class CategoryController {
  async createCategory(req, res) {
    try {
      const { error } = validateCategory(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const category = await categoryService.createCategory(req.user.userId, req.body);
      
      res.status(201).json({
        success: true,
        data: category
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async getCategories(req, res) {
    try {
      const { 
        include_default = 'true', 
        type, 
        search,
        include_archived = 'false' 
      } = req.query;
      
      const filters = {
        include_default: include_default === 'true',
        type,
        search,
        include_archived: include_archived === 'true'
      };
      
      const categories = await categoryService.getUserCategories(req.user.userId, filters);
      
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

  async getCategory(req, res) {
    try {
      const category = await categoryService.getCategoryById(req.user.userId, req.params.id);
      
      res.json({
        success: true,
        data: category
      });
    } catch (error) {
      res.status(404).json({
        success: false,
        message: error.message
      });
    }
  }

  async updateCategory(req, res) {
    try {
      const { error } = validateCategoryUpdate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: error.details[0].message
        });
      }

      const category = await categoryService.updateCategory(req.user.userId, req.params.id, req.body);
      
      res.json({
        success: true,
        data: category
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async archiveCategory(req, res) {
    try {
      const category = await categoryService.archiveCategory(req.user.userId, req.params.id);
      
      res.json({
        success: true,
        data: category
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async getCategoryTransactions(req, res) {
    try {
      const { limit = 50, offset = 0 } = req.query;
      const transactions = await categoryService.getCategoryTransactions(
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

  // ใหม่: สถิติการใช้งานหมวดหมู่
  async getCategoryStats(req, res) {
    try {
      const { start_date, end_date } = req.query;
      const stats = await categoryService.getCategoryStats(
        req.user.userId, 
        req.params.id,
        { start_date, end_date }
      );
      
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

  // ใหม่: คืนสถานะหมวดหมู่ที่ถูก archive
  async restoreCategory(req, res) {
    try {
      const category = await categoryService.restoreCategory(req.user.userId, req.params.id);
      
      res.json({
        success: true,
        data: category
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  async getDefaultCategories(req, res) {
    try {
      const categories = await categoryService.getDefaultCategories();
      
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

module.exports = new CategoryController();
