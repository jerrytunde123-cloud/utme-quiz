# utme-quiz

JAMB 2027 CBT practice app: `https://utme-quiz-2027.vercel.app`

## Owner analytics (shared traffic)

The hidden owner panel reads live cross-visitor stats from `GET /api/traffic`.
Page visits, answered questions and share clicks are posted to `POST /api/traffic`
and stored in Upstash Redis (Vercel KV) through its REST API; browser
`localStorage` remains only as an offline fallback.

To enable shared storage on Vercel, connect an Upstash Redis database (Storage →
Upstash Redis) to the project, then redeploy. The API accepts either set of
environment variables injected by the integration:

- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
- `KV_REST_API_URL` and `KV_REST_API_TOKEN`

Keys used under `jamb27:traffic:`: `total`, `questions`, `shares`, `visitors`
(set), `logs` (capped list of recent events) and a short-lived `rl:` rate-limit key.
Resetting stats from the owner panel clears these keys for the whole site.
