-- SmartDealX Database Setup Script
-- Run this script to create the database and user

-- Create database
CREATE DATABASE IF NOT EXISTS smartdealx_db 
  CHARACTER SET utf8mb4 
  COLLATE utf8mb4_unicode_ci;

-- Create user (change the password!)
CREATE USER IF NOT EXISTS 'smartdealx_user'@'localhost' 
  IDENTIFIED BY 'your_secure_password_here';

-- Grant privileges
GRANT ALL PRIVILEGES ON smartdealx_db.* TO 'smartdealx_user'@'localhost';
FLUSH PRIVILEGES;

-- Use the database
USE smartdealx_db;

-- Show confirmation
SELECT 'Database created successfully!' AS Status;
SELECT 'User created and granted privileges!' AS Status;
SELECT 'Now update your .env file with these credentials' AS Status;