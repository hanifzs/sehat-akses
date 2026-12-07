export class TreeNode<T> {
  private descendants: TreeNode<T>[] = [];
  constructor(readonly id: bigint, readonly data: T | null) {}
  get children(): readonly TreeNode<T>[] { return this.descendants; }
  /** Construction-only. Consumers validate with Recursion/Tree.fromRows. */
  attach(child: TreeNode<T>): void { this.descendants.push(child); }
}

/** Actual recursive calls; explicit bound includes sentinel root at depth zero. */
export class Recursion {
  static readonly MAX_DEPTH = 64;
  private static guard<T>(node: TreeNode<T>, seen: Set<bigint>, depth: number): void {
    if (depth > this.MAX_DEPTH) throw new Error("Kedalaman kategori melebihi 64 tingkat.");
    if (seen.has(node.id)) throw new Error("Siklus atau node kategori ganda.");
    seen.add(node.id);
  }
  static preorder<T>(root: TreeNode<T>): TreeNode<T>[] {
    return this.traverse(root, false);
  }
  static postorder<T>(root: TreeNode<T>): TreeNode<T>[] {
    return this.traverse(root, true);
  }
  private static traverse<T>(root: TreeNode<T>, post: boolean): TreeNode<T>[] {
    const result: TreeNode<T>[] = [];
    const seen = new Set<bigint>();
    function walk(node: TreeNode<T>, depth: number): void {
      Recursion.guard(node, seen, depth);
      if (!post) result.push(node);
      for (const child of node.children) walk(child, depth + 1);
      if (post) result.push(node);
    }
    walk(root, 0);
    return result;
  }
  static search<T>(root: TreeNode<T>, id: bigint): TreeNode<T> | null {
    const seen = new Set<bigint>();
    function find(node: TreeNode<T>, depth: number): TreeNode<T> | null {
      Recursion.guard(node, seen, depth);
      if (node.id === id) return node;
      for (const child of node.children) {
        const result = find(child, depth + 1);
        if (result) return result;
      }
      return null;
    }
    return find(root, 0);
  }
}
