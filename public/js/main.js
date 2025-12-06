// 前端交互脚本：课程弹窗、任务弹窗、任务高亮、上课提醒、任务提醒

document.addEventListener('DOMContentLoaded', () => {
  // 任务1天提醒检查
  checkTaskReminders();
  
  // 课程卡片 → 填充课程弹窗
  const courseModal = document.getElementById('courseModal');
  if (courseModal) {
    courseModal.addEventListener('show.bs.modal', (event) => {
      const trigger = event.relatedTarget;
      const form = document.getElementById('courseForm');
      if (!form || !trigger) return;

      const id = trigger.getAttribute('data-id') || '';
      form.querySelector('#course_id').value = id;
      form.querySelector('#course_name').value =
        trigger.getAttribute('data-name') || '';
      form.querySelector('#course_teacher').value =
        trigger.getAttribute('data-teacher') || '';
      form.querySelector('#course_location').value =
        trigger.getAttribute('data-location') || '';
      form.querySelector('#course_credit').value =
        trigger.getAttribute('data-credit') || '';
      form.querySelector('#course_weeks').value =
        trigger.getAttribute('data-weeks') || '';
      form.querySelector('#course_weekday').value =
        trigger.getAttribute('data-weekday') || '';
      form.querySelector('#course_start_slot').value =
        trigger.getAttribute('data-start-slot') || '';
      form.querySelector('#course_end_slot').value =
        trigger.getAttribute('data-end-slot') || '';

      // 显示课程任务列表
      const tasksStr = trigger.getAttribute('data-tasks') || '[]';
      let tasks = [];
      try {
        tasks = JSON.parse(tasksStr.replace(/&quot;/g, '"'));
      } catch (e) {
        console.error('解析任务数据失败', e);
      }
      renderCourseTasks(tasks, id);

      // 删除按钮
      const deleteBtn = document.getElementById('deleteCourseBtn');
      if (deleteBtn) {
        if (id) {
          deleteBtn.style.display = 'inline-block';
          deleteBtn.onclick = () => {
            if (!confirm('确定删除该课程及其关联任务吗？')) return;
            const formEl = document.createElement('form');
            formEl.method = 'post';
            formEl.action = `/courses/${id}/delete`;
            document.body.appendChild(formEl);
            formEl.submit();
          };
        } else {
          deleteBtn.style.display = 'none';
        }
      }

      // 添加任务按钮
      const addTaskBtn = document.getElementById('addTaskForCourseBtn');
      if (addTaskBtn) {
        addTaskBtn.onclick = () => {
          const taskModal = new bootstrap.Modal(document.getElementById('taskModal'));
          const taskForm = document.getElementById('taskForm');
          if (taskForm) {
            taskForm.querySelector('#task_course_id').value = id;
            taskForm.querySelector('#task_id').value = '';
            taskForm.querySelector('#task_title').value = '';
            taskForm.querySelector('#task_due_datetime').value = '';
          }
          bootstrap.Modal.getInstance(courseModal).hide();
          taskModal.show();
        };
      }
    });

    courseModal.addEventListener('hidden.bs.modal', () => {
      // 清空任务列表
      const tasksList = document.getElementById('courseTasksList');
      if (tasksList) {
        tasksList.innerHTML = '<div class="text-muted small text-center py-2">暂无任务</div>';
      }
    });
  }

  // 任务编辑 → 弹窗表单填充
  const taskModal = document.getElementById('taskModal');
  if (taskModal) {
    taskModal.addEventListener('show.bs.modal', (event) => {
      const trigger = event.relatedTarget;
      const form = document.getElementById('taskForm');
      if (!form) return;

      if (trigger && trigger.hasAttribute('data-id')) {
        form.querySelector('#task_id').value =
          trigger.getAttribute('data-id') || '';
        form.querySelector('#task_title').value =
          trigger.getAttribute('data-title') || '';
        const courseId = trigger.getAttribute('data-course-id') || '';
        form.querySelector('#task_course_id').value = courseId;
        const due = trigger.getAttribute('data-due');
        if (due) {
          form.querySelector('#task_due_datetime').value = due.slice(0, 16);
        }
      } else if (trigger && trigger.hasAttribute('data-course-id')) {
        form.querySelector('#task_id').value = '';
        form.querySelector('#task_title').value = '';
        form.querySelector('#task_course_id').value =
          trigger.getAttribute('data-course-id') || '';
        form.querySelector('#task_due_datetime').value = '';
      } else {
        form.reset();
        const hiddenId = form.querySelector('#task_id');
        if (hiddenId) hiddenId.value = '';
      }
    });

    // 任务表单提交成功后刷新页面
    taskModal.addEventListener('hidden.bs.modal', () => {
      const form = document.getElementById('taskForm');
      if (form) {
        const courseId = form.querySelector('#task_course_id').value;
        // 如果是从课程弹窗添加的，刷新课程弹窗
        if (courseId) {
          // 刷新页面以更新数据
          setTimeout(() => {
            window.location.reload();
          }, 500);
        }
      }
    });
  }

  // 任务清单颜色标记
  const taskItems = document.querySelectorAll('.task-item');
  if (taskItems.length) {
    const now = new Date();
    taskItems.forEach((item) => {
      const dueStr = item.getAttribute('data-due');
      const status = item.getAttribute('data-status');
      if (!dueStr) return;
      
      const due = new Date(dueStr);
      const diffMs = due.getTime() - now.getTime();
      const diffHours = diffMs / (1000 * 60 * 60);
      const diffDays = diffMs / (1000 * 60 * 60 * 24);

      const badge = item.querySelector('.task-status-badge');
      
      // 清除之前的类
      item.classList.remove('completed', 'pending', 'overdue', 'highlight');
      
      if (status === 'submitted') {
        item.classList.add('completed');
        if (badge) badge.className = 'badge bg-success task-status-badge';
      } else if (status === 'overdue' || diffMs < 0) {
        item.classList.add('overdue');
        if (badge) {
          badge.className = 'badge bg-secondary task-status-badge';
          badge.textContent = '已超时';
        }
      } else {
        item.classList.add('pending');
        if (diffDays <= 1 && diffDays > 0) {
          // 距离截止 1 天内高亮
          item.classList.add('highlight');
          if (badge) badge.className = 'badge bg-danger task-status-badge';
        } else if (badge) {
          badge.className = 'badge bg-warning text-dark task-status-badge';
        }
      }
    });
  }

  // 今日课程提醒：找到今天最近一节课，设置上课前15分钟的弹窗
  const reminderBtn = document.getElementById('startReminderBtn');
  if (reminderBtn && window.PAGE_DATA) {
    reminderBtn.addEventListener('click', () => {
      const today = new Date();
      const weekday = today.getDay() === 0 ? 7 : today.getDay(); // 1-7
      const { slots, courses } = window.PAGE_DATA;
      const todayCourses = courses.filter((c) => c.weekday === weekday);
      if (!todayCourses.length) {
        alert('今天没有课程安排~');
        return;
      }

      // 取今天所有课程中，离现在最近且尚未开始的一节课
      let nextCourse = null;
      let nextStart = null;
      todayCourses.forEach((c) => {
        const slot = slots.find((s) => s.slot_index === c.start_slot);
        if (!slot) return;
        const [h, m] = slot.start_time.split(':').map((v) => parseInt(v, 10));
        const start = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
          h,
          m,
          0
        );
        if (start.getTime() <= today.getTime()) return;
        if (!nextStart || start.getTime() < nextStart.getTime()) {
          nextStart = start;
          nextCourse = { course: c, start };
        }
      });

      if (!nextCourse) {
        alert('今天剩余时间内没有未开始的课程啦');
        return;
      }

      const remindTime =
        nextCourse.start.getTime() - 15 * 60 * 1000 - Date.now();
      if (remindTime <= 0) {
        showReminder(nextCourse.course);
      } else {
        alert('已为你开启提醒，即将在上课前 15 分钟弹窗提示。');
        setTimeout(() => showReminder(nextCourse.course), remindTime);
      }
    });
  }
});

