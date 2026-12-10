import type { SavedSample } from '../types/research';

export type TeamRole = 'Admin' | 'Contributor' | 'Viewer';

export type TeamPermission =
  | 'team:manage_settings'
  | 'team:invite_member'
  | 'team:remove_member'
  | 'team:update_role'
  | 'sample:read'
  | 'sample:create'
  | 'sample:update_own'
  | 'sample:update_any'
  | 'sample:delete_own'
  | 'sample:delete_any'
  | 'sample:export'
  | 'blast:execute'
  | 'literature:summarize';

export interface ResearchTeam {
  id: string;
  name: string;
  institution?: string;
  createdBy: string;
  createdAt: string;
}

export interface TeamMember {
  uid: string;
  email: string;
  displayName: string;
  role: TeamRole;
  joinedAt: string;
}

export interface TeamSampleRecord extends SavedSample {
  teamId: string;
  ownerId: string;
  updatedBy: string;
  syncVersion: number;
  baseVersion?: number;
  deletedAt?: string;
  syncStatus: 'local-only' | 'pending-push' | 'synced' | 'conflict';
}

const ROLE_PERMISSION_MATRIX: Record<TeamRole, ReadonlySet<TeamPermission>> = {
  Admin: new Set<TeamPermission>([
    'team:manage_settings',
    'team:invite_member',
    'team:remove_member',
    'team:update_role',
    'sample:read',
    'sample:create',
    'sample:update_own',
    'sample:update_any',
    'sample:delete_own',
    'sample:delete_any',
    'sample:export',
    'blast:execute',
    'literature:summarize',
  ]),
  Contributor: new Set<TeamPermission>([
    'sample:read',
    'sample:create',
    'sample:update_own',
    'sample:delete_own',
    'sample:export',
    'blast:execute',
    'literature:summarize',
  ]),
  Viewer: new Set<TeamPermission>([
    'sample:read',
    'sample:export',
  ]),
};

export function hasTeamPermission(role: TeamRole, permission: TeamPermission): boolean {
  return ROLE_PERMISSION_MATRIX[role].has(permission);
}

export function canEditSample(actor: TeamMember, sample: TeamSampleRecord): boolean {
  if (hasTeamPermission(actor.role, 'sample:update_any')) return true;
  if (hasTeamPermission(actor.role, 'sample:update_own') && sample.ownerId === actor.uid) {
    return true;
  }
  return false;
}

export function canDeleteSample(actor: TeamMember, sample: TeamSampleRecord): boolean {
  if (hasTeamPermission(actor.role, 'sample:delete_any')) return true;
  if (hasTeamPermission(actor.role, 'sample:delete_own') && sample.ownerId === actor.uid) {
    return true;
  }
  return false;
}

export interface RoleChangeDecision {
  allowed: boolean;
  reason?: string;
}

/**
 * Validates role transitions and prevents demoting the sole remaining Admin
 * so a Research Team can never be orphaned without governance.
 */
export function validateRoleAssignment(
  members: TeamMember[],
  actorUid: string,
  targetUid: string,
  nextRole: TeamRole
): RoleChangeDecision {
  const actor = members.find((m) => m.uid === actorUid);
  if (!actor) {
    return { allowed: false, reason: 'Acting user is not a member of this Research Team.' };
  }
  if (!hasTeamPermission(actor.role, 'team:update_role')) {
    return { allowed: false, reason: 'Only Research Team Admins can modify member roles.' };
  }

  const target = members.find((m) => m.uid === targetUid);
  if (!target) {
    return { allowed: false, reason: 'Target member was not found in this Research Team.' };
  }

  if (target.role === 'Admin' && nextRole !== 'Admin') {
    const adminCount = members.filter((m) => m.role === 'Admin').length;
    if (adminCount <= 1) {
      return {
        allowed: false,
        reason: 'Cannot demote the last remaining Admin. Promote another Admin first.',
      };
    }
  }

  return { allowed: true };
}

export interface SyncConflict {
  sampleId: string;
  localRecord: TeamSampleRecord;
  remoteRecord: TeamSampleRecord;
  reason: string;
}

export interface SyncReconciliationResult {
  toPushToRemote: TeamSampleRecord[];
  toWriteToIndexedDb: TeamSampleRecord[];
  toDeleteFromIndexedDb: string[];
  conflicts: SyncConflict[];
}

/**
 * Deterministic offline-first reconciliation between the local IndexedDB workspace/outbox
 * and a team's remote Firestore collection (`teams/{teamId}/samples/{sampleId}`).
 */
export function reconcileSampleSync(
  localRecords: TeamSampleRecord[],
  remoteRecords: TeamSampleRecord[]
): SyncReconciliationResult {
  const localMap = new Map(localRecords.map((r) => [r.id, r]));
  const remoteMap = new Map(remoteRecords.map((r) => [r.id, r]));
  const allIds = new Set([...localMap.keys(), ...remoteMap.keys()]);

  const toPushToRemote: TeamSampleRecord[] = [];
  const toWriteToIndexedDb: TeamSampleRecord[] = [];
  const toDeleteFromIndexedDb: string[] = [];
  const conflicts: SyncConflict[] = [];

  for (const id of allIds) {
    const local = localMap.get(id);
    const remote = remoteMap.get(id);

    if (local && !remote) {
      if (local.syncStatus === 'pending-push' || local.syncStatus === 'local-only') {
        toPushToRemote.push({
          ...local,
          syncVersion: Math.max(1, local.syncVersion),
          syncStatus: 'synced',
        });
      } else if (local.syncStatus === 'synced') {
        // Removed remotely while offline without pending local changes
        toDeleteFromIndexedDb.push(id);
      }
      continue;
    }

    if (!local && remote) {
      if (!remote.deletedAt) {
        toWriteToIndexedDb.push({
          ...remote,
          baseVersion: remote.syncVersion,
          syncStatus: 'synced',
        });
      }
      continue;
    }

    if (local && remote) {
      if (remote.deletedAt) {
        if (local.syncStatus === 'pending-push') {
          conflicts.push({
            sampleId: id,
            localRecord: local,
            remoteRecord: remote,
            reason: 'Sample was edited locally while deleted on the remote team workspace.',
          });
        } else {
          toDeleteFromIndexedDb.push(id);
        }
        continue;
      }

      if (local.syncStatus === 'pending-push') {
        const localBase = local.baseVersion ?? local.syncVersion;
        if (remote.syncVersion > localBase) {
          conflicts.push({
            sampleId: id,
            localRecord: local,
            remoteRecord: remote,
            reason: 'Both local IndexedDB and remote Firestore updated this sample concurrently.',
          });
        } else {
          toPushToRemote.push({
            ...local,
            syncVersion: remote.syncVersion + 1,
            baseVersion: remote.syncVersion + 1,
            syncStatus: 'synced',
          });
        }
      } else if (remote.syncVersion > local.syncVersion || remote.updatedAt > local.updatedAt) {
        toWriteToIndexedDb.push({
          ...remote,
          baseVersion: remote.syncVersion,
          syncStatus: 'synced',
        });
      }
    }
  }

  return {
    toPushToRemote,
    toWriteToIndexedDb,
    toDeleteFromIndexedDb,
    conflicts,
  };
}
