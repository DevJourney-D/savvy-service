const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { authMiddleware } = require('../lib/auth');
const Database = require('../lib/database');
const { validate, recurringTransactionSchema, recurringTransactionUpdateSchema, uuidSchema } = require('../lib/validation');
const { success, error, asyncHandler, getPaginationParams, paginated, getNextExecutionDate } = require('../lib/utils');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// Get all recurring transactions for user
router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, offset } = getPaginationParams(req.query);
  const { isActive, type, frequency } = req.query;
  const userId = req.user.id;

  let whereClause = 'rt.user_id = $1';
  const params = [userId];
  let paramIndex = 2;

  if (isActive !== undefined) {
    whereClause += ` AND rt.is_active = $${paramIndex}`;
    params.push(isActive === 'true');
    paramIndex++;
  }

  if (type) {
    whereClause += ` AND rt.type = $${paramIndex}`;
    params.push(type);
    paramIndex++;
  }

  if (frequency) {
    whereClause += ` AND rt.frequency = $${paramIndex}`;
    params.push(frequency);
    paramIndex++;
  }

  // Get total count
  const totalResult = await Database.query(
    `SELECT COUNT(*) as count FROM recurring_transactions rt WHERE ${whereClause}`,
    params
  );
  const total = parseInt(totalResult.rows[0].count);

  // Get recurring transactions with related data
  const transactionsResult = await Database.query(`
    SELECT 
      rt.*,
      c.name as category_name,
      c.type as category_type,
      c.icon_name as category_icon,
      c.color_hex as category_color,
      a.name as account_name,
      a.type as account_type
    FROM recurring_transactions rt
    JOIN categories c ON rt.category_id = c.id
    JOIN accounts a ON rt.account_id = a.id
    WHERE ${whereClause}
    ORDER BY rt.next_execution_date ASC, rt.created_at DESC
    LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
  `, [...params, limit, offset]);

  const transactions = transactionsResult.rows.map(transaction => ({
    ...transaction,
    amount: parseFloat(transaction.amount)
  }));

  res.json(paginated(transactions, { page, limit, total }));
}));

// Get recurring transaction by ID
router.get('/:id', validate(uuidSchema, 'params'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  const result = await Database.query(`
    SELECT 
      rt.*,
      c.name as category_name,
      c.type as category_type,
      c.icon_name as category_icon,
      c.color_hex as category_color,
      a.name as account_name,
      a.type as account_type
    FROM recurring_transactions rt
    JOIN categories c ON rt.category_id = c.id
    JOIN accounts a ON rt.account_id = a.id
    WHERE rt.id = $1 AND rt.user_id = $2
  `, [id, userId]);

  const transaction = result.rows[0];

  if (!transaction) {
    return res.status(404).json(error('Recurring transaction not found'));
  }

  const transactionData = {
    ...transaction,
    amount: parseFloat(transaction.amount)
  };

  res.json(success(transactionData, 'Recurring transaction retrieved successfully'));
}));

