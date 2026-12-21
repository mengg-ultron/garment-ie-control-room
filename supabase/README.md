# Supabase setup

1. Create a Supabase project.
2. Open SQL Editor.
3. Run `migrations/0001_initial_schema.sql`.
4. Create the first organization and profile after the first user signs up.
5. Add the project URL and publishable key to `app/.env.local`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

The browser client must only use the publishable key. Never put a service-role
or secret key in the Vite environment variables.

Contoh onboarding pertama (ganti nilai contoh sesuai kebutuhan):

```sql
insert into public.organizations (name, code)
values ('Nusa Garment', 'NUSA')
returning id;

insert into public.profiles (id, organization_id, display_name, role)
values ('AUTH_USER_UUID', 'ORGANIZATION_UUID', 'Budi Santoso', 'admin');
```

`AUTH_USER_UUID` berasal dari Authentication > Users, sedangkan
`ORGANIZATION_UUID` berasal dari hasil query organisasi pertama. Setelah profile
terhubung, user dapat login dan membuat studi dari aplikasi.
