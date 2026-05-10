import { useEffect, useState, useCallback } from 'react';
import { Users, Mail, Shield, Trash2, Plus, Loader2, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';

const ROLES = ['viewer', 'member', 'admin', 'owner'];

const ROLE_COLORS = {
  owner: 'bg-purple-100 text-purple-700',
  admin: 'bg-blue-100 text-blue-700',
  member: 'bg-slate-100 text-slate-700',
  viewer: 'bg-gray-100 text-gray-600',
};

function RoleBadge({ role }) {
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${ROLE_COLORS[role] || ROLE_COLORS.member}`}>
      {role}
    </span>
  );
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
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Members List */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-slate-600" />
            <CardTitle className="text-lg">Team Members</CardTitle>
          </div>
          <CardDescription>Manage who has access to this workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-slate-100">
            {members.map((member) => (
              <div key={member.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
                    <span className="text-xs font-medium text-slate-600">
                      {(member.name || member.email || '?').charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{member.name || 'Unnamed'}</p>
                    <p className="text-xs text-slate-500 truncate">{member.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canManage && member.role !== 'owner' && member.user_id !== user?.id ? (
                    <>
                      <Select value={member.role} onValueChange={(val) => handleRoleChange(member.id, val)}>
                        <SelectTrigger className="w-28 h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLES.filter((r) => r !== 'owner').map((r) => (
                            <SelectItem key={r} value={r}>{r}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemove(member.id, member.name)}
                        className="text-red-500 hover:text-red-700 hover:bg-red-50 h-8 w-8 p-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </>
                  ) : (
                    <RoleBadge role={member.role} />
                  )}
                  {member.user_id === user?.id && (
                    <span className="text-[10px] text-slate-400 ml-1">(you)</span>
                  )}
                </div>
              </div>
            ))}
            {members.length === 0 && (
              <p className="text-sm text-slate-500 py-4 text-center">No members found.</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Pending Invites */}
      {invites.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-slate-600" />
              <CardTitle className="text-lg">Pending Invitations</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-slate-100">
              {invites.map((invite) => (
                <div key={invite.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-slate-400" />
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
          </CardContent>
        </Card>
      )}

      {/* Invite Form */}
      {canManage && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Plus className="w-5 h-5 text-slate-600" />
              <CardTitle className="text-lg">Invite Member</CardTitle>
            </div>
            <CardDescription>Send an invitation to join this workspace.</CardDescription>
          </CardHeader>
          <CardContent>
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
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger className="w-full sm:w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.filter((r) => r !== 'owner').map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" disabled={inviting}>
                {inviting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Mail className="w-4 h-4 mr-2" />}
                Invite
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
