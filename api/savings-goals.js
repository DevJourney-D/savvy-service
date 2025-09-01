const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { authMiddleware } = require('../lib/auth');
const Database = require('../lib/database');
const { validate, savingsGoalSchema, savingsGoalUpdateSchema, goalDepositSchema, uuidSchema } = require('../lib/validation');
const { success, error, asyncHandler, getPaginationParams, paginated } = require('../lib/utils');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Get all savings goals for user
router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, offset } = getPaginationParams(req.query);
  const { status } = req.query;
  const userId = req.user.id;

  let whereClause = 'sg.user_id = $1';
  const params = [userId];
  let paramIndex = 2;

  if (status) {
    whereClause += ` AND sg.status = $${paramIndex}`;
    params.push(status);
    paramIndex++;
  }

  // Get total count
  const totalResult = await Database.query(
    `SELECT COUNT(*) as count FROM savings_goals sg WHERE ${whereClause}`,
    params
  );
  const total = parseInt(totalResult.rows[0].count);

  // Get savings goals with current amount
  const goalsResult = await Database.query(`
    SELECT 
      sg.*,
      COALESCE(SUM(gd.amount), 0) as current_amount,
      COUNT(gd.id) as deposit_count
    FROM savings_goals sg
    LEFT JOIN goal_deposits gd ON sg.id = gd.goal_id
    WHERE ${whereClause}
    GROUP BY sg.id
    ORDER BY sg.created_at DESC
    LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
  `, [...params, limit, offset]);

  const goals = goalsResult.rows.map(goal => ({
    ...goal,
    targetAmount: parseFloat(goal.target_amount),
    currentAmount: parseFloat(goal.current_amount),
    remainingAmount: parseFloat(goal.target_amount) - parseFloat(goal.current_amount),
    progressPercentage: parseFloat(goal.target_amount) > 0 
      ? ((parseFloat(goal.current_amount) / parseFloat(goal.target_amount)) * 100).toFixed(2)
      : '0.00',
    depositCount: parseInt(goal.deposit_count)
  }));

  res.json(paginated(goals, { page, limit, total }));
}));

// Get savings goal by ID
router.get('/:id', validate(uuidSchema, 'params'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  const result = await Database.query(`
    SELECT 
      sg.*,
      COALESCE(SUM(gd.amount), 0) as current_amount,
      COUNT(gd.id) as deposit_count
    FROM savings_goals sg
    LEFT JOIN goal_deposits gd ON sg.id = gd.goal_id
    WHERE sg.id = $1 AND sg.user_id = $2
    GROUP BY sg.id
  `, [id, userId]);

  const goal = result.rows[0];

  if (!goal) {
    return res.status(404).json(error('Savings goal not found'));
  }

  const goalData = {
    ...goal,
    targetAmount: parseFloat(goal.target_amount),
    currentAmount: parseFloat(goal.current_amount),
    remainingAmount: parseFloat(goal.target_amount) - parseFloat(goal.current_amount),
    progressPercentage: parseFloat(goal.target_amount) > 0 
      ? ((parseFloat(goal.current_amount) / parseFloat(goal.target_amount)) * 100).toFixed(2)
      : '0.00',
    depositCount: parseInt(goal.deposit_count)
  };

  res.json(success(goalData, 'Savings goal retrieved successfully'));
}));

// Create new savings goal
router.post('/', validate(savingsGoalSchema), asyncHandler(async (req, res) => {
  const { name, targetAmount, targetDate } = req.body;
  const userId = req.user.id;

  const goal = await Database.create('savings_goals', {
    id: uuidv4(),
    user_id: userId,
    name,
    target_amount: targetAmount,
    target_date: targetDate || null,
    status: 'active'
  });

  const goalData = {
    ...goal,
    targetAmount: parseFloat(goal.target_amount),
    currentAmount: 0,
    remainingAmount: parseFloat(goal.target_amount),
    progressPercentage: '0.00',
    depositCount: 0
  };

  res.status(201).json(success(goalData, 'Savings goal created successfully'));
}));