// 渲染课程任务列表
function renderCourseTasks(tasks, courseId) {
  const tasksList = document.getElementById('courseTasksList');
  if (!tasksList) return;

  if (!tasks || tasks.length === 0) {
    tasksList.innerHTML = '<div class="text-muted small text-center py-2">暂无任务</div>';
    return;
  }

  const now = new Date();
  let html = '';
  
  tasks.forEach((task) => {
    const due = new Date(task.due_datetime);
    const diffMs = due.getTime() - now.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    const isOverdue = diffMs < 0;
    const isDueSoon = diffDays <= 1 && diffDays > 0;
    
    let statusClass = '';
    let statusText = '';
    
    if (task.status === 'submitted') {
      statusClass = 'completed';
      statusText = '已提交';
    } else if (isOverdue || task.status === 'overdue') {
      statusClass = 'overdue';
      statusText = '已超时';
    } else if (isDueSoon) {
      statusClass = 'highlight';
      statusText = '即将截止';
    } else {
      statusClass = '';
      statusText = '未提交';
    }

    const dueStr = due.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });

    const badgeClass =
      statusClass === 'completed'
        ? 'bg-success'
        : statusClass === 'overdue'
        ? 'bg-secondary'
        : statusClass === 'highlight'
        ? 'bg-danger'
        : 'bg-warning text-dark';

    html += `
      <div class="course-task-item ${statusClass}">
        <div>
          <div style="font-weight: 500; color: #e8eaed;">${task.title}</div>
          <div class="small text-muted">截止：${dueStr}</div>
        </div>
        <span class="badge ${badgeClass}">
          ${statusText}
        </span>
      </div>
    `;
  });

  tasksList.innerHTML = html;
}

