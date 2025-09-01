const express = require('express');
const insightController = require('../lib/controllers/insightController');
const { authMiddleware } = require('../lib/auth');
const Database = require('../lib/database');
const { success, error, asyncHandler, getPaginationParams, paginated } = require('../lib/utils');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// ใหม่: AI-powered insights
router.get('/anomalies', insightController.getSpendingAnomalies.bind(insightController));
router.get('/weekly-behavior', insightController.getWeeklyBehaviorSummary.bind(insightController));
router.get('/suggest-category', insightController.suggestCategory.bind(insightController));
router.get('/personal', insightController.getPersonalInsights.bind(insightController));

// ใหม่: Financial health
router.get('/health-score', insightController.getFinancialHealthScore.bind(insightController));
router.get('/improvements', insightController.getImprovementSuggestions.bind(insightController));

// ใหม่: Analysis
router.get('/month-comparison', insightController.getMonthComparison.bind(insightController));
router.get('/forecast', insightController.getSpendingForecast.bind(insightController));

// Get all insights for user
router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, offset } = getPaginationParams(req.query);
  const { type, isRead, priority } = req.query;
  const userId = req.user.id;

  let whereClause = 'user_id = $1';
  const params = [userId];
  let paramIndex = 2;

  if (type) {
    whereClause += ` AND insight_type = $${paramIndex}`;
    params.push(type);
    paramIndex++;
  }

  if (isRead !== undefined) {
    whereClause += ` AND is_read = $${paramIndex}`;
    params.push(isRead === 'true');
    paramIndex++;
  }

  if (priority) {
    whereClause += ` AND priority = $${paramIndex}`;
    params.push(priority);
    paramIndex++;
  }

  // Filter out expired insights
  whereClause += ' AND (valid_until IS NULL OR valid_until > NOW())';

  // Get total count
  const totalResult = await Database.query(
    `SELECT COUNT(*) as count FROM insights WHERE ${whereClause}`,
    params
  );
  const total = parseInt(totalResult.rows[0].count);

  // Get insights
  const insightsResult = await Database.query(`
    SELECT * FROM insights 
    WHERE ${whereClause}
    ORDER BY 
      CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
      created_at DESC
    LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
  `, [...params, limit, offset]);

  res.json(paginated(insightsResult.rows, { page, limit, total }));
}));

// Mark insight as read
router.patch('/:id/read', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  const result = await Database.query(
    'UPDATE insights SET is_read = true WHERE id = $1 AND user_id = $2 RETURNING *',
    [id, userId]
  );

  if (result.rows.length === 0) {
    return res.status(404).json(error('Insight not found'));
  }

  res.json(success(result.rows[0], 'Insight marked as read'));
}));

// Mark all insights as read
router.patch('/mark-all-read', asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const result = await Database.query(
    'UPDATE insights SET is_read = true WHERE user_id = $1 AND is_read = false RETURNING count(*)',
    [userId]
  );

  res.json(success({ updatedCount: result.rowCount }, 'All insights marked as read'));
}));

// Delete insight
router.delete('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  const result = await Database.query(
    'DELETE FROM insights WHERE id = $1 AND user_id = $2 RETURNING *',
    [id, userId]
  );

  if (result.rows.length === 0) {
    return res.status(404).json(error('Insight not found'));
  }

  res.json(success(null, 'Insight deleted successfully'));
}));

// Get insights summary
router.get('/summary', asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const summaryResult = await Database.query(`
    SELECT 
      COUNT(*) as total_insights,
      COUNT(CASE WHEN is_read = false THEN 1 END) as unread_insights,
      COUNT(CASE WHEN priority = 'high' THEN 1 END) as high_priority,
      COUNT(CASE WHEN priority = 'medium' THEN 1 END) as medium_priority,
      COUNT(CASE WHEN priority = 'low' THEN 1 END) as low_priority
    FROM insights 
    WHERE user_id = $1 
      AND (valid_until IS NULL OR valid_until > NOW())
  `, [userId]);

  const summary = {
    totalInsights: parseInt(summaryResult.rows[0].total_insights),
    unreadInsights: parseInt(summaryResult.rows[0].unread_insights),
    byPriority: {
      high: parseInt(summaryResult.rows[0].high_priority),
      medium: parseInt(summaryResult.rows[0].medium_priority),
      low: parseInt(summaryResult.rows[0].low_priority)
    }
  };

  res.json(success(summary, 'Insights summary retrieved successfully'));
}));

module.exports = router;
