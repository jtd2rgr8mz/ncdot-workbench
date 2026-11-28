/**
 * Traversal over a network or forest whose edges have their own IDs:
 * breadth-first (`bfs`, `bfsForest`, `reachability`) by hop count, and
 * shortest paths (`shortestPaths`) by a non-negative edge weight such as feet.
 * Every reached node records how it was reached (parent node, edge ID, depth,
 * root, visit index, and for shortestPaths the distance), so any result can
 * be traced back to the edge list it came from with `pathTo`.
 *
 * Determinism: roots are visited in the order given, and each node's
 * neighbours in the order their edges were supplied, so the same input always
 * yields the same order, indexes and parent choices.
 *
 * Node IDs must be unique across node kinds. For a bipartite graph such as
 * jobs↔skills, namespace them in the accessors (e.g. `job:${id}`,
 * `skill:${id}`) if the two ID spaces could collide.
 */
import type { RelationIndex } from './mapping';
import type { ListGroup } from './virtual';

// ---------------------------------------------------------------------------
// Graph construction
// ---------------------------------------------------------------------------

export interface GraphEdge<N, E> {
  readonly id: E;
  readonly from: N;
  readonly to: N;
  readonly directed: boolean;
}

/** One incidence of an edge on a node. `reversed` means walking a directed edge against its direction. */
export interface Incidence<N, E> {
  readonly edgeId: E;
  readonly neighbor: N;
  readonly reversed: boolean;
}

export interface Graph<N, E> {
  /** All nodes, in first-seen order (extra nodes first, then edge endpoints). */
  readonly nodes: ReadonlyArray<N>;
  readonly edges: ReadonlyMap<E, GraphEdge<N, E>>;
  readonly adjacency: ReadonlyMap<N, ReadonlyArray<Incidence<N, E>>>;
}

export interface BuildGraphOptions<T, N, E> {
  getId: (edge: T) => E;
  getFrom: (edge: T) => N;
  getTo: (edge: T) => N;
  /** Default false (undirected). May be decided per edge. */
  directed?: boolean | ((edge: T) => boolean);
  /** Nodes to include even if no edge touches them (isolated trees in a forest). */
  extraNodes?: Iterable<N>;
}

export function buildGraph<T, N, E>(input: ReadonlyArray<T>, opts: BuildGraphOptions<T, N, E>): Graph<N, E> {
  const nodes: N[] = [];
  const adjacency = new Map<N, Incidence<N, E>[]>();
  const edges = new Map<E, GraphEdge<N, E>>();

  const addNode = (n: N) => {
    if (!adjacency.has(n)) {
      adjacency.set(n, []);
      nodes.push(n);
    }
    return adjacency.get(n)!;
  };

  if (opts.extraNodes) for (const n of opts.extraNodes) addNode(n);

  for (const item of input) {
    const id = opts.getId(item);
    if (edges.has(id)) throw new Error(`buildGraph: duplicate edge id ${String(id)}`);
    const from = opts.getFrom(item);
    const to = opts.getTo(item);
    const directed = typeof opts.directed === 'function' ? opts.directed(item) : !!opts.directed;
    edges.set(id, { id, from, to, directed });

    addNode(from).push({ edgeId: id, neighbor: to, reversed: false });
    // A self-loop gets one incidence; otherwise the far end gets the mirror.
    if (from !== to) addNode(to).push({ edgeId: id, neighbor: from, reversed: directed });
  }

  return { nodes, edges, adjacency };
}

/**
 * Bridge from mapping.ts: each (a → b) pair in a RelationIndex becomes an
 * edge with ID `${a}->${b}`.
 */
export function graphFromRelationIndex<N>(
  index: RelationIndex<N, N>,
  { directed = true }: { directed?: boolean } = {}
): Graph<N, string> {
  const pairs: Array<[N, N]> = [];
  for (const [a, bs] of index) for (const b of bs) pairs.push([a, b]);
  return buildGraph(pairs, {
    getId: ([a, b]) => `${String(a)}->${String(b)}`,
    getFrom: ([a]) => a,
    getTo: ([, b]) => b,
    directed,
    extraNodes: index.keys(),
  });
}

// ---------------------------------------------------------------------------
// Traversal
// ---------------------------------------------------------------------------

export interface Visit<N, E> {
  readonly node: N;
  /** Position in visit order (0-based); a stable per-traversal index. */
  readonly index: number;
  readonly depth: number;
  /** The start node whose tree this node belongs to (its nearest root). */
  readonly root: N;
  readonly parent?: N;
  /** Edge used to reach this node; undefined for roots. */
  readonly viaEdge?: E;
}

