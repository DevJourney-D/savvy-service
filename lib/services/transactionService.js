const { v4: uuidv4 } = require('uuid');
const db = require('../db');

class TransactionService {
  async createTransaction(userId, transactionData) {
    const { category_id, account_id, amount, type, note, transaction_date } = transactionData;
    
    // Verify that category and account belong to user
    const [categoryCheck, accountCheck] = await Promise.all([
      db.query(
        'SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)',
        [category_id, userId]
      ),
      db.query(
        'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
        [account_id, userId]
      )
    ]);
    
    if (categoryCheck.rows.length === 0) {
      throw new Error('Category not found');
    }
    
    if (accountCheck.rows.length === 0) {
      throw new Error('Account not found');
    }
    
    const result = await db.query(
      `INSERT INTO transactions (id, user_id, category_id, account_id, amount, type, note, transaction_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [uuidv4(), userId, category_id, account_id, amount, type, note, transaction_date]
    );
    
    // Get transaction with related data
    const transactionWithDetails = await this.getTransactionById(userId, result.rows[0].id);
    return transactionWithDetails;
  }

  async getUserTransactions(userId, filters = {}, limit = 50, offset = 0) {
    let query = `
      SELECT t.*, 
             c.name as category_name, c.icon_name, c.color_hex,
             a.name as account_name
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      JOIN accounts a ON t.account_id = a.id
      WHERE t.user_id = $1
    `;
    
    const params = [userId];
    let paramCount = 1;
    
    // Apply filters
    if (filters.type) {
      query += ` AND t.type = $${++paramCount}`;
      params.push(filters.type);
    }
    
    if (filters.category_id) {
      query += ` AND t.category_id = $${++paramCount}`;
      params.push(filters.category_id);
    }
    
    if (filters.account_id) {
      query += ` AND t.account_id = $${++paramCount}`;
      params.push(filters.account_id);
    }
    
    if (filters.start_date) {
      query += ` AND t.transaction_date >= $${++paramCount}`;
      params.push(filters.start_date);
    }
    
    if (filters.end_date) {
      query += ` AND t.transaction_date <= $${++paramCount}`;
      params.push(filters.end_date);
    }
    
    if (filters.min_amount) {
      query += ` AND t.amount >= $${++paramCount}`;
      params.push(filters.min_amount);
    }
    
    if (filters.max_amount) {
      query += ` AND t.amount <= $${++paramCount}`;
      params.push(filters.max_amount);
    }
    
    // ใหม่: ค้นหาจากชื่อหรือหมายเหตุ
    if (filters.search) {
      query += ` AND (t.note ILIKE $${++paramCount} OR c.name ILIKE $${paramCount})`;
      params.push(`%${filters.search}%`);
    }
    
    // เรียงลำดับ
    const sortBy = filters.sort_by || 'transaction_date';
    const sortOrder = filters.sort_order || 'DESC';
    query += ` ORDER BY t.${sortBy} ${sortOrder}`;
    
    query += ` LIMIT $${++paramCount} OFFSET $${++paramCount}`;
    params.push(limit, offset);
    
    const result = await db.query(query, params);
    
    // Get total count
    let countQuery = `
      SELECT COUNT(*) as total
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      JOIN accounts a ON t.account_id = a.id
      WHERE t.user_id = $1
    `;
    
    const countParams = [userId];
    let countParamCount = 1;
    
    // Apply same filters for count
    if (filters.type) {
      countQuery += ` AND t.type = $${++countParamCount}`;
      countParams.push(filters.type);
    }
    
    if (filters.category_id) {
      countQuery += ` AND t.category_id = $${++countParamCount}`;
      countParams.push(filters.category_id);
    }
    
    if (filters.account_id) {
      countQuery += ` AND t.account_id = $${++countParamCount}`;
      countParams.push(filters.account_id);
    }
    
    if (filters.start_date) {
      countQuery += ` AND t.transaction_date >= $${++countParamCount}`;
      countParams.push(filters.start_date);
    }
    
    if (filters.end_date) {
      countQuery += ` AND t.transaction_date <= $${++countParamCount}`;
      countParams.push(filters.end_date);
    }
    
    if (filters.min_amount) {
      countQuery += ` AND t.amount >= $${++countParamCount}`;
      countParams.push(filters.min_amount);
    }
    
    if (filters.max_amount) {
      countQuery += ` AND t.amount <= $${++countParamCount}`;
      countParams.push(filters.max_amount);
    }
    
    if (filters.search) {
      countQuery += ` AND (t.note ILIKE $${++countParamCount} OR c.name ILIKE $${countParamCount})`;
      countParams.push(`%${filters.search}%`);
    }
    
    const countResult = await db.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].total);
    
    return {
      transactions: result.rows,
      pagination: {
        total,
        limit,
        offset,
        totalPages: Math.ceil(total / limit),
        currentPage: Math.floor(offset / limit) + 1,
        hasNext: offset + limit < total,
        hasPrev: offset > 0
      }
    };
  }

  async getTransactionById(userId, transactionId) {
    const result = await db.query(
      `SELECT t.*, 
             c.name as category_name, c.icon_name, c.color_hex,
             a.name as account_name
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       JOIN accounts a ON t.account_id = a.id
       WHERE t.user_id = $1 AND t.id = $2`,
      [userId, transactionId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Transaction not found');
    }
    
    return result.rows[0];
  }

  async updateTransaction(userId, transactionId, updateData) {
    const { category_id, account_id, amount, type, note, transaction_date } = updateData;
    
    // Verify ownership
    const transactionCheck = await db.query(
      'SELECT id FROM transactions WHERE id = $1 AND user_id = $2',
      [transactionId, userId]
    );
    
    if (transactionCheck.rows.length === 0) {
      throw new Error('Transaction not found');
    }
    
    // Verify category and account if provided
    if (category_id) {
      const categoryCheck = await db.query(
        'SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)',
        [category_id, userId]
      );
      
      if (categoryCheck.rows.length === 0) {
        throw new Error('Category not found');
      }
    }
    
    if (account_id) {
      const accountCheck = await db.query(
        'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
        [account_id, userId]
      );
      
      if (accountCheck.rows.length === 0) {
        throw new Error('Account not found');
      }
    }
    
    const result = await db.query(
      `UPDATE transactions 
       SET category_id = COALESCE($3, category_id),
           account_id = COALESCE($4, account_id),
           amount = COALESCE($5, amount),
           type = COALESCE($6, type),
           note = COALESCE($7, note),
           transaction_date = COALESCE($8, transaction_date),
           updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [transactionId, userId, category_id, account_id, amount, type, note, transaction_date]
    );
    
    // Get transaction with related data
    const transactionWithDetails = await this.getTransactionById(userId, result.rows[0].id);
    return transactionWithDetails;
  }

