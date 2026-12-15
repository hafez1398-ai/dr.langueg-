import { clearSessionCookie } from '@/lib/auth';
import { ok, withPublic } from '@/lib/api';

export const runtime = 'nodejs';

export const POST = withPublic(async ({ req }) => {
  const res = ok({ loggedOut: true });
  clearSessionCookie(res, req);
  return res;
});
