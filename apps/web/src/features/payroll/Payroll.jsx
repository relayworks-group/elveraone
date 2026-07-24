import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import {
  useCreateStaff,
  useUpdateStaff,
  useDeleteStaff,
  useCreatePayrun,
} from '@/lib/queries/payroll';
import { PageShell } from '@/components/ui/page-shell';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { StaffList } from './StaffList';
import { StaffFormPage } from './StaffFormPage';
import { PayrunsList } from './PayrunsList';
import { PayrunCreatePanel } from './PayrunCreatePanel';
import { PayrunDetail } from './PayrunDetail';
import { SuperDashboard } from './SuperDashboard';

const TABS = [
  { id: 'staff', label: 'Staff', icon: I.users, path: '/payroll/staff' },
  { id: 'payruns', label: 'Pay runs', icon: I.wallet, path: '/payroll/payruns' },
  { id: 'super', label: 'Superannuation', icon: I.piggy, path: '/payroll/super' },
];

/** Turn an API error into a readable message, naming the offending field(s). */
function errMessage(err, fallback) {
  const fields = err?.details?.fieldErrors;
  if (fields) {
    const first = Object.entries(fields).find(([, msgs]) => msgs?.length);
    if (first) return `${first[0].replace(/_/g, ' ')}: ${first[1][0]}`;
  }
  return err?.message || fallback;
}

function tabFromPath(pathname) {
  if (pathname.startsWith('/payroll/payruns')) return 'payruns';
  if (pathname.startsWith('/payroll/super')) return 'super';
  return 'staff';
}

export function Payroll() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const location = useLocation();
  const navigate = useNavigate();
  const tab = tabFromPath(location.pathname);

  return (
    <PageShell
      title="Payroll"
      subtitle="Staff records, pay runs with PAYG tax and super, and superannuation tracking."
    >
      <div className="flex items-center gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => navigate(t.path)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
              tab === t.id
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            <t.icon size={14} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'staff' && <StaffSection workspaceId={workspaceId} />}
      {tab === 'payruns' && <PayrunsSection workspaceId={workspaceId} />}
      {tab === 'super' && (
        <div className="pt-4">
          <SuperDashboard workspaceId={workspaceId} />
        </div>
      )}
    </PageShell>
  );
}

// ── Staff ──
function StaffSection({ workspaceId }) {
  const [route, setRoute] = useState(null); // null | 'new' | { mode:'edit', staff }
  const createStaff = useCreateStaff(workspaceId);
  const updateStaff = useUpdateStaff(workspaceId);
  const deleteStaff = useDeleteStaff(workspaceId);

  const handleSave = async (values) => {
    try {
      if (route?.mode === 'edit') {
        await updateStaff.mutateAsync({ id: route.staff.id, ...values });
        toast.success('Staff member updated');
      } else {
        await createStaff.mutateAsync(values);
        toast.success('Staff member added');
      }
      setRoute(null);
    } catch (err) {
      toast.error(errMessage(err, 'Failed to save staff member'));
    }
  };

  if (route === 'new' || route?.mode === 'edit') {
    const staff = route?.mode === 'edit' ? route.staff : null;
    return (
      <div className="pt-4 space-y-3">
        <StaffFormPage
          staff={staff}
          onCancel={() => setRoute(null)}
          onSave={handleSave}
          saving={createStaff.isPending || updateStaff.isPending}
        />
        {staff && (
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await deleteStaff.mutateAsync(staff.id);
                  toast.success('Staff member removed');
                  setRoute(null);
                } catch (err) {
                  toast.error(err.message || 'Failed to remove staff member');
                }
              }}
            >
              <I.trash size={13} /> Remove staff member
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="pt-4 space-y-4">
      <div className="flex justify-end">
        <Button size="md" variant="primary" onClick={() => setRoute('new')}>
          <I.plus size={14} /> Add staff member
        </Button>
      </div>
      <StaffList
        workspaceId={workspaceId}
        onCreate={() => setRoute('new')}
        onOpen={(staff) => setRoute({ mode: 'edit', staff })}
      />
    </div>
  );
}

// ── Pay runs ──
function PayrunsSection({ workspaceId }) {
  const [route, setRoute] = useState(null); // null | 'new' | { mode:'detail', id }
  const createPayrun = useCreatePayrun(workspaceId);

  const handleCreate = async (values) => {
    try {
      const res = await createPayrun.mutateAsync(values);
      toast.success('Draft pay run created');
      setRoute({ mode: 'detail', id: res?.data?.id });
    } catch (err) {
      toast.error(errMessage(err, 'Failed to create pay run'));
    }
  };

  if (route === 'new') {
    return (
      <div className="pt-4">
        <PayrunCreatePanel
          onCancel={() => setRoute(null)}
          onSave={handleCreate}
          saving={createPayrun.isPending}
        />
      </div>
    );
  }

  if (route?.mode === 'detail') {
    return (
      <div className="pt-4">
        <PayrunDetail workspaceId={workspaceId} payrunId={route.id} onBack={() => setRoute(null)} />
      </div>
    );
  }

  return (
    <div className="pt-4 space-y-4">
      <div className="flex justify-end">
        <Button size="md" variant="primary" onClick={() => setRoute('new')}>
          <I.plus size={14} /> New pay run
        </Button>
      </div>
      <PayrunsList
        workspaceId={workspaceId}
        onCreate={() => setRoute('new')}
        onOpen={(p) => setRoute({ mode: 'detail', id: p.id })}
      />
    </div>
  );
}
