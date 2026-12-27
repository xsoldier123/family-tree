import React, { Component, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  GitFork,
  Info,
  Link2,
  Loader2,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import { isSupabaseConfigured, supabase, supabaseConfigError } from '../lib/supabase';
import { getErrorMessage } from '../lib/formatters';

const REACT_MAJOR = Number.parseInt((React.version || '18').split('.')[0], 10);
// pedigree-tree@1.0.1 bundles React 19's jsx-runtime (react.transitional.element),
// which throws under React 18. Keep it guarded and lazy-loaded for React 19+ runtimes.
const SUPPORTS_PEDIGREE_TREE = REACT_MAJOR >= 19;
const PedigreeTree = SUPPORTS_PEDIGREE_TREE ? React.lazy(() => import('pedigree-tree')) : null;

class TreeErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function getBirthYear(birthDate) {
  if (!birthDate) return null;
  const match = /^(\d{4})/.exec(birthDate);
  return match ? match[1] : null;
}

/**
 * Recursive fallback family tree renderer built with nested divs and CSS connectors.
 * Supports multiple roots, cycle safety, avatars, birth years, spouses, and profile links.
 */
function FallbackTreeNode({ node, childrenMap, extraInfoMap, lineage }) {
  const children = childrenMap.get(node.id) || [];
  const nextLineage = new Set(lineage);
  nextLineage.add(node.id);
  const safeChildren = children.filter((child) => !nextLineage.has(child.id));

  const info = extraInfoMap.get(node.id) || {};
  const birthYear = getBirthYear(node.birth_date);

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex flex-col items-center">
        <Link
          to={`/persons/${node.id}`}
          className="group flex w-44 flex-col items-center rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-center shadow-sm transition-all hover:border-indigo-400 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <Avatar name={node.name} photoUrl={node.photo_url} size="md" />
          <span className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
            {node.name}
          </span>
          {birthYear && <span className="mt-0.5 text-xs text-slate-500">b. {birthYear}</span>}
          {info.spouses?.length > 0 && (
            <span className="mt-1.5 inline-flex max-w-full truncate rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
              Spouse: {info.spouses.join(', ')}
            </span>
          )}
          {info.otherParents?.length > 0 && (
            <span className="mt-1 inline-flex max-w-full truncate rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
              + {info.otherParents.join(', ')}
            </span>
          )}
        </Link>
      </div>

      {safeChildren.length > 0 && (
        <>
          <div className="h-6 w-px bg-slate-300" aria-hidden="true" />
          <div className="flex items-start">
            {safeChildren.map((child, index) => {
              const isOnly = safeChildren.length === 1;
              const isFirst = index === 0;
              const isLast = index === safeChildren.length - 1;
              return (
                <div key={child.id} className="relative flex flex-col items-center px-3 sm:px-4">
                  {!isOnly && (
                    <div
                      aria-hidden="true"
                      className={`absolute top-0 h-px bg-slate-300 ${
                        isFirst
                          ? 'left-1/2 right-0'
                          : isLast
                            ? 'left-0 right-1/2'
                            : 'left-0 right-0'
                      }`}
                    />
                  )}
                  <div className="h-6 w-px bg-slate-300" aria-hidden="true" />
                  <FallbackTreeNode
                    node={child}
                    childrenMap={childrenMap}
                    extraInfoMap={extraInfoMap}
                    lineage={nextLineage}
                  />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function FallbackFamilyTree({ roots, childrenMap, extraInfoMap }) {
  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex min-w-max items-start justify-center gap-10 px-4 py-6">
        {roots.map((root) => (
          <FallbackTreeNode
            key={root.id}
            node={root}
            childrenMap={childrenMap}
            extraInfoMap={extraInfoMap}
            lineage={new Set()}
          />
        ))}
      </div>
    </div>
  );
}

export default function FamilyTree() {
  const [familyPersons, setFamilyPersons] = useState([]);
  const [parentEdges, setParentEdges] = useState([]);
  const [spouseEdges, setSpouseEdges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadTreeData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!isSupabaseConfigured) {
        throw new Error(supabaseConfigError);
      }

      const [personsRes, parentRes, spouseRes] = await Promise.all([
        supabase
          .from('persons')
          .select('*')
          .eq('category', 'family')
          .order('created_at', { ascending: true }),
        supabase.from('relationships').select('*').eq('relation_type', 'parent'),
        supabase.from('relationships').select('*').eq('relation_type', 'spouse'),
      ]);

      if (personsRes.error) throw personsRes.error;
      if (parentRes.error) throw parentRes.error;
      if (spouseRes.error) throw spouseRes.error;

      setFamilyPersons(personsRes.data || []);
      setParentEdges(parentRes.data || []);
      setSpouseEdges(spouseRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load family tree data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTreeData();
  }, [loadTreeData]);

  const { treeData, roots, childrenMap, extraInfoMap, parentLinkCount } = useMemo(() => {
    const familyById = new Map();
    for (const person of familyPersons) {
      familyById.set(person.id, person);
    }

    // Collect valid parent IDs per child within the 'family' category
    const parentsByChild = new Map();
    let validEdgeCount = 0;

    for (const edge of parentEdges) {
      if (familyById.has(edge.person_id) && familyById.has(edge.related_id)) {
        validEdgeCount += 1;
        if (!parentsByChild.has(edge.person_id)) {
          parentsByChild.set(edge.person_id, []);
        }
        const list = parentsByChild.get(edge.person_id);
        if (!list.includes(edge.related_id)) {
          list.push(edge.related_id);
        }
      }
    }

    // Collect spouse names for subtle contextual badges on fallback tree cards
    const extraMap = new Map();
    for (const person of familyPersons) {
      extraMap.set(person.id, { spouses: [], otherParents: [] });
    }

    for (const edge of spouseEdges) {
      const first = familyById.get(edge.person_id);
      const second = familyById.get(edge.related_id);
      if (first && second) {
        const firstInfo = extraMap.get(first.id);
        const secondInfo = extraMap.get(second.id);
        if (!firstInfo.spouses.includes(second.name)) firstInfo.spouses.push(second.name);
        if (!secondInfo.spouses.includes(first.name)) secondInfo.spouses.push(first.name);
      }
    }

    // Convert to pedigree-tree format: [{ id, name, parentId, isRoot }]
    const pedigreeRecords = familyPersons.map((person) => {
      const parentIds = parentsByChild.get(person.id) || [];
      const primaryParentId = parentIds[0];

      if (parentIds.length > 1) {
        const info = extraMap.get(person.id);
        for (const extraId of parentIds.slice(1)) {
          const extraParent = familyById.get(extraId);
          if (extraParent) info.otherParents.push(extraParent.name);
        }
      }

      if (!primaryParentId) {
        return {
          id: person.id,
          name: person.name,
          isRoot: true,
        };
      }

      return {
        id: person.id,
        name: person.name,
        parentId: primaryParentId,
        isRoot: false,
      };
    });

    const kidsMap = new Map();
    const rootNodes = [];
    const recordById = new Map(pedigreeRecords.map((rec) => [rec.id, rec]));

    for (const person of familyPersons) {
      const rec = recordById.get(person.id);
      if (rec?.parentId && familyById.has(rec.parentId)) {
        if (!kidsMap.has(rec.parentId)) {
          kidsMap.set(rec.parentId, []);
        }
        kidsMap.get(rec.parentId).push(person);
      } else {
        rootNodes.push(person);
      }
    }

    // Fallback in case unexpected cyclic data leaves no roots
    if (rootNodes.length === 0 && familyPersons.length > 0) {
      rootNodes.push(familyPersons[0]);
    }

    // Sort siblings by birth date (oldest first) then name
    const sortPeople = (a, b) => {
      if (a.birth_date && b.birth_date) return a.birth_date.localeCompare(b.birth_date);
      if (a.birth_date) return -1;
      if (b.birth_date) return 1;
      return a.name.localeCompare(b.name);
    };

    rootNodes.sort(sortPeople);
    for (const list of kidsMap.values()) {
      list.sort(sortPeople);
    }

    return {
      treeData: pedigreeRecords,
      roots: rootNodes,
      childrenMap: kidsMap,
      extraInfoMap: extraMap,
      parentLinkCount: validEdgeCount,
    };
  }, [familyPersons, parentEdges, spouseEdges]);

  const fallbackTreeElement = (
    <FallbackFamilyTree
      roots={roots}
      childrenMap={childrenMap}
      extraInfoMap={extraInfoMap}
    />
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Family Tree
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Hierarchical parent-child visualization of your family members.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={loadTreeData} className="btn-secondary">
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </button>
          <Link to="/relationships" className="btn-secondary">
            <Link2 className="h-4 w-4" />
            <span>Manage Links</span>
          </Link>
          <Link to="/persons/new" className="btn-primary">
            <UserPlus className="h-4 w-4" />
            <span>Add Person</span>
          </Link>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900">
        <Info className="h-4 w-4 shrink-0 text-indigo-600 mt-0.5" />
        <p>
          Only persons with the <strong>family</strong> category appear in this family tree. To
          connect generations, add a <strong>parent</strong> relationship on the{' '}
          <Link to="/relationships" className="font-semibold underline hover:text-indigo-700">
            Relationships
          </Link>{' '}
          page.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={loadTreeData} className="btn-secondary shrink-0">
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <GitFork className="h-4 w-4 text-indigo-600" />
            <span>
              <strong>{familyPersons.length}</strong>{' '}
              {familyPersons.length === 1 ? 'member' : 'members'} &middot;{' '}
              <strong>{parentLinkCount}</strong> parent{' '}
              {parentLinkCount === 1 ? 'link' : 'links'}
            </span>
          </div>
          {!SUPPORTS_PEDIGREE_TREE && familyPersons.length > 0 && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              Interactive nested-div tree (React {REACT_MAJOR} fallback for pedigree-tree)
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            <span>Loading family tree...</span>
          </div>
        ) : familyPersons.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <GitFork className="h-7 w-7" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Add family members first
            </h2>
            <p className="mt-1 max-w-md mx-auto text-sm text-slate-500">
              Once you add people with the &ldquo;family&rdquo; category and connect them with
              &ldquo;parent&rdquo; relationships, your family tree will appear here.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <Link to="/persons/new" className="btn-primary">
                <UserPlus className="h-4 w-4" />
                <span>Add Family Member</span>
              </Link>
              <Link to="/relationships" className="btn-secondary">
                <Link2 className="h-4 w-4" />
                <span>Link Relationships</span>
              </Link>
            </div>
          </div>
        ) : SUPPORTS_PEDIGREE_TREE && PedigreeTree ? (
          <TreeErrorBoundary fallback={fallbackTreeElement}>
            <Suspense
              fallback={
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                  <span>Rendering tree...</span>
                </div>
              }
            >
              <div className="p-4">
                <PedigreeTree record={treeData} siblingGap={30} familyGap={50} />
              </div>
            </Suspense>
          </TreeErrorBoundary>
        ) : (
          fallbackTreeElement
        )}
      </section>
    </div>
  );
}
