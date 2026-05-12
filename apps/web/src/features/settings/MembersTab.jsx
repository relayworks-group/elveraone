import { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { SettingsCard } from './SettingsCard';

const ROLES = ['viewer', 'member', 'admin', 'owner'];

const ROLE_TONES = {
  owner: 'dark',
  admin: 'purple',
  member: 'blue',
  viewer: 'slate',
};

function RoleBadge({ role }) {
  return <Badge tone={ROLE_TONES[role] || 'slate'} size="sm">{role}</Badge>;
}

export function MembersTab() {
  const { currentWorkspace, currentRole, user } = useAuth();
  const [members, setMembers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

  const closeInvite = () => {
    setInviteOpen(false);
    setInviteEmail('');
    setInviteRole('member');
  };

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
      closeInvite();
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
      <Card className="p-12 flex items-center justify-center">
        <I.refresh size={20} className="text-slate-400 animate-spin" />
      </Card>
    );
  }

  return (
    <>
      <SettingsCard
        title="Members"
        desc="Invite teammates and manage permissions."
        action={
          canManage ? (
            <Button size="sm" variant="primary" onClick={() => setInviteOpen(true)}>
              <I.plus size={14} /> Invite member
            </Button>
          ) : null
        }
      >
        <Modal
          open={inviteOpen}
          onClose={closeInvite}
          title="Invite a member"
          description="They'll receive an email with a link to join this workspace."
          icon={<I.mail size={18} />}
          tone="blue"
          footer={
            <>
              <Button variant="outline" onClick={closeInvite}>Cancel</Button>
              <Button
                variant="primary"
                disabled={inviting || !inviteEmail.trim()}
                onClick={handleInvite}
              >
                {inviting ? 'Sending…' : 'Send invitation'}
              </Button>
            </>
          }
        >
          <form onSubmit={handleInvite} className="space-y-3">
            <div>
              <Label htmlFor="invite-email">Email address</Label>
              <Input
                id="invite-email"
                type="email"
                placeholder="colleague@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="mt-1.5"
                required
                autoFocus
              />
            </div>
            <div>
              <Label htmlFor="invite-role">Role</Label>
              <NativeSelect
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="mt-1.5"
              >
                {ROLES.filter((r) => r !== 'owner').map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </NativeSelect>
            </div>
          </form>
        </Modal>

        <table className="w-full text-sm">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
              <th className="py-2 text-left font-semibold">Name</th>
              <th className="py-2 text-left font-semibold">Role</th>
              <th className="py-2 text-right font-semibold w-10" />
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const editable = canManage && m.role !== 'owner' && m.user_id !== user?.id;
              const memberName = m.user?.name?.trim();
              const memberEmail = m.user?.email || '';
              const displayName = memberName || memberEmail.split('@')[0] || 'No name set';
              return (
                <tr key={m.id} className="border-b border-slate-50 last:border-b-0 h-14">
                  <td>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={memberName || memberEmail} size={28} />
                      <div className="min-w-0">
                        <p className={`font-medium truncate ${memberName ? '' : 'text-slate-500 italic'}`}>
                          {displayName}
                          {m.user_id === user?.id && <span className="text-[10px] text-slate-400 ml-1 not-italic">(you)</span>}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">{memberEmail}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    {editable ? (
                      <NativeSelect
                        value={m.role}
                        onChange={(e) => handleRoleChange(m.id, e.target.value)}
                        className="w-28"
                      >
                        {ROLES.filter((r) => r !== 'owner').map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </NativeSelect>
                    ) : (
                      <RoleBadge role={m.role} />
                    )}
                  </td>
                  <td className="text-right">
                    {editable && (
                      <button
                        onClick={() => handleRemove(m.id, memberName)}
                        className="text-slate-300 hover:text-red-600 transition-colors"
                        aria-label="Remove member"
                      >
                        <I.x size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {members.length === 0 && (
              <tr>
                <td colSpan={3} className="py-6 text-center text-sm text-slate-500">No members found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </SettingsCard>

      {invites.length > 0 && (
        <SettingsCard title="Pending invitations">
          <div className="divide-y divide-slate-100">
            {invites.map((invite) => (
              <div key={invite.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3 min-w-0">
                  <I.mail size={16} className="text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm text-slate-700 truncate">{invite.email}</p>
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
        </SettingsCard>
      )}
    </>
  );
}