// Update savings goal
router.put('/:id', validate(uuidSchema, 'params'), validate(savingsGoalUpdateSchema), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const updateData = req.body;

  // Check if goal exists and belongs to user
  const existingGoal = await Database.query(
    'SELECT id FROM savings_goals WHERE id = $1 AND user_id = $2',
    [id, userId]
  );

  if (existingGoal.rows.length === 0) {
    return res.status(404).json(error('Savings goal not found'));
  }

  // Convert camelCase to snake_case for database
  if (updateData.targetAmount) {
    updateData.target_amount = updateData.targetAmount;
    delete updateData.targetAmount;
  }
  if (updateData.targetDate) {
    updateData.target_date = updateData.targetDate;
    delete updateData.targetDate;
  }

  const updatedGoal = await Database.update('savings_goals', id, updateData);

  // Get updated goal with current amount
  const goalResult = await Database.query(`
    SELECT 
      sg.*,
      COALESCE(SUM(gd.amount), 0) as current_amount,
      COUNT(gd.id) as deposit_count
    FROM savings_goals sg
    LEFT JOIN goal_deposits gd ON sg.id = gd.goal_id
    WHERE sg.id = $1
    GROUP BY sg.id
  `, [id]);

  const goalData = {
    ...goalResult.rows[0],
    targetAmount: parseFloat(goalResult.rows[0].target_amount),
    currentAmount: parseFloat(goalResult.rows[0].current_amount),
    remainingAmount: parseFloat(goalResult.rows[0].target_amount) - parseFloat(goalResult.rows[0].current_amount),
    progressPercentage: parseFloat(goalResult.rows[0].target_amount) > 0 
      ? ((parseFloat(goalResult.rows[0].current_amount) / parseFloat(goalResult.rows[0].target_amount)) * 100).toFixed(2)
      : '0.00',
    depositCount: parseInt(goalResult.rows[0].deposit_count)
  };

  res.json(success(goalData, 'Savings goal updated successfully'));
}));

// Delete savings goal
router.delete('/:id', validate(uuidSchema, 'params'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  // Check if goal has deposits
  const depositCount = await Database.query(
    'SELECT COUNT(*) as count FROM goal_deposits WHERE goal_id = $1',
    [id]
  );

  if (parseInt(depositCount.rows[0].count) > 0) {
    return res.status(400).json(error('Cannot delete savings goal with existing deposits'));
  }

  const result = await Database.query(
    'DELETE FROM savings_goals WHERE id = $1 AND user_id = $2 RETURNING *',
    [id, userId]
  );

  if (result.rows.length === 0) {
    return res.status(404).json(error('Savings goal not found'));
  }

  res.json(success(null, 'Savings goal deleted successfully'));
}));

// Get goal deposits
router.get('/:id/deposits', validate(uuidSchema, 'params'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const { page, limit, offset } = getPaginationParams(req.query);

  // Check if goal exists and belongs to user
  const goalResult = await Database.query(
    'SELECT id FROM savings_goals WHERE id = $1 AND user_id = $2',
    [id, userId]
  );

  if (goalResult.rows.length === 0) {
    return res.status(404).json(error('Savings goal not found'));
  }

  // Get total count
  const totalResult = await Database.query(
    'SELECT COUNT(*) as count FROM goal_deposits WHERE goal_id = $1',
    [id]
  );
  const total = parseInt(totalResult.rows[0].count);

  // Get deposits
  const depositsResult = await Database.query(`
    SELECT 
      gd.*,
      a.name as account_name,
      a.type as account_type
    FROM goal_deposits gd
    JOIN accounts a ON gd.account_id = a.id
    WHERE gd.goal_id = $1
    ORDER BY gd.deposit_date DESC, gd.created_at DESC
    LIMIT $2 OFFSET $3
  `, [id, limit, offset]);

  const deposits = depositsResult.rows.map(deposit => ({
    ...deposit,
    amount: parseFloat(deposit.amount)
  }));

  res.json(paginated(deposits, { page, limit, total }));
}));

// Add deposit to savings goal
router.post('/:id/deposits', validate(uuidSchema, 'params'), validate(goalDepositSchema), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { accountId, amount, depositDate } = req.body;
  const userId = req.user.id;

  // Check if goal exists and belongs to user
  const goalResult = await Database.query(
    'SELECT id, status FROM savings_goals WHERE id = $1 AND user_id = $2',
    [id, userId]
  );

  const goal = goalResult.rows[0];

  if (!goal) {
    return res.status(404).json(error('Savings goal not found'));
  }

  if (goal.status !== 'active') {
    return res.status(400).json(error('Cannot add deposits to inactive goal'));
  }

  // Verify account belongs to user
  const accountResult = await Database.query(
    'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
    [accountId, userId]
  );

  if (accountResult.rows.length === 0) {
    return res.status(400).json(error('Invalid account'));
  }

  const deposit = await Database.create('goal_deposits', {
    id: uuidv4(),
    user_id: userId,
    goal_id: id,
    account_id: accountId,
    amount,
    deposit_date: depositDate
  });

  // Get deposit with account info
  const depositResult = await Database.query(`
    SELECT 
      gd.*,
      a.name as account_name,
      a.type as account_type
    FROM goal_deposits gd
    JOIN accounts a ON gd.account_id = a.id
    WHERE gd.id = $1
  `, [deposit.id]);

  const depositData = {
    ...depositResult.rows[0],
    amount: parseFloat(depositResult.rows[0].amount)
  };

  res.status(201).json(success(depositData, 'Deposit added successfully'));
}));

module.exports = router;
