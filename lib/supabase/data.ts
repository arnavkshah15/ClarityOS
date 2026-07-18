/**
 * Supabase data access for ClarityOS habit state.
 * All methods require an authenticated session (anonymous is fine).
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ContractAudit,
  ExcuseAnalysis,
  FrictionPayload,
  UrgeLog,
  UserProfile,
} from '@/types/habit';
import {
  profileFromRow,
  profileToRow,
  urgeLogFromRow,
  urgeLogToRow,
  type ProfileRow,
  type UrgeLogRow,
} from '@/lib/supabase/mappers';

export type RemoteHabitSnapshot = {
  userId: string;
  profile: UserProfile | null;
  logs: UrgeLog[];
  lastFriction: FrictionPayload | null;
  lastExcuseAnalysis: ExcuseAnalysis | null;
  lastContractAudit: ContractAudit | null;
};

/**
 * Return the current signed-in user id.
 * Does NOT create anonymous sessions — use the login/signup UI instead.
 */
export async function ensureAuthUser(
  client: SupabaseClient
): Promise<{ userId: string } | { error: string }> {
  const { data: sessionData, error: sessionError } =
    await client.auth.getSession();
  if (sessionError) {
    return { error: sessionError.message };
  }
  if (sessionData.session?.user?.id) {
    return { userId: sessionData.session.user.id };
  }
  return {
    error: 'Not signed in. Please log in or create an account.',
  };
}

export async function fetchHabitSnapshot(
  client: SupabaseClient,
  userId: string
): Promise<RemoteHabitSnapshot | { error: string }> {
  const [profileRes, logsRes] = await Promise.all([
    client.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
    client
      .from('urge_logs')
      .select('*')
      .eq('user_id', userId)
      .order('timestamp', { ascending: true }),
  ]);

  if (profileRes.error) return { error: profileRes.error.message };
  if (logsRes.error) return { error: logsRes.error.message };

  const row = profileRes.data as ProfileRow | null;
  const logs = ((logsRes.data as UrgeLogRow[]) ?? []).map(urgeLogFromRow);

  if (!row) {
    return {
      userId,
      profile: null,
      logs,
      lastFriction: null,
      lastExcuseAnalysis: null,
      lastContractAudit: null,
    };
  }

  return {
    userId,
    profile: profileFromRow(row),
    logs,
    lastFriction: row.last_friction ?? null,
    lastExcuseAnalysis: row.last_excuse_analysis ?? null,
    lastContractAudit: row.last_contract_audit ?? null,
  };
}

export async function upsertProfile(
  client: SupabaseClient,
  userId: string,
  profile: UserProfile,
  extras?: {
    lastFriction?: FrictionPayload | null;
    lastExcuseAnalysis?: ExcuseAnalysis | null;
    lastContractAudit?: ContractAudit | null;
  }
): Promise<{ error?: string }> {
  const base = profileToRow(userId, { ...profile, id: userId });
  const payload = {
    ...base,
    last_friction: extras?.lastFriction ?? undefined,
    last_excuse_analysis: extras?.lastExcuseAnalysis ?? undefined,
    last_contract_audit: extras?.lastContractAudit ?? undefined,
    updated_at: new Date().toISOString(),
  };

  // Remove undefined keys so we don't wipe jsonb columns accidentally
  const cleaned = Object.fromEntries(
    Object.entries(payload).filter(([, v]) => v !== undefined)
  );

  const { error } = await client.from('profiles').upsert(cleaned, {
    onConflict: 'user_id',
  });
  return error ? { error: error.message } : {};
}

export async function insertUrgeLog(
  client: SupabaseClient,
  userId: string,
  log: UrgeLog
): Promise<{ error?: string }> {
  const { error } = await client
    .from('urge_logs')
    .upsert(urgeLogToRow(userId, log), { onConflict: 'id' });
  return error ? { error: error.message } : {};
}

export async function patchUrgeLog(
  client: SupabaseClient,
  userId: string,
  id: string,
  partial: Partial<UrgeLog>
): Promise<{ error?: string }> {
  const patch: Record<string, unknown> = {};
  if (partial.intensity !== undefined) patch.intensity = partial.intensity;
  if (partial.trigger !== undefined) patch.trigger = partial.trigger ?? null;
  if (partial.notes !== undefined) patch.notes = partial.notes ?? null;
  if (partial.riskLevel !== undefined) patch.risk_level = partial.riskLevel ?? null;
  if (partial.hasAudio !== undefined) patch.has_audio = partial.hasAudio;
  if (partial.cbtExercise !== undefined)
    patch.cbt_exercise = partial.cbtExercise ?? null;
  if (partial.resisted !== undefined) patch.resisted = partial.resisted;
  if (partial.timestamp !== undefined) patch.timestamp = partial.timestamp;

  const { error } = await client
    .from('urge_logs')
    .update(patch)
    .eq('id', id)
    .eq('user_id', userId);
  return error ? { error: error.message } : {};
}

export async function deleteUrgeLog(
  client: SupabaseClient,
  userId: string,
  id: string
): Promise<{ error?: string }> {
  const { error } = await client
    .from('urge_logs')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  return error ? { error: error.message } : {};
}

export async function deleteAllUserData(
  client: SupabaseClient,
  userId: string
): Promise<{ error?: string }> {
  const logs = await client.from('urge_logs').delete().eq('user_id', userId);
  if (logs.error) return { error: logs.error.message };
  const profile = await client.from('profiles').delete().eq('user_id', userId);
  if (profile.error) return { error: profile.error.message };
  return {};
}

export async function updateAiCache(
  client: SupabaseClient,
  userId: string,
  cache: {
    lastFriction?: FrictionPayload | null;
    lastExcuseAnalysis?: ExcuseAnalysis | null;
    lastContractAudit?: ContractAudit | null;
  }
): Promise<{ error?: string }> {
  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if ('lastFriction' in cache) patch.last_friction = cache.lastFriction;
  if ('lastExcuseAnalysis' in cache)
    patch.last_excuse_analysis = cache.lastExcuseAnalysis;
  if ('lastContractAudit' in cache)
    patch.last_contract_audit = cache.lastContractAudit;

  const { error } = await client
    .from('profiles')
    .update(patch)
    .eq('user_id', userId);
  return error ? { error: error.message } : {};
}
