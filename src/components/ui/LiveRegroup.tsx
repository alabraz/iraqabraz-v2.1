import React, { useMemo } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { Layers } from 'lucide-react';
import { groupItemsForRegroup, type RegroupGroupDef } from '../../utils/liveRegroup';
import { ABRAZ_EASE, ABRAZ_SPRING_LAYOUT } from '../../lib/motionTokens';
import { GlassPillSelect, type GlassPillOption } from './GlassPillSelect';

export interface LiveRegroupProps<T> {
  items: readonly T[];
  getItemId: (item: T) => string;
  groups: RegroupGroupDef<T>[];
  activeGroupId: string;
  onGroupChange: (groupId: string) => void;
  renderItem: (item: T, index: number) => React.ReactNode;
  groupControlLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  fallbackGroupLabel?: string;
  layoutMode?: 'list' | 'grid';
  gridClassName?: string;
  className?: string;
  toolbarExtra?: React.ReactNode;
  testId?: string;
}

/**
 * ABRAZ LiveRegroup
 * Smoothly regroups rows or cards client-side (zero reload / zero extra DB queries)
 * using Framer Motion shared layout animations, blur/fade group headings, and
 * GlassPillSelect criteria picker.
 */
export function LiveRegroup<T>({
  items,
  getItemId,
  groups,
  activeGroupId,
  onGroupChange,
  renderItem,
  groupControlLabel = 'تجميع حسب',
  emptyTitle = 'لا توجد عناصر مطابقة حالياً',
  emptyDescription = 'جرّب تعديل خيارات البحث أو الفلترة لعرض النتائج.',
  fallbackGroupLabel = 'أخرى',
  layoutMode = 'list',
  gridClassName = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4',
  className = '',
  toolbarExtra,
  testId,
}: LiveRegroupProps<T>) {
  const prefersReduced = Boolean(useReducedMotion());

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === activeGroupId) || groups[0],
    [groups, activeGroupId]
  );

  const buckets = useMemo(() => {
    if (!activeGroup) return [];
    return groupItemsForRegroup(items, getItemId, activeGroup, fallbackGroupLabel);
  }, [items, getItemId, activeGroup, fallbackGroupLabel]);

  const selectOptions: GlassPillOption<string>[] = useMemo(
    () =>
      groups.map((g) => ({
        value: g.id,
        label: g.label,
      })),
    [groups]
  );

  return (
    <div className={`space-y-5 ${className}`} data-testid={testId}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Layers className="w-3.5 h-3.5 text-[#0F4C81]" />
            <span>{groupControlLabel}</span>
          </span>
          <GlassPillSelect
            options={selectOptions}
            value={activeGroup?.id || ''}
            onChange={onGroupChange}
            size="sm"
            ariaLabel={groupControlLabel}
            testId={testId ? `${testId}-select` : undefined}
          />
          <span className="text-xs text-slate-400 tabular-nums">
            · {items.length}
          </span>
        </div>
        {toolbarExtra && <div className="flex items-center gap-2">{toolbarExtra}</div>}
      </div>

      {/* Content */}
      {buckets.length === 0 ? (
        <motion.div
          initial={prefersReduced ? undefined : { opacity: 0, y: 8 }}
          animate={prefersReduced ? undefined : { opacity: 1, y: 0 }}
          className="rounded-2xl border border-dashed border-slate-200 bg-white/70 p-10 text-center space-y-1.5"
        >
          <p className="text-sm font-semibold text-[#0F294A]">{emptyTitle}</p>
          <p className="text-xs text-slate-500">{emptyDescription}</p>
        </motion.div>
      ) : (
        <LayoutGroup>
          <div className="space-y-6">
            <AnimatePresence initial={false} mode="popLayout">
              {buckets.map((bucket) => (
                <motion.section
                  key={`${activeGroup?.id || 'default'}:${bucket.key}`}
                  layout={prefersReduced ? false : 'position'}
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={prefersReduced ? { duration: 0.01 } : { duration: 0.24, ease: ABRAZ_EASE }}
                  className="space-y-3"
                >
                  <motion.div
                    initial={prefersReduced ? undefined : { opacity: 0, filter: 'blur(4px)' }}
                    animate={prefersReduced ? undefined : { opacity: 1, filter: 'blur(0px)' }}
                    transition={{ duration: 0.24, ease: ABRAZ_EASE }}
                    className="flex items-center justify-between gap-3 pb-2 border-b border-slate-200/80"
                  >
                    <h3 className="text-sm font-bold text-[#0F294A] flex items-center gap-2">
                      <span>{bucket.label}</span>
                      <span className="text-xs font-mono font-medium text-slate-400 tabular-nums">
                        {bucket.items.length}
                      </span>
                    </h3>
                  </motion.div>

                  <div className={layoutMode === 'grid' ? gridClassName : 'space-y-2.5'}>
                    {bucket.items.map((item, idx) => {
                      const itemId = getItemId(item);
                      return (
                        <motion.div
                          key={itemId}
                          layout={prefersReduced ? false : true}
                          layoutId={`live-regroup-item-${itemId}`}
                          transition={
                            prefersReduced
                              ? { duration: 0.01 }
                              : {
                                  layout: ABRAZ_SPRING_LAYOUT,
                                  opacity: { duration: 0.18 },
                                }
                          }
                          initial={prefersReduced ? undefined : { opacity: 0, y: 6 }}
                          animate={prefersReduced ? undefined : { opacity: 1, y: 0 }}
                        >
                          {renderItem(item, idx)}
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.section>
              ))}
            </AnimatePresence>
          </div>
        </LayoutGroup>
      )}
    </div>
  );
}
