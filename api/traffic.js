/**
 * Traffic analytics endpoint for the owner-only admin panel.
 *
 *   POST /api/traffic   { action, vid }        record a visitor event
 *   GET  /api/traffic   X-Admin-Pin: <pin>     read shared stats (owner only)
 *   DELETE /api/traffic X-Admin-Pin: <pin>     reset shared stats (owner only)
 *
 * Storage is Upstash Redis (Vercel KV) over its REST API:
 *   jamb27:traffic:total      -> total page visits
 *   jamb27:traffic:questions  -> questions answered
 *   jamb27:traffic:shares     -> share button clicks
 *   jamb27:traffic:visitors   -> set of visitor IDs (unique visitors)
 *   jamb27:traffic:logs       -> capped list of recent events (JSON strings)
 */

const crypto = require('crypto');
const { kvConfigured, kvPipeline } = require('./_kv');

const PREFIX = 'jamb27:traffic:';
const ACTIONS = ['PAGE_VISIT', 'QUESTION_ANSWERED', 'SHARE_CLICK'];
const MAX_LOGS = 60;
const RATE_WINDOW_SECONDS = 60;
const RATE_MAX_EVENTS = 300;

// Same owner PIN gate the admin panel uses. The PIN itself is never stored.
const ADMIN_SALT = 'jamb27::owner::';
const ADMIN_PIN_HASH = '8c0b0cead9ad9ee2d20271021d253e8d650a39db4fb8ad2e2c2fd3a5d7ed3fc5';

function sha256(value) {
    return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function pinIsValid(pin) {
    if (typeof pin !== 'string' || !pin) return false;
    const expected = Buffer.from(ADMIN_PIN_HASH, 'hex');
    const actual = Buffer.from(sha256(ADMIN_SALT + pin), 'hex');
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function readBody(req) {
    if (req.body && typeof req.body === 'object') return req.body;
    if (typeof req.body === 'string') {
        try {
            const parsed = JSON.parse(req.body);
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (error) {
            return {};
        }
    }
    return {};
}

function headerValue(req, name) {
    const value = req.headers ? req.headers[name] : '';
    return Array.isArray(value) ? String(value[0] || '') : String(value || '');
}

function clientKey(req) {
    const forwarded = headerValue(req, 'x-forwarded-for').split(',')[0].trim();
    const raw = forwarded || (req.socket && req.socket.remoteAddress) || 'unknown';
    return sha256(raw).slice(0, 16);
}

function parseLogs(rows) {
    const list = Array.isArray(rows) ? rows : [];
    const logs = [];
    for (let i = 0; i < list.length; i++) {
        let entry = null;
        if (typeof list[i] === 'string') {
            try {
                entry = JSON.parse(list[i]);
            } catch (error) {
                entry = null;
            }
        } else if (list[i] && typeof list[i] === 'object') {
            entry = list[i];
        }
        if (!entry || ACTIONS.indexOf(entry.action) === -1) continue;
        logs.push({
            time: typeof entry.time === 'string' ? entry.time : '',
            vid: typeof entry.vid === 'string' ? entry.vid : 'anon',
            action: entry.action
        });
    }
    return logs;
}

module.exports = async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const method = String(req.method || 'GET').toUpperCase();

    if (method !== 'POST' && method !== 'GET' && method !== 'DELETE') {
        res.setHeader('Allow', 'GET, POST, DELETE');
        return res.status(405).json({ ok: false, error: 'method_not_allowed' });
    }

    if (!kvConfigured()) {
        return res.status(503).json({ ok: false, error: 'storage_not_configured' });
    }

    /* ---------------- Public event tracking ---------------- */
    if (method === 'POST') {
        const body = readBody(req);
        const action = typeof body.action === 'string' ? body.action : '';
        if (ACTIONS.indexOf(action) === -1) {
            return res.status(400).json({ ok: false, error: 'invalid_action' });
        }
        const rawVid = typeof body.vid === 'string' ? body.vid.trim() : '';
        const vid = /^[A-Za-z0-9_-]{1,32}$/.test(rawVid) ? rawVid : 'anon';

        try {
            const rateKey = PREFIX + 'rl:' + clientKey(req);
            const rate = await kvPipeline([
                ['INCR', rateKey],
                ['EXPIRE', rateKey, RATE_WINDOW_SECONDS]
            ]);
            if (Number(rate[0]) > RATE_MAX_EVENTS) {
                return res.status(429).json({ ok: false, error: 'rate_limited' });
            }

            const commands = [];
            if (action === 'PAGE_VISIT') {
                commands.push(['INCR', PREFIX + 'total']);
                commands.push(['SADD', PREFIX + 'visitors', vid]);
            } else if (action === 'QUESTION_ANSWERED') {
                commands.push(['INCR', PREFIX + 'questions']);
            } else if (action === 'SHARE_CLICK') {
                commands.push(['INCR', PREFIX + 'shares']);
            }

            const entry = JSON.stringify({
                time: new Date().toISOString(),
                vid,
                action
            });
            commands.push(['LPUSH', PREFIX + 'logs', entry]);
            commands.push(['LTRIM', PREFIX + 'logs', 0, MAX_LOGS - 1]);

            await kvPipeline(commands);
            return res.status(200).json({ ok: true });
        } catch (error) {
            return res.status(502).json({ ok: false, error: 'storage_error' });
        }
    }

    /* ---------------- Owner-only stats + reset ---------------- */
    const pin = headerValue(req, 'x-admin-pin').trim();
    if (!pinIsValid(pin)) {
        return res.status(401).json({ ok: false, error: 'unauthorized' });
    }

    try {
        if (method === 'DELETE') {
            await kvPipeline([
                ['DEL', PREFIX + 'total'],
                ['DEL', PREFIX + 'questions'],
                ['DEL', PREFIX + 'shares'],
                ['DEL', PREFIX + 'visitors'],
                ['DEL', PREFIX + 'logs']
            ]);
            return res.status(200).json({ ok: true });
        }

        const results = await kvPipeline([
            ['GET', PREFIX + 'total'],
            ['GET', PREFIX + 'questions'],
            ['GET', PREFIX + 'shares'],
            ['SCARD', PREFIX + 'visitors'],
            ['LRANGE', PREFIX + 'logs', 0, MAX_LOGS - 1]
        ]);

        return res.status(200).json({
            ok: true,
            stats: {
                totalVisits: Number(results[0]) || 0,
                questionsAnswered: Number(results[1]) || 0,
                shareClicks: Number(results[2]) || 0,
                uniqueVisitors: Number(results[3]) || 0,
                logs: parseLogs(results[4])
            }
        });
    } catch (error) {
        return res.status(502).json({ ok: false, error: 'storage_error' });
    }
};
