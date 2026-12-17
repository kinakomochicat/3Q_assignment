const router = require('express').Router();

router.post('/question/delete', async function(req, res) {
    // 関連する回答はDBの ON DELETE CASCADE で削除される
    await req.app.get('prisma').question.delete(
      { where: { id: Number(req.body.id), userId: res.locals.user.id } }
    );

    res.redirect(303, '/');
});

router.post('/answer/delete', async function(req, res) {
    const answer = await req.app.get('prisma').answer.delete(
      { where: { id: Number(req.body.id), userId: res.locals.user.id } }
    );

    res.render('return-detail', { id: answer.question_id });
});

module.exports = router;
