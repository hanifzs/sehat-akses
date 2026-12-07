import { Recursion, TreeNode } from "./recursion";

export type CategoryRow = { id: bigint; parentId: bigint | null; name: string };

export class Tree<T extends CategoryRow> {
  readonly root = new TreeNode<T>(0n, null);
  private size = 0;
  get count(): number { return this.size; }
  static fromRows<T extends CategoryRow>(rows: readonly T[]): Tree<T> {
    const tree = new Tree<T>();
    const nodes = new Map<bigint, TreeNode<T>>();
    for (const row of rows) {
      if (row.id <= 0n || nodes.has(row.id)) throw new Error("ID kategori invalid/duplikat.");
      nodes.set(row.id, new TreeNode(row.id, row));
    }
    for (const node of nodes.values()) {
      const parent = node.data!.parentId;
      const parentNode = parent === null ? tree.root : nodes.get(parent);
      if (!parentNode) throw new Error("Parent kategori tidak ditemukan.");
      parentNode.attach(node);
    }
    if (Recursion.preorder(tree.root).length !== nodes.size + 1) {
      throw new Error("Siklus kategori terlepas dari root.");
    }
    tree.size = nodes.size;
    return tree;
  }
  find(id: bigint): TreeNode<T> | null {
    return id > 0n ? Recursion.search(this.root, id) : null;
  }
  containsInSubtree(ancestor: bigint, id: bigint): boolean {
    const node = this.find(ancestor);
    return node !== null && Recursion.search(node, id) !== null;
  }
  insert(row: T): void {
    if (row.id <= 0n || this.find(row.id)) throw new Error("ID kategori invalid/duplikat.");
    const parent = row.parentId === null ? this.root : this.find(row.parentId);
    if (!parent) throw new Error("Parent kategori tidak ditemukan.");
    const proposed = Recursion.preorder(this.root).flatMap(node => node.data ? [node.data] : []);
    Tree.fromRows([...proposed, row]); // validate first, no partial mutation
    parent.attach(new TreeNode(row.id, row));
    this.size++;
  }
}
