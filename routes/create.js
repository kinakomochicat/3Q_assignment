const router = require('express').Router();
const createError = require('http-errors');

router.get('/question/create', function(req, res) {
    res.render('create', { title: '質問を投稿', mode: 'create', question: { q_title: '', q_content: '' } });
});

router.post('/question/create', async function(req, res) {
    const body = req.body || {};
    for (const value of [body.q_name, body.q_title, body.q_content]) {
        if (typeof value !== 'string' || value.trim() === '') {
            throw createError(400, '必須項目に空白以外の文字を入力してください。');
        }
    }

    if (typeof body.q_category !== 'string' || !Object.hasOwn(req.app.locals.categories, body.q_category)) {
        throw createError(400, 'カテゴリを選択してください。');
    }

    const question = await req.app.get('prisma').question.create({
        data: {
            userId: res.locals.user.id,
            q_name: body.q_name.trim(),
            q_title: body.q_title.trim(),
            q_content: body.q_content.trim(),
            q_category: Number(body.q_category)
        }
    });

    res.render('return-detail', { id: question.id });
});

router.post('/answer/create', async function(req, res) {
    const results = await req.app.get('prisma').question.findMany({
        where: { id: Number(req.body.id) }
    });

    if (results.length === 0) {
        throw createError(404);
    }

    const question = results[0];

    res.render('create', { title: '回答を投稿', mode: 'answer', question });
});

router.post('/answer/save', async function(req, res) {
    const body = req.body || {};
    for (const value of [body.a_name, body.a_content]) {
        if (typeof value !== 'string' || value.trim() === '') {
            throw createError(400, '必須項目に空白以外の文字を入力してください。');
        }
    }

    if (!body.id || !String(body.id).trim()) {
        throw createError(400, '対象の質問を選択してください。');
    }

    const question_id = Number(body.id);
    const db = req.app.get('prisma');
    const questions = await db.question.findMany({ where: { id: question_id } });
    if (!questions.length) throw createError(404);
    const owner = questions[0].userId;

    await db.answer.create({
        data: {
            question_id,
            userId: res.locals.user.id,
            notification: owner ? { create: { userId: owner } } : undefined,
            a_name: body.a_name.trim(),
            a_content: body.a_content.trim()
        }
    });

    res.render('return-detail', { id: question_id });
});

module.exports = router;
