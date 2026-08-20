# Test Credentials — PRD CreativeAI

## Auth: Emergent-managed Google OAuth (no passwords)
Real login goes through https://auth.emergentagent.com (Google).

## Admin allowlist (backend/.env ADMIN_EMAILS)
- rifaichannel02@gmail.com → auto role=admin on login

## Test identities (seeded manually in MongoDB)
1. ADMIN test user
   - user_id: test-user-prdai
   - email: test.user.prdai@example.com
   - role: admin, plan: free
   - session_token: test_session_prdai_001
2. Regular test user
   - user_id: test-user-regular
   - email: test.regular@example.com
   - role: user, plan: free (manual payment testing may temporarily upgrade it to Pro)
   - session_token: test_session_regular_001

Usage:
- API: `Authorization: Bearer <session_token>`
- Browser: cookie `session_token=<token>` (httpOnly, secure, samesite=None, path=/)

## Plans (server.py PLANS)
- free: max 5 projects, 20 generations/month
- pro / enterprise: unlimited

## Manual payment test notes
- Admin configures recipient bank details, Pro price, and duration in Admin → Pembayaran.
- Use the regular test user to submit a transfer confirmation; admin approval applies `plan: pro` and `pro_expires_at`.
- The test environment contains generated payment submissions and non-production bank test data. Replace recipient details in the Admin dashboard before real use.

See /app/auth_testing.md for the full auth testing playbook.
