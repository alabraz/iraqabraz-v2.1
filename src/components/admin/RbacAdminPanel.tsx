import React, { useEffect, useState } from 'react';
import { Lock, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import type { Language, RbacRoleDefinition } from '../../types/platform';
import { adminFetch } from './adminTypes';

interface RbacAdminPanelProps {
  lang: Language;
  token: string;
  initialRoles: RbacRoleDefinition[];
  onSaved: (roles: RbacRoleDefinition[]) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const KNOWN_SCOPES = [
  '*',
  'analytics',
  'requests',
  'payments',
  'team',
  'courses',
  'library',
  'services',
  'systems',
  'portfolio',
  'pricing',
  'content',
  'contact',
  'recruitment',
];

export const RbacAdminPanel: React.FC<RbacAdminPanelProps> = ({
  lang,
  token,
  initialRoles,
  onSaved,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [roles, setRoles] = useState<RbacRoleDefinition[]>(initialRoles);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRoles(initialRoles);
  }, [initialRoles]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await adminFetch<RbacRoleDefinition[]>('/api/admin/rbac-roles', token, {
        method: 'PUT',
        body: JSON.stringify(roles),
      });
      setRoles(saved);
      onSaved(saved);
      showToast(ar ? 'تم حفظ مصفوفة الصلاحيات والأدوار بنجاح.' : 'RBAC role matrix saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="p-4 rounded-xl border border-amber-300/60 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 flex items-start gap-3">
        <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold text-slate-950 dark:text-white">
            {ar
              ? 'حوكمة الأمان: مصفوفة صلاحيات تنظيمية مع حصر تسجيل الدخول بالمشرف العام الوحيد'
              : 'Security Perimeter: Governance Matrix With Sole SUPER_ADMIN Enforcement'}
          </div>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            {ar
              ? 'تحدد هذه المصفوفة قوالب الصلاحيات التنظيمية المعيارية لكل نطاق عمل، بينما يبقى تسجيل الدخول للوحة الإدارة محصوراً حصرياً بحساب SUPER_ADMIN الوحيد في Supabase Auth.'
              : 'This matrix defines canonical operational capability roles for auditing and future scoped delegations. Active authentication remains strictly restricted to the sole Supabase SUPER_ADMIN account.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-950 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-cyan-500" />
          <span>{ar ? 'مصفوفة الأدوار والصلاحيات (RBAC)' : 'Role-Based Access Control (RBAC) Matrix'}</span>
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setRoles((prev) => [
                ...prev,
                {
                  id: `role-${Date.now()}`,
                  code: 'editor',
                  nameAr: 'دور تنظيمي جديد',
                  nameEn: 'Custom Governance Role',
                  descriptionAr: 'نطاق عمل مخصص',
                  descriptionEn: 'Scoped operational template',
                  permissions: ['content'],
                  isSystem: false,
                },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{ar ? 'إضافة دور' : 'Add Role Template'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-cyan-600 text-white font-semibold disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? '...' : ar ? 'حفظ المصفوفة' : 'Save Matrix'}</span>
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {roles.map((roleItem, idx) => (
          <div
            key={roleItem.id}
            className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-slate-400 mb-0.5">{ar ? 'اسم الدور (عربي)' : 'Name (AR)'}</label>
                <input
                  value={roleItem.nameAr}
                  onChange={(e) => {
                    const next = [...roles];
                    next[idx] = { ...roleItem, nameAr: e.target.value };
                    setRoles(next);
                  }}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-slate-400 mb-0.5">{ar ? 'اسم الدور (إنجليزي)' : 'Name (EN)'}</label>
                <input
                  value={roleItem.nameEn}
                  onChange={(e) => {
                    const next = [...roles];
                    next[idx] = { ...roleItem, nameEn: e.target.value };
                    setRoles(next);
                  }}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[10px] text-slate-400 mb-0.5">{ar ? 'الوصف' : 'Description'}</label>
                <input
                  value={ar ? roleItem.descriptionAr : roleItem.descriptionEn}
                  onChange={(e) => {
                    const next = [...roles];
                    next[idx] = ar
                      ? { ...roleItem, descriptionAr: e.target.value }
                      : { ...roleItem, descriptionEn: e.target.value };
                    setRoles(next);
                  }}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="sm:col-span-1 flex justify-end pt-3">
                {!roleItem.isSystem && (
                  <button
                    type="button"
                    onClick={() => setRoles((prev) => prev.filter((r) => r.id !== roleItem.id))}
                    className="p-1.5 text-rose-500"
                    aria-label="Delete role"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-semibold text-slate-500 mb-2">
                {ar ? 'الصلاحيات الممنوحة لهذا الدور:' : 'Granted Capability Scopes:'}
              </div>
              <div className="flex flex-wrap gap-2">
                {KNOWN_SCOPES.map((scope) => {
                  const active = roleItem.permissions.includes(scope);
                  return (
                    <button
                      key={scope}
                      type="button"
                      disabled={roleItem.code === 'super_admin' && scope === '*'}
                      onClick={() => {
                        const nextPerms = active
                          ? roleItem.permissions.filter((p) => p !== scope)
                          : [...roleItem.permissions, scope];
                        const next = [...roles];
                        next[idx] = { ...roleItem, permissions: nextPerms };
                        setRoles(next);
                      }}
                      className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] transition-colors ${
                        active
                          ? 'bg-cyan-600 text-white border-cyan-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {scope}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
