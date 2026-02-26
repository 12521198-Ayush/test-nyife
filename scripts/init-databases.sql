-- Create databases for each micro-service
CREATE DATABASE IF NOT EXISTS nyife_auth;
CREATE DATABASE IF NOT EXISTS nyife_user;
CREATE DATABASE IF NOT EXISTS nyife_organization;
CREATE DATABASE IF NOT EXISTS nyife_subscription;
CREATE DATABASE IF NOT EXISTS nyife_wallet;
CREATE DATABASE IF NOT EXISTS nyife_payment;
CREATE DATABASE IF NOT EXISTS nyife_contact;
CREATE DATABASE IF NOT EXISTS nyife_whatsapp;
CREATE DATABASE IF NOT EXISTS nyife_template;
CREATE DATABASE IF NOT EXISTS nyife_message;
CREATE DATABASE IF NOT EXISTS nyife_chat;
CREATE DATABASE IF NOT EXISTS nyife_campaign;
CREATE DATABASE IF NOT EXISTS nyife_automation;
CREATE DATABASE IF NOT EXISTS nyife_notification;
CREATE DATABASE IF NOT EXISTS nyife_support;
CREATE DATABASE IF NOT EXISTS nyife_analytics;
CREATE DATABASE IF NOT EXISTS nyife_admin;

-- Grant privileges
GRANT ALL PRIVILEGES ON nyife_auth.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_user.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_organization.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_subscription.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_wallet.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_payment.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_contact.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_whatsapp.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_template.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_message.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_chat.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_campaign.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_automation.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_notification.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_support.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_analytics.* TO 'nyife'@'%';
GRANT ALL PRIVILEGES ON nyife_admin.* TO 'nyife'@'%';
FLUSH PRIVILEGES;