// 检查任务1天提醒
function checkTaskReminders() {
  const taskItems = document.querySelectorAll('.task-item[data-due]');
  if (!taskItems.length) return;

  if (localStorage.getItem('taskReminderMuted') === 'true') return;
  const todayKey = new Date().toISOString().slice(0, 10);
  if (localStorage.getItem('taskReminderShown') === todayKey) return;
  const sessionKey = `taskReminderShown_${window.location.pathname}`;
  if (sessionStorage.getItem(sessionKey) === 'true') return;

  const now = new Date();
  let hasUrgentTask = false;
  const urgentTasks = [];

  taskItems.forEach((item) => {
    const dueStr = item.getAttribute('data-due');
    const status = item.getAttribute('data-status');
    if (!dueStr || status === 'submitted') return;

    const due = new Date(dueStr);
    const diffMs = due.getTime() - now.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    // 距离截止时间仅剩1天
    if (diffDays > 0 && diffDays <= 1) {
      const taskTitle = item.querySelector('.task-title')?.textContent || '任务';
      urgentTasks.push({
        title: taskTitle,
        due: due
      });
      hasUrgentTask = true;
    }
  });

  if (hasUrgentTask && urgentTasks.length > 0) {
    // 延迟一下再显示，避免页面加载时立即弹出
    setTimeout(() => {
      showTaskReminder(urgentTasks, todayKey, sessionKey);
    }, 1000);
  }
}

// 显示任务提醒弹窗
function showTaskReminder(tasks, dateKey, sessionKey) {
  const modalEl = document.getElementById('reminderModal');
  if (!modalEl) return;

  if (sessionKey) {
    sessionStorage.setItem(sessionKey, 'true');
  }

  let taskListHtml = '';
  tasks.forEach((task) => {
    const dueStr = task.due.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
    taskListHtml += `<div style="margin: 8px 0; padding: 8px; background: rgba(245, 158, 11, 0.1); border-radius: 6px; border-left: 3px solid #f59e0b;">
      <strong>${task.title}</strong><br>
      <small class="text-muted">截止时间：${dueStr}</small>
    </div>`;
  });

  const text = document.getElementById('reminderText');
  if (text) {
    text.innerHTML = `
      <div style="color: #f59e0b; font-weight: 600; margin-bottom: 12px;">
        ⚠️ 有任务即将截止（仅剩1天）！
      </div>
      ${taskListHtml}
      <div class="form-check mt-3 text-start">
        <input class="form-check-input" type="checkbox" id="taskReminderMute">
        <label class="form-check-label small" for="taskReminderMute">
          已知，不再提醒
        </label>
      </div>
      <div class="mt-3 d-flex justify-content-center gap-2">
        <a href="/tasks" class="btn btn-warning btn-sm rounded-pill">查看所有任务</a>
        <button type="button" class="btn btn-outline-light btn-sm rounded-pill" id="taskReminderCloseBtn">知道了</button>
      </div>
    `;
  }

  const modal = new bootstrap.Modal(modalEl);
  const title = modalEl.querySelector('.modal-title');
  if (title) title.textContent = '任务提醒';
  modal.show();

  const closeBtn = modalEl.querySelector('#taskReminderCloseBtn');
  if (closeBtn) {
    closeBtn.onclick = () => {
      const muteChecked = modalEl.querySelector('#taskReminderMute')?.checked;
      if (muteChecked) {
        localStorage.setItem('taskReminderMuted', 'true');
      }
      if (dateKey) localStorage.setItem('taskReminderShown', dateKey);
      modal.hide();
    };
  } else if (dateKey) {
    localStorage.setItem('taskReminderShown', dateKey);
  }
}

function showReminder(course) {
  const modalEl = document.getElementById('reminderModal');
  if (!modalEl) return;
  const text = document.getElementById('reminderText');
  if (text) {
    text.textContent = `马上上课啦：《${course.name}》，请前往 ${
      course.location || '教室'
    }，注意不要迟到哦～`;
  }
  const title = modalEl.querySelector('.modal-title');
  if (title) title.textContent = '上课提醒';
  const modal = new bootstrap.Modal(modalEl);
  modal.show();
}
