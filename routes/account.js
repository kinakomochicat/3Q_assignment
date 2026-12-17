const router = require('express').Router();
const createError = require('http-errors');
const crypto = require('node:crypto');
const scrypt = require('node:util').promisify(crypto.scrypt);
const lifetime = 7 * 24 * 60 * 60 * 1000;

function digest(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

async function passwordKey(password, salt) {
    return scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
}

router.use(async function(req, res, next) {
    if (req.method === 'POST' && ['cross-site', 'same-site'].includes(req.get('Sec-Fetch-Site'))) {
        throw createError(403);
    }
    res.set('Cache-Control', 'no-store');
    res.locals.user = null;
    res.locals.unread = 0;
    const token = req.cookies.sid;
    if (typeof token === 'string') {
        const db = req.app.get('prisma');
        const sessions = await db.session.findMany({
            where: { tokenHash: digest(token), expires: { gt: new Date() } },
            select: { user: { select: { id: true, name: true } } }
        });
        if (sessions.length) {
            res.locals.user = sessions[0].user;
            res.locals.unread = await db.notification.count({
                where: { userId: res.locals.user.id, read: false }
            });
        }
    }
    next();
});

router.get('/login', (req, res) => res.render('login'));

router.post(['/register', '/login'], async function(req, res) {
    const db = req.app.get('prisma');
    const { name, password } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.length > 32 ||
        typeof password !== 'string' || !password.trim() || password.length < 8 || password.length > 128) {
        throw createError(400, 'ユーザー名は1〜32文字、パスワードは8〜128文字で入力してください。');
    }

    const username = name.trim();
    let user;
    if (req.path === '/register') {
        const salt = crypto.randomBytes(16).toString('hex');
        const key = await passwordKey(password, salt);
        try {
            user = await db.user.create({
                data: { name: username, passwordHash: salt + ':' + key.toString('hex') }
            });
        } catch (err) {
            if (err.code === 'P2002') throw createError(400, 'このユーザー名は使用されています。');
            throw err;
        }
    } else {
        const users = await db.user.findMany({ where: { name: username } });
        user = users[0];
        const [salt, hash] = (user?.passwordHash || 'dummy:').split(':');
        const key = await passwordKey(password, salt);
        if (!user || !crypto.timingSafeEqual(key, Buffer.from(hash, 'hex'))) {
            throw createError(400, 'ユーザー名またはパスワードが違います。');
        }
    }

    const token = crypto.randomBytes(32).toString('hex');
    await db.session.deleteMany({ where: { OR: [
        { expires: { lte: new Date() } }, { tokenHash: digest(String(req.cookies.sid || '')) }
    ] } });
    await db.session.create({
        data: { userId: user.id, tokenHash: digest(token), expires: new Date(Date.now() + lifetime) }
    });
    res.cookie('sid', token, {
        httpOnly: true, sameSite: 'lax', secure: req.secure || process.env.NODE_ENV === 'production', maxAge: lifetime
    });
    res.redirect(303, '/');
});

router.post('/logout', async function(req, res) {
    await req.app.get('prisma').session.deleteMany({
        where: { tokenHash: digest(String(req.cookies.sid || '')) }
    });
    res.clearCookie('sid');
    res.redirect(303, '/');
});

module.exports = router;
