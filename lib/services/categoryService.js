const { v4: uuidv4 } = require('uuid');
const db = require('../db');

class CategoryService {
  async createCategory(userId, categoryData) {
    const { name, type, icon_name, color_hex } = categoryData;
    
    const result = await db.query(
      `INSERT INTO categories (id, user_id, name, type, icon_name, color_hex)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [uuidv4(), userId, name, type, icon_name, color_hex]
    );
    
    return result.rows[0];
  }

  async getUserCategories(userId, filters = {}) {
    const includeDefault = filters.include_default !== false;
    const includeArchived = filters.include_archived === true;
    
    let query = `
      SELECT c.*, 
             COUNT(t.id) as transaction_count,
             COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0) as total_spent,
             COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0) as total_income
      FROM categories c
      LEFT JOIN transactions t ON c.id = t.category_id
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 0;
    
    // Archive filter
    if (!includeArchived) {
      query += ` AND c.is_archived = false`;
    }
    
    // User/Default filter
    if (includeDefault) {
      query += ` AND (c.user_id = $${++paramCount} OR c.user_id IS NULL)`;
      params.push(userId);
    } else {
      query += ` AND c.user_id = $${++paramCount}`;
      params.push(userId);
    }
    
    // Type filter
    if (filters.type) {
      query += ` AND c.type = $${++paramCount}`;
      params.push(filters.type);
    }
    
    // Search filter
    if (filters.search) {
      query += ` AND c.name ILIKE $${++paramCount}`;
      params.push(`%${filters.search}%`);
    }
    
    query += `
      GROUP BY c.id, c.name, c.type, c.icon_name, c.color_hex, c.is_archived, c.created_at, c.updated_at, c.user_id
      ORDER BY c.created_at DESC
    `;
    
