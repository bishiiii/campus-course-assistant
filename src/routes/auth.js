// src/routes/auth.js
// 登录/注册/退出

const express = require('express');
const bcrypt = require('bcrypt');
const { pool } = require('../config/db');

const router = express.Router();

// 注册页面
router.get('/register', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.render('auth/register', { title: '注册' });
});

// 处理注册
router.post('/register', async (req, res) => {
  try {
    const { student_id, password, confirm_password } = req.body;

    // 基本校验（前端也会校验，这里是兜底）
    if (!student_id || !password || !confirm_password) {
      req.flash('error', '请完整填写信息');
      return res.redirect('/register');
    }
    if (!/^\d{11}$/.test(student_id)) {
      req.flash('error', '学号必须为11位数字');
      return res.redirect('/register');
    }
    if (password !== confirm_password) {
      req.flash('error', '两次密码不一致');
      return res.redirect('/register');
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{6,16}$/.test(password)) {
      req.flash('error', '密码需为6-16位字母+数字组合');
      return res.redirect('/register');
    }

    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.query(
        'SELECT id FROM users WHERE student_id = ?',
        [student_id]
      );
      if (rows.length > 0) {
        req.flash('error', '学号已存在');
        return res.redirect('/register');
      }

      const hash = await bcrypt.hash(password, 10);
      const [result] = await conn.query(
        'INSERT INTO users (student_id, password_hash) VALUES (?, ?)',
        [student_id, hash]
      );

      // 为新用户初始化默认时间表（16周，13节）
      const userId = result.insertId;
      const today = new Date();
      const termStart = today.toISOString().slice(0, 10);
      await conn.query(
        'INSERT INTO schedule_settings (user_id, term_start_date, weeks) VALUES (?, ?, ?)',
        [userId, termStart, 16]
      );

      // 默认节次时间，结合 README 描述
      const defaultSlots = [
        ['08:20', '09:05'],
        ['09:05', '09:50'],
        ['10:00', '10:45'],
        ['10:45', '11:30'],
        ['12:50', '13:35'],
        ['13:35', '14:20'],
        ['14:30', '15:15'],
        ['15:15', '16:00'],
        ['16:10', '16:55'],
        ['17:05', '17:50'],
        ['17:50', '18:35'],
        ['18:45', '19:30'],
        ['19:30', '20:15']
      ];
      const values = defaultSlots.map((slot, index) => [
        userId,
        index + 1,
        slot[0],
        slot[1]
      ]);
      await conn.query(
        'INSERT INTO time_slots (user_id, slot_index, start_time, end_time) VALUES ?',
        [values]
      );

      req.flash('success', '注册成功，请登录');
      return res.redirect('/login');
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error(err);
    req.flash('error', '服务器错误，请稍后再试');
    return res.redirect('/register');
  }
});

// 登录页面
router.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.render('auth/login', { title: '登录' });
});

// 处理登录
router.post('/login', async (req, res) => {
  try {
    const { student_id, password } = req.body;
    if (!student_id || !password) {
      req.flash('error', '请填写学号和密码');
      return res.redirect('/login');
    }

    const [rows] = await pool.query(
      'SELECT * FROM users WHERE student_id = ?',
      [student_id]
    );
    if (rows.length === 0) {
      req.flash('error', '学号或密码错误');
      return res.redirect('/login');
    }

    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      req.flash('error', '学号或密码错误');
      return res.redirect('/login');
    }

    // 存 session
    req.session.user = {
      id: user.id,
      student_id: user.student_id
    };
    req.flash('success', '登录成功');
    return res.redirect('/');
  } catch (err) {
    console.error(err);
    req.flash('error', '服务器错误，请稍后再试');
    return res.redirect('/login');
  }
});

// 退出登录
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

module.exports = router;


