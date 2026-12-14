'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { ParentEntityType } from '@/types/crm';
import { Star, Bell, BellOff, Loader2 } from 'lucide-react';

interface RecordFollowStarBarProps {
  entityType: ParentEntityType;
  entityId: string;
  entityLabel: string;
}

export default function RecordFollowStarBar({
  entityType,
  entityId,
  entityLabel,
}: RecordFollowStarBarProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const [starred, setStarred] = useState(false);
  const [following, setFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [busy, setBusy] = useState<'star' | 'follow' | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active || !user) return;
        setUserId(user.id);

        const [favRes, folRes] = await Promise.all([
          supabase
            .from('record_favorites')
            .select('id')
            .eq('user_id', user.id)
            .eq('entity_type', entityType)
            .eq('entity_id', entityId)
            .maybeSingle(),
          supabase
            .from('record_followers')
            .select('user_id')
            .eq('entity_type', entityType)
            .eq('entity_id', entityId),
        ]);

        if (!active) return;
        if (!favRes.error) {
          setStarred(Boolean(favRes.data));
        }
        if (!folRes.error && folRes.data) {
          const rows = folRes.data as { user_id: string }[];
          setFollowerCount(rows.length);
          setFollowing(rows.some((r) => r.user_id === user.id));
        }
        setReady(true);
      } catch {
        // Ignore if migration 017 has not been applied yet
      }
    })();
    return () => {
      active = false;
    };
  }, [entityType, entityId]);

  async function toggleStar() {
    if (!userId || busy) return;
    setBusy('star');
    const next = !starred;
    setStarred(next);
    try {
      const supabase = createClient();
      if (next) {
        const { error } = await supabase.from('record_favorites').upsert(
          {
            user_id: userId,
            entity_type: entityType,
            entity_id: entityId,
            entity_label: entityLabel || entityType,
          },
          { onConflict: 'user_id,entity_type,entity_id' }
        );
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('record_favorites')
          .delete()
          .eq('user_id', userId)
          .eq('entity_type', entityType)
          .eq('entity_id', entityId);
        if (error) throw error;
      }
      window.dispatchEvent(new Event('grawick-crm-favorites-change'));
    } catch {
      setStarred(!next);
    } finally {
      setBusy(null);
    }
  }

  async function toggleFollow() {
    if (!userId || busy) return;
    setBusy('follow');
    const next = !following;
    setFollowing(next);
    setFollowerCount((c) => Math.max(0, c + (next ? 1 : -1)));
    try {
      const supabase = createClient();
      if (next) {
        const { error } = await supabase.from('record_followers').upsert(
          {
            user_id: userId,
            entity_type: entityType,
            entity_id: entityId,
          },
          { onConflict: 'user_id,entity_type,entity_id' }
        );
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('record_followers')
          .delete()
          .eq('user_id', userId)
          .eq('entity_type', entityType)
          .eq('entity_id', entityId);
        if (error) throw error;
      }
    } catch {
      setFollowing(!next);
      setFollowerCount((c) => Math.max(0, c + (next ? -1 : 1)));
    } finally {
      setBusy(null);
    }
  }

  if (!ready) return null;

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={toggleStar}
        disabled={busy !== null}
        title={starred ? 'Remove from Favorites' : 'Add to Favorites'}
        className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded border transition-colors cursor-pointer ${
          starred
            ? 'bg-amber-50 text-amber-700 border-amber-300'
            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
        }`}
      >
        {busy === 'star' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Star className={`h-3.5 w-3.5 ${starred ? 'fill-amber-400 text-amber-500' : ''}`} />
        )}
        {starred ? 'Starred' : 'Star'}
      </button>

      <button
        type="button"
        onClick={toggleFollow}
        disabled={busy !== null}
        title={following ? 'Unfollow updates' : 'Follow updates on this record'}
        className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded border transition-colors cursor-pointer ${
          following
            ? 'bg-sky-50 text-[#286090] border-sky-300'
            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
        }`}
      >
        {busy === 'follow' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : following ? (
          <Bell className="h-3.5 w-3.5" />
        ) : (
          <BellOff className="h-3.5 w-3.5 text-slate-400" />
        )}
        {following ? 'Following' : 'Follow'}
        {followerCount > 0 && (
          <span className="text-[10px] px-1 rounded bg-slate-200/70 text-slate-700">
            {followerCount}
          </span>
        )}
      </button>
    </div>
  );
}
