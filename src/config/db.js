// src/config/db.js
// MySQL 连接配置与连接池

const mysql = require('mysql2/promise');

// 从环境变量读取配置，提供默认值方便本地开发
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'campus_course_assistant',
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306
};

// 连接池
const pool = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = {
  dbConfig,
  pool
};


