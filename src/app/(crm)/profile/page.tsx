'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { buildCrmHtmlSignature } from '@/lib/email/signature';
import { useBranding } from '@/components/crm/BrandingThemeProvider';
import {
  User,
  Lock,
  Camera,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Mail,
  Save,
} from 'lucide-react';

const MAX_INPUT_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB raw input before 500x500 AVIF compression
const AVATAR_SIZE_PX = 500; // Standard 500x500 square avatar

async function validateImageMagicBytes(file: File): Promise<boolean> {
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  // JPEG: FF D8 FF
  if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return true;
  }
  // PNG: 89 50 4E 47
  if (
    header.length >= 8 &&
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47
  ) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    header.length >= 12 &&
    header[0] === 0x52 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x46 &&
    header[8] === 0x57 &&
    header[9] === 0x45 &&
    header[10] === 0x42 &&
    header[11] === 0x50
  ) {
    return true;
  }
  // AVIF: ....ftypavif / ....ftypavis
  if (
    header.length >= 12 &&
    header[4] === 0x66 &&
    header[5] === 0x74 &&
    header[6] === 0x79 &&
    header[7] === 0x70 &&
    header[8] === 0x61 &&
    header[9] === 0x76 &&
    header[10] === 0x69
  ) {
    return true;
  }
  return false;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

async function convertToSquareAvif(
  file: File
): Promise<{ blob: Blob; ext: 'avif' | 'webp'; mime: 'image/avif' | 'image/webp' }> {
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = Math.floor((bitmap.width - side) / 2);
    const sy = Math.floor((bitmap.height - side) / 2);

    const canvas = document.createElement('canvas');
    canvas.width = AVATAR_SIZE_PX;
    canvas.height = AVATAR_SIZE_PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, AVATAR_SIZE_PX, AVATAR_SIZE_PX);

    // Try AVIF first (Chrome/Edge/Firefox support AVIF encoding)
    const avifBlob = await canvasToBlob(canvas, 'image/avif', 0.8);
    if (avifBlob && avifBlob.type === 'image/avif') {
      return { blob: avifBlob, ext: 'avif', mime: 'image/avif' };
    }

    // Fallback to WebP if browser does not encode AVIF natively
    const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.85);
    if (webpBlob && webpBlob.type === 'image/webp') {
      return { blob: webpBlob, ext: 'webp', mime: 'image/webp' };
    }

    throw new Error('Could not convert image to AVIF/WebP in this browser.');
  } finally {
    bitmap.close();
  }
}

