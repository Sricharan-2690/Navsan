import { useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '@/shared/ui/cn';
import { DraftCard } from './DraftCard';

type QItem = { id: string; text: string };

const MAX_QUESTIONS = 5;

let __qid = 0;
function nextQid(): string {
  __qid += 1;
  return `stage2-${__qid}-${Date.now().toString(36)}`;
}

export function Stage2QuestionsCard({
  initial,
  onChange,
}: {
  initial: string[];
  onChange: (next: string[]) => void;
}) {
  const [items, setItems] = useState<QItem[]>(() =>
    initial.map((text) => ({ id: nextQid(), text })),
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const apply = (next: QItem[]) => {
    setItems(next);
    onChange(next.map((i) => i.text));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = items.findIndex((i) => i.id === active.id);
    const newIdx = items.findIndex((i) => i.id === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    apply(arrayMove(items, oldIdx, newIdx));
  };

  const handleEdit = (id: string, text: string) => {
    apply(items.map((q) => (q.id === id ? { ...q, text } : q)));
  };

  const handleRemove = (id: string) => {
    apply(items.filter((q) => q.id !== id));
  };

  const handleAdd = () => {
    apply([...items, { id: nextQid(), text: '' }]);
  };

  return (
    <DraftCard
      label="Stage 2 audio questions"
      hint="1–5 questions, ~3 minutes per answer. Drag to reorder."
    >
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-2">
            {items.map((item, index) => (
              <SortableQuestionRow
                key={item.id}
                id={item.id}
                index={index}
                text={item.text}
                showRemove={items.length > 1}
                onEdit={(text) => handleEdit(item.id, text)}
                onRemove={() => handleRemove(item.id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {items.length < MAX_QUESTIONS && (
        <button
          type="button"
          onClick={handleAdd}
          className="tb-focus mt-3 inline-flex w-fit items-center gap-1.5 rounded-sm border border-dashed border-accent-line bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent-hover transition hover:border-accent hover:bg-surface"
        >
          + Add a question
        </button>
      )}
    </DraftCard>
  );
}

function SortableQuestionRow({
  id,
  index,
  text,
  showRemove,
  onEdit,
  onRemove,
}: {
  id: string;
  index: number;
  text: string;
  showRemove: boolean;
  onEdit: (text: string) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-start gap-2 rounded-sm',
        isDragging && 'opacity-60 ring-1 ring-accent-line',
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Drag question ${index + 1}`}
        className="tb-focus mt-2 inline-flex h-5 w-5 flex-shrink-0 cursor-grab items-center justify-center rounded-sm text-muted-2 hover:bg-surface-2 hover:text-muted active:cursor-grabbing"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <span className="mt-2 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-surface-2 font-mono text-[11px] font-semibold text-ink">
        {index + 1}
      </span>
      <textarea
        value={text}
        onChange={(e) => onEdit(e.target.value)}
        rows={2}
        className="tb-focus flex-1 resize-y rounded-sm border border-line bg-surface px-2.5 py-1.5 text-[13.5px] leading-relaxed text-ink outline-none"
      />
      {showRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove question ${index + 1}`}
          className="tb-focus mt-2 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-sm text-muted-2 hover:bg-surface-2 hover:text-ink"
        >
          ×
        </button>
      )}
    </div>
  );
}
