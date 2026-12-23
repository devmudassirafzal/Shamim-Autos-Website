/** A category and its children, as stored in the database. `path` is the address below /shop. */
export type TreeNode = { name: string; path: string; children: TreeNode[] };