export default function ProfilePage() {
  const { branding } = useBranding();
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  const [userId, setUserId] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [signatureEnabled, setSignatureEnabled] = useState(true);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordErr, setPasswordErr] = useState('');

  const loadProfile = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authErr,
      } = await supabase.auth.getUser();
      if (authErr || !user) throw new Error(authErr?.message || 'Not authenticated');

      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('id, full_name, email, avatar_url, title, phone, signature_enabled')
        .eq('id', user.id)
        .maybeSingle();

      if (profErr) {
        // Fallback if migration 008 columns are not yet applied
        const { data: basicProf, error: basicErr } = await supabase
          .from('profiles')
          .select('id, full_name, email, avatar_url')
          .eq('id', user.id)
          .maybeSingle();
        if (basicErr) throw basicErr;
        setUserId(user.id);
        setEmail(basicProf?.email || user.email || '');
        setFullName(basicProf?.full_name || '');
        setAvatarUrl(basicProf?.avatar_url || null);
      } else {
        setUserId(user.id);
        setEmail(prof?.email || user.email || '');
        setFullName(prof?.full_name || '');
        setTitle(prof?.title || '');
        setPhone(prof?.phone || '');
        setAvatarUrl(prof?.avatar_url || null);
        setSignatureEnabled(prof?.signature_enabled !== false);
      }

      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load profile.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
          error: authErr,
        } = await supabase.auth.getUser();
        if (!active) return;
        if (authErr || !user) throw new Error(authErr?.message || 'Not authenticated');

        const { data: prof, error: profErr } = await supabase
          .from('profiles')
          .select('id, full_name, email, avatar_url, title, phone, signature_enabled')
          .eq('id', user.id)
          .maybeSingle();

        if (!active) return;
        if (profErr) {
          const { data: basicProf, error: basicErr } = await supabase
            .from('profiles')
            .select('id, full_name, email, avatar_url')
            .eq('id', user.id)
            .maybeSingle();
          if (!active) return;
          if (basicErr) throw basicErr;
          setUserId(user.id);
          setEmail(basicProf?.email || user.email || '');
          setFullName(basicProf?.full_name || '');
          setAvatarUrl(basicProf?.avatar_url || null);
        } else {
          setUserId(user.id);
          setEmail(prof?.email || user.email || '');
          setFullName(prof?.full_name || '');
          setTitle(prof?.title || '');
          setPhone(prof?.phone || '');
          setAvatarUrl(prof?.avatar_url || null);
          setSignatureEnabled(prof?.signature_enabled !== false);
        }

        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load profile.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const signaturePreviewHtml = useMemo(
    () =>
      buildCrmHtmlSignature({
        fullName: fullName || email || 'Team Member',
        email: email || 'member@yourcompany.com',
        title,
        phone,
        companyName: branding.companyName,
        companyDomain: branding.emailDomain,
      }),
    [fullName, email, title, phone, branding.companyName, branding.emailDomain]
  );

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setSavingProfile(true);
    setErrorMsg('');
    setProfileSuccess('');

    try {
      const supabase = createClient();
      const { error: profErr } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          title: title.trim() || null,
          phone: phone.trim() || null,
          signature_enabled: signatureEnabled,
        })
        .eq('id', userId);

      if (profErr) throw profErr;

      await supabase.auth.updateUser({
        data: { full_name: fullName.trim() },
      });

      setProfileSuccess('Profile and signature settings updated.');
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !userId) return;
    setErrorMsg('');
    setProfileSuccess('');

    if (file.size > MAX_INPUT_AVATAR_BYTES) {
      setErrorMsg('Input image must be 5 MB or smaller.');
      return;
    }

    const isValidImage = await validateImageMagicBytes(file);
    if (!isValidImage) {
      setErrorMsg('Invalid image file. Only JPEG, PNG, WebP, or AVIF photos are allowed.');
      return;
    }

    setUploadingAvatar(true);
    let previewUrl: string | null = null;

    try {
      const converted = await convertToSquareAvif(file);
      if (converted.blob.size > 1024 * 1024) {
        throw new Error('Compressed avatar exceeds 1 MB limit.');
      }

      previewUrl = URL.createObjectURL(converted.blob);
      setAvatarUrl(previewUrl);

      const supabase = createClient();
      const filePath = `${userId}/avatar.${converted.ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, converted.blob, {
          upsert: true,
          contentType: converted.mime,
          cacheControl: '3600',
        });

      if (uploadErr) throw uploadErr;

      const { data: pubData } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const cacheBustedUrl = `${pubData.publicUrl}?v=${Date.now()}`;

      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ avatar_url: cacheBustedUrl })
        .eq('id', userId);

      if (updateErr) throw updateErr;

      setAvatarUrl(cacheBustedUrl);
      setProfileSuccess(
        `Profile photo converted to 500×500 ${converted.ext.toUpperCase()} (${Math.max(1, Math.round(converted.blob.size / 1024))} KB) and uploaded.`
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to upload photo. Make sure migration 008 is applied in Supabase.'
      );
      await loadProfile();
    } finally {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setUploadingAvatar(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPasswordErr('');
    setPasswordMsg('');

    if (newPassword.length < 6) {
      setPasswordErr('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordErr('Passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg('Password updated successfully.');
    } catch (err) {
      setPasswordErr(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="bg-white border border-slate-200 rounded p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
        Loading profile...
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-4 flex items-center justify-between">
        <span className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </span>
        <button type="button" onClick={loadProfile} className="underline font-medium">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-lg font-semibold text-slate-800">My Profile &amp; Email Signature</h1>
        <p className="text-xs text-slate-500">
          Update your name, profile photo, password, and dynamic {branding.companyName} outbound email signature
        </p>
      </div>

      {profileSuccess && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded p-3">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{profileSuccess}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Profile Info + Avatar */}
      <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <User className="h-4 w-4 text-[#337ab7]" />
          <h2 className="text-sm font-semibold text-slate-800">Profile Details</h2>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={fullName || 'Avatar'}
                className="h-16 w-16 rounded-full object-cover border border-slate-200"
              />
            ) : (
              <div className="h-16 w-16 rounded-full bg-[#286090] text-white text-lg font-semibold flex items-center justify-center">
                {(fullName || email || 'G').trim().slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          <div className="space-y-1">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded cursor-pointer">
              {uploadingAvatar ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              {uploadingAvatar ? 'Uploading...' : 'Upload Profile Photo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleAvatarChange}
                disabled={uploadingAvatar}
                className="hidden"
              />
            </label>
            <p className="text-[11px] text-slate-400">
              Auto-cropped to 500×500 square AVIF before upload · Max 5 MB input
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Mark Davis"
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full px-3 py-1.5 border border-slate-200 rounded bg-slate-50 text-slate-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Job Title (shown in signature)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sales Executive"
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone (optional, shown in signature)
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +1 (555) 123-4567"
                className="w-full px-3 py-1.5 border border-slate-300 rounded"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={signatureEnabled}
              onChange={(e) => setSignatureEnabled(e.target.checked)}
              className="rounded border-slate-300"
            />
            Automatically attach dynamic {branding.companyName} email signature to my outbound emails
          </label>

          <div className="pt-1">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-1.5 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-medium px-4 py-2 rounded disabled:opacity-50"
            >
              {savingProfile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Profile
            </button>
          </div>
        </form>
      </div>

      {/* Live Image-Free Signature Preview */}
      <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#337ab7]" />
            <h2 className="text-sm font-semibold text-slate-800">
              Live Outbound Email Signature Preview
            </h2>
          </div>
          <span className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-medium">
            Zero Images · 100% HTML/CSS
          </span>
        </div>

        <p className="text-xs text-slate-500">
          This signature uses pure HTML/CSS typography (no external images), so Gmail and Outlook
          always display it cleanly without image blocking.
        </p>

        <div
          className="border border-slate-200 rounded bg-slate-50/50 p-4"
          dangerouslySetInnerHTML={{ __html: signaturePreviewHtml }}
        />
      </div>

      {/* Change Password */}
      <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Lock className="h-4 w-4 text-[#337ab7]" />
          <h2 className="text-sm font-semibold text-slate-800">Change Password</h2>
        </div>

        {passwordMsg && (
          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded p-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{passwordMsg}</span>
          </div>
        )}

        {passwordErr && (
          <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{passwordErr}</span>
          </div>
        )}

        <form onSubmit={handlePasswordChange} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6)"
            className="px-3 py-1.5 border border-slate-300 rounded"
          />
          <input
            type="password"
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className="px-3 py-1.5 border border-slate-300 rounded"
          />
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium px-4 py-2 rounded disabled:opacity-50"
          >
            {savingPassword ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
