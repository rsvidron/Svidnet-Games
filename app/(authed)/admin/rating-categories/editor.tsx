"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronUp, ChevronDown, Trash2, Check, X } from "lucide-react";
import {
  updateCategory,
  deleteCategory,
  moveCategory,
  createCategory,
} from "./actions";

export type Category = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  is_active: boolean;
};

export function CategoryList({ categories }: { categories: Category[] }) {
  return (
    <ul className="space-y-2">
      {categories.map((c, i) => (
        <li key={c.id}>
          <CategoryRow
            category={c}
            isFirst={i === 0}
            isLast={i === categories.length - 1}
          />
        </li>
      ))}
    </ul>
  );
}

function CategoryRow({
  category,
  isFirst,
  isLast,
}: {
  category: Category;
  isFirst: boolean;
  isLast: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [isActive, setIsActive] = useState(category.is_active);
  const [error, setError] = useState<string | null>(null);

  function save() {
    setError(null);
    startTransition(async () => {
      const r = await updateCategory({
        id: category.id,
        name,
        is_active: isActive,
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setEditing(false);
      router.refresh();
    });
  }

  function cancel() {
    setName(category.name);
    setIsActive(category.is_active);
    setEditing(false);
    setError(null);
  }

  function remove() {
    if (
      !confirm(
        `Delete category "${category.name}"? All existing scores in this category will also be removed.`
      )
    )
      return;
    startTransition(async () => {
      const r = await deleteCategory(category.id);
      if (!r.ok) setError(r.error);
      router.refresh();
    });
  }

  function move(direction: "up" | "down") {
    startTransition(async () => {
      await moveCategory(category.id, direction);
      router.refresh();
    });
  }

  return (
    <div className="card flex items-center gap-2 p-3">
      <div className="flex flex-col">
        <button
          type="button"
          onClick={() => move("up")}
          disabled={pending || isFirst}
          aria-label="Move up"
          className="text-fg-muted hover:text-fg disabled:opacity-20 p-0.5"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => move("down")}
          disabled={pending || isLast}
          aria-label="Move down"
          className="text-fg-muted hover:text-fg disabled:opacity-20 p-0.5"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {editing ? (
        <>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 rounded-lg bg-bg px-2.5 py-1.5 text-sm"
            autoFocus
          />
          <label className="flex items-center gap-1.5 text-xs text-fg-muted">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-accent"
            />
            Active
          </label>
          <button
            type="button"
            onClick={cancel}
            className="text-fg-muted hover:text-fg p-1 transition-colors"
            aria-label="Cancel"
          >
            <X className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={save}
            disabled={pending || !name.trim()}
            className="text-accent hover:bg-accent/10 p-1 rounded transition-colors disabled:opacity-50"
            aria-label="Save"
          >
            <Check className="w-4 h-4" />
          </button>
        </>
      ) : (
        <>
          <div className="flex-1 min-w-0">
            <div className="font-semibold truncate flex items-center gap-2">
              {category.name}
              {!category.is_active && (
                <span className="text-[9px] uppercase tracking-wider text-fg-subtle font-medium">
                  inactive
                </span>
              )}
            </div>
            <div className="text-xs text-fg-muted">{category.slug}</div>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-xs text-fg-muted hover:text-fg px-2 py-1 rounded transition-colors"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="text-danger hover:bg-danger/10 p-1 rounded transition-colors"
            aria-label="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </>
      )}

      {error && (
        <div className="basis-full text-xs text-danger">{error}</div>
      )}
    </div>
  );
}

export function NewCategoryForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    startTransition(async () => {
      const r = await createCategory({ name: name.trim() });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setName("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="New category (e.g. Pacing)"
        maxLength={60}
        className="flex-1 rounded-lg bg-bg px-3 py-2 placeholder:text-fg-subtle"
      />
      <button
        type="submit"
        disabled={pending || !name.trim()}
        className="btn-primary text-sm"
      >
        Add
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </form>
  );
}
