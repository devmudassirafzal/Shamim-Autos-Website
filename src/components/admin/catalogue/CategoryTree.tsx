'use client';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, EyeOff, GripVertical, Pencil, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createElement, useMemo, useState, useTransition } from 'react';
import { saveTreeAction } from '@/actions/admin-catalogue';
import { Tag } from '@/components/admin/ui';
import { categoryIcon } from '@/components/layout/category-icons';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import type { CategoryNode } from '@/server/admin/categories';
import { useUnsavedGuard } from '../useUnsavedGuard';

const INDENT = 28;
const MAX_DEPTH = 3;

type Item = CategoryNode & { depth: number };

/** Parents and children in display order, each with its depth. */
function flatten(nodes: CategoryNode[]): Item[] {
  const byParent = new Map<string | null, CategoryNode[]>();
  for (const node of nodes) byParent.set(node.parentId, [...(byParent.get(node.parentId) ?? []), node]);
  const out: Item[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const node of byParent.get(parent) ?? []) {
      out.push({ ...node, depth });
      walk(node.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

/** An item and everything under it. */
function branch(items: Item[], index: number) {
  const depth = items[index]!.depth;
  let end = index + 1;
  while (end < items.length && items[end]!.depth > depth) end++;
  return [index, end] as const;
}

/** The parent of each item, read from the depths, after a move. */
function withParents(items: Item[]): Item[] {
  const stack: Item[] = [];
  return items.map((item) => {
    while (stack.length > item.depth) stack.pop();
    const parentId = stack[item.depth - 1]?.id ?? null;
    const next = { ...item, parentId };
    stack[item.depth] = next;
    stack.length = item.depth + 1;
    return next;
  });
}

/** Clamps depth so a category is at most one level below the one above it. */
const clampDepth = (items: Item[], index: number, depth: number) =>
  Math.max(0, Math.min(depth, index ? items[index - 1]!.depth + 1 : 0, MAX_DEPTH));

function Row({
  item,
  projected,
  onMove,
  onEdit,
  first,
  last,
}: {
  item: Item;
  projected?: number;
  onMove: (how: 'up' | 'down' | 'in' | 'out') => void;
  onEdit: () => void;
  first: boolean;
  last: boolean;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });
  const depth = projected ?? item.depth;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition, paddingLeft: depth * INDENT }}
      className={cn('relative', isDragging && 'z-10')}
    >
      <div
        className={cn(
          'flex items-center gap-2 rounded-control border border-line bg-surface px-2 py-1.5',
          isDragging && 'border-neon shadow-glow-sm',
          !item.isActive && 'opacity-60',
        )}
      >
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Move ${item.name}. Press space, then the arrow keys.`}
          className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-control text-muted hover:bg-hover hover:text-fg active:cursor-grabbing"
        >
          <GripVertical aria-hidden className="size-4" />
        </button>
        {createElement(categoryIcon(item.slug, item.icon), {
          'aria-hidden': true,
          className: 'size-4 shrink-0 text-accent-ink',
        })}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium type-small">{item.name}</span>
          <span className="block truncate font-mono text-muted type-small">/{item.path}</span>
        </span>
        {!item.isActive && (
          <span className="hidden sm:inline-flex">
            <Tag>
              <EyeOff aria-hidden className="mr-1 size-3" /> Hidden
            </Tag>
          </span>
        )}
        <span className="hidden type-mono-label text-muted tabular-nums sm:block">
          {item.products} products
        </span>
        <div className="flex shrink-0">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Move ${item.name} up`}
            disabled={first}
            onClick={() => onMove('up')}
            className="hidden md:inline-flex"
          >
            <ArrowUp aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Move ${item.name} down`}
            disabled={last}
            onClick={() => onMove('down')}
            className="hidden md:inline-flex"
          >
            <ArrowDown aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Move ${item.name} out one level`}
            disabled={item.depth === 0}
            onClick={() => onMove('out')}
          >
            <ArrowLeft aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Move ${item.name} inside the category above`}
            disabled={first}
            onClick={() => onMove('in')}
          >
            <ArrowRight aria-hidden />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${item.name}`} onClick={onEdit}>
            <Pencil aria-hidden />
          </Button>
        </div>
      </div>
    </li>
  );
}

