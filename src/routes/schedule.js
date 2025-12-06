// src/routes/schedule.js
// 时间表设置（学期起始日期、周数、节次时间）

const express = require('express');
const { pool } = require('../config/db');
const { ensureAuthenticated } = require('../middleware/auth');

const router = express.Router();

// 设置页面
router.get('/', ensureAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  try {
    const conn = await pool.getConnection();
    try {
      const [settingsRows] = await conn.query(
        'SELECT * FROM schedule_settings WHERE user_id=? LIMIT 1',
        [userId]
      );
      const [slots] = await conn.query(
        'SELECT * FROM time_slots WHERE user_id=? ORDER BY slot_index',
        [userId]
      );
      const setting = settingsRows[0] || null;
      res.render('schedule/index', {
        title: '时间表设置',
        setting,
        slots
      });
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error(err);
    req.flash('error', '加载时间表设置失败');
    res.redirect('/');
  }
});

// 保存学期设置 + 节次时间
router.post('/', ensureAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  const { term_start_date, weeks } = req.body;

  // 节次数组：slot_index[], start_time[], end_time[]
  const { slot_index = [], start_time = [], end_time = [] } = req.body;

  if (!term_start_date || !weeks) {
    req.flash('error', '请填写学期开始日期和周数');
    return res.redirect('/schedule');
  }

  try {
    const conn = await pool.getConnection();
    try {
      // upsert schedule_settings
      const [rows] = await conn.query(
        'SELECT id FROM schedule_settings WHERE user_id=? LIMIT 1',
        [userId]
      );
      if (rows.length === 0) {
        await conn.query(
          'INSERT INTO schedule_settings (user_id, term_start_date, weeks) VALUES (?,?,?)',
          [userId, term_start_date, Number(weeks)]
        );
      } else {
        await conn.query(
          'UPDATE schedule_settings SET term_start_date=?, weeks=? WHERE user_id=?',
          [term_start_date, Number(weeks), userId]
        );
      }

      // 先清空旧的节次，再插入新的
      await conn.query('DELETE FROM time_slots WHERE user_id=?', [userId]);

      const indices = Array.isArray(slot_index) ? slot_index : [slot_index];
      const starts = Array.isArray(start_time) ? start_time : [start_time];
      const ends = Array.isArray(end_time) ? end_time : [end_time];

      const values = [];
      for (let i = 0; i < indices.length; i += 1) {
        if (!indices[i] || !starts[i] || !ends[i]) continue;
        values.push([
          userId,
          Number(indices[i]),
          starts[i],
          ends[i]
        ]);
      }
      if (values.length > 0) {
        await conn.query(
          'INSERT INTO time_slots (user_id, slot_index, start_time, end_time) VALUES ?',
          [values]
        );
      }

      req.flash('success', '时间表已保存');
      res.redirect('/schedule');
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error(err);
    req.flash('error', '保存时间表失败');
    res.redirect('/schedule');
  }
});

module.exports = router;