  async deleteTransaction(userId, transactionId) {
    const result = await db.query(
      'DELETE FROM transactions WHERE id = $1 AND user_id = $2 RETURNING id',
      [transactionId, userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Transaction not found');
    }
    
    return { message: 'Transaction deleted successfully' };
  }

  async getTransactionSummary(userId, filters = {}) {
    let query = `
      SELECT 
        COUNT(*) as total_transactions,
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expenses,
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END), 0) as net_amount
      FROM transactions
      WHERE user_id = $1
    `;
    
    const params = [userId];
    let paramIndex = 2;
    
    // Apply date filters
    if (filters.start_date) {
      query += ` AND transaction_date >= $${paramIndex}`;
      params.push(filters.start_date);
      paramIndex++;
    }
    
    if (filters.end_date) {
      query += ` AND transaction_date <= $${paramIndex}`;
      params.push(filters.end_date);
      paramIndex++;
    }
    
    const result = await db.query(query, params);
    return result.rows[0];
  }

  async getCategoryBreakdown(userId, filters = {}) {
    let query = `
      SELECT 
        c.id,
        c.name,
        c.icon_name,
        c.color_hex,
        t.type,
        COUNT(t.id) as transaction_count,
        SUM(t.amount) as total_amount
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = $1
    `;
    
    const params = [userId];
    let paramIndex = 2;
    
    // Apply filters
    if (filters.type) {
      query += ` AND t.type = $${paramIndex}`;
      params.push(filters.type);
      paramIndex++;
    }
    
    if (filters.start_date) {
      query += ` AND t.transaction_date >= $${paramIndex}`;
      params.push(filters.start_date);
      paramIndex++;
    }
    
    if (filters.end_date) {
      query += ` AND t.transaction_date <= $${paramIndex}`;
      params.push(filters.end_date);
      paramIndex++;
    }
    
    query += `
      GROUP BY c.id, c.name, c.icon_name, c.color_hex, t.type
      ORDER BY total_amount DESC
    `;
    
    const result = await db.query(query, params);
    return result.rows;
  }
  
  // ใหม่: ข้อมูลสำหรับ Pie Chart
  async getPieChartData(userId, filters = {}) {
    let query = `
      SELECT c.name as category_name, 
             c.color_hex,
             c.icon_name,
             SUM(t.amount) as total_amount,
             COUNT(t.id) as transaction_count
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = $1
    `;
    
    const params = [userId];
    let paramCount = 1;
    
    if (filters.type) {
      query += ` AND t.type = $${++paramCount}`;
      params.push(filters.type);
    }
    
    if (filters.start_date) {
      query += ` AND t.transaction_date >= $${++paramCount}`;
      params.push(filters.start_date);
    }
    
    if (filters.end_date) {
      query += ` AND t.transaction_date <= $${++paramCount}`;
      params.push(filters.end_date);
    }
    
    query += ` 
      GROUP BY c.id, c.name, c.color_hex, c.icon_name
      ORDER BY total_amount DESC
    `;
    
    const result = await db.query(query, params);
    
    // คำนวณเปอร์เซ็นต์
    const totalAmount = result.rows.reduce((sum, row) => sum + parseFloat(row.total_amount), 0);
    
    return result.rows.map(row => ({
      category_name: row.category_name,
      color_hex: row.color_hex,
      icon_name: row.icon_name,
      total_amount: parseFloat(row.total_amount),
      transaction_count: parseInt(row.transaction_count),
      percentage: totalAmount > 0 ? ((parseFloat(row.total_amount) / totalAmount) * 100).toFixed(1) : 0
    }));
  }
  
  // ใหม่: ข้อมูลสำหรับ Bar Chart (รายเดือน)
  async getBarChartData(userId, year) {
    const query = `
      SELECT 
        EXTRACT(MONTH FROM t.transaction_date) as month,
        t.type,
        SUM(t.amount) as total_amount
      FROM transactions t
      WHERE t.user_id = $1 
        AND EXTRACT(YEAR FROM t.transaction_date) = $2
      GROUP BY EXTRACT(MONTH FROM t.transaction_date), t.type
      ORDER BY month
    `;
    
    const result = await db.query(query, [userId, year]);
    
    // จัดรูปแบบข้อมูลสำหรับ Chart
    const monthNames = [
      'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
      'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
    ];
    
    const monthlyData = {};
    
    // เตรียมข้อมูลเปล่าสำหรับทุกเดือน
    for (let i = 1; i <= 12; i++) {
      monthlyData[i] = {
        month: i,
        month_name: monthNames[i - 1],
        income: 0,
        expense: 0,
        net: 0
      };
    }
    
    // ใส่ข้อมูลจริง
    result.rows.forEach(row => {
      const month = parseInt(row.month);
      if (row.type === 'income') {
        monthlyData[month].income = parseFloat(row.total_amount);
      } else if (row.type === 'expense') {
        monthlyData[month].expense = parseFloat(row.total_amount);
      }
    });
    
    // คำนวณ net (รายรับ - รายจ่าย)
    Object.values(monthlyData).forEach(data => {
      data.net = data.income - data.expense;
    });
    
    return Object.values(monthlyData);
  }
  
  // ใหม่: วิเคราะห์แนวโน้ม
  async getTrendAnalysis(userId, filters = {}) {
    const period = filters.period || 'monthly';
    
    let groupBy, dateFormat;
    if (period === 'daily') {
      groupBy = 'DATE(t.transaction_date)';
      dateFormat = 'YYYY-MM-DD';
    } else if (period === 'weekly') {
      groupBy = 'DATE_TRUNC(\'week\', t.transaction_date)';
      dateFormat = 'YYYY-"W"WW';
    } else {
      groupBy = 'DATE_TRUNC(\'month\', t.transaction_date)';
      dateFormat = 'YYYY-MM';
    }
    
    let query = `
      SELECT 
        ${groupBy} as period,
        t.type,
        SUM(t.amount) as total_amount,
        COUNT(t.id) as transaction_count,
        AVG(t.amount) as avg_amount
      FROM transactions t
      WHERE t.user_id = $1
    `;
    
    const params = [userId];
    let paramCount = 1;
    
    if (filters.start_date) {
      query += ` AND t.transaction_date >= $${++paramCount}`;
      params.push(filters.start_date);
    }
    
    if (filters.end_date) {
      query += ` AND t.transaction_date <= $${++paramCount}`;
      params.push(filters.end_date);
    }
    
    query += ` 
      GROUP BY ${groupBy}, t.type
      ORDER BY period DESC
    `;
    
    const result = await db.query(query, params);
    
    // จัดรูปแบบข้อมูล
    const trendData = {};
    
    result.rows.forEach(row => {
      const periodKey = row.period.toISOString().split('T')[0];
      
      if (!trendData[periodKey]) {
        trendData[periodKey] = {
          period: periodKey,
          income: 0,
          expense: 0,
          income_count: 0,
          expense_count: 0,
          income_avg: 0,
          expense_avg: 0
        };
      }
      
      if (row.type === 'income') {
        trendData[periodKey].income = parseFloat(row.total_amount);
        trendData[periodKey].income_count = parseInt(row.transaction_count);
        trendData[periodKey].income_avg = parseFloat(row.avg_amount);
      } else if (row.type === 'expense') {
        trendData[periodKey].expense = parseFloat(row.total_amount);
        trendData[periodKey].expense_count = parseInt(row.transaction_count);
        trendData[periodKey].expense_avg = parseFloat(row.avg_amount);
      }
    });
    
    return Object.values(trendData).map(data => ({
      ...data,
      net: data.income - data.expense,
      savings_rate: data.income > 0 ? ((data.net / data.income) * 100).toFixed(1) : 0
    }));
  }
}

module.exports = new TransactionService();
