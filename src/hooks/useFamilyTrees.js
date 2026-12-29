import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const LOCAL_STORAGE_KEY = 'familybook_trees_v1';

function isMissingTableError(error) {
  if (!error) return false;
  const code = error.code || '';
  const msg = (error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

function readLocalTrees() {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalTrees(trees) {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(trees));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

function makeLocalId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Manages multiple named family trees and the single default tree.
 * Automatically persists to Supabase `family_trees` when migration_v2.sql has been run,
 * and falls back gracefully to localStorage otherwise.
 */
export function useFamilyTrees() {
  const [trees, setTrees] = useState([]);
  const [storageMode, setStorageMode] = useState('supabase'); // 'supabase' | 'local'
  const [loading, setLoading] = useState(true);

  const loadTrees = useCallback(async () => {
    setLoading(true);
    if (!isSupabaseConfigured) {
      setStorageMode('local');
      setTrees(readLocalTrees());
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('family_trees')
        .select('*')
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: true });

      if (error) {
        if (isMissingTableError(error)) {
          setStorageMode('local');
          setTrees(readLocalTrees());
          return;
        }
        throw error;
      }

      setStorageMode('supabase');
      setTrees(data || []);
    } catch {
      setStorageMode('local');
      setTrees(readLocalTrees());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrees();
  }, [loadTrees]);

  const createTree = useCallback(
    async ({ name, rootPersonId, isDefault = false }) => {
      const cleanName = (name || 'Family Tree').trim();

      if (storageMode === 'supabase' && isSupabaseConfigured) {
        if (isDefault) {
          await supabase.from('family_trees').update({ is_default: false }).eq('is_default', true);
        }
        const { data, error } = await supabase
          .from('family_trees')
          .insert([
            {
              name: cleanName,
              root_person_id: rootPersonId,
              is_default: isDefault,
            },
          ])
          .select()
          .single();

        if (error) {
          if (isMissingTableError(error)) {
            setStorageMode('local');
          } else {
            throw error;
          }
        } else {
          await loadTrees();
          return data;
        }
      }

      // localStorage fallback
      const current = readLocalTrees().map((t) => (isDefault ? { ...t, is_default: false } : t));
      const newTree = {
        id: makeLocalId(),
        name: cleanName,
        root_person_id: rootPersonId,
        is_default: isDefault,
        created_at: new Date().toISOString(),
      };
      const next = [...current, newTree];
      writeLocalTrees(next);
      setTrees(next);
      return newTree;
    },
    [storageMode, loadTrees]
  );

  const setDefaultTree = useCallback(
    async (treeId) => {
      if (storageMode === 'supabase' && isSupabaseConfigured) {
        await supabase.from('family_trees').update({ is_default: false }).eq('is_default', true);
        const { error } = await supabase
          .from('family_trees')
          .update({ is_default: true })
          .eq('id', treeId);
        if (error) throw error;
        await loadTrees();
        return;
      }

      const next = readLocalTrees().map((t) => ({ ...t, is_default: t.id === treeId }));
      writeLocalTrees(next);
      setTrees(next);
    },
    [storageMode, loadTrees]
  );

  const setDefaultForPerson = useCallback(
    async (person) => {
      if (!person) return null;
      const existing = trees.find((t) => t.root_person_id === person.id);
      if (existing) {
        await setDefaultTree(existing.id);
        return existing;
      }
      return createTree({
        name: `${person.name}'s Family`,
        rootPersonId: person.id,
        isDefault: true,
      });
    },
    [trees, setDefaultTree, createTree]
  );

  const renameTree = useCallback(
    async (treeId, newName) => {
      const cleanName = (newName || '').trim();
      if (!cleanName) return;

      if (storageMode === 'supabase' && isSupabaseConfigured) {
        const { error } = await supabase
          .from('family_trees')
          .update({ name: cleanName })
          .eq('id', treeId);
        if (error) throw error;
        await loadTrees();
        return;
      }

      const next = readLocalTrees().map((t) =>
        t.id === treeId ? { ...t, name: cleanName } : t
      );
      writeLocalTrees(next);
      setTrees(next);
    },
    [storageMode, loadTrees]
  );

  const deleteTree = useCallback(
    async (treeId) => {
      if (storageMode === 'supabase' && isSupabaseConfigured) {
        const { error } = await supabase.from('family_trees').delete().eq('id', treeId);
        if (error) throw error;
        await loadTrees();
        return;
      }

      const next = readLocalTrees().filter((t) => t.id !== treeId);
      writeLocalTrees(next);
      setTrees(next);
    },
    [storageMode, loadTrees]
  );

  const defaultTree = trees.find((t) => t.is_default) || trees[0] || null;

  return {
    trees,
    defaultTree,
    storageMode,
    loading,
    refetch: loadTrees,
    createTree,
    renameTree,
    setDefaultTree,
    setDefaultForPerson,
    deleteTree,
  };
}
