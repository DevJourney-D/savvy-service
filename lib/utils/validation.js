const Joi = require('joi');

// Auth validations
const validateRegister = (data) => {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    display_name: Joi.string().min(2).max(100),
    currency_preference: Joi.string().valid('THB', 'USD', 'EUR', 'GBP', 'JPY').default('THB')
  });
  
  return schema.validate(data);
};

const validateLogin = (data) => {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
  });
  
  return schema.validate(data);
};

const validateChangePassword = (data) => {
  const schema = Joi.object({
    oldPassword: Joi.string().required(),
    newPassword: Joi.string().min(6).required()
  });
  
  return schema.validate(data);
};

// User validations
const validateUserUpdate = (data) => {
  const schema = Joi.object({
    display_name: Joi.string().min(2).max(100),
    currency_preference: Joi.string().valid('THB', 'USD', 'EUR', 'GBP', 'JPY')
  });
  
  return schema.validate(data);
};

// Account validations
const validateAccount = (data) => {
  const schema = Joi.object({
    name: Joi.string().min(1).max(100).required(),
    type: Joi.string().valid('checking', 'savings', 'credit', 'investment', 'cash').required(),
    initial_balance: Joi.number().default(0)
  });
  
  return schema.validate(data);
};

const validateAccountUpdate = (data) => {
  const schema = Joi.object({
    name: Joi.string().min(1).max(100),
    type: Joi.string().valid('checking', 'savings', 'credit', 'investment', 'cash'),
    initial_balance: Joi.number()
  });
  
  return schema.validate(data);
};

// Category validations
const validateCategory = (data) => {
  const schema = Joi.object({
    name: Joi.string().min(1).max(100).required(),
    type: Joi.string().valid('income', 'expense').required(),
    icon_name: Joi.string().max(50),
    color_hex: Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/)
  });
  
  return schema.validate(data);
};

const validateCategoryUpdate = (data) => {
  const schema = Joi.object({
    name: Joi.string().min(1).max(100),
    icon_name: Joi.string().max(50),
    color_hex: Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/)
  });
  
  return schema.validate(data);
};

// Transaction validations
const validateTransaction = (data) => {
  const schema = Joi.object({
    category_id: Joi.string().uuid().required(),
    account_id: Joi.string().uuid().required(),
    amount: Joi.number().positive().required(),
    type: Joi.string().valid('income', 'expense').required(),
    note: Joi.string().max(500),
    transaction_date: Joi.date().required()
  });
  
  return schema.validate(data);
};

const validateTransactionUpdate = (data) => {
  const schema = Joi.object({
    category_id: Joi.string().uuid(),
    account_id: Joi.string().uuid(),
    amount: Joi.number().positive(),
    type: Joi.string().valid('income', 'expense'),
    note: Joi.string().max(500),
    transaction_date: Joi.date()
  });
  
  return schema.validate(data);
};

// Budget validations
const validateBudget = (data) => {
  const schema = Joi.object({
    category_id: Joi.string().uuid().required(),
    amount: Joi.number().positive().required(),
    period: Joi.string().valid('monthly', 'yearly').required(),
    start_date: Joi.date().required(),
    end_date: Joi.date().greater(Joi.ref('start_date'))
  });
  
  return schema.validate(data);
};

const validateBudgetUpdate = (data) => {
  const schema = Joi.object({
    amount: Joi.number().positive(),
    period: Joi.string().valid('monthly', 'yearly'),
    start_date: Joi.date(),
    end_date: Joi.date(),
    is_active: Joi.boolean()
  }).custom((value, helpers) => {
    if (value.start_date && value.end_date && value.end_date <= value.start_date) {
      return helpers.error('any.invalid');
    }
    return value;
  });
  
  return schema.validate(data);
};

// Savings Goal validations
const validateSavingsGoal = (data) => {
  const schema = Joi.object({
    name: Joi.string().min(1).max(100).required(),
    target_amount: Joi.number().positive().required(),
    target_date: Joi.date().greater('now')
  });
  
  return schema.validate(data);
};

const validateSavingsGoalUpdate = (data) => {
  const schema = Joi.object({
    name: Joi.string().min(1).max(100),
    target_amount: Joi.number().positive(),
    target_date: Joi.date().greater('now'),
    status: Joi.string().valid('active', 'completed', 'paused', 'cancelled')
  });
  
  return schema.validate(data);
};

const validateGoalDeposit = (data) => {
  const schema = Joi.object({
    goal_id: Joi.string().uuid().required(),
    account_id: Joi.string().uuid().required(),
    amount: Joi.number().positive().required(),
    deposit_date: Joi.date().required()
  });
  
  return schema.validate(data);
};

// Recurring Transaction validations
const validateRecurringTransaction = (data) => {
  const schema = Joi.object({
    category_id: Joi.string().uuid().required(),
    account_id: Joi.string().uuid().required(),
    amount: Joi.number().positive().required(),
    type: Joi.string().valid('income', 'expense').required(),
    note: Joi.string().max(500),
    frequency: Joi.string().valid('daily', 'weekly', 'monthly', 'yearly').required(),
    start_date: Joi.date().required(),
    end_date: Joi.date().greater(Joi.ref('start_date')),
    auto_execute: Joi.boolean().default(false),
    remaining_executions: Joi.number().integer().min(0)
  });
  
  return schema.validate(data);
};

const validateRecurringTransactionUpdate = (data) => {
  const schema = Joi.object({
    amount: Joi.number().positive(),
    note: Joi.string().max(500),
    frequency: Joi.string().valid('daily', 'weekly', 'monthly', 'yearly'),
    end_date: Joi.date(),
    is_active: Joi.boolean(),
    auto_execute: Joi.boolean(),
    remaining_executions: Joi.number().integer().min(0)
  });
  
  return schema.validate(data);
};

module.exports = {
  validateRegister,
  validateLogin,
  validateChangePassword,
  validateUser: validateRegister, // alias
  validateUserUpdate,
  validateAccount,
  validateAccountUpdate,
  validateCategory,
  validateCategoryUpdate,
  validateTransaction,
  validateTransactionUpdate,
  validateBudget,
  validateBudgetUpdate,
  validateSavingsGoal,
  validateGoalDeposit,
  validateRecurringTransaction
};
