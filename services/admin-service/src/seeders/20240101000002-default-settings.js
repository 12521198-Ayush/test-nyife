'use strict';

const { v4: uuidv4 } = require('uuid');

function s(category, key, value, type = 'string', description = '', isPublic = false) {
  return {
    id: uuidv4(),
    category,
    key,
    value: typeof value === 'object' ? JSON.stringify(value) : String(value),
    type,
    description,
    is_public: isPublic,
    created_at: new Date(),
    updated_at: new Date(),
  };
}

module.exports = {
  async up(queryInterface) {
    const settings = [
      // ── General ──
      s('general', 'app_name', 'Nyife', 'string', 'Application name', true),
      s('general', 'app_description', 'WhatsApp Business SaaS Platform', 'string', 'Application description', true),
      s('general', 'app_logo_url', '/logo.png', 'string', 'Application logo URL', true),
      s('general', 'support_email', 'support@nyife.com', 'string', 'Support email address', true),
      s('general', 'default_currency', 'INR', 'string', 'Default currency code', true),

      // ── Auth ──
      s('auth', 'allow_registration', 'true', 'boolean', 'Allow new user registration', true),
      s('auth', 'require_email_verification', 'true', 'boolean', 'Require email verification', false),
      s('auth', 'google_oauth_enabled', 'false', 'boolean', 'Enable Google OAuth', true),
      s('auth', 'facebook_oauth_enabled', 'false', 'boolean', 'Enable Facebook OAuth', true),
      s('auth', 'google_client_id', '', 'encrypted', 'Google OAuth Client ID', false),
      s('auth', 'google_client_secret', '', 'encrypted', 'Google OAuth Client Secret', false),
      s('auth', 'facebook_app_id', '', 'encrypted', 'Facebook App ID', false),
      s('auth', 'facebook_app_secret', '', 'encrypted', 'Facebook App Secret', false),

      // ── Payment ──
      s('payment', 'razorpay_enabled', 'true', 'boolean', 'Enable Razorpay', false),
      s('payment', 'stripe_enabled', 'false', 'boolean', 'Enable Stripe', false),
      s('payment', 'razorpay_key_id', '', 'encrypted', 'Razorpay Key ID', false),
      s('payment', 'razorpay_key_secret', '', 'encrypted', 'Razorpay Key Secret', false),
      s('payment', 'stripe_publishable_key', '', 'encrypted', 'Stripe Publishable Key', false),
      s('payment', 'stripe_secret_key', '', 'encrypted', 'Stripe Secret Key', false),

      // ── SMTP ──
      s('smtp', 'host', '', 'string', 'SMTP host', false),
      s('smtp', 'port', '587', 'number', 'SMTP port', false),
      s('smtp', 'secure', 'false', 'boolean', 'SMTP secure (TLS)', false),
      s('smtp', 'user', '', 'encrypted', 'SMTP username', false),
      s('smtp', 'password', '', 'encrypted', 'SMTP password', false),
      s('smtp', 'from_name', 'Nyife', 'string', 'Sender name', false),
      s('smtp', 'from_email', 'noreply@nyife.com', 'string', 'Sender email', false),

      // ── Tax ──
      s('tax', 'gst_enabled', 'false', 'boolean', 'Enable GST', false),
      s('tax', 'gst_rate', '18', 'number', 'GST rate percentage', false),
      s('tax', 'gst_number', '', 'string', 'GST registration number', false),

      // ── WhatsApp ──
      s('whatsapp', 'meta_app_id', '', 'string', 'Meta App ID', false),
      s('whatsapp', 'meta_app_secret', '', 'encrypted', 'Meta App Secret', false),
      s('whatsapp', 'meta_config_id', '', 'string', 'Meta Config ID', false),
      s('whatsapp', 'webhook_verify_token', '', 'string', 'Webhook verify token', false),
      s('whatsapp', 'per_message_cost', '75', 'number', 'Per message cost in paisa', false),

      // ── Frontend ──
      s('frontend', 'hero_title', 'Grow Your Business with WhatsApp', 'string', 'Landing page hero title', true),
      s('frontend', 'hero_description', 'Automate conversations, run campaigns, and manage your WhatsApp Business from one powerful dashboard.', 'string', 'Landing page hero description', true),
      s('frontend', 'features_json', '[]', 'json', 'Features list for landing page', true),
      s('frontend', 'testimonials_json', '[]', 'json', 'Testimonials for landing page', true),

      // ── SEO ──
      s('seo', 'meta_title', 'Nyife - WhatsApp Business SaaS Platform', 'string', 'SEO meta title', true),
      s('seo', 'meta_description', 'All-in-one WhatsApp Business platform for marketing, automation and customer support.', 'string', 'SEO meta description', true),
      s('seo', 'og_image', '/og-image.png', 'string', 'Open Graph image URL', true),
    ];

    await queryInterface.bulkInsert('settings', settings);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('settings', null, {});
  },
};
