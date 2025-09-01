-- Default Categories for MVP
-- Insert default categories that users can use immediately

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
(gen_random_uuid(), NULL, 'อื่นๆ', 'expense', 'other', '#9E9E9E', false, NOW(), NOW());
