# 🚀 部署运行指南

## 一、环境要求

- **Node.js**: v16.0.0 或更高版本
- **MySQL**: 8.0 或更高版本
- **操作系统**: Windows / macOS / Linux

---

## 二、快速开始

### 1. 安装依赖

在项目根目录（`Study`）打开终端，执行：

```bash
npm install
```

这会安装所有必需的依赖包（Express、EJS、MySQL、bcrypt、express-session 等）。

---

### 2. 配置数据库

#### 2.1 创建 `.env` 文件

在项目根目录创建 `.env` 文件，内容如下（**请根据你的 MySQL 实际情况修改**）：

```ini
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=你的MySQL密码
DB_NAME=campus_course_assistant
SESSION_SECRET=随便写一串随机字符串作为会话密钥
```

**重要说明：**
- `DB_PASSWORD`: 替换为你的 MySQL root 密码（如果没有密码，留空：`DB_PASSWORD=`）
- `SESSION_SECRET`: 可以是任意随机字符串，例如：`mySecretKey123456`

#### 2.2 导入数据库结构

在项目根目录执行（Windows PowerShell）：

```bash
mysql -u root -p < schema.sql
```

或者先登录 MySQL，然后执行：

```bash
mysql -u root -p
```

在 MySQL 命令行中执行：

```sql
source schema.sql;
```

这会自动创建数据库 `campus_course_assistant` 和所有必需的表。

---

### 3. 启动项目

在项目根目录执行：

```bash
npm run dev
```

或者直接运行：

```bash
npm start
```

**启动成功标志：**

终端会显示：

```
Campus Course Assistant running on http://localhost:3000
```

---

### 4. 访问应用

打开浏览器，访问：

```
http://localhost:3000
```

---

## 三、首次使用

1. **注册账号**
   - 访问 `http://localhost:3000/register`
   - 输入 11 位学号（例如：`20210012345`）
   - 输入密码（6-16位，必须包含字母和数字，例如：`abc123`）
   - 确认密码后点击注册

2. **登录**
   - 使用刚注册的学号和密码登录

3. **设置时间表**（首次登录后建议立即设置）
   - 点击导航栏的"时间表"
   - 设置学期开始日期和总周数
   - 配置每节课的开始和结束时间
   - 点击"保存时间表"

4. **添加课程**
   - 点击右下角的 `+` 按钮
   - 选择"新建课程"
   - 填写课程信息（课程名、教师、地点、学分、上课星期、周次、节次等）
   - 保存后课程会显示在首页周视图课表中

5. **添加任务**
   - 方式1：点击右下角 `+` → "新建任务"
   - 方式2：点击课程卡片 → 在弹窗中点击"添加任务"
   - 填写任务名称、选择所属课程、设置截止时间

---

## 四、常见问题排查

### 问题1：无法连接数据库

**错误信息：**
```
Error: connect ECONNREFUSED 127.0.0.1:3306
```

**解决方法：**
1. 确认 MySQL 服务已启动
   - Windows: 打开"服务"管理器，找到 MySQL 服务，确认状态为"正在运行"
   - 命令行：`net start MySQL80`（Windows）或 `sudo systemctl start mysql`（Linux/Mac）
2. 检查 `.env` 文件中的数据库配置是否正确
3. 确认 MySQL 用户名和密码是否正确

---

### 问题2：端口被占用

**错误信息：**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**解决方法：**

方法1：修改端口（在 `server.js` 中修改 `PORT` 变量）

方法2：关闭占用 3000 端口的程序

Windows:
```bash
netstat -ano | findstr :3000
taskkill /PID <进程ID> /F
```

---

### 问题3：EJS 模板错误

**错误信息：**
```
Error: Could not find matching close tag for "<%"
```

**解决方法：**
- 所有模板文件已修复，确保使用最新版本的代码
- 如果仍有问题，检查是否有未保存的修改

---

### 问题4：注册时提示"学号已存在"

**原因：** 该学号已经被注册过

**解决方法：**
- 使用其他学号注册
- 或登录已有账号
- 或在数据库中删除该用户记录（不推荐）

---

## 五、项目结构说明

```
Study/
├── public/              # 静态资源
│   ├── css/
│   │   └── style.css    # 全局样式
│   └── js/
│       └── main.js      # 前端交互脚本
├── src/
│   ├── config/
│   │   └── db.js        # 数据库连接配置
│   ├── middleware/
│   │   └── auth.js      # 登录验证中间件
│   ├── routes/          # 路由文件
│   │   ├── auth.js      # 登录/注册路由
│   │   ├── dashboard.js # 首页课表路由
│   │   ├── tasks.js     # 任务管理路由
│   │   └── schedule.js  # 时间表设置路由
│   └── views/           # EJS 模板文件
│       ├── auth/        # 登录/注册页面
│       ├── dashboard/   # 首页
│       ├── tasks/       # 任务清单页
│       ├── schedule/    # 时间表设置页
│       └── partials/    # 通用模板片段
├── schema.sql           # 数据库结构文件
├── server.js            # 服务器入口文件
├── package.json         # 项目配置和依赖
└── .env                 # 环境变量配置（需自己创建）
```

---

## 六、开发模式

项目使用 `nodemon` 实现自动重启：

```bash
npm run dev
```

修改代码后，服务器会自动重启，无需手动操作。

---

## 七、生产环境部署

### 推荐步骤：

1. **设置环境变量**
   - 在生产服务器上创建 `.env` 文件
   - 使用强密码和安全的 `SESSION_SECRET`

2. **安装依赖**
   ```bash
   npm install --production
   ```

3. **启动服务**
   ```bash
   npm start
   ```

4. **使用进程管理器**（推荐）
   - 使用 PM2: `npm install -g pm2 && pm2 start server.js`
   - 或使用 systemd（Linux）

---

## 八、技术支持

如遇到其他问题，请检查：

1. Node.js 版本是否符合要求：`node --version`
2. MySQL 服务是否正常运行
3. `.env` 文件配置是否正确
4. 数据库是否已成功导入（`schema.sql`）

---

**祝使用愉快！** 🎉

