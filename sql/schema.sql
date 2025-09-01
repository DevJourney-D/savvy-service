-- Complete Database Schema for Savvy Service MVP + Advanced Features
-- Run this script to set up the database

-- Create custom types
CREATE TYPE account_type AS ENUM ('checking', 'savings', 'credit', 'investment', 'cash');
CREATE TYPE transaction_type AS ENUM ('income', 'expense');
CREATE TYPE category_type AS ENUM ('income', 'expense');
CREATE TYPE goal_status AS ENUM ('active', 'completed', 'paused', 'cancelled');
CREATE TYPE recurring_frequency AS ENUM ('daily', 'weekly', 'monthly', 'yearly');
CREATE TYPE insight_type AS ENUM ('spending_anomaly', 'savings_tip', 'budget_warning', 'goal_progress');

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR UNIQUE NOT NULL,
  password_hash VARCHAR NOT NULL,
  display_name VARCHAR,
  currency_preference VARCHAR DEFAULT 'THB',
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_login_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Categories table
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id), -- NULL for default categories
  name VARCHAR NOT NULL,
  type category_type NOT NULL,
  icon_name VARCHAR,
  color_hex VARCHAR,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Accounts table
CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  name VARCHAR NOT NULL,
  type account_type NOT NULL,
  initial_balance NUMERIC NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Recurring Transactions table
CREATE TABLE IF NOT EXISTS recurring_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  category_id UUID NOT NULL REFERENCES categories(id),
  account_id UUID NOT NULL REFERENCES accounts(id),
  amount NUMERIC NOT NULL,
  type transaction_type NOT NULL,
  description VARCHAR NOT NULL,
  frequency recurring_frequency NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE,
  day_of_month INTEGER, -- For monthly frequency
  day_of_week INTEGER, -- For weekly frequency (0=Sunday, 6=Saturday)
  next_execution_date DATE NOT NULL,
  last_execution_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Transactions table
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  category_id UUID NOT NULL REFERENCES categories(id),
  account_id UUID NOT NULL REFERENCES accounts(id),
  recurring_transaction_id UUID REFERENCES recurring_transactions(id), -- NULL for manual transactions
  amount NUMERIC NOT NULL,
  type transaction_type NOT NULL,
  note TEXT,
  transaction_date DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Budgets table
CREATE TABLE IF NOT EXISTS budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  category_id UUID NOT NULL REFERENCES categories(id),
  amount NUMERIC NOT NULL CHECK (amount > 0),
  spent_amount NUMERIC NOT NULL DEFAULT 0, -- Calculated field
  period VARCHAR NOT NULL CHECK (period IN ('monthly', 'yearly')),
  month INTEGER, -- 1-12 for monthly budgets
  year INTEGER NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Savings Goals table
CREATE TABLE IF NOT EXISTS savings_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  title VARCHAR NOT NULL,
  description TEXT,
  target_amount NUMERIC NOT NULL CHECK (target_amount > 0),
  current_amount NUMERIC NOT NULL DEFAULT 0,
  target_date DATE,
  category VARCHAR DEFAULT 'other', -- travel, emergency, home, car, education, other
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Goal Deposits table
CREATE TABLE IF NOT EXISTS goal_deposits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  note TEXT,
  deposit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- AI Insights table
CREATE TABLE IF NOT EXISTS insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  type insight_type NOT NULL,
  title VARCHAR NOT NULL,
  message TEXT NOT NULL,
  data JSONB, -- Additional data for the insight
  priority INTEGER NOT NULL DEFAULT 1, -- 1=low, 2=medium, 3=high
  is_read BOOLEAN NOT NULL DEFAULT false,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Spending Patterns table (for AI analysis)
CREATE TABLE IF NOT EXISTS spending_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  category_id UUID NOT NULL REFERENCES categories(id),
  pattern_type VARCHAR NOT NULL, -- weekly, monthly, seasonal
  pattern_data JSONB NOT NULL,
  confidence_score NUMERIC NOT NULL DEFAULT 0,
  last_updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Spending Anomalies table
CREATE TABLE IF NOT EXISTS spending_anomalies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  category_id UUID NOT NULL REFERENCES categories(id),
  amount NUMERIC NOT NULL,
  expected_amount NUMERIC NOT NULL,
  deviation_percentage NUMERIC NOT NULL,
  detection_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_acknowledged BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories(user_id);
CREATE INDEX IF NOT EXISTS idx_categories_type ON categories(type);
CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON budgets(user_id);
CREATE INDEX IF NOT EXISTS idx_budgets_period ON budgets(month, year);
CREATE INDEX IF NOT EXISTS idx_savings_goals_user_id ON savings_goals(user_id);
CREATE INDEX IF NOT EXISTS idx_goal_deposits_goal_id ON goal_deposits(goal_id);
CREATE INDEX IF NOT EXISTS idx_recurring_transactions_user_id ON recurring_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_recurring_transactions_next_execution ON recurring_transactions(next_execution_date);
CREATE INDEX IF NOT EXISTS idx_insights_user_id ON insights(user_id);
CREATE INDEX IF NOT EXISTS idx_insights_type ON insights(type);
CREATE INDEX IF NOT EXISTS idx_spending_patterns_user_id ON spending_patterns(user_id);
CREATE INDEX IF NOT EXISTS idx_spending_anomalies_user_id ON spending_anomalies(user_id);

-- Functions for updating timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for auto-updating timestamps
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_accounts_updated_at BEFORE UPDATE ON accounts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_budgets_updated_at BEFORE UPDATE ON budgets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_savings_goals_updated_at BEFORE UPDATE ON savings_goals FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_recurring_transactions_updated_at BEFORE UPDATE ON recurring_transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, transaction_date);
CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories(user_id);
CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON budgets(user_id);

-- Insert default categories
INSERT INTO categories (id, user_id, name, type, icon_name, color_hex, is_archived, created_at, updated_at) VALUES
-- Income Categories
(gen_random_uuid(), NULL, 'เงินเดือน', 'income', 'salary', '#4CAF50', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'รายได้เสริม', 'income', 'side-job', '#8BC34A', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'โบนัส', 'income', 'bonus', '#CDDC39', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'เงินปันผล', 'income', 'dividend', '#FFC107', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'อื่นๆ', 'income', 'other', '#FF9800', false, NOW(), NOW()),

-- Expense Categories
(gen_random_uuid(), NULL, 'อาหาร', 'expense', 'food', '#FF5722', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'เดินทาง', 'expense', 'transport', '#2196F3', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'ช้อปปิ้ง', 'expense', 'shopping', '#E91E63', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'ค่าใช้จ่ายในบ้าน', 'expense', 'home', '#9C27B0', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'สุขภาพ', 'expense', 'health', '#00BCD4', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'การศึกษา', 'expense', 'education', '#009688', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'บันเทิง', 'expense', 'entertainment', '#795548', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'เสื้อผ้า', 'expense', 'clothing', '#607D8B', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'ค่าโทรศัพท์', 'expense', 'phone', '#FF9800', false, NOW(), NOW()),
(gen_random_uuid(), NULL, 'อื่นๆ', 'expense', 'other', '#9E9E9E', false, NOW(), NOW())
ON CONFLICT DO NOTHING;
