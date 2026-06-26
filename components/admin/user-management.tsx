'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2, ShieldCheck, ShieldOff,
  RefreshCw, UserCheck, UserX, Clock,
} from 'lucide-react';

interface UserRow {
  id: string;
  email: string;
  name: string | null;
  institution: string | null;
  role: string | null;
  isApproved: boolean;
  isAdmin: boolean;
}

type Action = 'approve' | 'reject' | 'make_admin' | 'remove_admin';

export function UserManagement() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    fetch('/api/admin/users')
      .then(async (r) => {
        if (r.status === 403) throw new Error('You need platform admin access to manage users.');
        if (!r.ok) throw new Error('Failed to load users');
        return r.json();
      })
      .then((d) => { setUsers(d); setLoading(false); })
      .catch((e) => { setError(e.message); setLoading(false); });
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (userId: string, action: Action) => {
    setBusy(userId + action);
    await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, action }),
    });
    setBusy(null);
    load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return <div className="py-12 text-center text-destructive text-sm">{error}</div>;
  }

  const pending = users.filter((u) => !u.isApproved);
  const approved = users.filter((u) => u.isApproved);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">User Management</h2>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border hover:bg-muted transition-colors text-sm"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Pending approvals */}
      {pending.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-amber-500 flex items-center gap-1.5">
            <Clock className="w-4 h-4" /> Pending Approval ({pending.length})
          </h3>
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 overflow-hidden divide-y divide-border">
            {pending.map((u) => (
              <UserRow key={u.id} user={u} busy={busy} act={act} />
            ))}
          </div>
        </div>
      )}

      {/* Approved users */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-muted-foreground">
          Approved Users ({approved.length})
        </h3>
        {approved.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No approved users yet.</p>
        ) : (
          <div className="rounded-xl border overflow-hidden divide-y divide-border">
            {approved.map((u) => (
              <UserRow key={u.id} user={u} busy={busy} act={act} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function UserRow({ user, busy, act }: {
  user: UserRow;
  busy: string | null;
  act: (userId: string, action: Action) => void;
}) {
  const isBusy = (action: Action) => busy === user.id + action;

  return (
    <div className="flex items-center gap-4 px-4 py-3 bg-card hover:bg-muted/30 transition-colors">
      {/* Avatar */}
      <div className="w-8 h-8 rounded-full gradient-teal flex items-center justify-center text-background text-xs font-bold uppercase flex-shrink-0">
        {user.email[0]}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{user.name ?? user.email}</p>
        <p className="text-xs text-muted-foreground truncate">
          {user.email}
          {user.institution && <> · {user.institution}</>}
          {user.role && <> · <span className="capitalize">{user.role}</span></>}
        </p>
      </div>

      {/* Badges */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {user.isAdmin && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
            <ShieldCheck className="w-3 h-3" /> Admin
          </span>
        )}
        {user.isApproved ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/10 text-green-600">
            <CheckCircle2 className="w-3 h-3" /> Approved
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-600">
            <Clock className="w-3 h-3" /> Pending
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 flex-shrink-0">
        {!user.isApproved && (
          <>
            <ActionBtn
              icon={UserCheck}
              label="Approve"
              busy={isBusy('approve')}
              onClick={() => act(user.id, 'approve')}
              variant="success"
            />
            <ActionBtn
              icon={UserX}
              label="Reject"
              busy={isBusy('reject')}
              onClick={() => act(user.id, 'reject')}
              variant="danger"
            />
          </>
        )}
        {user.isApproved && !user.isAdmin && (
          <ActionBtn
            icon={ShieldCheck}
            label="Make Admin"
            busy={isBusy('make_admin')}
            onClick={() => act(user.id, 'make_admin')}
            variant="neutral"
          />
        )}
        {user.isApproved && user.isAdmin && (
          <ActionBtn
            icon={ShieldOff}
            label="Remove Admin"
            busy={isBusy('remove_admin')}
            onClick={() => act(user.id, 'remove_admin')}
            variant="neutral"
          />
        )}
      </div>
    </div>
  );
}

function ActionBtn({
  icon: Icon, label, busy, onClick, variant,
}: {
  icon: React.ElementType;
  label: string;
  busy: boolean;
  onClick: () => void;
  variant: 'success' | 'danger' | 'neutral';
}) {
  const cls = {
    success: 'hover:bg-green-500/10 hover:text-green-600',
    danger: 'hover:bg-red-500/10 hover:text-red-600',
    neutral: 'hover:bg-muted',
  }[variant];

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      title={label}
      className={`p-1.5 rounded-lg text-muted-foreground transition-colors disabled:opacity-40 ${cls}`}
    >
      {busy ? (
        <div className="w-3.5 h-3.5 border border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        <Icon className="w-3.5 h-3.5" />
      )}
    </button>
  );
}
