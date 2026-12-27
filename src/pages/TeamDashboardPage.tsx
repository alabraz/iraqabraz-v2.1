import React, { useEffect, useState } from 'react';
import {
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Save,
  Shield,
  User,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { BrandMark } from '../components/BrandMark';
import { RevealSection } from '../components/MotionPrimitives';

/**
 * Dedicated /team/dashboard workspace strictly scoped to TEAM_MEMBER.
 * Cannot access Admin Panel, site settings, account creation, or other team members' private data.
 * Editable fields are strictly restricted to: fullName, avatarUrl, jobTitle, bio + own password.
 */
export const TeamDashboardPage: React.FC = () => {
  const { lang, teamToken, teamUser, updateTeamUserLocal, logoutTeam, navigate, showToast } =
    usePlatform();
  const ar = lang === 'ar';

  const [fullName, setFullName] = useState(teamUser?.fullName || '');
  const [avatarUrl, setAvatarUrl] = useState(teamUser?.avatarUrl || '');
  const [jobTitle, setJobTitle] = useState(teamUser?.jobTitle || '');
  const [bio, setBio] = useState(teamUser?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (!teamToken) {
      navigate('/team/login');
      return;
    }
    let active = true;
    const loadMe = async () => {
      try {
        const res = await fetch('/api/team/me', {
          headers: { Authorization: `Bearer ${teamToken}` },
        });
        if (res.status === 401 || res.status === 403) {
          await logoutTeam();
          navigate('/team/login');
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (active && data?.user) {
          updateTeamUserLocal(data.user);
          setFullName(data.user.fullName || '');
          setAvatarUrl(data.user.avatarUrl || '');
          setJobTitle(data.user.jobTitle || '');
          setBio(data.user.bio || '');
        }
      } catch {
        // keep current loaded data
      }
    };
    void loadMe();
    return () => {
      active = false;
    };
  }, [teamToken, navigate, logoutTeam, updateTeamUserLocal]);

  if (!teamToken || !teamUser) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-[#0F4C81]" />
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch('/api/team/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${teamToken}`,
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          avatarUrl: avatarUrl.trim(),
          jobTitle: jobTitle.trim(),
          bio: bio.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not update profile.');
      }
      if (data?.user) {
        updateTeamUserLocal(data.user);
      }
      showToast(
        ar ? 'تم تحديث بيانات ملفك الشخصي بنجاح.' : 'Profile updated successfully.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast(
        ar ? 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.' : 'Password must be at least 8 characters.',
        'error'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast(
        ar ? 'كلمتا المرور غير متطابقتين.' : 'New passwords do not match.',
        'error'
      );
      return;
    }
    setSavingPwd(true);
    try {
      const res = await fetch('/api/team/me/password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${teamToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not change password.');
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast(
        ar ? 'تم تغيير كلمة المرور بنجاح.' : 'Password updated successfully.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Password change failed.', 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header Bar */}
        <RevealSection immediate className="abraz-surface-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
              {avatarUrl ? (
                <img src={avatarUrl} alt={fullName || teamUser.username} className="w-full h-full object-cover" />
              ) : (
                <User className="w-7 h-7 text-[#0F4C81]" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-xl font-bold text-[#0F294A]">
                  {teamUser.fullName || teamUser.username}
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#0F4C81] border border-blue-200">
                  <Shield className="w-3 h-3" />
                  <span>TEAM_MEMBER</span>
                </span>
              </div>
              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500">
                <span dir="ltr">@{teamUser.username}</span>
                <span aria-hidden="true">·</span>
                <span dir="ltr" className="inline-flex items-center gap-1">
                  <Mail className="w-3 h-3" />
                  {teamUser.email}
                </span>
                {teamUser.jobTitle && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{teamUser.jobTitle}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <BrandMark size="sm" framed />
            <button
              type="button"
              onClick={async () => {
                await logoutTeam();
                navigate('/team/login');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-[#DC2626] text-xs font-semibold text-slate-700 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{ar ? 'تسجيل الخروج' : 'Sign Out'}</span>
            </button>
          </div>
        </RevealSection>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Editable Personal Profile Form */}
          <RevealSection immediate className="lg:col-span-2 abraz-surface-card rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#0F294A]">
                {ar ? 'تعديل البيانات الشخصية المصرّح بها' : 'Editable Profile Details'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {ar
                  ? 'يمكنك تحديث اسمك وصورتك ومسمّاك الوظيفي والنبذة التعريفية فقط. البريد والصلاحية وحالة الحساب تُدار من قِبل الإدارة.'
                  : 'You may update your name, photo URL, position, and bio only. Role, status, and email are managed by administrators.'}
              </p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#0F294A]">
                    {ar ? 'الاسم الكامل' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F294A]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#0F294A]">
                    {ar ? 'المسمى الوظيفي' : 'Position / Job Title'}
                  </label>
                  <input
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F294A]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#0F294A]">
                  {ar ? 'رابط الصورة الشخصية (اختياري)' : 'Avatar URL (Optional)'}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F294A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#0F294A]">
                  {ar ? 'نبذة تعريفية قصيرة' : 'Short Bio'}
                </label>
                <textarea
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F294A]"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors disabled:opacity-55"
              >
                {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{ar ? 'حفظ التعديلات' : 'Save Changes'}</span>
              </button>
            </form>
          </RevealSection>

          {/* Password Change Card */}
          <RevealSection immediate className="abraz-surface-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0F4C81]" />
              <h2 className="text-base font-bold text-[#0F294A]">
                {ar ? 'تغيير كلمة المرور' : 'Change Password'}
              </h2>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#0F294A]">
                  {ar ? 'كلمة المرور الحالية' : 'Current Password'}
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#0F294A]">
                  {ar ? 'كلمة المرور الجديدة' : 'New Password'}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#0F294A]">
                  {ar ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Password'}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={savingPwd}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0F4C81] hover:bg-[#0F294A] text-white text-xs font-semibold transition-colors disabled:opacity-55"
              >
                {savingPwd && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{ar ? 'تحديث كلمة المرور' : 'Update Password'}</span>
              </button>
            </form>
          </RevealSection>
        </div>
      </div>
    </div>
  );
};
