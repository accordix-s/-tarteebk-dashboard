ترتيبك TARTEEBK - النسخة الكاملة الجاهزة للتفعيل
==================================================
الملفات:
- index.html : الموقع كامل (دخول، داشبورد، خدماتنا، تقارير، بايفوت زي إكسل، سلايسرز، شارت، أسعار)
- assets/ : اللوجو الشفاف وكل الصور
- api/server.js : الباك إند (تسجيل، دخول، مشتركين، اشتراكات، إدارة)
- schema.sql : جداول Supabase
- package.json + vercel.json : إعدادات Vercel
- .env.example : أسماء المتغيرات المطلوبة

التفعيل خطوة بخطوة:
1) ارفع محتويات المجلد ده كله على GitHub repo (index.html في الروت مش جوه مجلد)
2) في Supabase > SQL Editor شغل محتوى schema.sql مرة واحدة
3) من Supabase > Settings > Database انسخ Connection string وحطه DATABASE_URL
4) في Vercel اربط الريبو، وفي Environment Variables حط الأربعة:
   DATABASE_URL / JWT_SECRET (أي نص سري طويل) / SUPER_ADMIN_USERNAME / SUPER_ADMIN_PASSWORD
5) اعمل Deploy، وبعدها افتح الدومين وسجل دخول بالسوبر أدمن
