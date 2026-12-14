'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { KbArticle } from '@/types/crm';
import { Plus, Loader2, AlertCircle, X, Trash2, BookOpen, FolderTree, Search } from 'lucide-react';

export default function KnowledgeBasePage() {
  const [articles, setArticles] = useState<KbArticle[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [body, setBody] = useState('');
  const [portalVisible, setPortalVisible] = useState(true);

  const fetchArticles = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setErrorMsg('');
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('kb_articles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      setArticles((data as KbArticle[]) || []);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load articles.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('kb_articles')
          .select('*')
          .order('created_at', { ascending: false });
        if (!active) return;
        if (error) throw error;
        setArticles((data as KbArticle[]) || []);
        setStatus('idle');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load articles.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from('kb_articles').insert({
        title: title.trim(),
        category: category.trim() || 'General',
        body: body.trim(),
        is_published: true,
        is_portal_visible: portalVisible,
        created_by: user?.id ?? null,
      });
      if (error) throw error;
      setTitle('');
      setBody('');
      setModalOpen(false);
      await fetchArticles(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create article.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this article?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('kb_articles').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setArticles((cur) => cur.filter((a) => a.id !== id));
  }

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of articles) {
      const cat = a.category?.trim() || 'General';
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((a) => {
      const cat = a.category?.trim() || 'General';
      if (selectedCategory !== 'ALL' && cat !== selectedCategory) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.body.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [articles, selectedCategory, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Knowledge Base</h1>
          <p className="text-xs text-slate-500">Internal SOPs &amp; Customer Portal help articles</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-56">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search articles..."
              className="w-full h-[32px] pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-md focus:border-[#286090]"
            />
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-[#286090] hover:bg-[#204d74] text-white text-xs font-medium px-3 py-2 rounded-md cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Article
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded p-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => fetchArticles(false)} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {status === 'loading' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-4 animate-pulse">
          <div className="bg-white border border-slate-200 rounded-md p-3 h-48 space-y-2">
            <div className="h-3.5 w-24 bg-slate-200 rounded" />
            <div className="h-7 bg-slate-100 rounded" />
            <div className="h-7 bg-slate-100 rounded" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-md p-4 h-36 space-y-2">
                <div className="h-4 w-44 bg-slate-200 rounded" />
                <div className="h-3 w-full bg-slate-100 rounded" />
                <div className="h-3 w-3/4 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-4 items-start">
          {/* EspoCRM-style Left Category Tree */}
          <aside className="bg-white border border-[#e2e6ea] rounded-md overflow-hidden">
            <div className="px-3 py-2 bg-[#f8f9fb] border-b border-[#e2e6ea] flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <FolderTree className="h-3.5 w-3.5 text-[#286090]" />
              Categories
            </div>
            <div className="p-1.5 space-y-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded transition-colors cursor-pointer ${
                  selectedCategory === 'ALL'
                    ? 'bg-[#eef4fb] text-[#1f4e78] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>Top Level (All)</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600">
                  {articles.length}
                </span>
              </button>
              {categories.map(([cat, count]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`w-full flex items-center justify-between pl-5 pr-2.5 py-1.5 rounded transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#eef4fb] text-[#1f4e78] font-semibold'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{cat}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600">
                    {count}
                  </span>
                </button>
              ))}
            </div>
          </aside>

          {/* Articles Grid */}
          {filteredArticles.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-xs text-slate-400">
              No Knowledge Base articles match this category or search.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredArticles.map((a) => (
                <div key={a.id} className="bg-white border border-slate-200 rounded-md shadow-xs p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-[#286090] shrink-0" />
                      <div>
                        <h3 className="text-sm font-semibold text-slate-800">{a.title}</h3>
                        <p className="text-[11px] text-slate-500">
                          {a.category} · {a.is_portal_visible ? 'Portal Visible' : 'Internal Only'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(a.id)}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 whitespace-pre-wrap">{a.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-800">Create Knowledge Base Article</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Content *</label>
                <textarea
                  rows={5}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={portalVisible}
                  onChange={(e) => setPortalVisible(e.target.checked)}
                />
                Visible in Customer Portal
              </label>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#337ab7] hover:bg-[#286090] text-white rounded disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Publish Article
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
