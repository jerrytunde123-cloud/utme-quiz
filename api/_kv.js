/**
 * Shared Vercel KV / Upstash Redis REST helper for the traffic endpoints.
 *
 * Accepts either set of environment variables injected by Vercel's Redis
 * integrations:
 *   - KV_REST_API_URL / KV_REST_API_TOKEN
 *   - UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
 */

function kvConfig() {
    return {
        url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
        token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || ''
    };
}

function kvConfigured() {
    const { url, token } = kvConfig();
    return Boolean(url && token);
}

async function kvPipeline(commands) {
    const { url, token } = kvConfig();
    if (!url || !token) {
        const error = new Error('storage_not_configured');
        error.code = 'storage_not_configured';
        throw error;
    }

    const endpoint = url.replace(/\/+$/, '') + '/pipeline';
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            Authorization: 'Bearer ' + token,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(commands)
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
        throw new Error((payload && (payload.error || payload.message)) || ('KV request failed: ' + response.status));
    }
    if (!Array.isArray(payload)) {
        throw new Error('Unexpected KV response');
    }

    return payload.map((item) => {
        if (item && typeof item === 'object' && item.error) {
            throw new Error(String(item.error));
        }
        return item && Object.prototype.hasOwnProperty.call(item, 'result') ? item.result : null;
    });
}

module.exports = { kvConfigured, kvPipeline };