// Create new recurring transaction
router.post('/', validate(recurringTransactionSchema), asyncHandler(async (req, res) => {
  const { 
    categoryId, 
    accountId, 
    amount, 
    type, 
    note, 
    frequency, 
    startDate, 
    endDate, 
    autoExecute, 
    remainingExecutions 
  } = req.body;
  const userId = req.user.id;

  // Verify category belongs to user or is global
  const categoryResult = await Database.query(
    'SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)',
    [categoryId, userId]
  );

  if (categoryResult.rows.length === 0) {
    return res.status(400).json(error('Invalid category'));
  }

  // Verify account belongs to user
  const accountResult = await Database.query(
    'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
    [accountId, userId]
  );

  if (accountResult.rows.length === 0) {
    return res.status(400).json(error('Invalid account'));
  }

  // Calculate next execution date
  const nextExecutionDate = getNextExecutionDate(new Date(startDate), frequency);

  const transaction = await Database.create('recurring_transactions', {
    id: uuidv4(),
    user_id: userId,
    category_id: categoryId,
    account_id: accountId,
    amount,
    type,
    note: note || null,
    frequency,
    start_date: startDate,
    end_date: endDate || null,
    next_execution_date: nextExecutionDate,
    auto_execute: autoExecute || false,
    remaining_executions: remainingExecutions || null
  });

  // Get transaction with related data
  const transactionResult = await Database.query(`
    SELECT 
      rt.*,
      c.name as category_name,
      c.type as category_type,
      c.icon_name as category_icon,
      c.color_hex as category_color,
      a.name as account_name,
      a.type as account_type
    FROM recurring_transactions rt
    JOIN categories c ON rt.category_id = c.id
    JOIN accounts a ON rt.account_id = a.id
    WHERE rt.id = $1
  `, [transaction.id]);

  const transactionData = {
    ...transactionResult.rows[0],
    amount: parseFloat(transactionResult.rows[0].amount)
  };

  res.status(201).json(success(transactionData, 'Recurring transaction created successfully'));
}));

// Update recurring transaction
router.put('/:id', validate(uuidSchema, 'params'), validate(recurringTransactionUpdateSchema), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const updateData = req.body;

  // Check if transaction exists and belongs to user
  const existingTransaction = await Database.query(
    'SELECT id, frequency, start_date FROM recurring_transactions WHERE id = $1 AND user_id = $2',
    [id, userId]
  );

  if (existingTransaction.rows.length === 0) {
    return res.status(404).json(error('Recurring transaction not found'));
  }

  const existing = existingTransaction.rows[0];

  // Verify category if provided
  if (updateData.categoryId) {
    const categoryResult = await Database.query(
      'SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)',
      [updateData.categoryId, userId]
    );

    if (categoryResult.rows.length === 0) {
      return res.status(400).json(error('Invalid category'));
    }

    updateData.category_id = updateData.categoryId;
    delete updateData.categoryId;
  }

  // Verify account if provided
  if (updateData.accountId) {
    const accountResult = await Database.query(
      'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
      [updateData.accountId, userId]
    );

    if (accountResult.rows.length === 0) {
      return res.status(400).json(error('Invalid account'));
    }

    updateData.account_id = updateData.accountId;
    delete updateData.accountId;
  }

  // Convert camelCase to snake_case for database
  if (updateData.startDate) {
    updateData.start_date = updateData.startDate;
    delete updateData.startDate;
  }
  if (updateData.endDate) {
    updateData.end_date = updateData.endDate;
    delete updateData.endDate;
  }
  if (updateData.isActive !== undefined) {
    updateData.is_active = updateData.isActive;
    delete updateData.isActive;
  }
  if (updateData.autoExecute !== undefined) {
    updateData.auto_execute = updateData.autoExecute;
    delete updateData.autoExecute;
  }
  if (updateData.remainingExecutions !== undefined) {
    updateData.remaining_executions = updateData.remainingExecutions;
    delete updateData.remainingExecutions;
  }

  // Recalculate next execution date if frequency or start date changed
  if (updateData.frequency || updateData.start_date) {
    const newFrequency = updateData.frequency || existing.frequency;
    const newStartDate = updateData.start_date || existing.start_date;
    updateData.next_execution_date = getNextExecutionDate(new Date(newStartDate), newFrequency);
  }

  const updatedTransaction = await Database.update('recurring_transactions', id, updateData);

  // Get updated transaction with related data
  const transactionResult = await Database.query(`
    SELECT 
      rt.*,
      c.name as category_name,
      c.type as category_type,
      c.icon_name as category_icon,
      c.color_hex as category_color,
      a.name as account_name,
      a.type as account_type
    FROM recurring_transactions rt
    JOIN categories c ON rt.category_id = c.id
    JOIN accounts a ON rt.account_id = a.id
    WHERE rt.id = $1
  `, [id]);

  const transactionData = {
    ...transactionResult.rows[0],
    amount: parseFloat(transactionResult.rows[0].amount)
  };

  res.json(success(transactionData, 'Recurring transaction updated successfully'));
}));

