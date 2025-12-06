// src/routes/dashboard.js
// 首页周视图 + 周切换功能 + 课程/任务弹窗

const express = require('express');
const { pool } = require('../config/db');
const { ensureAuthenticated } = require('../middleware/auth');

const router = express.Router();

// 工具函数：计算指定周的开始日期和结束日期
function getWeekDates(termStartDate, weekNumber) {
  const start = new Date(termStartDate);
  // 找到该周周一的日期
  const dayOfWeek = start.getDay();
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // 调整到周一
  start.setDate(start.getDate() + diff);
  
  // 加上周数偏移
  start.setDate(start.getDate() + (weekNumber - 1) * 7);
  
  const end = new Date(start);
  end.setDate(end.getDate() + 6); // 周日
  
  return { start, end };
}

// 工具函数：根据日期计算是第几周
function getWeekNumber(termStartDate, date) {
  const termStart = new Date(termStartDate);
  const targetDate = new Date(date);
  
  // 找到学期开始那周的周一
  const dayOfWeek = termStart.getDay();
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  termStart.setDate(termStart.getDate() + diff);
  
  // 找到目标日期所在周的周一
  const targetDayOfWeek = targetDate.getDay();
  const targetDiff = targetDayOfWeek === 0 ? -6 : 1 - targetDayOfWeek;
  targetDate.setDate(targetDate.getDate() + targetDiff);
  
  const diffTime = targetDate.getTime() - termStart.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  const weekNum = Math.floor(diffDays / 7) + 1;
  
  return weekNum > 0 ? weekNum : 1;
}

// 工具函数：检查课程是否在该周上课
function isCourseInWeek(courseWeeks, weekNumber) {
  if (!courseWeeks) return false;
  
  // 解析周次字符串，如 "1-8,10-16" 或 "1-16"
  const ranges = courseWeeks.split(',').map(r => r.trim());
  
  for (const range of ranges) {
    if (range.includes('-')) {
      const [start, end] = range.split('-').map(n => parseInt(n, 10));
      if (weekNumber >= start && weekNumber <= end) {
        return true;
      }
    } else {
      const week = parseInt(range, 10);
      if (week === weekNumber) {
        return true;
      }
    }
  }
  
  return false;
}

// 首页：周视图课表
router.get('/', ensureAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  const weekParam = req.query.week; // 周数参数
  
  try {
    const conn = await pool.getConnection();
    try {
      const [settingsRows] = await conn.query(
        'SELECT * FROM schedule_settings WHERE user_id = ? LIMIT 1',
        [userId]
      );
      
      if (!settingsRows.length) {
        req.flash('error', '请先设置时间表');
        return res.redirect('/schedule');
      }
      
      const setting = settingsRows[0];
      const termStartDate = new Date(setting.term_start_date);
      
      // 确定要显示的周数
      let currentWeek;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (weekParam) {
        currentWeek = parseInt(weekParam, 10);
        if (isNaN(currentWeek) || currentWeek < 1 || currentWeek > setting.weeks) {
          currentWeek = getWeekNumber(termStartDate, today);
        }
      } else {
        currentWeek = getWeekNumber(termStartDate, today);
      }
      
      // 计算当前周的日期范围
      const weekDates = getWeekDates(termStartDate, currentWeek);
      
      // 生成一周的日期数组（周一到周日）
      const weekDatesArray = [];
      for (let i = 0; i < 7; i++) {
        const date = new Date(weekDates.start);
        date.setDate(date.getDate() + i);
        weekDatesArray.push({
          weekday: i + 1,
          date: date,
          isToday: date.toDateString() === today.toDateString()
        });
      }
      
      const [slots] = await conn.query(
        'SELECT * FROM time_slots WHERE user_id = ? ORDER BY slot_index',
        [userId]
      );
      
      // 获取所有课程
      const [coursesRows] = await conn.query(
        'SELECT * FROM courses WHERE user_id = ?',
        [userId]
      );
      
      // 筛选出当前周有课的课程
      const courses = coursesRows.filter(c => isCourseInWeek(c.weeks, currentWeek));
      
      // 获取所有任务（用于课程弹窗显示）
      const [tasksRows] = await conn.query(
        'SELECT t.*, c.name AS course_name FROM tasks t LEFT JOIN courses c ON t.course_id = c.id WHERE t.user_id = ? ORDER BY t.due_datetime',
        [userId]
      );
      
      // 为每个课程附加任务列表
      const coursesWithTasks = courses.map(course => {
        const courseTasks = tasksRows.filter(t => t.course_id === course.id);
        return { ...course, tasks: courseTasks };
      });
      
      res.render('dashboard/index', {
        title: '课程助手首页',
        setting,
        slots,
        courses: coursesWithTasks,
        tasks: tasksRows,
        currentWeek,
        weekDates: weekDatesArray,
        today: today,
        totalWeeks: setting.weeks
      });
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error(err);
    req.flash('error', '加载首页失败');
    return res.redirect('/login');
  }
});

// 新建或编辑课程
router.post('/courses', ensureAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  const {
    id,
    name,
    teacher,
    location,
    credit,
    weeks,
    weekday,
    start_slot,
    end_slot
  } = req.body;

  if (!name || !weeks || !weekday || !start_slot || !end_slot) {
    req.flash('error', '课程信息不完整');
    return res.redirect('back');
  }

  try {
    const conn = await pool.getConnection();
    try {
      if (id) {
        await conn.query(
          'UPDATE courses SET name=?, teacher=?, location=?, credit=?, weeks=?, weekday=?, start_slot=?, end_slot=? WHERE id=? AND user_id=?',
          [
            name,
            teacher || null,
            location || null,
            credit || 0,
            weeks,
            Number(weekday),
            Number(start_slot),
            Number(end_slot),
            Number(id),
            userId
          ]
        );
        req.flash('success', '课程已更新');
      } else {
        await conn.query(
          'INSERT INTO courses (user_id, name, teacher, location, credit, weeks, weekday, start_slot, end_slot) VALUES (?,?,?,?,?,?,?,?,?)',
          [
            userId,
            name,
            teacher || null,
            location || null,
            credit || 0,
            weeks,
            Number(weekday),
            Number(start_slot),
            Number(end_slot)
          ]
        );
        req.flash('success', '课程已添加');
      }
      res.redirect('back');
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error(err);
    req.flash('error', '保存课程失败');
    res.redirect('back');
  }
});

// 删除课程
router.post('/courses/:id/delete', ensureAuthenticated, async (req, res) => {
  const userId = req.session.user.id;
  const courseId = req.params.id;
  try {
    await pool.query('DELETE FROM courses WHERE id = ? AND user_id = ?', [
      courseId,
      userId
    ]);
    req.flash('success', '课程已删除');
    res.redirect('back');
  } catch (err) {
    console.error(err);
    req.flash('error', '删除课程失败');
    res.redirect('back');
  }
});

module.exports = router;
