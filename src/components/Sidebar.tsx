import React, { useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Hash,
  Inbox,
  Layers,
  List as ListIcon,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { createList, createTag, deleteList } from '../hooks/useAppData';
import type { SmartView, Tag, Task, TaskList } from '../types/models';
import { addDays, toDateKey } from '../utils/dates';

export type SelectedFilter =
  | { kind: 'smart'; view: SmartView }
  | { kind: 'list'; listId: string }
  | { kind: 'tag'; tagName: string };

interface SidebarProps {
  lists: TaskList[];
  tags: Tag[];
  tasks: Task[];
  selected: SelectedFilter;
  onSelect: (filter: SelectedFilter) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const LIST_COLORS = ['#4772FA', '#E05252', '#F5A623', '#10B981', '#8B5CF6', '#EC4899', '#06B6D4'];

export const Sidebar: React.FC<SidebarProps> = ({
  lists,
  tags,
  tasks,
  selected,
  onSelect,
  mobileOpen,
  onCloseMobile,
}) => {
  const [addingList, setAddingList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListColor, setNewListColor] = useState(LIST_COLORS[0]);
  const [addingTag, setAddingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  const today = toDateKey();
  const next7End = addDays(today, 7);

  const activeTasks = tasks.filter((t) => !t.deletedAt && t.status === 0);
  const inboxCount = activeTasks.filter((t) => t.listId === 'inbox').length;
  const todayCount = activeTasks.filter((t) => t.dueDate && t.dueDate <= today).length;
  const next7Count = activeTasks.filter((t) => t.dueDate && t.dueDate <= next7End).length;
  const allCount = activeTasks.length;

  const isSelected = (candidate: SelectedFilter) => {
    if (candidate.kind !== selected.kind) return false;
    if (candidate.kind === 'smart' && selected.kind === 'smart') return candidate.view === selected.view;
    if (candidate.kind === 'list' && selected.kind === 'list') return candidate.listId === selected.listId;
    if (candidate.kind === 'tag' && selected.kind === 'tag') return candidate.tagName === selected.tagName;
    return false;
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const created = await createList(newListName, newListColor);
    setNewListName('');
    setAddingList(false);
    onSelect({ kind: 'list', listId: created.id });
    onCloseMobile();
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    const clean = newTagName.trim().replace(/^#/, '');
    await createTag(clean, '#4772FA');
    setNewTagName('');
    setAddingTag(false);
    onSelect({ kind: 'tag', tagName: clean });
    onCloseMobile();
  };

  const smartItems: { view: SmartView; label: string; icon: React.ReactNode; count?: number }[] = [
    { view: 'all', label: 'All', icon: <Layers className="w-4 h-4 text-[#4772FA]" />, count: allCount },
    { view: 'today', label: 'Today', icon: <CalendarDays className="w-4 h-4 text-emerald-500" />, count: todayCount },
    { view: 'next7', label: 'Next 7 Days', icon: <CalendarRange className="w-4 h-4 text-purple-500" />, count: next7Count },
    { view: 'inbox', label: 'Inbox', icon: <Inbox className="w-4 h-4 text-[#4772FA]" />, count: inboxCount },
  ];

  const customLists = lists.filter((l) => l.id !== 'inbox');

  const content = (
    <div className="flex flex-col h-full w-[240px] bg-[var(--tt-bg-sidebar)] border-r border-[var(--tt-border)] select-none">
      <div className="flex items-center justify-between px-4 py-3 md:hidden">
        <span className="font-semibold text-sm">Lists & Views</span>
        <button onClick={onCloseMobile} className="p-1 rounded-lg hover:bg-[var(--tt-bg-hover)]">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {/* Smart Views */}
        <div className="space-y-0.5">
          {smartItems.map((item) => {
            const active = isSelected({ kind: 'smart', view: item.view });
            return (
              <button
                key={item.view}
                onClick={() => {
                  onSelect({ kind: 'smart', view: item.view });
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13.5px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--tt-bg-active)] text-[#4772FA] font-medium'
                    : 'text-[var(--tt-text)] hover:bg-[var(--tt-bg-hover)]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="text-[11px] text-[var(--tt-text-muted)] tabular-nums">{item.count}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Custom Lists */}
        <div>
          <div className="flex items-center justify-between px-2.5 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tt-text-muted)]">
              Lists
            </span>
            <button
              onClick={() => setAddingList((v) => !v)}
              className="p-0.5 rounded hover:bg-[var(--tt-bg-hover)] text-[var(--tt-text-secondary)] cursor-pointer"
              title="Add List"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <AnimatePresence>
            {addingList && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleCreateList}
                className="mb-2 px-1.5 space-y-1.5 overflow-hidden"
              >
                <input
                  autoFocus
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="List name..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border-strong)] focus:outline-none focus:border-[#4772FA]"
                />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    {LIST_COLORS.map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setNewListColor(c)}
                        className={`w-3.5 h-3.5 rounded-full transition-transform ${
                          newListColor === c ? 'scale-125 ring-2 ring-offset-1 ring-[#4772FA]' : ''
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="px-2 py-0.5 rounded bg-[#4772FA] text-white text-[11px] font-medium cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="space-y-0.5">
            {customLists.map((list) => {
              const count = activeTasks.filter((t) => t.listId === list.id).length;
              const active = isSelected({ kind: 'list', listId: list.id });
              return (
                <div
                  key={list.id}
                  onClick={() => {
                    onSelect({ kind: 'list', listId: list.id });
                    onCloseMobile();
                  }}
                  className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13.5px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--tt-bg-active)] text-[#4772FA] font-medium'
                      : 'text-[var(--tt-text)] hover:bg-[var(--tt-bg-hover)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: list.color }} />
                    <span className="truncate">{list.name}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {count > 0 && (
                      <span className="text-[11px] text-[var(--tt-text-muted)] tabular-nums">{count}</span>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteList(list);
                        if (active) onSelect({ kind: 'smart', view: 'today' });
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:text-red-500 transition-opacity"
                      title="Delete list"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
            {customLists.length === 0 && !addingList && (
              <p className="px-2.5 py-1 text-xs text-[var(--tt-text-muted)] flex items-center gap-1.5">
                <ListIcon className="w-3 h-3" /> No custom lists yet
              </p>
            )}
          </div>
        </div>

        {/* Tags */}
        <div>
          <div className="flex items-center justify-between px-2.5 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tt-text-muted)]">
              Tags
            </span>
            <button
              onClick={() => setAddingTag((v) => !v)}
              className="p-0.5 rounded hover:bg-[var(--tt-bg-hover)] text-[var(--tt-text-secondary)] cursor-pointer"
              title="Add Tag"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {addingTag && (
            <form onSubmit={handleCreateTag} className="mb-2 px-1.5 flex gap-1">
              <input
                autoFocus
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="tag-name"
                className="flex-1 px-2 py-1 text-xs rounded-lg bg-[var(--tt-bg-main)] border border-[var(--tt-border-strong)] focus:outline-none focus:border-[#4772FA]"
              />
              <button type="submit" className="px-2 py-1 rounded bg-[#4772FA] text-white text-[11px]">
                Add
              </button>
            </form>
          )}

          <div className="space-y-0.5">
            {tags.map((tag) => {
              const count = activeTasks.filter((t) => t.tags.includes(tag.name)).length;
              const active = isSelected({ kind: 'tag', tagName: tag.name });
              return (
                <button
                  key={tag.id}
                  onClick={() => {
                    onSelect({ kind: 'tag', tagName: tag.name });
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13.5px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--tt-bg-active)] text-[#4772FA] font-medium'
                      : 'text-[var(--tt-text)] hover:bg-[var(--tt-bg-hover)]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Hash className="w-3.5 h-3.5 text-[var(--tt-text-muted)]" />
                    <span className="truncate">{tag.name}</span>
                  </span>
                  {count > 0 && (
                    <span className="text-[11px] text-[var(--tt-text-muted)] tabular-nums">{count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Completed / Trash */}
      <div className="p-2.5 border-t border-[var(--tt-border)] space-y-0.5">
        <button
          onClick={() => {
            onSelect({ kind: 'smart', view: 'completed' });
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors cursor-pointer ${
            isSelected({ kind: 'smart', view: 'completed' })
              ? 'bg-[var(--tt-bg-active)] text-[#4772FA] font-medium'
              : 'text-[var(--tt-text-secondary)] hover:bg-[var(--tt-bg-hover)]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Completed</span>
        </button>
        <button
          onClick={() => {
            onSelect({ kind: 'smart', view: 'trash' });
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors cursor-pointer ${
            isSelected({ kind: 'smart', view: 'trash' })
              ? 'bg-[var(--tt-bg-active)] text-[#4772FA] font-medium'
              : 'text-[var(--tt-text-secondary)] hover:bg-[var(--tt-bg-hover)]'
          }`}
        >
          <Trash2 className="w-4 h-4" />
          <span>Trash</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden md:block h-full shrink-0">{content}</div>
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 z-40 flex bg-black/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          >
            <motion.div
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="h-full safe-top"
            >
              {content}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
