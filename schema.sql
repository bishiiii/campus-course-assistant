-- schema.sql
-- 大学生校园课程助手 数据库初始化脚本

CREATE DATABASE IF NOT EXISTS campus_course_assistant
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE campus_course_assistant;

-- 用户表：学号登录
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(32) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 时间表配置：一学期多周，每个用户一套或多套配置，这里简化为每用户一套当前配置
CREATE TABLE IF NOT EXISTS schedule_settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  term_start_date DATE NOT NULL,
  weeks INT NOT NULL DEFAULT 16,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_schedule_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 每节次的起止时间（例如 1-13 节）
CREATE TABLE IF NOT EXISTS time_slots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  slot_index INT NOT NULL, -- 第几节（1..13）
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  CONSTRAINT fk_slot_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uniq_user_slot (user_id, slot_index)
);

-- 课程表：课程基础信息 + 周次与上课时间
CREATE TABLE IF NOT EXISTS courses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  teacher VARCHAR(100),
  location VARCHAR(100),
  credit DECIMAL(4,1) DEFAULT 0,
  weeks VARCHAR(100) NOT NULL, -- 如 "1-8,10-16"
  weekday TINYINT NOT NULL, -- 1-7（周一到周日）
  start_slot INT NOT NULL, -- 开始节次
  end_slot INT NOT NULL,   -- 结束节次
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_course_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 任务表：与课程关联，可按状态和截止时间筛选
CREATE TABLE IF NOT EXISTS tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  course_id INT NULL,
  title VARCHAR(255) NOT NULL,
  due_datetime DATETIME NOT NULL,
  status ENUM('pending','submitted','overdue') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_task_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_task_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL,
  INDEX idx_tasks_user_due (user_id, due_datetime)
);


