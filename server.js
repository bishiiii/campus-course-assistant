// server.js
// 应用入口：配置 Express、Session、路由与静态资源

require('dotenv').config();

const express = require('express');
const path = require('path');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const flash = require('connect-flash');
const methodOverride = require('method-override');

const { dbConfig } = require('./src/config/db');

const app = express();

// ----- Session 存储到 MySQL，保证登录状态持久化 -----
const sessionStore = new MySQLStore({
  ...dbConfig,
  clearExpired: true,
  checkExpirationInterval: 900000,
  expiration: 24 * 60 * 60 * 1000
});

app.use(
  session({
    key: 'campus_session',
    secret: process.env.SESSION_SECRET || 'campus-secret',
    resave: false,
    saveUninitialized: false,
    store: sessionStore
  })
);

// 闪存消息（用于错误/成功提示）
app.use(flash());

// 解析表单与 JSON
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));

// 静态文件
app.use(express.static(path.join(__dirname, 'public')));

// 视图引擎 EJS
app.set('views', path.join(__dirname, 'src', 'views'));
app.set('view engine', 'ejs');

// 全局模板变量（当前用户与闪存消息）
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  res.locals.successMsg = req.flash('success');
  res.locals.errorMsg = req.flash('error');
  next();
});

// 路由
const authRoutes = require('./src/routes/auth');
const dashboardRoutes = require('./src/routes/dashboard');
const taskRoutes = require('./src/routes/tasks');
const scheduleRoutes = require('./src/routes/schedule');

app.use('/', authRoutes);
app.use('/', dashboardRoutes);
app.use('/tasks', taskRoutes);
app.use('/schedule', scheduleRoutes);

// 未匹配路由的简单 404
app.use((req, res) => {
  res.status(404).render('404', { title: '页面未找到' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Campus Course Assistant running on http://localhost:${PORT}`);
});


