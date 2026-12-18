# TARTEEBK Dashboard - النشر
1. ارفع محتويات هذا المجلد إلى GitHub repo: tarteebk-dashboard
2. في Supabase SQL Editor شغّل supabase/migrations/001_tarteebk_dashboard.sql
3. في Vercel اربط نفس repo، وFramework = Next.js، وRoot Directory = .
4. ضع Environment Variables من .env.example بقيم Supabase الحقيقية.
5. Redeploy، ثم اربط www.tarteebk.com من Vercel Domains.
ملحوظة: لا تضع SUPABASE_SERVICE_ROLE_KEY في أي كود متصفح.
