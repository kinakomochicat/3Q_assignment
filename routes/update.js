const router = require('express').Router();
const createError = require('http-errors');

router.post('/question/edit', async function(req, res) {
    const results = await req.app.get('prisma').question.findMany({
        where: { id: Number(req.body.id), userId: res.locals.user.id }
    });

    if (results.length === 0) {
        throw createError(404);
    }

    const question = results[0];

    res.render('create', { title: '質問を編集', mode: 'edit', question });
});

router.post('/question/update', async function(req, res) {
    const body = req.body || {};
    for (const value of [body.q_title, body.q_content]) {
        if (typeof value !== 'string' || value.trim() === '') {
            throw createError(400, '必須項目に空白以外の文字を入力してください。');
        }
    }

    if (typeof body.q_category !== 'string' || !Object.hasOwn(req.app.locals.categories, body.q_category)) {
        throw createError(400, 'カテゴリを選択してください。');
    }

    if (!body.id || !String(body.id).trim()) {
        throw createError(400, '対象の質問を選択してください。');
    }

    const id = Number(body.id);
    await req.app.get('prisma').question.update({
        where: { id, userId: res.locals.user.id },
        data: {
            q_title: body.q_title.trim(),
            q_content: body.q_content.trim(),
            q_category: Number(body.q_category)
        }
    });

    res.render('return-detail', { id });
});

module.exports = router;
