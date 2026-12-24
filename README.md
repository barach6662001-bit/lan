# ЛАН OS v3.0 — Enterprise Agro-Management SaaS

## Швидкий старт / Розгортання
1. **Supabase → SQL Editor**: виконайте один файл `supabase/full_setup_v3.sql` (він повністю безпечний для повторного запуску на існуючій базі).
2. **GitHub → Vercel**: завантажте вміст архіву в корінь репозиторію `lan`.
3. **Vercel → Environment Variables**: переконайтеся, що задані `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPER_ADMIN_EMAIL`, `LAN_INTEGRATION_SECRET`.
4. Увійдіть на `/login` під вашим email супер-адміна — відкриється `/admin`.