/** An edge between two already-reached nodes that was not used to reach either. */
export interface NonTreeEdge<N, E> {
  readonly edgeId: E;
  readonly from: N;
  readonly to: N;
  /**
   * 'betweenTrees': links nodes owned by different roots, i.e. where two
   * trees of the forest meet. 'sameTree': a cycle within one tree.
   */
  readonly kind: 'sameTree' | 'betweenTrees';
}

export interface BfsOptions<N, E> {
  /** Nodes at this depth are reached but not expanded. Default: unlimited. */
  maxDepth?: number;
  /** Walk directed edges in both directions (weak connectivity). Default false. */
  ignoreDirection?: boolean;
  /** Return false to skip an edge when leaving `from`. */
  followEdge?: (edge: GraphEdge<N, E>, from: N) => boolean;
  /** Return false to never enter a node (roots are always entered). */
  enterNode?: (node: N) => boolean;
}

export interface BfsResult<N, E> {
  readonly roots: ReadonlyArray<N>;
  /** Roots that are not nodes of the graph; they are not traversed. */
  readonly unknownRoots: ReadonlyArray<N>;
  readonly order: ReadonlyArray<N>;
  readonly visits: ReadonlyMap<N, Visit<N, E>>;
  /** levels[d] = nodes at depth d, in visit order. */
  readonly levels: ReadonlyArray<ReadonlyArray<N>>;
  /** Edges that reached a node, in visit order (the spanning forest). */
  readonly treeEdges: ReadonlyArray<E>;
  /**
   * Edges seen while expanding nodes that led to an already-reached node.
   * Edges leaving unexpanded nodes (beyond maxDepth) are not inspected, so
   * they appear in neither list.
   */
  readonly nonTreeEdges: ReadonlyArray<NonTreeEdge<N, E>>;
}

interface MutableState<N, E> {
  roots: N[];
  unknownRoots: N[];
  order: N[];
  visits: Map<N, Visit<N, E>>;
  levels: N[][];
  treeEdges: E[];
  nonTreeEdges: NonTreeEdge<N, E>[];
  seenNonTree: Set<E>;
}

const newState = <N, E>(): MutableState<N, E> => ({
  roots: [], unknownRoots: [], order: [], visits: new Map(), levels: [],
  treeEdges: [], nonTreeEdges: [], seenNonTree: new Set(),
});

function record<N, E>(s: MutableState<N, E>, v: Omit<Visit<N, E>, 'index'>) {
  const visit: Visit<N, E> = { ...v, index: s.order.length };
  s.visits.set(v.node, visit);
  s.order.push(v.node);
  (s.levels[v.depth] ??= []).push(v.node);
  if (v.viaEdge !== undefined) s.treeEdges.push(v.viaEdge);
}

/** Multi-source BFS into existing state; already-visited roots are skipped. */
function run<N, E>(graph: Graph<N, E>, roots: Iterable<N>, opts: BfsOptions<N, E>, s: MutableState<N, E>) {
  const { maxDepth = Infinity, ignoreDirection = false, followEdge, enterNode } = opts;
  const queue: N[] = [];

  for (const r of roots) {
    if (!graph.adjacency.has(r)) { s.unknownRoots.push(r); continue; }
    if (s.visits.has(r)) continue;
    s.roots.push(r);
    record(s, { node: r, depth: 0, root: r });
    queue.push(r);
  }

  for (let head = 0; head < queue.length; head++) {
    const u = queue[head];
    const uv = s.visits.get(u)!;
    if (uv.depth >= maxDepth) continue;

    for (const inc of graph.adjacency.get(u)!) {
      if (inc.reversed && !ignoreDirection) continue;
      const edge = graph.edges.get(inc.edgeId)!;
      if (followEdge && !followEdge(edge, u)) continue;

      const v = inc.neighbor;
      const existing = s.visits.get(v);
      if (existing) {
        if (inc.edgeId === uv.viaEdge) continue; // the edge we arrived by, seen from the other end
        if (s.seenNonTree.has(inc.edgeId)) continue;
        s.seenNonTree.add(inc.edgeId);
        s.nonTreeEdges.push({
          edgeId: inc.edgeId, from: edge.from, to: edge.to,
          kind: existing.root === uv.root ? 'sameTree' : 'betweenTrees',
        });
        continue;
      }
      if (enterNode && !enterNode(v)) continue;
      record(s, { node: v, depth: uv.depth + 1, root: uv.root, parent: u, viaEdge: inc.edgeId });
      queue.push(v);
    }
  }
}

const freeze = <N, E>({ seenNonTree: _, ...rest }: MutableState<N, E>): BfsResult<N, E> => rest;

/**
 * BFS from one or more roots at once. Each node is reached by its nearest
 * root (ties go to the root listed first), giving one spanning forest.
 */
