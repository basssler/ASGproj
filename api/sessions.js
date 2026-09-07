import { createHash } from 'node:crypto';
import { ApiError } from './errors.js';

export function createSessions(gateway, { secure = process.env.NODE_ENV === 'production' } = {}) {
  const names = secure ? ['__Host-senate-access', '__Host-senate-refresh'] : ['senate-access', 'senate-refresh'];
  const rotations = new Map();
  const revoked = new Map();
  const hash = (value) => createHash('sha256').update(value).digest('hex');
  function cookies(req) {
    return Object.fromEntries((req.get('cookie') || '').split(';').flatMap((part) => {
      const index = part.indexOf('=');
      if (index < 0) return [];
      try { return [[part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1))]]; } catch { return []; }
    }));
  }
  function write(res, session) {
    if (!session?.access_token || !session?.refresh_token) throw new ApiError(502, 'The identity service did not return a complete session.');
    const options = { httpOnly: true, secure, sameSite: 'strict', path: '/' };
    res.cookie(names[0], session.access_token, { ...options, maxAge: Math.min(Number(session.expires_in) || 3600, 86400) * 1000 });
    // Browser-session cookie: persists refresh/navigation, not an indefinite remember-me.
    res.cookie(names[1], session.refresh_token, options);
  }
  function clear(res) {
    for (const name of names) res.clearCookie(name, { httpOnly: true, secure, sameSite: 'strict', path: '/' });
  }
  function sweep() {
    for (const [key, value] of rotations) if (value.until < Date.now()) rotations.delete(key);
    for (const [key, until] of revoked) if (until < Date.now()) revoked.delete(key);
  }
  return {
    write, clear,
    hasCookie: (req) => Boolean(cookies(req)[names[0]] || cookies(req)[names[1]]),
    token(req) { return cookies(req)[names[0]] || null; },
    async refresh(req, res) {
      sweep();
      const refresh = cookies(req)[names[1]];
      if (!refresh || refresh.length > 16384 || revoked.has(hash(refresh))) { clear(res); throw new ApiError(401, 'Sign in again to continue.'); }
      const key = hash(refresh);
      let entry = rotations.get(key);
      if (!entry) {
        if (rotations.size >= 1000) throw new ApiError(503, 'Sign-in service is busy. Retry shortly.');
        const promise = gateway.refresh(refresh).then(async (session) => {
          await gateway.verifyUser(session.access_token);
          await gateway.rpc('senate_context', {}, session.access_token);
          return session;
        });
        entry = { promise, until: Date.now() + 10000 }; rotations.set(key, entry);
      }
      try {
        const session = await entry.promise;
        if (revoked.has(key)) throw new ApiError(401, 'This session was signed out.');
        write(res, session);
        return session;
      } catch (error) { rotations.delete(key); if ([401,403].includes(error.status)) clear(res); throw error; }
    },
    async logout(req, res) {
      sweep();
      const values = cookies(req); const refresh = values[names[1]];
      clear(res);
      let token = values[names[0]];
      if (refresh) {
        const key = hash(refresh); revoked.set(key, Date.now() + 3600000);
        const pending = rotations.get(key); rotations.delete(key);
        if (pending) { try { token = (await pending.promise).access_token; } catch { /* Still clear local cookies. */ } }
        if (!token) { try { token = (await gateway.refresh(refresh)).access_token; } catch { /* Expired upstream session. */ } }
      }
      if (token) {
        try { await gateway.verifyUser(token); }
        catch (error) {
          if (error.status !== 401 || !refresh) throw error;
          token = (await gateway.refresh(refresh)).access_token;
        }
        await gateway.logout(token);
      }
    },
  };
}