export function CategoryTree({
  nodes,
  onEdit,
  onAdd,
}: {
  nodes: CategoryNode[];
  onEdit: (id: string) => void;
  onAdd: () => void;
}) {
  const router = useRouter();
  const original = useMemo(() => flatten(nodes), [nodes]);
  const [items, setItems] = useState(original);
  const [base, setBase] = useState(nodes);
  const [active, setActive] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [saving, start] = useTransition();
  if (base !== nodes) {
    setBase(nodes);
    setItems(original);
  }
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const signature = (list: Item[]) => list.map((item) => `${item.id}:${item.parentId}`).join();
  const changed = signature(items) !== signature(original);
  useUnsavedGuard(changed && !saving);

  const activeIndex = active ? items.findIndex((item) => item.id === active) : -1;
  const projectedDepth =
    activeIndex >= 0
      ? clampDepth(items, activeIndex, items[activeIndex]!.depth + Math.round(offset / INDENT))
      : undefined;

  /** Moves an item with everything under it, then fixes depths and parents. */
  const moveBranch = (from: number, to: number, depth: number) => {
    const [start, end] = branch(items, from);
    const size = end - start;
    const moving = items.slice(start, end);
    const rest = [...items.slice(0, start), ...items.slice(end)];
    const at = to > from ? to - size + 1 : to;
    const target = Math.max(0, Math.min(at, rest.length));
    const shift = clampDepth([...rest.slice(0, target), moving[0]!], target, depth) - moving[0]!.depth;
    const next = [
      ...rest.slice(0, target),
      ...moving.map((item) => ({ ...item, depth: item.depth + shift })),
      ...rest.slice(target),
    ];
    setItems(withParents(next));
  };

  const onDragStart = ({ active: dragged }: DragStartEvent) => {
    setActive(String(dragged.id));
    setOffset(0);
  };
  const onDragMove = ({ delta }: DragMoveEvent) => setOffset(delta.x);
  const onDragEnd = ({ active: dragged, over }: DragEndEvent) => {
    const from = items.findIndex((item) => item.id === dragged.id);
    const to = over ? items.findIndex((item) => item.id === over.id) : from;
    if (from >= 0) {
      if (to === from) {
        const depth = clampDepth(items, from, items[from]!.depth + Math.round(offset / INDENT));
        if (depth !== items[from]!.depth) moveBranch(from, from, depth);
      } else {
        // Dropped among other rows: take the depth of the row it lands next to, adjusted by the sideways drag.
        const preview = arrayMove(items, from, to);
        const depth = clampDepth(
          preview,
          to,
          (preview[to - 1]?.depth ?? 0) + (Math.round(offset / INDENT) > 0 ? 1 : 0),
        );
        moveBranch(from, to, depth);
      }
    }
    setActive(null);
    setOffset(0);
  };

  const keyMove = (index: number, how: 'up' | 'down' | 'in' | 'out') => {
    const item = items[index]!;
    if (how === 'in') return moveBranch(index, index, item.depth + 1);
    if (how === 'out') return moveBranch(index, index, item.depth - 1);
    // Up and down jump over a whole sibling branch.
    if (how === 'up') {
      let target = index - 1;
      while (target > 0 && items[target]!.depth > item.depth) target--;
      return moveBranch(index, target, item.depth);
    }
    const [, end] = branch(items, index);
    if (end >= items.length) return;
    const [, nextEnd] = branch(items, end);
    moveBranch(index, nextEnd - 1, item.depth);
  };

  const save = () =>
    start(async () => {
      const counters = new Map<string | null, number>();
      const placements = items.map((item) => {
        const order = counters.get(item.parentId) ?? 0;
        counters.set(item.parentId, order + 1);
        return { id: item.id, parentId: item.parentId, sortOrder: order };
      });
      const result = await saveTreeAction(placements);
      if (!result.ok) return void toast.error(result.message);
      toast.success(
        result.moved
          ? `Saved. ${result.moved} web address${result.moved === 1 ? '' : 'es'} changed.`
          : 'Saved.',
      );
      router.refresh();
    });

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-muted type-small">
          Drag to reorder. Drag right to put a category inside the one above it, left to take it out.
        </p>
        <Button variant="secondary" size="sm" onClick={onAdd}>
          <Plus aria-hidden className="size-4" /> Add category
        </Button>
      </div>
      {changed && (
        <div
          role="status"
          className="sticky top-20 z-10 flex flex-wrap items-center gap-2 rounded-card border border-warn-ink/50 bg-raised p-3 shadow-overlay"
        >
          <span className="mr-auto type-small">
            The new order is not saved yet. Moving a category changes its web address.
          </span>
          <Button variant="ghost" size="sm" onClick={() => setItems(original)}>
            Undo
          </Button>
          <Button size="sm" loading={saving} onClick={save}>
            Save order
          </Button>
        </div>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActive(null)}
      >
        <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
          <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5" aria-label="Categories">
            {items.map((item, index) => (
              <Row
                key={item.id}
                item={item}
                projected={item.id === active ? projectedDepth : undefined}
                first={index === 0}
                last={index === items.length - 1}
                onMove={(how) => keyMove(index, how)}
                onEdit={() => onEdit(item.id)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </div>
  );
}
