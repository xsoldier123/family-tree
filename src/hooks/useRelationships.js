import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase, supabaseConfigError } from '../lib/supabase';
import { getErrorMessage } from '../lib/formatters';

const SYMMETRIC_TYPES = new Set(['spouse', 'sibling', 'friend']);

export async function fetchAllRelationships() {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError);
  }

  const { data, error } = await supabase
    .from('relationships')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return data || [];
}

export async function fetchRelationshipsForPerson(personId) {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError);
  }

  const { data, error } = await supabase
    .from('relationships')
    .select('*')
    .or(`person_id.eq.${personId},related_id.eq.${personId}`)
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return data || [];
}

/**
 * Checks whether adding (childId -> parentId) would create a parent-child cycle.
 */
function wouldCreateParentCycle(existingParentEdges, childId, parentId) {
  const parentsByChild = new Map();
  for (const edge of existingParentEdges) {
    if (!parentsByChild.has(edge.person_id)) {
      parentsByChild.set(edge.person_id, []);
    }
    parentsByChild.get(edge.person_id).push(edge.related_id);
  }

  const stack = [parentId];
  const visited = new Set();
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === childId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    const parents = parentsByChild.get(current) || [];
    for (const nextParent of parents) {
      stack.push(nextParent);
    }
  }
  return false;
}

/**
 * Create a relationship edge.
 * - For "parent": person_id = child, related_id = parent.
 * - For "spouse", "sibling", and "friend": treated symmetrically (checks both directions).
 */
export async function createRelationshipRecord({ personId, relatedId, relationType }) {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError);
  }

  if (!personId || !relatedId) {
    throw new Error('Please select both people.');
  }

  if (personId === relatedId) {
    throw new Error('A person cannot be linked to themselves.');
  }

  const validTypes = ['parent', 'spouse', 'sibling', 'friend'];
  if (!validTypes.includes(relationType)) {
    throw new Error('Please select a valid relationship type.');
  }

  // Prevent duplicates (both directions for symmetric types)
  const { data: existing, error: lookupError } = await supabase
    .from('relationships')
    .select('id, person_id, related_id, relation_type')
    .eq('relation_type', relationType);

  if (lookupError) {
    throw lookupError;
  }

  const existingList = existing || [];

  const duplicate = existingList.find((row) => {
    const exactMatch = row.person_id === personId && row.related_id === relatedId;
    const reverseMatch = row.person_id === relatedId && row.related_id === personId;
    return SYMMETRIC_TYPES.has(relationType) ? exactMatch || reverseMatch : exactMatch;
  });

  if (duplicate) {
    throw new Error('This relationship already exists.');
  }

  if (relationType === 'parent' && wouldCreateParentCycle(existingList, personId, relatedId)) {
    throw new Error('Cannot add this parent relationship because it would create a circular family tree.');
  }

  const { data, error } = await supabase
    .from('relationships')
    .insert([
      {
        person_id: personId,
        related_id: relatedId,
        relation_type: relationType,
      },
    ])
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function deleteRelationshipRecord(id) {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError);
  }

  const { error } = await supabase.from('relationships').delete().eq('id', id);
  if (error) {
    throw error;
  }
}

export function useRelationships() {
  const [relationships, setRelationships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadRelationships = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllRelationships();
      setRelationships(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load relationships.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRelationships();
  }, [loadRelationships]);

  return {
    relationships,
    loading,
    error,
    refetch: loadRelationships,
  };
}