    const result = await db.query(query, params);
    return result.rows.map(row => ({
      ...row,
      transaction_count: parseInt(row.transaction_count),
      total_spent: parseFloat(row.total_spent),
      total_income: parseFloat(row.total_income),
      is_default: row.user_id === null
    }));
  }

  async getCategoryById(userId, categoryId) {
    const result = await db.query(
      `SELECT c.*, 
             COUNT(t.id) as transaction_count,
             COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0) as total_spent,
             COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0) as total_income
       FROM categories c
       LEFT JOIN transactions t ON c.id = t.category_id
       WHERE c.id = $1 AND (c.user_id = $2 OR c.user_id IS NULL) AND c.is_archived = false
       GROUP BY c.id, c.name, c.type, c.icon_name, c.color_hex, c.is_archived, c.created_at, c.updated_at`,
      [categoryId, userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Category not found');
    }
    
    return result.rows[0];
  }

  async updateCategory(userId, categoryId, updateData) {
    const { name, icon_name, color_hex } = updateData;
    
    // Check if user owns this category
    const categoryCheck = await db.query(
      'SELECT id FROM categories WHERE id = $1 AND user_id = $2',
      [categoryId, userId]
    );
    
    if (categoryCheck.rows.length === 0) {
      throw new Error('Category not found or not owned by user');
    }
    
    const result = await db.query(
      `UPDATE categories 
       SET name = COALESCE($3, name),
           icon_name = COALESCE($4, icon_name),
           color_hex = COALESCE($5, color_hex),
           updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [categoryId, userId, name, icon_name, color_hex]
    );
    
    return result.rows[0];
  }

  async archiveCategory(userId, categoryId) {
    // Check if user owns this category
    const categoryCheck = await db.query(
      'SELECT id FROM categories WHERE id = $1 AND user_id = $2',
      [categoryId, userId]
    );
    
    if (categoryCheck.rows.length === 0) {
      throw new Error('Category not found or not owned by user');
    }
    
    const result = await db.query(
      `UPDATE categories 
       SET is_archived = true, updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [categoryId, userId]
    );
    
    return result.rows[0];
  }
  
  // ใหม่: สถิติการใช้งานหมวดหมู่
  async getCategoryStats(userId, categoryId, filters = {}) {
    let query = `
      SELECT 
        COUNT(t.id) as total_transactions,
        COALESCE(SUM(t.amount), 0) as total_amount,
        COALESCE(AVG(t.amount), 0) as avg_amount,
        COALESCE(MIN(t.amount), 0) as min_amount,
        COALESCE(MAX(t.amount), 0) as max_amount,
        DATE_TRUNC('month', t.transaction_date) as month,
        COUNT(DISTINCT DATE(t.transaction_date)) as active_days
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = $1 AND t.category_id = $2
    `;
    
    const params = [userId, categoryId];
    let paramCount = 2;
    
    if (filters.start_date) {
      query += ` AND t.transaction_date >= $${++paramCount}`;
      params.push(filters.start_date);
    }
    
    if (filters.end_date) {
      query += ` AND t.transaction_date <= $${++paramCount}`;
      params.push(filters.end_date);
    }
    
    query += ` GROUP BY DATE_TRUNC('month', t.transaction_date) ORDER BY month DESC`;
    
    const result = await db.query(query, params);
    
    // สรุปสถิติรวม
    const summaryQuery = `
      SELECT 
        COUNT(t.id) as total_transactions,
        COALESCE(SUM(t.amount), 0) as total_amount,
        COALESCE(AVG(t.amount), 0) as avg_amount,
        COALESCE(MIN(t.amount), 0) as min_amount,
        COALESCE(MAX(t.amount), 0) as max_amount,
        COUNT(DISTINCT DATE(t.transaction_date)) as active_days,
        MIN(t.transaction_date) as first_transaction,
        MAX(t.transaction_date) as last_transaction
      FROM transactions t
      WHERE t.user_id = $1 AND t.category_id = $2
    `;
    
    const summaryParams = [userId, categoryId];
    let summaryParamCount = 2;
    
    if (filters.start_date) {
      summaryQuery += ` AND t.transaction_date >= $${++summaryParamCount}`;
      summaryParams.push(filters.start_date);
    }
    
    if (filters.end_date) {
      summaryQuery += ` AND t.transaction_date <= $${++summaryParamCount}`;
      summaryParams.push(filters.end_date);
    }
    
    const summaryResult = await db.query(summaryQuery, summaryParams);
    
    return {
      summary: {
        ...summaryResult.rows[0],
        total_transactions: parseInt(summaryResult.rows[0].total_transactions),
        total_amount: parseFloat(summaryResult.rows[0].total_amount),
        avg_amount: parseFloat(summaryResult.rows[0].avg_amount),
        min_amount: parseFloat(summaryResult.rows[0].min_amount),
        max_amount: parseFloat(summaryResult.rows[0].max_amount),
        active_days: parseInt(summaryResult.rows[0].active_days)
      },
      monthly_breakdown: result.rows.map(row => ({
        month: row.month,
        total_transactions: parseInt(row.total_transactions),
        total_amount: parseFloat(row.total_amount),
        avg_amount: parseFloat(row.avg_amount),
        min_amount: parseFloat(row.min_amount),
        max_amount: parseFloat(row.max_amount),
        active_days: parseInt(row.active_days)
      }))
    };
  }
  
  // ใหม่: คืนสถานะหมวดหมู่
  async restoreCategory(userId, categoryId) {
    // Check if category belongs to user and is archived
    const categoryCheck = await db.query(
      'SELECT id, is_archived FROM categories WHERE id = $1 AND user_id = $2',
      [categoryId, userId]
    );
    
    if (categoryCheck.rows.length === 0) {
      throw new Error('Category not found');
    }
    
    if (!categoryCheck.rows[0].is_archived) {
      throw new Error('Category is not archived');
    }
    
    const result = await db.query(
      `UPDATE categories 
       SET is_archived = false, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [categoryId, userId]
    );
    
    return result.rows[0];
  }

  async getCategoryTransactions(userId, categoryId, limit = 50, offset = 0) {
    const result = await db.query(
      `SELECT t.*, a.name as account_name
       FROM transactions t
       JOIN accounts a ON t.account_id = a.id
       WHERE t.user_id = $1 AND t.category_id = $2
       ORDER BY t.transaction_date DESC, t.created_at DESC
       LIMIT $3 OFFSET $4`,
      [userId, categoryId, limit, offset]
    );
    
    return result.rows;
  }

  async getDefaultCategories() {
    const result = await db.query(
      `SELECT * FROM categories 
       WHERE user_id IS NULL AND is_archived = false
       ORDER BY type, name`
    );
    
    return result.rows;
  }
}

module.exports = new CategoryService();
