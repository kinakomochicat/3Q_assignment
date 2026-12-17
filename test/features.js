// ローカルPostgreSQLの専用スキーマでHTTP経由の動作を確認する
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { Client } = require('pg');
const { randomBytes } = require('node:crypto');
const url = new URL(process.env.DATABASE_URL);
assert(['localhost', '127.0.0.1'].includes(url.hostname));
const schema = 'test_' + randomBytes(10).toString('hex');
const client = new Client({ connectionString: url.toString() });
url.searchParams.set('schema', schema);
process.env.DATABASE_URL = url.toString();
process.env.NODE_ENV = 'test';
const app = require('../app');
const db = app.get('prisma');
let server;

function browser() {
    let cookie = '';
    return async function(path, data, expected = 200) {
        const response = await fetch('http://127.0.0.1:' + server.address().port + path, {
            method: data ? 'POST' : 'GET',
            headers: { cookie },
            body: data ? new URLSearchParams(data) : undefined,
            redirect: 'manual'
        });
        const html = await response.text();
        assert.equal(response.status, expected, path + ' ' + html.slice(-250));
        if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
        return html;
    };
}

async function run() {
    await client.connect();
    await client.query('CREATE SCHEMA ' + schema);
    try {
        await client.query('SET search_path TO ' + schema);
        for (const dir of fs.readdirSync('prisma/migrations').sort()) {
            if (/^\d/.test(dir)) {
                await client.query(fs.readFileSync('prisma/migrations/' + dir + '/migration.sql', 'utf8'));
            }
        }
        server = app.listen(0, '127.0.0.1');
        await require('node:events').once(server, 'listening');
        const a = browser(), b = browser(), guest = browser();
        const account = { name: 'Alice', password: 'example123' };
        const q = { q_title: 'First', q_content: 'text', q_name: 'Alice', q_category: 1 };
        const id = { id: 1 };
        await guest('/');
        await guest('/login');
        await guest('/question/create', q, 303);
        await a('/register', account, 303);
        await b('/register', { ...account, name: 'Bob' }, 303);
        await a('/question/create');
        await a('/question/create', { ...q, q_title: ' ' }, 400);
        await a('/question/create', q);
        await a('/question/create', { ...q, q_title: 'Second' });
        await a('/question/edit', id);
        await b('/question/edit', id, 404);
        await b('/question/update', { ...q, ...id }, 404);
        await b('/question/delete', id, 404);
        await a('/question/update', { ...q, ...id, q_title: 'Edited' });
        await b('/answer/create', id);
        for (const text of ['one', 'two']) {
            await b('/answer/save', { ...id, a_name: 'Bob', a_content: text });
        }
        await a('/answer/delete', id, 404);
        await b('/question/best', { ...id, answerId: 1 }, 404);
        await a('/question/best', { id: 2, answerId: 1 }, 404);
        await a('/question/best', { ...id, answerId: 1 });
        await a('/question/best', { ...id, answerId: 2 });
        for (let i = 0; i < 2; i++) await a('/answer/like', { ...id, like: true });
        assert.equal(await db.like.count(), 1);
        const detail = await a('/question/detail', id);
        assert(detail.includes('♥ いいねを取消 1') && detail.includes('★ ベストアンサー'));
        await a('/answer/like', { ...id, like: false });
        assert.equal(await db.like.count(), 0);
        await b('/question/status', { ...id, solved: true }, 404);
        await a('/question/status', { ...id, solved: true });
        const filtered = await guest('/search', { status: 'solved', keyword: 'text', category: 1 });
        assert(filtered.includes('Edited') && !filtered.includes('Second'));
        const sorted = await guest('/search', { sort: 'answers' });
        assert(sorted.indexOf('Edited') < sorted.indexOf('Second'));
        await a('/question/status', { ...id, solved: false });
        await a('/logout', {}, 303);
        await a('/question/delete', id, 303);
        await a('/login', { ...account, password: 'incorrect' }, 400);
        await a('/login', account, 303);
        assert((await a('/notifications')).includes('未読 2件'));
        await b('/notifications/read', { ...id, read: true }, 404);
        await a('/notifications/read', { ...id, read: 'open' });
        assert((await a('/notifications')).includes('未読 1件'));
        await a('/notifications/read', { ...id, read: false }, 303);
        assert((await a('/notifications')).includes('未読 2件'));
        await b('/answer/delete', { id: 2 });
        assert.equal((await db.question.findMany({ where: id }))[0].bestId, null);
        await a('/question/delete', id, 303);
        await guest('/question/detail', id, 404);
        assert.equal(await db.answer.count(), 0);
        assert.equal(await db.notification.count(), 0);
        console.log('A-G OK');
    } finally {
        if (server) server.close();
        await db.$disconnect();
        await client.query('DROP SCHEMA ' + schema + ' CASCADE');
        await client.end();
    }
}

run().catch(err => { console.error(err); process.exitCode = 1; });
