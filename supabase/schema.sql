-- ============================================================
-- FamilyBook — Supabase Database Schema, RLS & Storage Policies
-- Run this entire script in the Supabase SQL Editor.
-- ============================================================

-- 1. Tables
CREATE TABLE IF NOT EXISTS persons (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT CHECK (category IN ('family','friend','other')) DEFAULT 'family',
  gender TEXT CHECK (gender IS NULL OR gender IN ('male','female','other')),
  birth_date DATE,
  death_date DATE,
  photo_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS relationships (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  person_id UUID REFERENCES persons(id) ON DELETE CASCADE,
  related_id UUID REFERENCES persons(id) ON DELETE CASCADE,
  relation_type TEXT CHECK (relation_type IN ('parent','spouse','sibling','friend')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS family_trees (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  root_person_id UUID REFERENCES persons(id) ON DELETE CASCADE,
  is_default BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Helpful indexes for filtering and relationship lookups
CREATE INDEX IF NOT EXISTS idx_persons_category ON persons(category);
CREATE INDEX IF NOT EXISTS idx_persons_created_at ON persons(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_relationships_person_id ON relationships(person_id);
CREATE INDEX IF NOT EXISTS idx_relationships_related_id ON relationships(related_id);
CREATE INDEX IF NOT EXISTS idx_relationships_type ON relationships(relation_type);
CREATE INDEX IF NOT EXISTS idx_family_trees_root ON family_trees(root_person_id);
CREATE INDEX IF NOT EXISTS idx_family_trees_default ON family_trees(is_default);

-- Prevent duplicate identical relationship edges
CREATE UNIQUE INDEX IF NOT EXISTS idx_relationships_unique_edge
  ON relationships(person_id, related_id, relation_type);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_trees ENABLE ROW LEVEL SECURITY;

-- Drop existing policies first so this script is safe to re-run
DROP POLICY IF EXISTS "Allow anon SELECT on persons" ON persons;
DROP POLICY IF EXISTS "Allow anon INSERT on persons" ON persons;
DROP POLICY IF EXISTS "Allow anon UPDATE on persons" ON persons;
DROP POLICY IF EXISTS "Allow anon DELETE on persons" ON persons;

DROP POLICY IF EXISTS "Allow anon SELECT on relationships" ON relationships;
DROP POLICY IF EXISTS "Allow anon INSERT on relationships" ON relationships;
DROP POLICY IF EXISTS "Allow anon UPDATE on relationships" ON relationships;
DROP POLICY IF EXISTS "Allow anon DELETE on relationships" ON relationships;

DROP POLICY IF EXISTS "Allow anon SELECT on family_trees" ON family_trees;
DROP POLICY IF EXISTS "Allow anon INSERT on family_trees" ON family_trees;
DROP POLICY IF EXISTS "Allow anon UPDATE on family_trees" ON family_trees;
DROP POLICY IF EXISTS "Allow anon DELETE on family_trees" ON family_trees;

-- 3. Permissive RLS policies for anon role (personal/family app, no auth required)
CREATE POLICY "Allow anon SELECT on persons"
  ON persons FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anon INSERT on persons"
  ON persons FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anon UPDATE on persons"
  ON persons FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow anon DELETE on persons"
  ON persons FOR DELETE
  TO anon
  USING (true);

CREATE POLICY "Allow anon SELECT on relationships"
  ON relationships FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anon INSERT on relationships"
  ON relationships FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anon UPDATE on relationships"
  ON relationships FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow anon DELETE on relationships"
  ON relationships FOR DELETE
  TO anon
  USING (true);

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

-- 4. Public Storage Bucket "photos" for profile pictures
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Drop existing storage policies first so this script is safe to re-run
DROP POLICY IF EXISTS "Allow anon SELECT photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow anon INSERT photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow anon UPDATE photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow anon DELETE photos" ON storage.objects;

-- Permissive Storage policies for anon role on the "photos" bucket
CREATE POLICY "Allow anon SELECT photos"
  ON storage.objects FOR SELECT
  TO anon
  USING (bucket_id = 'photos');

CREATE POLICY "Allow anon INSERT photos"
  ON storage.objects FOR INSERT
  TO anon
  WITH CHECK (bucket_id = 'photos');

CREATE POLICY "Allow anon UPDATE photos"
  ON storage.objects FOR UPDATE
  TO anon
  USING (bucket_id = 'photos')
  WITH CHECK (bucket_id = 'photos');

CREATE POLICY "Allow anon DELETE photos"
  ON storage.objects FOR DELETE
  TO anon
  USING (bucket_id = 'photos');
