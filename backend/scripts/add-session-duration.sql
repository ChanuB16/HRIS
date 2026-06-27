-- Add duration_hours column to training_sessions table for session duration tracking
-- This migration enables validation of session durations against program limits

ALTER TABLE training_sessions 
ADD COLUMN duration_hours DECIMAL(5, 2) DEFAULT NULL AFTER end_time;

-- Update existing sessions to calculate duration from start_time and end_time if they exist
UPDATE training_sessions 
SET duration_hours = CASE 
  WHEN start_time IS NOT NULL AND end_time IS NOT NULL 
  THEN HOUR(TIMEDIFF(end_time, start_time)) + MINUTE(TIMEDIFF(end_time, start_time)) / 60
  ELSE NULL 
END
WHERE duration_hours IS NULL AND start_time IS NOT NULL AND end_time IS NOT NULL;
