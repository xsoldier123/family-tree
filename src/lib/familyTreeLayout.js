// Ego-centric 5-generation family tree layout engine.
// Scope around focus person:
//   Row -2: Grandparents
//   Row -1: Parents
//   Row  0: Siblings | Focus + Spouses (multiple wives/spouses supported)
//   Row +1: Children
//   Row +2: Grandchildren

export const CARD_W = 160;
export const CARD_H = 124;

const H_GAP = 26;
const SPOUSE_GAP = 22;
const SIBLING_GROUP_GAP = 64;
const ROW_GAP = 76;
const ROW_STEP = CARD_H + ROW_GAP;
const CANVAS_PAD = 120;

function comparePeople(a, b) {
  if (a.birth_date && b.birth_date) {
    const cmp = a.birth_date.localeCompare(b.birth_date);
    if (cmp !== 0) return cmp;
  } else if (a.birth_date) {
    return -1;
  } else if (b.birth_date) {
    return 1;
  }
  return (a.name || '').localeCompare(b.name || '');
}

function makeUniqueList(ids, personsById, excludeSet = new Set()) {
  const seen = new Set();
  const result = [];
  for (const id of ids) {
    if (!id || seen.has(id) || excludeSet.has(id)) continue;
    const person = personsById.get(id);
    if (!person) continue;
    seen.add(id);
    result.push(person);
  }
  return result;
}

/**
 * Builds an orthogonal SVG path dataset and collision-free card positions
 * centered on `focusId` spanning grandparents (-2) to grandchildren (+2).
 */
