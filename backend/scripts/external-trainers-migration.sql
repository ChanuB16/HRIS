-- Migration: Add external trainers support
-- Run this against your ISPM_db database

USE ISPM_db;

-- Create external_trainers table
CREATE TABLE IF NOT EXISTS external_trainers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(100),
  phone VARCHAR(20),
  designation VARCHAR(100),
  organization VARCHAR(200),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_name (name),
  INDEX idx_email (email)
);

-- Add trainer_type and external_trainer_id columns to training_programs
ALTER TABLE training_programs
  ADD COLUMN trainer_type ENUM('Internal', 'External') DEFAULT 'Internal' AFTER trainer_id,
  ADD COLUMN external_trainer_id INT DEFAULT NULL AFTER trainer_type,
  ADD CONSTRAINT fk_external_trainer FOREIGN KEY (external_trainer_id) REFERENCES external_trainers(id) ON DELETE SET NULL;

-- Add index for external_trainer_id
ALTER TABLE training_programs ADD INDEX idx_external_trainer_id (external_trainer_id);
