'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRealtimeRefresh } from '@/lib/supabase/use-realtime';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import { extractCleanReplyText } from '@/lib/email/clean-reply';
import type { Campaign, EmailRecord, EmailTemplate, ParentEntityType } from '@/types/crm';
import {
  EMPTY_RELATED_MAP,
  PARENT_ENTITY_TYPES,
  fetchActivityRelations,
  type RelatedRecordsMap,
} from '@/lib/crm-relations';
import {
  Send,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Mail,
  MailOpen,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Reply,
  Trash2,
  Inbox,
  Star,
  FileEdit,
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Layers,
  Search,
  RefreshCw,
  ArrowLeft,
  Save,
  CheckSquare,
  Square,
  SlidersHorizontal,
} from 'lucide-react';

interface ProfileOption {
  id: string;
  full_name: string;
  email: string;
}

interface CrmRecipientOption {
  label: string;
  email: string;
  source: 'Contact' | 'Lead';
}

type MailFolder = 'inbox' | 'starred' | 'sent' | 'drafts' | 'failed' | 'archived' | 'all';
type SortOrder = 'newest' | 'oldest' | 'unread_first';

function isEmailRead(em: EmailRecord): boolean {
  if (typeof em.is_read === 'boolean') return em.is_read;
  return em.direction === 'Outbound';
}

function isEmailStarred(em: EmailRecord): boolean {
  return Boolean(em.is_starred);
}

function isEmailArchived(em: EmailRecord): boolean {
  return Boolean(em.is_archived);
}

function normalizeSubject(subject: string): string {
  return subject.replace(/^(re|fwd|fw):\s*/gi, '').trim().toLowerCase();
}

function formatSmartDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) return 'Yesterday';

  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function getInitial(text: string): string {
  const cleaned = text.replace(/<[^>]+>/g, '').trim();
  return (cleaned.charAt(0) || '?').toUpperCase();
}

function getSnippet(body: string, direction?: string): string {
  const clean = direction === 'Inbound' ? extractCleanReplyText(body) : body;
  return clean.replace(/\s+/g, ' ').trim().slice(0, 110);
}

