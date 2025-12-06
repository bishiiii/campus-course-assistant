// src/middleware/auth.js
// 登录校验中间件

function ensureAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  req.flash('error', '请先登录');
  return res.redirect('/login');
}

module.exports = {
  ensureAuthenticated
};