export function bfs<N, E>(graph: Graph<N, E>, roots: Iterable<N>, opts: BfsOptions<N, E> = {}): BfsResult<N, E> {
  const s = newState<N, E>();
  run(graph, roots, opts, s);
  return freeze(s);
}

/**
 * Cover the whole graph with a BFS forest: start at the first unreached node
 * (in `graph.nodes` order), exhaust it, repeat. Each root is one tree.
 * With `ignoreDirection`, trees are the weakly connected components; without
 * it, a directed graph's trees depend on node order.
 */
export function bfsForest<N, E>(graph: Graph<N, E>, opts: Omit<BfsOptions<N, E>, 'maxDepth'> = {}): BfsResult<N, E> {
  const s = newState<N, E>();
  for (const n of graph.nodes) if (!s.visits.has(n)) run(graph, [n], opts, s);
  return freeze(s);
}

/** Root-first node and edge path to `node`, or undefined if it wasn't reached. */
export function pathTo<N, E>(result: { readonly visits: ReadonlyMap<N, Visit<N, E>> }, node: N): { nodes: N[]; edges: E[] } | undefined {
  if (!result.visits.has(node)) return undefined;
  const nodes: N[] = [];
  const edges: E[] = [];
  for (let v = result.visits.get(node); v; v = v.parent === undefined ? undefined : result.visits.get(v.parent)) {
    nodes.push(v.node);
    if (v.viaEdge !== undefined) edges.push(v.viaEdge);
  }
  return { nodes: nodes.reverse(), edges: edges.reverse() };
}

// ---------------------------------------------------------------------------
// Shared values: which nodes are reachable from several roots
// ---------------------------------------------------------------------------

/**
 * node -> (root -> distance) for every root that reaches it. Runs one BFS per
 * root, so cost is roots × (nodes + edges). Unlike `bfs`, a node keeps every
 * root that reaches it, not just the nearest.
 */
export function reachability<N, E>(
  graph: Graph<N, E>,
  roots: Iterable<N>,
  opts: BfsOptions<N, E> = {}
): ReadonlyMap<N, ReadonlyMap<N, number>> {
  const out = new Map<N, Map<N, number>>();
  for (const r of new Set(roots)) {
    const res = bfs(graph, [r], opts);
    for (const v of res.visits.values()) {
      let m = out.get(v.node);
      if (!m) out.set(v.node, (m = new Map()));
      m.set(r, v.depth);
    }
  }
  return out;
}

/**
 * Nodes reached by at least `minRoots` roots, e.g. the skills shared by
 * several selected jobs at depth 1. Ordered by root count (descending),
 * then by first appearance.
 */
export function sharedNodes<N>(
  reach: ReadonlyMap<N, ReadonlyMap<N, number>>,
  { minRoots = 2, excludeRoots = true }: { minRoots?: number; excludeRoots?: boolean } = {}
): Array<{ node: N; roots: ReadonlyMap<N, number> }> {
  const out: Array<{ node: N; roots: ReadonlyMap<N, number> }> = [];
  for (const [node, roots] of reach) {
    if (excludeRoots && roots.get(node) === 0) continue;
    if (roots.size >= minRoots) out.push({ node, roots });
  }
  return out.sort((a, b) => b.roots.size - a.roots.size); // stable sort keeps first-appearance order on ties
}

// ---------------------------------------------------------------------------
// Bridge to virtual.ts
// ---------------------------------------------------------------------------

/** One list group per depth, ready for flattenGroups + useVirtualList. Unresolvable nodes are dropped. */
export function toLevelGroups<N, E, T>(result: BfsResult<N, E>, lookup: ReadonlyMap<N, T>): ListGroup<number, T>[] {
  return result.levels.map((level, depth) => ({
    key: `depth-${depth}`,
    group: depth,
    items: level.flatMap(n => (lookup.has(n) ? [lookup.get(n)!] : [])),
  }));
}

// ---------------------------------------------------------------------------
// Weighted shortest paths (Dijkstra)
// ---------------------------------------------------------------------------

export interface WeightedVisit<N, E> extends Visit<N, E> {
  /** Sum of edge weights from the nearest source. `depth` remains the hop count along that path. */
  readonly distance: number;
}

export interface ShortestPathOptions<N, E> extends Omit<BfsOptions<N, E>, 'maxDepth'> {
  /** Non-negative edge weight (e.g. length in feet). */
  weight: (edge: GraphEdge<N, E>) => number;
  /** Stop expanding past this distance. Default: unlimited. */
  maxDistance?: number;
}

