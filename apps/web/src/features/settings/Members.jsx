import { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { PageShell } from '@/components/ui/page-shell';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';

const ROLES = ['viewer', 'member', 'admin', 'owner'];

const ROLE_TONES = {
  owner: 'purple',
  admin: 'blue',
  member: 'slate',
  viewer: 'slate',
};

function RoleBadge({ role }) {
  return <Badge tone={ROLE_TONES[role] || 'slate'} size="sm">{role}</Badge>;
}

export function Members() {
  const { currentWorkspace, currentRole, user } = useAuth();
  const [members, setMembers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);

  const workspaceId = currentWorkspace?.id;
  const canManage = currentRole === 'admin' || currentRole === 'owner';

  const fetchData = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const [membersRes, invitesRes] = await Promise.all([
        api('/workspaces/members', { headers: { 'X-Workspace-Id': workspaceId } }),
        api('/workspaces/invites', { headers: { 'X-Workspace-Id': workspaceId } }).catch(() => ({ data: [] })),
      ]);
      setMembers(membersRes.data || []);
      setInvites(invitesRes.data || []);
    } catch {
      toast.error('Failed to load members');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      await api('/workspaces/members/invite', {
        method: 'POST',
        headers: { 'X-Workspace-Id': workspaceId },
        body: { email: inviteEmail.trim(), role: inviteRole },
      });
      toast.success(`Invitation sent to ${inviteEmail}`);
      setInviteEmail('');
      setInviteRole('member');
      fetchData();
    } catch (err) {
      toast.error(err.message || 'Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId, newRole) => {
    try {
      await api(`/workspaces/members/${memberId}/role`, {
        method: 'PATCH',
        headers: { 'X-Workspace-Id': workspaceId },
        body: { role: newRole },
      });
      toast.success('Role updated');
      fetchData();
    } catch (err) {
      toast.error(err.message || 'Failed to update role');
    }
  };

  const handleRemove = async (memberId, memberName) => {
    if (!confirm(`Remove ${memberName || 'this member'} from the workspace?`)) return;
    try {
      await api(`/workspaces/members/${memberId}`, {
        method: 'DELETE',
        headers: { 'X-Workspace-Id': workspaceId },
      });
      toast.success('Member removed');
      fetchData();
    } catch (err) {
      toast.error(err.message || 'Failed to remove member');
    }
  };

  if (loading) {
    return (
      <PageShell title="Members" subtitle="Loading…">
        <Card className="p-12 flex items-center justify-center">
          <I.refresh size={20} className="text-slate-400 animate-spin" />
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell title="Members" subtitle="Manage who has access to this workspace.">
      <div className="space-y-5 max-w-3xl">
        <Card className="p-0 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <I.users size={16} className="text-slate-500" />
            <p className="text-sm font-semibold text-slate-900">Team members</p>
          </div>
          <div className="divide-y divide-slate-100">
            {members.map((member) => {
              const editable = canManage && member.role !== 'owner' && member.user_id !== user?.id;
              return (
                <div key={member.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={member.name || member.email} size={32} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {member.name || 'Unnamed'}
                        {member.user_id === user?.id && <span className="text-[10px] text-slate-400 ml-1">(you)</span>}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{member.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {editable ? (
                      <>
                        <NativeSelect
                          value={member.role}
                          onChange={(e) => handleRoleChange(member.id, e.target.value)}
                          className="w-28"
                        >
                          {ROLES.filter((r) => r !== 'owner').map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </NativeSelect>
                        <Button
                          variant="ghost"
                          size="iconSm"
                          onClick={() => handleRemove(member.id, member.name)}
                          className="text-red-500 hover:bg-red-50 hover:text-red-700"
                          aria-label="Remove member"
                        >
                          <I.x size={14} />
                        </Button>
                      </>
                    ) : (
                      <RoleBadge role={member.role} />
                    )}
                  </div>
                </div>
              );
            })}
            {members.length === 0 && (
              <p className="text-sm text-slate-500 py-6 text-center">No members found.</p>
            )}
          </div>
        </Card>

        {invites.length > 0 && (
          <Card className="p-0 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
              <I.mail size={16} className="text-slate-500" />
              <p className="text-sm font-semibold text-slate-900">Pending invitations</p>
            </div>
            <div className="divide-y divide-slate-100">
              {invites.map((invite) => (
                <div key={invite.id} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3">
                    <I.mail size={16} className="text-slate-400" />
                    <div>
                      <p className="text-sm text-slate-700">{invite.email}</p>
                      {invite.expires_at && (
                        <p className="text-xs text-slate-400">
                          Expires {new Date(invite.expires_at).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                  <RoleBadge role={invite.role} />
                </div>
              ))}
            </div>
          </Card>
        )}

        {canManage && (
          <Card className="p-5">
            <div className="flex items-center gap-2.5 mb-3">
              <I.plus size={16} className="text-slate-500" />
              <p className="text-sm font-semibold text-slate-900">Invite a member</p>
            </div>
            <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <Label htmlFor="invite-email" className="sr-only">Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="colleague@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
              </div>
              <NativeSelect value={inviteRole} onChange={(e) => setInviteRole(e.target.value)} className="w-full sm:w-32">
                {ROLES.filter((r) => r !== 'owner').map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </NativeSelect>
              <Button type="submit" disabled={inviting} variant="primary">
                {inviting ? 'Sending…' : <><I.mail size={14} /> Invite</>}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </PageShell>
  );
}