export function buildEgoTreeLayout(focusId, persons, relationships) {
  const personsById = new Map();
  for (const person of persons) {
    personsById.set(person.id, person);
  }

  const focus = personsById.get(focusId);
  if (!focus) {
    return { width: 640, height: 320, nodes: [], edges: [], focusNode: null };
  }

  // Adjacency maps built from kinship edges (parent, spouse, sibling).
  // Friend edges are intentionally excluded from the family tree.
  const parentsMap = new Map();
  const childrenMap = new Map();
  const spousesMap = new Map();
  const siblingsMap = new Map();

  const pushUnique = (map, key, val) => {
    if (!key || !val || key === val) return;
    if (!personsById.has(key) || !personsById.has(val)) return;
    if (!map.has(key)) map.set(key, []);
    const arr = map.get(key);
    if (!arr.includes(val)) arr.push(val);
  };

  for (const rel of relationships) {
    const { person_id: a, related_id: b, relation_type: type } = rel;
    if (type === 'parent') {
      // Schema rule: person_id = child, related_id = parent
      pushUnique(parentsMap, a, b);
      pushUnique(childrenMap, b, a);
    } else if (type === 'spouse') {
      pushUnique(spousesMap, a, b);
      pushUnique(spousesMap, b, a);
    } else if (type === 'sibling') {
      pushUnique(siblingsMap, a, b);
      pushUnique(siblingsMap, b, a);
    }
  }

  // 1. Collect the 5 ego-centric generations
  const parents = makeUniqueList(parentsMap.get(focus.id) || [], personsById, new Set([focus.id]))
    .sort(comparePeople);

  const parentIdSet = new Set(parents.map((p) => p.id));

  const spouses = makeUniqueList(
    spousesMap.get(focus.id) || [],
    personsById,
    new Set([focus.id, ...parentIdSet])
  ).sort(comparePeople);

  const spouseIdSet = new Set(spouses.map((s) => s.id));

  const children = makeUniqueList(
    childrenMap.get(focus.id) || [],
    personsById,
    new Set([focus.id, ...parentIdSet, ...spouseIdSet])
  ).sort(comparePeople);

  const childIdSet = new Set(children.map((c) => c.id));

  // Siblings = explicit sibling links + inferred siblings who share a parent with focus
  const rawSiblingIds = [...(siblingsMap.get(focus.id) || [])];
  for (const parent of parents) {
    for (const maybeSiblingId of childrenMap.get(parent.id) || []) {
      rawSiblingIds.push(maybeSiblingId);
    }
  }

  const siblings = makeUniqueList(
    rawSiblingIds,
    personsById,
    new Set([focus.id, ...parentIdSet, ...spouseIdSet, ...childIdSet])
  ).sort(comparePeople);

  const coreUsedIds = new Set([
    focus.id,
    ...parentIdSet,
    ...spouseIdSet,
    ...childIdSet,
    ...siblings.map((s) => s.id),
  ]);

  // Grandparents grouped under their respective parent (deduplicated visually)
  const assignedGrandparents = new Set();
  const parentGroups = parents.map((parent) => {
    const gpIds = (parentsMap.get(parent.id) || []).filter(
      (id) => personsById.has(id) && !coreUsedIds.has(id)
    );
    const allGrandparents = makeUniqueList(gpIds, personsById);
    const ownedGrandparents = allGrandparents
      .filter((gp) => !assignedGrandparents.has(gp.id))
      .sort(comparePeople);
    for (const gp of ownedGrandparents) assignedGrandparents.add(gp.id);

    const width =
      ownedGrandparents.length === 0
        ? CARD_W
        : Math.max(
            CARD_W,
            ownedGrandparents.length * CARD_W + (ownedGrandparents.length - 1) * H_GAP
          );

    return {
      parent,
      allGrandparentIds: allGrandparents.map((gp) => gp.id),
      ownedGrandparents,
      width,
    };
  });

  // Grandchildren grouped under their respective child (deduplicated visually)
  const assignedGrandchildren = new Set();
  const usedWithUpper = new Set([...coreUsedIds, ...assignedGrandparents]);
  const childGroups = children.map((child) => {
    const gcIds = (childrenMap.get(child.id) || []).filter(
      (id) => personsById.has(id) && !usedWithUpper.has(id)
    );
    const allGrandchildren = makeUniqueList(gcIds, personsById);
    const ownedGrandchildren = allGrandchildren
      .filter((gc) => !assignedGrandchildren.has(gc.id))
      .sort(comparePeople);
    for (const gc of ownedGrandchildren) assignedGrandchildren.add(gc.id);

    const width =
      ownedGrandchildren.length === 0
        ? CARD_W
        : Math.max(
            CARD_W,
            ownedGrandchildren.length * CARD_W + (ownedGrandchildren.length - 1) * H_GAP
          );

    return {
      child,
      allGrandchildIds: allGrandchildren.map((gc) => gc.id),
      ownedGrandchildren,
      width,
    };
  });

  // 2. Place nodes using center-aligned row coordinates (y = generation * ROW_STEP)
  const nodeMap = new Map();
  const addNode = (person, x, y, gen) => {
    const node = {
      id: person.id,
      person,
      x, // top-left X
      y, // top-left Y
      cx: x + CARD_W / 2,
      cy: y + CARD_H / 2,
      gen,
      isFocus: person.id === focus.id,
    };
    nodeMap.set(person.id, node);
    return node;
  };

  // Row 0: Focus centered at cx = 0
  const focusNode = addNode(focus, -CARD_W / 2, 0, 0);

  // Spouses placed to the right of Focus (supports multiple wives/spouses)
  const spouseNodes = [];
  let spouseCursorX = focusNode.x + CARD_W + SPOUSE_GAP;
  for (const spouse of spouses) {
    spouseNodes.push(addNode(spouse, spouseCursorX, 0, 0));
    spouseCursorX += CARD_W + SPOUSE_GAP;
  }

  // Siblings placed to the left of Focus
  const siblingNodes = [];
  let siblingCursorX = focusNode.x - SIBLING_GROUP_GAP - CARD_W;
  for (let i = siblings.length - 1; i >= 0; i -= 1) {
    siblingNodes.unshift(addNode(siblings[i], siblingCursorX, 0, 0));
    siblingCursorX -= CARD_W + H_GAP;
  }

  // Rows -1 & -2: Parents & Grandparents centered above Focus
  const parentNodes = [];
  if (parentGroups.length > 0) {
    const totalParentsWidth =
      parentGroups.reduce((sum, g) => sum + g.width, 0) +
      Math.max(0, parentGroups.length - 1) * (H_GAP + 14);
    let cursorX = -totalParentsWidth / 2;

    for (const group of parentGroups) {
      const groupCenterX = cursorX + group.width / 2;
      parentNodes.push(addNode(group.parent, groupCenterX - CARD_W / 2, -ROW_STEP, -1));

      if (group.ownedGrandparents.length > 0) {
        const gpTotalWidth =
          group.ownedGrandparents.length * CARD_W +
          (group.ownedGrandparents.length - 1) * H_GAP;
        let gpX = groupCenterX - gpTotalWidth / 2;
        for (const gp of group.ownedGrandparents) {
          addNode(gp, gpX, -ROW_STEP * 2, -2);
          gpX += CARD_W + H_GAP;
        }
      }

      cursorX += group.width + H_GAP + 14;
    }
  }

  // Rows +1 & +2: Children & Grandchildren centered below Focus
  const childNodes = [];
  if (childGroups.length > 0) {
    const totalChildrenWidth =
      childGroups.reduce((sum, g) => sum + g.width, 0) +
      Math.max(0, childGroups.length - 1) * (H_GAP + 14);
    let cursorX = -totalChildrenWidth / 2;

    for (const group of childGroups) {
      const groupCenterX = cursorX + group.width / 2;
      childNodes.push(addNode(group.child, groupCenterX - CARD_W / 2, ROW_STEP, 1));

      if (group.ownedGrandchildren.length > 0) {
        const gcTotalWidth =
          group.ownedGrandchildren.length * CARD_W +
          (group.ownedGrandchildren.length - 1) * H_GAP;
        let gcX = groupCenterX - gcTotalWidth / 2;
        for (const gc of group.ownedGrandchildren) {
          addNode(gc, gcX, ROW_STEP * 2, 2);
          gcX += CARD_W + H_GAP;
        }
      }

      cursorX += group.width + H_GAP + 14;
    }
  }

  // 3. Build crisp orthogonal SVG connector edges (no text labels anywhere)
  const edges = [];
  let edgeIdx = 0;
  const pushEdge = (d, tone = 'default') => {
    edgeIdx += 1;
    edges.push({ id: `edge-${edgeIdx}`, d, tone });
  };

  // Grandparents -> Parent connectors
  for (const group of parentGroups) {
    const parentNode = nodeMap.get(group.parent.id);
    const gpNodes = group.allGrandparentIds.map((id) => nodeMap.get(id)).filter(Boolean);
    if (!parentNode || gpNodes.length === 0) continue;

    const busY = parentNode.y - ROW_GAP / 2;
    const minX = Math.min(parentNode.cx, ...gpNodes.map((n) => n.cx));
    const maxX = Math.max(parentNode.cx, ...gpNodes.map((n) => n.cx));

    for (const gpNode of gpNodes) {
      pushEdge(`M ${gpNode.cx} ${gpNode.y + CARD_H} V ${busY}`);
    }
    if (maxX > minX) {
      pushEdge(`M ${minX} ${busY} H ${maxX}`);
    }
    pushEdge(`M ${parentNode.cx} ${busY} V ${parentNode.y}`);
  }

  // Parents + Siblings + Focus connector bus
  const siblingBusY = focusNode.y - ROW_GAP / 2;
  const childrenOfParents = [...siblingNodes, focusNode];

  if (parentNodes.length > 0) {
    const parentJoinY = parentNodes[0].y + CARD_H + 18;
    const parentMinX = Math.min(...parentNodes.map((n) => n.cx));
    const parentMaxX = Math.max(...parentNodes.map((n) => n.cx));
    const parentMidX = (parentMinX + parentMaxX) / 2;

    for (const pNode of parentNodes) {
      pushEdge(`M ${pNode.cx} ${pNode.y + CARD_H} V ${parentJoinY}`);
    }
    if (parentMaxX > parentMinX) {
      pushEdge(`M ${parentMinX} ${parentJoinY} H ${parentMaxX}`, 'union');
    }
    pushEdge(`M ${parentMidX} ${parentJoinY} V ${siblingBusY}`);

    const childXs = childrenOfParents.map((n) => n.cx);
    const busMinX = Math.min(parentMidX, ...childXs);
    const busMaxX = Math.max(parentMidX, ...childXs);
    if (busMaxX > busMinX) {
      pushEdge(`M ${busMinX} ${siblingBusY} H ${busMaxX}`);
    }
    for (const targetNode of childrenOfParents) {
      pushEdge(`M ${targetNode.cx} ${siblingBusY} V ${targetNode.y}`);
    }
  } else if (siblingNodes.length > 0) {
    // Sibling connector even when parents are not recorded
    const sibMinX = Math.min(...childrenOfParents.map((n) => n.cx));
    const sibMaxX = Math.max(...childrenOfParents.map((n) => n.cx));
    pushEdge(`M ${sibMinX} ${siblingBusY} H ${sibMaxX}`);
    for (const targetNode of childrenOfParents) {
      pushEdge(`M ${targetNode.cx} ${siblingBusY} V ${targetNode.y}`);
    }
  }

  // Focus <-> Spouses / Wives connectors
  if (spouseNodes.length === 1) {
    const spouseNode = spouseNodes[0];
    const spouseY = focusNode.cy;
    pushEdge(
      `M ${focusNode.x + CARD_W} ${spouseY} H ${spouseNode.x}`,
      'spouse'
    );
  } else if (spouseNodes.length > 1) {
    const railY = focusNode.cy;
    // Run subtle marriage connector through the gaps behind the cards along mid-height
    const lastSpouse = spouseNodes[spouseNodes.length - 1];
    pushEdge(`M ${focusNode.x + CARD_W} ${railY} H ${lastSpouse.x}`, 'spouse');
  }

  // Focus -> Children connector bus
  if (childNodes.length > 0) {
    const childBusY = focusNode.y + CARD_H + ROW_GAP / 2;
    // If Focus has a spouse, drop cleanly from slightly between Focus and first spouse
    const anchorX =
      spouseNodes.length === 1
        ? (focusNode.cx + spouseNodes[0].cx) / 2
        : focusNode.cx;

    if (spouseNodes.length === 1) {
      pushEdge(`M ${anchorX} ${focusNode.cy} V ${childBusY}`, 'spouse');
    } else {
      pushEdge(`M ${anchorX} ${focusNode.y + CARD_H} V ${childBusY}`);
    }

    const busMinX = Math.min(anchorX, ...childNodes.map((n) => n.cx));
    const busMaxX = Math.max(anchorX, ...childNodes.map((n) => n.cx));
    if (busMaxX > busMinX) {
      pushEdge(`M ${busMinX} ${childBusY} H ${busMaxX}`);
    }
    for (const childNode of childNodes) {
      pushEdge(`M ${childNode.cx} ${childBusY} V ${childNode.y}`);
    }
  }

  // Child -> Grandchildren connectors
  for (const group of childGroups) {
    const childNode = nodeMap.get(group.child.id);
    const gcNodes = group.allGrandchildIds.map((id) => nodeMap.get(id)).filter(Boolean);
    if (!childNode || gcNodes.length === 0) continue;

    const busY = childNode.y + CARD_H + ROW_GAP / 2;
    const minX = Math.min(childNode.cx, ...gcNodes.map((n) => n.cx));
    const maxX = Math.max(childNode.cx, ...gcNodes.map((n) => n.cx));

    pushEdge(`M ${childNode.cx} ${childNode.y + CARD_H} V ${busY}`);
    if (maxX > minX) {
      pushEdge(`M ${minX} ${busY} H ${maxX}`);
    }
    for (const gcNode of gcNodes) {
      pushEdge(`M ${gcNode.cx} ${busY} V ${gcNode.y}`);
    }
  }

  // 4. Normalize all coordinates into positive canvas space
  const nodes = Array.from(nodeMap.values());
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + CARD_W);
    maxY = Math.max(maxY, node.y + CARD_H);
  }

  const offsetX = CANVAS_PAD - minX;
  const offsetY = CANVAS_PAD - minY;

  const shiftedNodes = nodes.map((node) => ({
    ...node,
    x: node.x + offsetX,
    y: node.y + offsetY,
    cx: node.cx + offsetX,
    cy: node.cy + offsetY,
  }));

  // Shift SVG paths cleanly by wrapping SVG paths inside a <g transform="translate(offsetX, offsetY)">
  const width = Math.max(480, maxX - minX + CANVAS_PAD * 2);
  const height = Math.max(320, maxY - minY + CANVAS_PAD * 2);

  return {
    width,
    height,
    offsetX,
    offsetY,
    nodes: shiftedNodes,
    edges,
    focusNode: shiftedNodes.find((n) => n.isFocus) || null,
    counts: {
      grandparents: parentGroups.reduce((acc, g) => acc + g.ownedGrandparents.length, 0),
      parents: parents.length,
      siblings: siblings.length,
      spouses: spouses.length,
      children: children.length,
      grandchildren: childGroups.reduce((acc, g) => acc + g.ownedGrandchildren.length, 0),
    },
  };
}
