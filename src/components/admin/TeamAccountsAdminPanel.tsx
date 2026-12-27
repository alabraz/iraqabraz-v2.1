import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { LiveRegroup } from '../ui/LiveRegroup';
import { GlassModal } from '../MotionPrimitives';
import { GlassPillSelect } from '../ui/GlassPillSelect';

interface ManagedTeamAccount {
  id: string;
  authUserId: string | null;
  username: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  jobTitle: string;
  bio: string;
  status: 'active' | 'suspended' | 'archived';
  createdAt?: string;
}

export const TeamAccountsAdminPanel: React.FC = () => {
  const { authToken, lang, showToast } = usePlatform();
  const ar = lang === 'ar';

  const [accounts, setAccounts] = useState<ManagedTeamAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [groupBy, setGroupBy] = useState('status');
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    username: '',
    password: '',
    jobTitle: '',
    bio: '',
    avatarUrl: '',
    status: 'active' as 'active' | 'suspended',
  });

  const loadAccounts = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/team-accounts', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || (ar ? 'تعذر تحميل حسابات الفريق.' : 'Could not load team accounts.'));
        setAccounts([]);
        return;
      }
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
    } catch {
      setErrorMsg(ar ? 'خطأ في الاتصال بالخادم.' : 'Network error loading accounts.');
    } finally {
      setLoading(false);
    }
  }, [authToken, ar]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setCreating(true);
    try {
      const res = await fetch('/api/admin/team-accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Could not create team account.');
      showToast(
        ar ? 'تم إنشاء حساب عضو الفريق بنجاح.' : 'Team member account created.',
        'success'
      );
      setForm({
        fullName: '',
        email: '',
        username: '',
        password: '',
        jobTitle: '',
        bio: '',
        avatarUrl: '',
        status: 'active',
      });
      setCreateOpen(false);
      await loadAccounts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Creation failed.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (acc: ManagedTeamAccount) => {
    if (!authToken) return;
    const nextStatus = acc.status === 'active' ? 'suspended' : 'active';
    try {
      const res = await fetch(`/api/admin/team-accounts/${encodeURIComponent(acc.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Status update failed.');
      showToast(
        nextStatus === 'active'
          ? ar ? 'تم تفعيل الحساب.' : 'Account activated.'
          : ar ? 'تم إيقاف الحساب.' : 'Account suspended.',
        'success'
      );
      await loadAccounts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed.', 'error');
    }
  };

  const groups = useMemo(
    () => [
      {
        id: 'status',
        label: ar ? 'الحالة' : 'Status',
        getKey: (item: ManagedTeamAccount) => item.status || 'active',
        getGroupLabel: (k: string) =>
          k === 'active'
            ? ar ? 'نشط' : 'Active'
            : k === 'suspended'
            ? ar ? 'موقوف' : 'Suspended'
            : ar ? 'مؤرشف' : 'Archived',
      },
      {
        id: 'jobTitle',
        label: ar ? 'المسمى الوظيفي' : 'Position',
        getKey: (item: ManagedTeamAccount) => item.jobTitle || (ar ? 'غير محدد' : 'Unassigned'),
      },
      {
        id: 'date',
        label: ar ? 'تاريخ الإنشاء' : 'Date',
        getKey: (item: ManagedTeamAccount) =>
          item.createdAt ? item.createdAt.slice(0, 7) : ar ? 'غير مؤرخ' : 'Undated',
      },
    ],
    [ar]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0F294A] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0F4C81]" />
            <span>{ar ? 'إدارة حسابات الفريق (TEAM_MEMBER)' : 'Team Accounts Management'}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {ar
              ? 'إنشاء الحسابات يتم حصرياً من لوحة الإدارة عبر Supabase Auth مع عزل كامل عن صلاحيات SUPER_ADMIN.'
              : 'Accounts are provisioned exclusively by SUPER_ADMIN via Supabase Auth with strict RBAC isolation.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAccounts()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F294A]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{ar ? 'تحديث' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{ar ? 'إنشاء حساب عضو' : 'Create Account'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex items-center justify-center text-slate-500 gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin text-[#0F4C81]" />
          <span>{ar ? 'جارٍ تحميل الحسابات...' : 'Loading team accounts...'}</span>
        </div>
      ) : (
        <LiveRegroup
          items={accounts}
          getItemId={(a) => a.id}
          groups={groups}
          activeGroupId={groupBy}
          onGroupChange={setGroupBy}
          groupControlLabel={ar ? 'تجميع حسب' : 'Group by'}
          emptyTitle={ar ? 'لا توجد حسابات فريق بعد' : 'No team accounts yet'}
          emptyDescription={
            ar
              ? 'اضغط على "إنشاء حساب عضو" لإضافة حساب TEAM_MEMBER جديد.'
              : 'Click "Create Account" to provision a new TEAM_MEMBER.'
          }
          renderItem={(acc) => (
            <div className="abraz-surface-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                  {acc.avatarUrl ? (
                    <img src={acc.avatarUrl} alt={acc.fullName} className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-5 h-5 text-[#0F4C81]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-[#0F294A] truncate">{acc.fullName}</span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                        acc.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-red-50 text-[#DC2626] border-red-200'
                      }`}
                    >
                      {acc.status === 'active' ? (ar ? 'نشط' : 'Active') : (ar ? 'موقوف' : 'Suspended')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 flex items-center flex-wrap gap-x-2">
                    <span dir="ltr">@{acc.username || '—'}</span>
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="truncate">{acc.email}</span>
                    {acc.jobTitle && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{acc.jobTitle}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleToggleStatus(acc)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 transition-colors ${
                  acc.status === 'active'
                    ? 'border-red-200 text-[#DC2626] hover:bg-red-50'
                    : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                {acc.status === 'active' ? <Ban className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>
                  {acc.status === 'active'
                    ? ar ? 'إيقاف الحساب' : 'Suspend'
                    : ar ? 'تفعيل الحساب' : 'Activate'}
                </span>
              </button>
            </div>
          )}
        />
      )}

      <GlassModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={ar ? 'إنشاء حساب عضو فريق' : 'Create Team Account'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleCreate} className="p-6 space-y-4">
          <h3 className="text-base font-bold text-[#0F294A]">
            {ar ? 'إنشاء حساب عضو فريق جديد' : 'New TEAM_MEMBER Account'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#0F294A]">{ar ? 'الاسم الكامل *' : 'Full Name *'}</label>
              <input
                required
                type="text"
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#0F294A]">{ar ? 'اسم المستخدم *' : 'Username *'}</label>
              <input
                required
                dir="ltr"
                type="text"
                value={form.username}
                onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                placeholder="ali.karim"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#0F294A]">{ar ? 'البريد الإلكتروني *' : 'Email *'}</label>
              <input
                required
                dir="ltr"
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#0F294A]">{ar ? 'كلمة المرور *' : 'Password *'}</label>
              <input
                required
                minLength={8}
                type="password"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#0F294A]">{ar ? 'المسمى الوظيفي' : 'Position'}</label>
              <input
                type="text"
                value={form.jobTitle}
                onChange={(e) => setForm((p) => ({ ...p, jobTitle: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#0F294A]">{ar ? 'الحالة' : 'Status'}</label>
              <GlassPillSelect
                value={form.status}
                onChange={(v) => setForm((p) => ({ ...p, status: v as 'active' | 'suspended' }))}
                options={[
                  { value: 'active', label: ar ? 'نشط' : 'Active' },
                  { value: 'suspended', label: ar ? 'موقوف' : 'Suspended' },
                ]}
                size="sm"
                className="w-full"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#0F294A]">{ar ? 'رابط الصورة (اختياري)' : 'Avatar URL (Optional)'}</label>
            <input
              dir="ltr"
              type="url"
              value={form.avatarUrl}
              onChange={(e) => setForm((p) => ({ ...p, avatarUrl: e.target.value }))}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#0F294A]">{ar ? 'نبذة قصيرة' : 'Short Bio'}</label>
            <textarea
              rows={2}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
            >
              {ar ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold disabled:opacity-55"
            >
              {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{ar ? 'إنشاء الحساب' : 'Create'}</span>
            </button>
          </div>
        </form>
      </GlassModal>
    </div>
  );
};