export interface ShortestPathResult<N, E> extends Omit<BfsResult<N, E>, 'visits' | 'levels' | 'nonTreeEdges'> {
  readonly visits: ReadonlyMap<N, WeightedVisit<N, E>>;
  /** Visit order is settle order, i.e. non-decreasing distance. */
  readonly order: ReadonlyArray<N>;
  /** Every edge between two settled nodes that is not a tree edge (all settled nodes are expanded). */
  readonly nonTreeEdges: ReadonlyArray<NonTreeEdge<N, E>>;
}

/**
 * Multi-source Dijkstra with the same bookkeeping as `bfs`: every settled
 * node records its nearest source, parent, edge and distance. Ties on
 * distance go to the source listed first, then to the earlier-supplied edge.
 * Works with `pathTo`.
 */
export function shortestPaths<N, E>(
  graph: Graph<N, E>,
  sources: Iterable<N>,
  opts: ShortestPathOptions<N, E>
): ShortestPathResult<N, E> {
  const { weight, maxDistance = Infinity, ignoreDirection = false, followEdge, enterNode } = opts;
  type Cand = { node: N; dist: number; hops: number; root: N; parent?: N; viaEdge?: E; seq: number };
  const heap: Cand[] = [];
  let seq = 0;
  const less = (a: Cand, b: Cand) => a.dist < b.dist || (a.dist === b.dist && a.seq < b.seq);
  const push = (c: Cand) => {
    heap.push(c);
    for (let i = heap.length - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (!less(heap[i], heap[p])) break;
      [heap[i], heap[p]] = [heap[p], heap[i]];
      i = p;
    }
  };
  const pop = (): Cand => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && less(heap[l], heap[m])) m = l;
        if (r < heap.length && less(heap[r], heap[m])) m = r;
        if (m === i) break;
        [heap[i], heap[m]] = [heap[m], heap[i]];
        i = m;
      }
    }
    return top;
  };

  const roots: N[] = [];
  const unknownRoots: N[] = [];
  const order: N[] = [];
  const visits = new Map<N, WeightedVisit<N, E>>();
  const best = new Map<N, number>();
  const treeEdges: E[] = [];

  for (const s of sources) {
    if (!graph.adjacency.has(s)) { unknownRoots.push(s); continue; }
    if (best.has(s)) continue;
    roots.push(s);
    best.set(s, 0);
    push({ node: s, dist: 0, hops: 0, root: s, seq: seq++ });
  }

  while (heap.length) {
    const c = pop();
    if (visits.has(c.node) || c.dist > best.get(c.node)!) continue;
    const v: WeightedVisit<N, E> = {
      node: c.node, index: order.length, depth: c.hops, root: c.root, distance: c.dist,
      ...(c.parent !== undefined && { parent: c.parent }),
      ...(c.viaEdge !== undefined && { viaEdge: c.viaEdge }),
    };
    visits.set(c.node, v);
    order.push(c.node);
    if (c.viaEdge !== undefined) treeEdges.push(c.viaEdge);

    for (const inc of graph.adjacency.get(c.node)!) {
      if (inc.reversed && !ignoreDirection) continue;
      const edge = graph.edges.get(inc.edgeId)!;
      if (followEdge && !followEdge(edge, c.node)) continue;
      const w = weight(edge);
      if (!(w >= 0)) throw new Error(`shortestPaths: invalid weight ${w} on edge ${String(edge.id)}`);
      const d = c.dist + w;
      if (d > maxDistance || visits.has(inc.neighbor)) continue;
      if (enterNode && !enterNode(inc.neighbor)) continue;
      if (d < (best.get(inc.neighbor) ?? Infinity)) {
        best.set(inc.neighbor, d);
        push({ node: inc.neighbor, dist: d, hops: c.hops + 1, root: c.root, parent: c.node, viaEdge: inc.edgeId, seq: seq++ });
      }
    }
  }

  // Non-tree edges among settled nodes, with the same rules bfs applies while
  // expanding: a directed edge counts only from its tail (unless direction is
  // ignored), and followEdge must accept it from a side it can be walked from.
  const tree = new Set(treeEdges);
  const nonTreeEdges: NonTreeEdge<N, E>[] = [];
  for (const edge of graph.edges.values()) {
    if (tree.has(edge.id)) continue;
    const a = visits.get(edge.from), b = visits.get(edge.to);
    if (!a || !b) continue;
    const walkableFromTo = !edge.directed || ignoreDirection;
    if (followEdge && !followEdge(edge, edge.from) && !(walkableFromTo && followEdge(edge, edge.to))) continue;
    nonTreeEdges.push({ edgeId: edge.id, from: edge.from, to: edge.to, kind: a.root === b.root ? 'sameTree' : 'betweenTrees' });
  }

  return { roots, unknownRoots, order, visits, treeEdges, nonTreeEdges };
}
