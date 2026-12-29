-- ============================================================
-- FamilyBook v2 Migration
-- Run this script once in Supabase SQL Editor on existing DBs.
-- Safe to re-run (idempotent).
-- ============================================================

-- 1. Add gender and death_date columns to persons
ALTER TABLE persons
  ADD COLUMN IF NOT EXISTS gender TEXT;

ALTER TABLE persons
  DROP CONSTRAINT IF EXISTS persons_gender_check;

ALTER TABLE persons
  ADD CONSTRAINT persons_gender_check
  CHECK (gender IS NULL OR gender IN ('male', 'female', 'other'));

ALTER TABLE persons
  ADD COLUMN IF NOT EXISTS death_date DATE;

-- 2. Create family_trees table for Multiple Family Trees + Default Tree
CREATE TABLE IF NOT EXISTS family_trees (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  root_person_id UUID REFERENCES persons(id) ON DELETE CASCADE,
  is_default BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_family_trees_root ON family_trees(root_person_id);
CREATE INDEX IF NOT EXISTS idx_family_trees_default ON family_trees(is_default);

-- Enable RLS with permissive anon policies (matching persons/relationships)
ALTER TABLE family_trees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anon SELECT on family_trees" ON family_trees;
DROP POLICY IF EXISTS "Allow anon INSERT on family_trees" ON family_trees;
DROP POLICY IF EXISTS "Allow anon UPDATE on family_trees" ON family_trees;
DROP POLICY IF EXISTS "Allow anon DELETE on family_trees" ON family_trees;

CREATE POLICY "Allow anon SELECT on family_trees"
  ON family_trees FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anon INSERT on family_trees"
  ON family_trees FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anon UPDATE on family_trees"
  ON family_trees FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow anon DELETE on family_trees"
  ON family_trees FOR DELETE
  TO anon
  USING (true);
