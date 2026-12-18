# ترتيبك — GitHub + Vercel + Supabase

- GitHub: الكود
- Vercel: الواجهة + الباك إند Serverless في api/server.js
- Supabase: قاعدة بيانات PostgreSQL

## الخطوات
1. ارفع الملفات دي على ريبو GitHub بتاعك accordix-s/tarteebk-dashboard.
2. في Supabase: Project Settings > Database > Connection string > Transaction pooler، انسخ الرابط.
3. في Vercel: افتح المشروع > Settings > Environment Variables وضيف:
   DATABASE_URL, JWT_SECRET, SUPER_ADMIN_USERNAME, SUPER_ADMIN_PASSWORD
   باسورد السوبر أدمن يتحط هنا فقط، مش في GitHub.
4. اعمل Redeploy من Vercel. أول طلب هيعمل الجداول في Supabase وحساب السوبر أدمن تلقائيا.
5. بعد ما تتأكد إن كل حاجة شغالة، اربط www.tarteebk.com من Vercel > Settings > Domains.

## الأمان
المصادقة من الباك إند على Vercel، الباسوردات مشفرة bcrypt في Supabase، والمعلق والموقوف ممنوعين حتى ببيانات صحيحة.
