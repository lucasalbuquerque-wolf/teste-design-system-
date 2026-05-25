-- Block 5: Parametrize company/product names
ALTER TABLE settings ADD COLUMN IF NOT EXISTS company_name TEXT DEFAULT 'Umbler';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS product_name TEXT DEFAULT 'Umbler Talk';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS blog_url TEXT DEFAULT 'https://blog.umbler.com';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS app_tagline TEXT DEFAULT 'Editorial Engine';