export default function EmailsPage() {
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [campaigns, setCampaigns] = useState<Pick<Campaign, 'id' | 'name'>[]>([]);
  const [crmRecipients, setCrmRecipients] = useState<CrmRecipientOption[]>([]);
  const [related, setRelated] = useState<RelatedRecordsMap>(EMPTY_RELATED_MAP);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserEmail, setCurrentUserEmail] = useState('');
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sendSuccess, setSendSuccess] = useState('');

  // Folder, search, sort & selection state
  const [activeFolder, setActiveFolder] = useState<MailFolder>('inbox');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [memberFilter, setMemberFilter] = useState<string>('ALL');
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());

  // Compose & Inline Reply state
  const [composeOpen, setComposeOpen] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearingFailed, setClearingFailed] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [toInput, setToInput] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [parentType, setParentType] = useState<ParentEntityType | ''>('');
  const [parentId, setParentId] = useState('');

  // Inline quick reply state
  const [quickReplyBody, setQuickReplyBody] = useState('');
  const [sendingQuickReply, setSendingQuickReply] = useState(false);

  const profileMap = useMemo(
    () => new Map(profiles.map((p) => [p.id, p])),
    [profiles]
  );

  const isSuperAdmin = isSuperAdminUser({
    role: currentUserId ? (profileMap.get(currentUserId) as { role?: string } | undefined)?.role : null,
    email: currentUserEmail,
  });

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) {
      setStatus('loading');
    } else {
      setRefreshing(true);
    }
    setErrorMsg('');
    try {
      const supabase = createClient();
      const [authRes, emRes, tplRes, campRes, contactsRes, leadsRes, relData] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('emails').select('*').order('created_at', { ascending: false }).limit(250),
        supabase.from('email_templates').select('*').order('name', { ascending: true }),
        supabase.from('campaigns').select('id, name').order('name', { ascending: true }),
        supabase
          .from('contacts')
          .select('first_name, last_name, email')
          .not('email', 'is', null)
          .order('last_name', { ascending: true }),
        supabase
          .from('leads')
          .select('first_name, last_name, email')
          .not('email', 'is', null)
          .neq('status', 'Converted')
          .order('last_name', { ascending: true }),
        fetchActivityRelations(supabase),
      ]);
      if (emRes.error) throw emRes.error;
      setCurrentUserId(authRes.data.user?.id || null);
      setCurrentUserEmail(authRes.data.user?.email || '');
      setEmails((emRes.data as EmailRecord[]) || []);
      setTemplates((tplRes.data as EmailTemplate[]) || []);
      setProfiles(relData.profiles);
      setRelated(relData.related);
      setCampaigns((campRes.data as Pick<Campaign, 'id' | 'name'>[]) || []);

      const recs: CrmRecipientOption[] = [];
      const seenEmails = new Set<string>();
      for (const c of (contactsRes.data || []) as { first_name: string; last_name: string; email: string | null }[]) {
        const normalizedEmail = c.email?.trim().toLowerCase();
        if (normalizedEmail && !seenEmails.has(normalizedEmail)) {
          seenEmails.add(normalizedEmail);
          recs.push({
            label: `${c.first_name} ${c.last_name}`.trim(),
            email: c.email!.trim(),
            source: 'Contact',
          });
        }
      }
      for (const l of (leadsRes.data || []) as { first_name: string; last_name: string; email: string | null }[]) {
        const normalizedEmail = l.email?.trim().toLowerCase();
        if (normalizedEmail && !seenEmails.has(normalizedEmail)) {
          seenEmails.add(normalizedEmail);
          recs.push({
            label: `${l.first_name} ${l.last_name}`.trim(),
            email: l.email!.trim(),
            source: 'Lead',
          });
        }
      }
      setCrmRecipients(recs);
      setStatus('idle');
    } catch (err) {
      if (!silent) {
        setStatus('error');
      }
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load emails.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const [authRes, emRes, tplRes, campRes, contactsRes, leadsRes, relData] = await Promise.all([
          supabase.auth.getUser(),
          supabase.from('emails').select('*').order('created_at', { ascending: false }).limit(250),
          supabase.from('email_templates').select('*').order('name', { ascending: true }),
          supabase.from('campaigns').select('id, name').order('name', { ascending: true }),
          supabase
            .from('contacts')
            .select('first_name, last_name, email')
            .not('email', 'is', null)
            .order('last_name', { ascending: true }),
          supabase
            .from('leads')
            .select('first_name, last_name, email')
            .not('email', 'is', null)
            .order('last_name', { ascending: true }),
          fetchActivityRelations(supabase),
        ]);
        if (!active) return;
        if (emRes.error) throw emRes.error;
        setCurrentUserId(authRes.data.user?.id || null);
        setCurrentUserEmail(authRes.data.user?.email || '');
        setEmails((emRes.data as EmailRecord[]) || []);
        setTemplates((tplRes.data as EmailTemplate[]) || []);
        setProfiles(relData.profiles);
        setRelated(relData.related);
        setCampaigns((campRes.data as Pick<Campaign, 'id' | 'name'>[]) || []);

        const recs: CrmRecipientOption[] = [];
        for (const c of (contactsRes.data || []) as { first_name: string; last_name: string; email: string | null }[]) {
          if (c.email) {
            recs.push({
              label: `${c.first_name} ${c.last_name}`.trim(),
              email: c.email,
              source: 'Contact',
            });
          }
        }
        for (const l of (leadsRes.data || []) as { first_name: string; last_name: string; email: string | null }[]) {
          if (l.email) {
            recs.push({
              label: `${l.first_name} ${l.last_name}`.trim(),
              email: l.email,
              source: 'Lead',
            });
          }
        }
        setCrmRecipients(recs);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load emails.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSilentRefresh = useCallback(() => {
    void fetchAll(true);
  }, [fetchAll]);

  const rtStatus = useRealtimeRefresh({
    tables: ['emails'],
    onRefresh: handleSilentRefresh,
    debounceMs: 250,
    channelKey: 'emails-workspace',
  });

  // Scope emails by Super Admin member filter first so folder counts reflect active view
  const memberScopedEmails = useMemo(() => {
    if (!isSuperAdmin || memberFilter === 'ALL') return emails;
    return emails.filter((em) => em.created_by === memberFilter);
  }, [emails, isSuperAdmin, memberFilter]);

  const folderCounts = useMemo(() => {
    let inboxTotal = 0;
    let inboxUnread = 0;
    let starred = 0;
    let sent = 0;
    let drafts = 0;
    let failed = 0;
    let archived = 0;

    for (const em of memberScopedEmails) {
      const arch = isEmailArchived(em);
      if (arch) {
        archived += 1;
        continue;
      }
      if (isEmailStarred(em)) starred += 1;
      if (em.status === 'Draft') {
        drafts += 1;
      } else if (em.status === 'Failed') {
        failed += 1;
      } else if (em.direction === 'Inbound') {
        inboxTotal += 1;
        if (!isEmailRead(em)) inboxUnread += 1;
      } else if (em.direction === 'Outbound' && em.status === 'Sent') {
        sent += 1;
      }
    }

    return {
      inboxTotal,
      inboxUnread,
      starred,
      sent,
      drafts,
      failed,
      archived,
      all: memberScopedEmails.length,
    };
  }, [memberScopedEmails]);

  const filteredEmails = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = memberScopedEmails.filter((em) => {
      const arch = isEmailArchived(em);
      switch (activeFolder) {
        case 'inbox':
          if (arch || em.direction !== 'Inbound' || em.status === 'Draft') return false;
          if (unreadOnly && isEmailRead(em)) return false;
          break;
        case 'starred':
          if (arch || !isEmailStarred(em)) return false;
          break;
        case 'sent':
          if (arch || em.direction !== 'Outbound' || em.status !== 'Sent') return false;
          break;
        case 'drafts':
          if (arch || em.status !== 'Draft') return false;
          break;
        case 'failed':
          if (arch || em.status !== 'Failed') return false;
          break;
        case 'archived':
          if (!arch) return false;
          break;
        case 'all':
          break;
      }

      if (q) {
        const hay = `${em.subject} ${em.from_email} ${em.to_email} ${em.body}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortOrder === 'unread_first') {
        const aRead = isEmailRead(a) ? 1 : 0;
        const bRead = isEmailRead(b) ? 1 : 0;
        if (aRead !== bRead) return aRead - bRead;
      }
      const timeA = new Date(a.created_at).getTime();
      const timeB = new Date(b.created_at).getTime();
      return sortOrder === 'oldest' ? timeA - timeB : timeB - timeA;
    });
    return sorted;
  }, [memberScopedEmails, activeFolder, unreadOnly, searchQuery, sortOrder]);

  const selectedEmail = useMemo(
    () => emails.find((e) => e.id === selectedEmailId) || null,
    [emails, selectedEmailId]
  );

  // Group related messages into a Gmail-style conversation thread
  const conversationThread = useMemo(() => {
    if (!selectedEmail) return [];
    const baseSubj = normalizeSubject(selectedEmail.subject);
    const counterparty = (
      selectedEmail.direction === 'Inbound' ? selectedEmail.from_email : selectedEmail.to_email
    ).toLowerCase();

    const relatedMsgs = memberScopedEmails.filter((em) => {
      if (em.id === selectedEmail.id) return true;
      if (selectedEmail.in_reply_to && em.message_id === selectedEmail.in_reply_to) return true;
      if (selectedEmail.message_id && em.in_reply_to === selectedEmail.message_id) return true;
      if (baseSubj && normalizeSubject(em.subject) === baseSubj) {
        const emCounterparty = (em.direction === 'Inbound' ? em.from_email : em.to_email).toLowerCase();
        if (emCounterparty === counterparty) return true;
      }
      return false;
    });

    return relatedMsgs.sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  }, [selectedEmail, memberScopedEmails]);

  const threadCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const em of memberScopedEmails) {
      const subj = normalizeSubject(em.subject);
      const cp = (em.direction === 'Inbound' ? em.from_email : em.to_email).toLowerCase();
      const key = `${cp}::${subj}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [memberScopedEmails]);

  async function updateEmailFlags(
    ids: string[],
    patch: Partial<Pick<EmailRecord, 'is_read' | 'is_starred' | 'is_archived'>>
  ) {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    // Optimistic update
    setEmails((prev) =>
      prev.map((em) => (idSet.has(em.id) ? { ...em, ...patch } : em))
    );

    try {
      const supabase = createClient();
      const { error } = await supabase.from('emails').update(patch).in('id', ids);
      if (error) {
        // If migration 012 hasn't been applied yet, surface a clear non-blocking message
        if (error.message.includes('column') || error.code === '42703') {
          setErrorMsg(
            'Run migration 012_enable_crm_realtime.sql in Supabase to persist Read/Star/Archive flags.'
          );
        } else {
          setErrorMsg(error.message);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update email.');
    }
  }

  function handleSelectEmail(em: EmailRecord) {
    if (em.status === 'Draft') {
      // Open draft directly in compose modal
      setEditingDraftId(em.id);
      setToInput(em.to_email || '');
      setSubject(em.subject === '(No Subject)' ? '' : em.subject);
      setBody(em.body || '');
      setCampaignId(em.campaign_id || '');
      setParentType((em.parent_type as ParentEntityType) || '');
      setParentId(em.parent_id || '');
      setComposeOpen(true);
      return;
    }

    setSelectedEmailId(em.id);
    setQuickReplyBody('');
    if (!isEmailRead(em)) {
      void updateEmailFlags([em.id], { is_read: true });
    }
  }

  function resetComposeForm() {
    setEditingDraftId(null);
    setToInput('');
    setSubject('');
    setBody('');
    setCampaignId('');
    setParentType('');
    setParentId('');
  }

  function openNewCompose() {
    resetComposeForm();
    setComposeOpen(true);
  }

  function handleReply(em: EmailRecord) {
    const replyTarget = em.direction === 'Inbound' ? em.from_email : em.to_email;
    const replySubject = em.subject.toLowerCase().startsWith('re:') ? em.subject : `Re: ${em.subject}`;
    setEditingDraftId(null);
    setToInput(replyTarget);
    setSubject(replySubject);
    setBody('');
    setParentType((em.parent_type as ParentEntityType) || '');
    setParentId(em.parent_id || '');
    setComposeOpen(true);
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setErrorMsg('');
    setSendSuccess('');

    const recipients = toInput
      .split(/[,;\s]+/)
      .map((r) => r.trim())
      .filter(Boolean);

    try {
      const res = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipients,
          subject,
          body,
          campaignId: campaignId || null,
          parentType: parentType && parentId ? parentType : null,
          parentId: parentType && parentId ? parentId : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to send email.');

      // If this was sent from an existing Draft, remove the Draft row
      if (editingDraftId) {
        const supabase = createClient();
        await supabase.from('emails').delete().eq('id', editingDraftId);
      }

      setSendSuccess(`Sent to ${recipients.length} recipient(s).`);
      resetComposeForm();
      setComposeOpen(false);
      await fetchAll(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Send failed.');
    } finally {
      setSending(false);
    }
  }

  async function handleSaveDraft() {
    if (!toInput.trim() && !subject.trim() && !body.trim()) return;
    setSavingDraft(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const payload = {
        subject: subject.trim() || '(No Subject)',
        from_email: currentUserEmail || 'draft@crm.local',
        to_email: toInput.trim() || '(No Recipient)',
        body: body.trim() || '',
        status: 'Draft' as const,
        direction: 'Outbound' as const,
        campaign_id: campaignId || null,
        parent_type: parentType && parentId ? parentType : null,
        parent_id: parentType && parentId ? parentId : null,
        created_by: currentUserId,
      };

      if (editingDraftId) {
        const { error } = await supabase.from('emails').update(payload).eq('id', editingDraftId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('emails').insert(payload);
        if (error) throw error;
      }

      setSendSuccess('Saved to Drafts.');
      resetComposeForm();
      setComposeOpen(false);
      setActiveFolder('drafts');
      await fetchAll(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setSavingDraft(false);
    }
  }

  async function handleQuickReplySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEmail || !quickReplyBody.trim()) return;
    setSendingQuickReply(true);
    setErrorMsg('');
    setSendSuccess('');

    const replyTarget =
      selectedEmail.direction === 'Inbound' ? selectedEmail.from_email : selectedEmail.to_email;
    const replySubject = selectedEmail.subject.toLowerCase().startsWith('re:')
      ? selectedEmail.subject
      : `Re: ${selectedEmail.subject}`;

    try {
      const res = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipients: [replyTarget],
          subject: replySubject,
          body: quickReplyBody.trim(),
          parentType: selectedEmail.parent_type || null,
          parentId: selectedEmail.parent_id || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to send reply.');

      setQuickReplyBody('');
      setSendSuccess(`Reply sent to ${replyTarget}.`);
      await fetchAll(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reply failed.');
    } finally {
      setSendingQuickReply(false);
    }
  }

  async function handleDeleteEmail(id: string) {
    if (!confirm('Delete this email permanently?')) return;
    setDeletingId(id);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const { error } = await supabase.from('emails').delete().eq('id', id);
      if (error) throw error;
      setEmails((cur) => cur.filter((e) => e.id !== id));
      setCheckedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (selectedEmailId === id) setSelectedEmailId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete email.');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleClearFailed() {
    const failedIds = memberScopedEmails
      .filter((e) => e.status === 'Failed' && !isEmailArchived(e))
      .map((e) => e.id);
    if (failedIds.length === 0) return;
    if (!confirm(`Delete ${failedIds.length} failed email log(s) permanently?`)) return;
    setClearingFailed(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const { error } = await supabase.from('emails').delete().in('id', failedIds);
      if (error) throw error;
      const idSet = new Set(failedIds);
      setEmails((cur) => cur.filter((e) => !idSet.has(e.id)));
      if (selectedEmailId && idSet.has(selectedEmailId)) setSelectedEmailId(null);
      setSendSuccess(`Deleted ${failedIds.length} failed email(s).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete failed emails.');
    } finally {
      setClearingFailed(false);
    }
  }

  async function handleBulkDelete() {
    const ids = Array.from(checkedIds);
    if (ids.length === 0) return;
    if (!confirm(`Delete ${ids.length} selected email(s) permanently?`)) return;
    setBulkBusy(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const { error } = await supabase.from('emails').delete().in('id', ids);
      if (error) throw error;
      const idSet = new Set(ids);
      setEmails((cur) => cur.filter((e) => !idSet.has(e.id)));
      if (selectedEmailId && idSet.has(selectedEmailId)) setSelectedEmailId(null);
      setCheckedIds(new Set());
      setSendSuccess(`Deleted ${ids.length} email(s).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bulk delete failed.');
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkFlag(
    patch: Partial<Pick<EmailRecord, 'is_read' | 'is_archived'>>
  ) {
    const ids = Array.from(checkedIds);
    if (ids.length === 0) return;
    setBulkBusy(true);
    await updateEmailFlags(ids, patch);
    setCheckedIds(new Set());
    setBulkBusy(false);
  }

  const allVisibleChecked =
    filteredEmails.length > 0 && filteredEmails.every((e) => checkedIds.has(e.id));

  function toggleSelectAll() {
    if (allVisibleChecked) {
      setCheckedIds(new Set());
    } else {
      setCheckedIds(new Set(filteredEmails.map((e) => e.id)));
    }
  }

  function toggleCheck(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const folderItems: Array<{
    key: MailFolder;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count: number;
    badge?: number;
    accent?: string;
  }> = [
    {
      key: 'inbox',
      label: 'Inbox',
      icon: Inbox,
      count: folderCounts.inboxTotal,
      badge: folderCounts.inboxUnread,
      accent: 'text-[#337ab7]',
    },
    {
      key: 'starred',
      label: 'Starred',
      icon: Star,
      count: folderCounts.starred,
      accent: 'text-amber-500',
    },
    {
      key: 'sent',
      label: 'Sent',
      icon: Send,
      count: folderCounts.sent,
      accent: 'text-emerald-600',
    },
    {
      key: 'drafts',
      label: 'Drafts',
      icon: FileEdit,
      count: folderCounts.drafts,
      accent: 'text-slate-600',
    },
    {
      key: 'failed',
      label: 'Failed',
      icon: AlertTriangle,
      count: folderCounts.failed,
      accent: 'text-rose-600',
    },
    {
      key: 'archived',
      label: 'Archived',
      icon: Archive,
      count: folderCounts.archived,
      accent: 'text-slate-500',
    },
    {
      key: 'all',
      label: 'All Mail',
      icon: Layers,
      count: folderCounts.all,
      accent: 'text-indigo-600',
    },
  ];

  return (
    <div className="space-y-3">
      {/* Top Alerts */}
      {sendSuccess && (
        <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded px-3 py-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {sendSuccess}
          </span>
          <button type="button" onClick={() => setSendSuccess('')} className="text-emerald-600 hover:text-emerald-800">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded px-3 py-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => fetchAll(false)} className="underline font-medium">
              Retry
            </button>
            <button type="button" onClick={() => setErrorMsg('')} className="text-rose-500 hover:text-rose-700">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Gmail / EspoCRM 3-Pane Container */}
      <div className="bg-white border border-slate-200 rounded-md shadow-xs overflow-hidden flex flex-col lg:flex-row min-h-[calc(100vh-135px)]">
        {/* LEFT PANE: Folder Sidebar */}
        <aside className="w-full lg:w-56 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 flex flex-col">
          <div className="p-3 border-b border-slate-200/80">
            <button
              type="button"
              onClick={openNewCompose}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#337ab7] hover:bg-[#286090] text-white text-xs font-semibold px-3 py-2.5 rounded shadow-xs transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              Compose Email
            </button>
          </div>

          {/* Folders List */}
          <nav className="p-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible flex-1">
            {folderItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeFolder === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveFolder(item.key);
                    setCheckedIds(new Set());
                    setSelectedEmailId(null);
                  }}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded text-xs font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[#337ab7]/12 text-[#23527c] font-semibold'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-[#337ab7]' : item.accent || 'text-slate-500'}`} />
                    {item.label}
                  </span>
                  <span className="flex items-center gap-1">
                    {item.badge && item.badge > 0 ? (
                      <span className="bg-[#337ab7] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">
                        {item.badge}
                      </span>
                    ) : item.count > 0 ? (
                      <span
                        className={`text-[11px] ${
                          item.key === 'failed'
                            ? 'text-rose-600 font-semibold'
                            : 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Footer: Live Realtime Status + Clear Failed */}
          <div className="p-2.5 border-t border-slate-200/80 space-y-2">
            {folderCounts.failed > 0 && activeFolder === 'failed' && (
              <button
                type="button"
                onClick={handleClearFailed}
                disabled={clearingFailed}
                className="w-full inline-flex items-center justify-center gap-1.5 bg-white border border-rose-300 hover:bg-rose-50 text-rose-700 text-[11px] font-medium px-2.5 py-1.5 rounded disabled:opacity-50"
              >
                {clearingFailed ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Trash2 className="h-3 w-3" />
                )}
                Clear All Failed ({folderCounts.failed})
              </button>
            )}

            <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${
                    rtStatus === 'live'
                      ? 'bg-emerald-500 animate-pulse'
                      : rtStatus === 'error'
                        ? 'bg-rose-500'
                        : 'bg-amber-400'
                  }`}
                />
                {rtStatus === 'live'
                  ? 'Realtime Live'
                  : rtStatus === 'error'
                    ? 'Sync Offline'
                    : 'Connecting...'}
              </span>
              <button
                type="button"
                onClick={() => fetchAll(true)}
                disabled={refreshing}
                title="Sync now"
                className="p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-200/60"
              >
                <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin text-[#337ab7]' : ''}`} />
              </button>
            </div>
          </div>
        </aside>

        {/* CENTER PANE: Email List */}
        <section
          className={`${
            selectedEmail ? 'hidden lg:flex' : 'flex'
          } flex-col w-full lg:w-[390px] xl:w-[440px] shrink-0 border-r border-slate-200`}
        >
          {/* List Search & Sort Toolbar */}
          <div className="p-2.5 border-b border-slate-200 space-y-2 bg-white">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${activeFolder}...`}
                className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-200 rounded bg-slate-50 focus:bg-white focus:outline-none focus:border-[#337ab7]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5">
              {/* Bulk Select & Actions */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  title={allVisibleChecked ? 'Deselect all' : 'Select all'}
                  className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded"
                >
                  {allVisibleChecked ? (
                    <CheckSquare className="h-3.5 w-3.5 text-[#337ab7]" />
                  ) : (
                    <Square className="h-3.5 w-3.5" />
                  )}
                </button>

                {checkedIds.size > 0 ? (
                  <div className="flex items-center gap-1 pl-1 border-l border-slate-200">
                    <span className="text-[11px] font-medium text-slate-600 mr-0.5">
                      {checkedIds.size}
                    </span>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkFlag({ is_read: true })}
                      title="Mark as read"
                      className="p-1 text-slate-600 hover:text-[#337ab7] hover:bg-slate-100 rounded"
                    >
                      <MailOpen className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkFlag({ is_read: false })}
                      title="Mark as unread"
                      className="p-1 text-slate-600 hover:text-[#337ab7] hover:bg-slate-100 rounded"
                    >
                      <Mail className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() =>
                        handleBulkFlag({ is_archived: activeFolder !== 'archived' })
                      }
                      title={activeFolder === 'archived' ? 'Move to Inbox' : 'Archive'}
                      className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
                    >
                      {activeFolder === 'archived' ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={handleBulkDelete}
                      title="Delete selected"
                      className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  activeFolder === 'inbox' && (
                    <button
                      type="button"
                      onClick={() => setUnreadOnly((v) => !v)}
                      className={`text-[11px] px-2 py-0.5 rounded border transition-colors ${
                        unreadOnly
                          ? 'bg-[#337ab7] text-white border-[#337ab7]'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Unread only
                    </button>
                  )
                )}
              </div>

              {/* Sort & Super Admin Member Filter */}
              <div className="flex items-center gap-1.5">
                <div className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <SlidersHorizontal className="h-3 w-3" />
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                    className="text-[11px] border border-slate-200 rounded px-1.5 py-0.5 bg-white text-slate-700 focus:outline-none focus:border-[#337ab7]"
                  >
                    <option value="newest">Newest</option>
                    <option value="oldest">Oldest</option>
                    <option value="unread_first">Unread First</option>
                  </select>
                </div>

                {isSuperAdmin && profiles.length > 0 && (
                  <select
                    value={memberFilter}
                    onChange={(e) => setMemberFilter(e.target.value)}
                    title="Filter by team member"
                    className="text-[11px] border border-slate-200 rounded px-1.5 py-0.5 bg-white text-slate-700 max-w-[115px] truncate focus:outline-none focus:border-[#337ab7]"
                  >
                    <option value="ALL">All Team</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name || p.email}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </div>

          {/* Email Rows */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {status === 'loading' ? (
              <div className="p-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-[#337ab7]" />
                Loading mailbox...
              </div>
            ) : filteredEmails.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Mail className="h-8 w-8 text-slate-300 mx-auto" />
                <p className="text-xs font-medium text-slate-600">
                  No emails in {folderItems.find((f) => f.key === activeFolder)?.label}
                </p>
                <p className="text-[11px] text-slate-400">
                  {searchQuery
                    ? 'Try a different search keyword.'
                    : 'New incoming emails will appear here automatically in realtime.'}
                </p>
              </div>
            ) : (
              filteredEmails.map((em) => {
                const read = isEmailRead(em);
                const starred = isEmailStarred(em);
                const isSelected = selectedEmailId === em.id;
                const isChecked = checkedIds.has(em.id);
                const owner = em.created_by ? profileMap.get(em.created_by) : null;
                const counterparty = em.direction === 'Inbound' ? em.from_email : em.to_email;
                const threadKey = `${counterparty.toLowerCase()}::${normalizeSubject(em.subject)}`;
                const threadCount = threadCountMap.get(threadKey) || 1;

                return (
                  <div
                    key={em.id}
                    onClick={() => handleSelectEmail(em)}
                    className={`group px-3 py-2.5 cursor-pointer transition-colors border-l-2 ${
                      isSelected
                        ? 'bg-sky-50/90 border-l-[#337ab7]'
                        : !read
                          ? 'bg-white border-l-[#337ab7]/60 hover:bg-slate-50'
                          : 'bg-slate-50/30 border-l-transparent hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {/* Checkbox + Star */}
                      <div
                        className="flex items-center gap-1 pt-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => toggleCheck(em.id)}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          {isChecked ? (
                            <CheckSquare className="h-3.5 w-3.5 text-[#337ab7]" />
                          ) : (
                            <Square className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateEmailFlags([em.id], { is_starred: !starred })}
                          title={starred ? 'Remove star' : 'Star email'}
                          className="text-slate-300 hover:text-amber-500"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              starred ? 'fill-amber-400 text-amber-400' : ''
                            }`}
                          />
                        </button>
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {!read && (
                              <span className="h-2 w-2 rounded-full bg-[#337ab7] shrink-0" />
                            )}
                            <span
                              className={`text-xs truncate ${
                                !read ? 'font-bold text-slate-900' : 'font-medium text-slate-700'
                              }`}
                            >
                              {em.direction === 'Outbound' ? `To: ${em.to_email}` : em.from_email}
                            </span>
                            {threadCount > 1 && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-200/80 text-slate-600 shrink-0">
                                {threadCount}
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[10px] whitespace-nowrap shrink-0 ${
                              !read ? 'font-semibold text-[#337ab7]' : 'text-slate-400'
                            }`}
                          >
                            {formatSmartDate(em.created_at)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 mt-0.5">
                          <p
                            className={`text-xs truncate ${
                              !read ? 'font-semibold text-slate-800' : 'text-slate-700'
                            }`}
                          >
                            {em.subject || '(No Subject)'}
                          </p>
                        </div>

                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {em.status === 'Failed' && em.error_message
                            ? `Error: ${em.error_message}`
                            : getSnippet(em.body, em.direction)}
                        </p>

                        {/* Compact Badges */}
                        <div className="flex flex-wrap items-center gap-1 mt-1.5">
                          {em.status === 'Draft' && (
                            <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 border border-amber-200">
                              Draft
                            </span>
                          )}
                          {em.status === 'Failed' && (
                            <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200">
                              Failed
                            </span>
                          )}
                          {activeFolder === 'all' && em.status !== 'Failed' && em.status !== 'Draft' && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                              {em.direction === 'Inbound' ? (
                                <ArrowDownLeft className="h-2.5 w-2.5 text-indigo-600" />
                              ) : (
                                <ArrowUpRight className="h-2.5 w-2.5 text-emerald-600" />
                              )}
                              {em.direction === 'Inbound' ? 'Inbox' : 'Sent'}
                            </span>
                          )}
                          {em.parent_type && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-50 text-[#286090] border border-sky-200/80">
                              {em.parent_type}
                            </span>
                          )}
                          {isSuperAdmin && owner && (
                            <span className="text-[10px] text-slate-400 truncate max-w-[120px]">
                              · {owner.full_name || owner.email}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* RIGHT PANE: Reading & Thread View */}
        <main
          className={`${
            selectedEmail ? 'flex' : 'hidden lg:flex'
          } flex-1 flex-col bg-slate-50/40 min-w-0`}
        >
          {!selectedEmail ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="h-12 w-12 rounded-full bg-sky-50 border border-sky-100 flex items-center justify-center mb-3">
                <Mail className="h-6 w-6 text-[#337ab7]" />
              </div>
              <h2 className="text-sm font-semibold text-slate-700">
                Select an email to read
              </h2>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Click any message on the left to inspect the full conversation thread and reply inline.
              </p>
              <div className="grid grid-cols-3 gap-3 mt-6 w-full max-w-sm">
                <div className="bg-white border border-slate-200 rounded p-2.5">
                  <div className="text-base font-bold text-[#337ab7]">{folderCounts.inboxUnread}</div>
                  <div className="text-[11px] text-slate-500">Unread Inbox</div>
                </div>
                <div className="bg-white border border-slate-200 rounded p-2.5">
                  <div className="text-base font-bold text-emerald-600">{folderCounts.sent}</div>
                  <div className="text-[11px] text-slate-500">Sent</div>
                </div>
                <div className="bg-white border border-slate-200 rounded p-2.5">
                  <div className="text-base font-bold text-slate-700">{folderCounts.drafts}</div>
                  <div className="text-[11px] text-slate-500">Drafts</div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Reading Pane Header */}
              <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedEmailId(null)}
                    className="lg:hidden p-1.5 text-slate-500 hover:bg-slate-100 rounded"
                    title="Back to list"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <h2 className="text-sm font-semibold text-slate-800 truncate">
                    {selectedEmail.subject || '(No Subject)'}
                  </h2>
                  {selectedEmail.parent_type && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-sky-50 text-[#286090] border border-sky-200 shrink-0">
                      {selectedEmail.parent_type}
                    </span>
                  )}
                  {conversationThread.length > 1 && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                      {conversationThread.length} messages
                    </span>
                  )}
                </div>

                {/* Reading Pane Actions */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateEmailFlags([selectedEmail.id], {
                        is_starred: !isEmailStarred(selectedEmail),
                      })
                    }
                    title={isEmailStarred(selectedEmail) ? 'Unstar' : 'Star'}
                    className="p-1.5 text-slate-500 hover:text-amber-500 hover:bg-slate-100 rounded"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        isEmailStarred(selectedEmail) ? 'fill-amber-400 text-amber-400' : ''
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateEmailFlags([selectedEmail.id], {
                        is_read: !isEmailRead(selectedEmail),
                      })
                    }
                    title={isEmailRead(selectedEmail) ? 'Mark as unread' : 'Mark as read'}
                    className="p-1.5 text-slate-500 hover:text-[#337ab7] hover:bg-slate-100 rounded"
                  >
                    {isEmailRead(selectedEmail) ? (
                      <Mail className="h-4 w-4" />
                    ) : (
                      <MailOpen className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextArch = !isEmailArchived(selectedEmail);
                      void updateEmailFlags([selectedEmail.id], { is_archived: nextArch });
                      if (nextArch && activeFolder !== 'all') setSelectedEmailId(null);
                    }}
                    title={isEmailArchived(selectedEmail) ? 'Move to Inbox' : 'Archive'}
                    className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded"
                  >
                    {isEmailArchived(selectedEmail) ? (
                      <ArchiveRestore className="h-4 w-4" />
                    ) : (
                      <Archive className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReply(selectedEmail)}
                    title="Reply in full composer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded ml-1"
                  >
                    <Reply className="h-3.5 w-3.5" />
                    Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteEmail(selectedEmail.id)}
                    disabled={deletingId === selectedEmail.id}
                    title="Delete email"
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded disabled:opacity-50"
                  >
                    {deletingId === selectedEmail.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Conversation Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {conversationThread.map((msg) => {
                  const isInbound = msg.direction === 'Inbound';
                  return (
                    <div
                      key={msg.id}
                      className={`bg-white border rounded-md shadow-2xs overflow-hidden ${
                        msg.id === selectedEmail.id
                          ? 'border-[#337ab7]/40'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                              isInbound
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-sky-100 text-[#286090]'
                            }`}
                          >
                            {getInitial(msg.from_email)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-slate-800 truncate">
                                {msg.from_email}
                              </span>
                              <span
                                className={`text-[10px] font-medium px-1.5 py-0.2 rounded border ${
                                  msg.status === 'Sent'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : msg.status === 'Received'
                                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                      : msg.status === 'Failed'
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {msg.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">
                              To: {msg.to_email}
                              {msg.reply_to_email ? ` · Reply-To: ${msg.reply_to_email}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                          {new Date(msg.created_at).toLocaleString()}
                        </span>
                      </div>

                      {msg.error_message && (
                        <div className="mx-4 mt-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-2.5">
                          <span className="font-semibold">Delivery Error:</span> {msg.error_message}
                        </div>
                      )}

                      <div className="p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {msg.direction === 'Inbound'
                          ? extractCleanReplyText(msg.body)
                          : msg.body}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Inline Reply Box */}
              <form
                onSubmit={handleQuickReplySubmit}
                className="p-3 bg-white border-t border-slate-200 space-y-2"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    Quick reply to{' '}
                    <strong className="text-slate-700">
                      {selectedEmail.direction === 'Inbound'
                        ? selectedEmail.from_email
                        : selectedEmail.to_email}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleReply(selectedEmail)}
                    className="text-[#337ab7] hover:underline font-medium"
                  >
                    Open Full Composer
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={quickReplyBody}
                  onChange={(e) => setQuickReplyBody(e.target.value)}
                  placeholder="Write a quick reply..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded bg-slate-50 focus:bg-white focus:outline-none focus:border-[#337ab7] resize-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={sendingQuickReply || !quickReplyBody.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                  >
                    {sendingQuickReply ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Send Reply
                  </button>
                </div>
              </form>
            </>
          )}
        </main>
      </div>

      {/* Compose / Mass Email Modal */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">
                {editingDraftId ? 'Edit Draft Email' : 'Compose / Mass Email'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setComposeOpen(false);
                  resetComposeForm();
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSend} className="p-5 space-y-3 text-sm">
              {templates.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Load Email Template (Optional)
                  </label>
                  <select
                    onChange={(e) => {
                      const tpl = templates.find((t) => t.id === e.target.value);
                      if (tpl) {
                        setSubject(tpl.subject);
                        setBody(tpl.body);
                      }
                    }}
                    defaultValue=""
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    <option value="">-- Select Template --</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    To (comma-separated for Mass Email) *
                  </label>
                  {crmRecipients.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const chosen = e.target.value;
                        if (!chosen) return;
                        const existing = toInput
                          .split(/[,;\s]+/)
                          .map((x) => x.trim().toLowerCase())
                          .filter(Boolean);
                        if (!existing.includes(chosen.toLowerCase())) {
                          setToInput((prev) => (prev.trim() ? `${prev.trim()}, ${chosen}` : chosen));
                        }
                        e.target.value = '';
                      }}
                      className="text-[11px] border border-slate-300 rounded px-2 py-0.5 bg-white text-slate-700 max-w-[210px]"
                    >
                      <option value="">+ Pick Contact / Lead</option>
                      {crmRecipients.map((r, idx) => (
                        <option key={`${r.source}-${r.email}-${idx}`} value={r.email}>
                          [{r.source}] {r.label} ({r.email})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <input
                  type="text"
                  required
                  value={toInput}
                  onChange={(e) => setToInput(e.target.value)}
                  placeholder="client1@example.com, client2@example.com"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Campaign
                  </label>
                  <select
                    value={campaignId}
                    onChange={(e) => setCampaignId(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    <option value="">None</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Related Type
                  </label>
                  <select
                    value={parentType}
                    onChange={(e) => {
                      setParentType(e.target.value as ParentEntityType | '');
                      setParentId('');
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    <option value="">Auto-match</option>
                    {PARENT_ENTITY_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Related Record
                  </label>
                  <select
                    value={parentId}
                    disabled={!parentType}
                    onChange={(e) => setParentId(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white text-xs disabled:bg-slate-50 disabled:text-slate-400"
                  >
                    <option value="">{!parentType ? 'Auto' : `Select ${parentType}...`}</option>
                    {(parentType ? related[parentType] : []).map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Message *</label>
                <textarea
                  rows={6}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={savingDraft || sending}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 hover:bg-slate-50 rounded text-slate-700 disabled:opacity-50"
                >
                  {savingDraft ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Draft
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setComposeOpen(false);
                      resetComposeForm();
                    }}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                  >
                    {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    Send Email
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
