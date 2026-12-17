const router = require('express').Router();
const createError = require('http-errors');

// 一覧と詳細で同じ検索条件を使う
router.get('/', (req, res) => showQuestions(req, res));
router.post('/search', (req, res) => showQuestions(req, res));

router.post('/question/detail', function(req, res) {
  const id = Number(req.body?.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw createError(404);
  }

  return showQuestions(req, res, id);
});

async function showQuestions(req, res, id = null) {
  const body = req.method === 'POST' ? req.body || {} : {};
  const keyword = typeof body.keyword === 'string' ? body.keyword.trim() : '';
  const category = body.category || '';
  const status = ['open', 'solved'].includes(body.status) ? body.status : '';
  const sort = body.sort === 'answers' ? 'answers' : 'new';
  const where = {};
  if (status) where.solved = status === 'solved';

  if (keyword) {
    // PostgreSQLのワイルドカードも検索文字そのものとして扱う
    const text = keyword.replace(/[\\%_]/g, '\\$&');
    const match = { contains: text, mode: 'insensitive' };
    where.OR = [{ q_title: match }, { q_content: match }];
  }
  if (category) {
    where.q_category = Number(category);
  }

  let question = null;
  if (id !== null) {
    const results = await req.app.get('prisma').question.findMany({
      where: { id },
      include: {
        answers: {
          orderBy: { a_time: 'asc' },
          include: {
            _count: { select: { likes: true } },
            likes: { where: { userId: res.locals.user?.id || -1 } }
          }
        }
      }
    });

    if (results.length === 0) {
      throw createError(404);
    }

    question = results[0];
  }

  const orderBy = [{ q_time: 'desc' }, { id: 'desc' }];
  if (sort === 'answers') orderBy.unshift({ answers: { _count: 'desc' } });

  const questions = await req.app.get('prisma').question.findMany({
    where,
    orderBy,
    include: { _count: { select: { answers: true } } }
  });

  let groups = [{ title: '', questions }];
  if (keyword) {
    const word = keyword.toLowerCase();
    const titleMatches = [];
    const contentMatches = [];

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (q.q_title.toLowerCase().includes(word)) {
        q.matchesBoth = q.q_content.toLowerCase().includes(word);
        titleMatches.push(q);
      } else {
        contentMatches.push(q);
      }
    }

    groups = [
      { title: 'タイトルに一致', questions: titleMatches },
      { title: '質問本文のみに一致', questions: contentMatches }
    ];
  }

  res.render('index', { groups, total: questions.length, question, keyword, category, status, sort });
}

module.exports = router;
