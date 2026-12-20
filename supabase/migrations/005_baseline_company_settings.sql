-- ============================================================================
-- ABRAZ+ Business Management System — Migration 005: Baseline Corporate Config
-- Inserts ONLY the non-sensitive primary company_settings configuration row
-- matching the existing ABRAZ+ corporate website (https://iraqabraz.com/).
-- Contains ZERO fake customers, requests, applications, team, or KPI rows.
-- Use `server/migrateJsonToSupabase.ts` to migrate real JSON content cleanly.
-- ============================================================================

INSERT INTO public.company_settings (
  setting_key,
  company_name,
  company_name_ar,
  official_domain,
  business_email,
  phone,
  whatsapp,
  country,
  city,
  address,
  default_language,
  default_currency,
  social_links
)
VALUES (
  'primary',
  'ABRAZ+',
  'الأبرز',
  'https://iraqabraz.com/',
  'admin@iraqabraz.com',
  '07809858673',
  '+9647809858673',
  'Iraq',
  'Baghdad',
  'Baghdad, Iraq',
  'ar',
  'USD',
  '[
    {"platform": "Instagram", "url": "https://www.instagram.com/iqabraz", "label": "@iqabraz"},
    {"platform": "WhatsApp", "url": "https://wa.me/9647809858673", "label": "07809858673"},
    {"platform": "LinkedIn", "url": "https://www.linkedin.com/in/alabraz11/", "label": "LinkedIn"},
    {"platform": "Website", "url": "https://iraqabraz.com/", "label": "iraqabraz.com"}
  ]'::jsonb
)
ON CONFLICT (setting_key) DO NOTHING;
