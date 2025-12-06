// src/routes/tasks.js
// 总任务清单 + 任务增删改

const express = require('express');
const { pool } = require('../config/db');
const { ensureAuthenticated } = require('../middleware/auth');

const router = express.Router();

// 任务列表页
router.get('/', ensureAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  const { course_id, status, sort } = req.query;

  let where = 't.user_id = ?';
  const params = [userId];

  if (course_id) {
    where += ' AND t.course_id = ?';
    params.push(course_id);
  }
  if (status) {
    where += ' AND t.status = ?';
    params.push(status);
  }

  let orderBy = 't.due_datetime ASC';
  if (sort === 'due_desc') orderBy = 't.due_datetime DESC';

  try {
    const conn = await pool.getConnection();
    try {
      const [tasks] = await conn.query(
        `SELECT t.*, c.name AS course_name 
         FROM tasks t 
         LEFT JOIN courses c ON t.course_id = c.id
         WHERE ${where}
         ORDER BY ${orderBy}`,
        params
      );
      
      // 自动更新超时任务状态（在前端也会检查，这里做后端同步）
      const now = new Date();
      for (const task of tasks) {
        if (task.status !== 'submitted' && task.status !== 'overdue') {
          const due = new Date(task.due_datetime);
          if (due.getTime() < now.getTime()) {
            task.status = 'overdue';
            // 异步更新数据库（不阻塞响应）
            conn.query(
              'UPDATE tasks SET status=? WHERE id=? AND user_id=?',
              ['overdue', task.id, userId]
            ).catch(err => console.error('更新任务状态失败', err));
          }
        }
      }
      const [courses] = await conn.query(
        'SELECT id, name FROM courses WHERE user_id = ? ORDER BY name',
        [userId]
      );
      res.render('tasks/index', {
        title: '总任务清单',
        tasks,
        courses,
        filters: { course_id, status, sort }
      });
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error(err);
    req.flash('error', '加载任务失败');
    res.redirect('/');
  }
});

// 新建或编辑任务（来自首页课程卡片或任务页）
router.post('/', ensureAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  const { id, course_id, title, due_datetime } = req.body;
  if (!title || !due_datetime) {
    req.flash('error', '任务名称和截止时间必填');
    return res.redirect('back');
  }

  try {
    if (id) {
      await pool.query(
        'UPDATE tasks SET course_id=?, title=?, due_datetime=? WHERE id=? AND user_id=?',
        [
          course_id || null,
          title,
          due_datetime,
          Number(id),
          userId
        ]
      );
      req.flash('success', '任务已更新');
    } else {
      await pool.query(
        'INSERT INTO tasks (user_id, course_id, title, due_datetime) VALUES (?,?,?,?)',
        [
          userId,
          course_id || null,
          title,
          due_datetime
        ]
      );
      req.flash('success', '任务已创建');
    }
    res.redirect('back');
  } catch (err) {
    console.error(err);
    req.flash('error', '保存任务失败');
    res.redirect('back');
  }
});

// 更新任务状态（勾选）
router.post('/:id/status', ensureAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  const taskId = req.params.id;
  const { status } = req.body; // pending/submitted/overdue
  try {
    await pool.query(
      'UPDATE tasks SET status=? WHERE id=? AND user_id=?',
      [status, taskId, userId]
    );
    res.redirect('back');
  } catch (err) {
    console.error(err);
    req.flash('error', '更新任务状态失败');
    res.redirect('back');
  }
});

// 删除任务
router.post('/:id/delete', ensureAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  const taskId = req.params.id;
  try {
    await pool.query('DELETE FROM tasks WHERE id=? AND user_id=?', [
      taskId,
      userId
    ]);
    req.flash('success', '任务已删除');
    res.redirect('back');
  } catch (err) {
    console.error(err);
    req.flash('error', '删除任务失败');
    res.redirect('back');
  }
});

module.exports = router;