// Delete recurring transaction
router.delete('/:id', validate(uuidSchema, 'params'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  const result = await Database.query(
    'DELETE FROM recurring_transactions WHERE id = $1 AND user_id = $2 RETURNING *',
    [id, userId]
  );

  if (result.rows.length === 0) {
    return res.status(404).json(error('Recurring transaction not found'));
  }

  res.json(success(null, 'Recurring transaction deleted successfully'));
}));

// Execute recurring transaction manually
router.post('/:id/execute', validate(uuidSchema, 'params'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const { executionDate } = req.body;

  // Get recurring transaction
  const transactionResult = await Database.query(`
    SELECT * FROM recurring_transactions 
    WHERE id = $1 AND user_id = $2 AND is_active = true
  `, [id, userId]);

  const recurringTransaction = transactionResult.rows[0];

  if (!recurringTransaction) {
    return res.status(404).json(error('Active recurring transaction not found'));
  }

  // Create actual transaction
  const actualTransaction = await Database.create('transactions', {
    id: uuidv4(),
    user_id: userId,
    category_id: recurringTransaction.category_id,
    account_id: recurringTransaction.account_id,
    amount: recurringTransaction.amount,
    type: recurringTransaction.type,
    note: recurringTransaction.note,
    transaction_date: executionDate || new Date().toISOString().split('T')[0]
  });

  // Update recurring transaction
  const updateData = {
    last_execution_date: new Date(),
    next_execution_date: getNextExecutionDate(new Date(), recurringTransaction.frequency)
  };

  // Handle remaining executions
  if (recurringTransaction.remaining_executions !== null) {
    const newRemaining = recurringTransaction.remaining_executions - 1;
    updateData.remaining_executions = newRemaining;
    
    if (newRemaining <= 0) {
      updateData.is_active = false;
    }
  }

  await Database.update('recurring_transactions', id, updateData);

  // Get created transaction with related data
  const createdTransactionResult = await Database.query(`
    SELECT 
      t.*,
      c.name as category_name,
      c.type as category_type,
      c.icon_name as category_icon,
      a.name as account_name
    FROM transactions t
    JOIN categories c ON t.category_id = c.id
    JOIN accounts a ON t.account_id = a.id
    WHERE t.id = $1
  `, [actualTransaction.id]);

  const transactionData = {
    ...createdTransactionResult.rows[0],
    amount: parseFloat(createdTransactionResult.rows[0].amount)
  };

  res.json(success(transactionData, 'Recurring transaction executed successfully'));
}));

// Get upcoming executions
router.get('/upcoming', asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { limit = 10 } = req.query;

  const upcomingResult = await Database.query(`
    SELECT 
      rt.*,
      c.name as category_name,
      c.type as category_type,
      c.icon_name as category_icon,
      c.color_hex as category_color,
      a.name as account_name,
      a.type as account_type
    FROM recurring_transactions rt
    JOIN categories c ON rt.category_id = c.id
    JOIN accounts a ON rt.account_id = a.id
    WHERE rt.user_id = $1 
      AND rt.is_active = true
      AND (rt.end_date IS NULL OR rt.end_date >= CURRENT_DATE)
      AND (rt.remaining_executions IS NULL OR rt.remaining_executions > 0)
    ORDER BY rt.next_execution_date ASC
    LIMIT $2
  `, [userId, limit]);

  const upcoming = upcomingResult.rows.map(transaction => ({
    ...transaction,
    amount: parseFloat(transaction.amount)
  }));

  res.json(success(upcoming, 'Upcoming recurring transactions retrieved successfully'));
}));

module.exports = router;
