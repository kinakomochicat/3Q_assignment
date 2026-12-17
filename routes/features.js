const router = require('express').Router();
const createError = require('http-errors');

router.post('/question/status', async function(req, res) {
    const id = Number(req.body.id);
    await req.app.get('prisma').question.update({
        where: { id, userId: res.locals.user.id },
        data: { solved: req.body.solved === 'true' }
    });
    res.render('return-detail', { id });
});

router.post('/question/best', async function(req, res) {
    const id = Number(req.body.id);
    const bestId = Number(req.body.answerId);
    const result = await req.app.get('prisma').question.updateMany({
        where: { id, userId: res.locals.user.id, answers: { some: { id: bestId } } },
        data: { bestId }
    });
    if (!result.count) throw createError(404);
    res.render('return-detail', { id });
});

router.post('/answer/like', async function(req, res) {
    const db = req.app.get('prisma');
    const answerId = Number(req.body.id);
    const userId = res.locals.user.id;
    const answers = await db.answer.findMany({ where: { id: answerId } });
    if (!answers.length) throw createError(404);

    if (req.body.like === 'true') {
        await db.like.createMany({ data: [{ userId, answerId }], skipDuplicates: true });
    } else {
        await db.like.deleteMany({ where: { userId, answerId } });
    }
    res.render('return-detail', { id: answers[0].question_id });
});

router.get('/notifications', async function(req, res) {
    const notifications = await req.app.get('prisma').notification.findMany({
        where: { userId: res.locals.user.id },
        include: { answer: { include: { question: true } } },
        orderBy: { answerId: 'desc' }
    });
    res.render('notifications', { notifications });
});

router.post('/notifications/read', async function(req, res) {
    const notice = await req.app.get('prisma').notification.update({
        where: { answerId: Number(req.body.id), userId: res.locals.user.id },
        data: { read: req.body.read !== 'false' },
        include: { answer: true }
    });
    if (req.body.read === 'open') return res.render('return-detail', { id: notice.answer.question_id });
    res.redirect(303, '/notifications');
});

module.exports = router;
