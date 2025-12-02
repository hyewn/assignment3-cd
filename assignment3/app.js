require('dotenv').config();

const createError = require('http-errors');
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');

const pagesRouter = require('./routes/index');
const authApi = require('./routes/api/auth');
const { router: roomsApi } = require('./routes/api/rooms');

const app = express();

app.locals.submitter = process.env.SUBMITTER_NAME || '김혜원';

app.set('views', path.join(__dirname, 'views'));
app.engine('html', require('ejs').renderFile);
app.set('view engine', 'html');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', pagesRouter);
app.use('/api/auth', authApi);
app.use('/api/rooms', roomsApi);

app.get('/api/health', (_, res) => res.json({ ok: true }));

app.use(function (req, res, next) {
  next(createError(404));
});

app.use(function (err, req, res, next) {
  res.status(err.status || 500);
  res.send(err.message || 'Server Error');
});

module.exports = app;