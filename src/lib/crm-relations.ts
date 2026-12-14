import type { SupabaseClient } from '@supabase/supabase-js';
import type { ParentEntityType, Profile } from '@/types/crm';

export interface RelatedOption {
  id: string;
  label: string;
}

export type RelatedRecordsMap = Record<ParentEntityType, RelatedOption[]>;
export type ProfileOption = Pick<Profile, 'id' | 'full_name' | 'email'>;

export const PARENT_ENTITY_TYPES: ParentEntityType[] = [
  'Account',
  'Contact',
  'Lead',
  'Opportunity',
];

export const EMPTY_RELATED_MAP: RelatedRecordsMap = {
  Account: [],
  Contact: [],
  Lead: [],
  Opportunity: [],
};

interface RelationsCacheEntry {
  data: { related: RelatedRecordsMap; profiles: ProfileOption[] };
  expiresAt: number;
}

const RELATIONS_CACHE_TTL_MS = 60_000;
let relationsCache: RelationsCacheEntry | null = null;
let inFlightRelations: Promise<{ related: RelatedRecordsMap; profiles: ProfileOption[] }> | null =
  null;

export function invalidateActivityRelationsCache(): void {
  relationsCache = null;
}

export async function fetchActivityRelations(
  supabase: SupabaseClient,
  options?: { force?: boolean }
): Promise<{
  related: RelatedRecordsMap;
  profiles: ProfileOption[];
}> {
  const now = Date.now();
  if (!options?.force && relationsCache && relationsCache.expiresAt > now) {
    return relationsCache.data;
  }

  if (!options?.force && inFlightRelations) {
    return inFlightRelations;
  }

  inFlightRelations = (async () => {
    const [accRes, conRes, leadRes, oppRes, profRes] = await Promise.all([
      supabase.from('accounts').select('id, name').order('name', { ascending: true }).limit(250),
      supabase
        .from('contacts')
        .select('id, first_name, last_name, account_id')
        .order('last_name', { ascending: true })
        .limit(250),
      supabase
        .from('leads')
        .select('id, first_name, last_name, company')
        .order('last_name', { ascending: true })
        .limit(250),
      supabase
        .from('opportunities')
        .select('id, name')
        .order('name', { ascending: true })
        .limit(250),
      supabase
        .from('profiles')
        .select('id, full_name, email')
        .order('full_name', { ascending: true })
        .limit(100),
    ]);

    const accountsList = (accRes.data || []) as { id: string; name: string }[];
    const accountNameMap = new Map(accountsList.map((a) => [a.id, a.name]));

    const related: RelatedRecordsMap = {
      Account: accountsList.map((a) => ({
        id: a.id,
        label: a.name,
      })),
      Contact: (
        (conRes.data || []) as {
          id: string;
          first_name: string;
          last_name: string;
          account_id: string | null;
        }[]
      ).map((c) => {
        const fullName = `${c.first_name} ${c.last_name}`.trim();
        const companyName = c.account_id ? accountNameMap.get(c.account_id) : undefined;
        return {
          id: c.id,
          label: companyName ? `${fullName} — ${companyName}` : fullName,
        };
      }),
      Lead: (
        (leadRes.data || []) as {
          id: string;
          first_name: string;
          last_name: string;
          company: string | null;
        }[]
      ).map((l) => ({
        id: l.id,
        label: `${`${l.first_name} ${l.last_name}`.trim()}${l.company ? ` (${l.company})` : ''}`,
      })),
      Opportunity: ((oppRes.data || []) as { id: string; name: string }[]).map((o) => ({
        id: o.id,
        label: o.name,
      })),
    };

    const result = {
      related,
      profiles: (profRes.data as ProfileOption[]) || [],
    };

    relationsCache = {
      data: result,
      expiresAt: Date.now() + RELATIONS_CACHE_TTL_MS,
    };

    return result;
  })();

  try {
    return await inFlightRelations;
  } finally {
    inFlightRelations = null;
  }
}

export function resolveRelatedEntity(
  parentType: ParentEntityType | null,
  parentId: string | null,
  related: RelatedRecordsMap
): { type: ParentEntityType; label: string; href: string } | null {
  if (!parentType || !parentId) return null;
  const found = related[parentType]?.find((item) => item.id === parentId);
  const label = found?.label || `${parentType} record`;

  let href = '/contacts';
  if (parentType === 'Account') href = `/accounts/${parentId}`;
  else if (parentType === 'Lead') href = `/leads/${parentId}`;
  else if (parentType === 'Opportunity') href = `/opportunities/${parentId}`;

  return { type: parentType, label, href };
}
