require('dotenv').config({ quiet: true });
var createError = require('http-errors');
var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');

const { PrismaClient } = require('./generated/prisma');
var indexRouter = require('./routes/index');

var app = express();
app.set('prisma', new PrismaClient());
app.locals.categories = { 1: '授業', 2: '課外活動', 3: 'その他' };

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', require('./routes/account'));
app.use('/', indexRouter);

// 一覧・検索・詳細は公開し、投稿や変更にはログインが必要
app.use(function(req, res, next) {
  if (!res.locals.user) return res.redirect(303, '/login');
  if (req.method === 'POST' && req.path !== '/question/create') {
    const id = Number(req.body?.id);
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) return next(createError(404));
  }
  next();
});
app.use('/', require('./routes/features'));
app.use('/', require('./routes/create'));
app.use('/', require('./routes/update'));
app.use('/', require('./routes/delete'));

// catch 404 and forward to error handler
app.use(function(req, res, next) {
  next(createError(404));
});

// error handler
app.use(function(err, req, res, next) {
  const missing = ['P2025', 'P2003'].includes(err.code);
  const status = missing ? 404 : err.status || 500;
  if (status >= 500) console.error(err.code || err.name);
  let message = '処理に失敗しました。';
  if (status === 404 && req.path === '/question/detail') {
    message = '指定された質問が見つかりません。';
  } else if (status === 404) {
    message = '指定されたページや投稿が見つかりません。';
  } else if (status === 400) {
    message = err.message;
  }
  res.status(status).render('error', { message });
});

module.exports = app;
