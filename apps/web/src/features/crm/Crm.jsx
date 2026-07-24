import { useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useCreateCustomer, useUpdateCustomer, useDeleteCustomer } from '@/lib/queries/customer';
import { useCreateSegment, useUpdateSegment, useDeleteSegment } from '@/lib/queries/customer-segment';
import { PageShell } from '@/components/ui/page-shell';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { CustomersList } from './CustomersList';
import { CustomerDetail } from './CustomerDetail';
import { CustomerFormPage } from './CustomerFormPage';
import { SegmentsList } from './SegmentsList';
import { SegmentEditor } from './SegmentEditor';

const TABS = [
  { id: 'customers', label: 'Customers', icon: I.users },
  { id: 'segments', label: 'Segments', icon: I.target },
];

export function Crm() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const [tab, setTab] = useState('customers');

  return (
    <PageShell
      title="Customers"
      subtitle="Your CRM — contacts, activity history, and the segments that power campaigns."
    >
      <div className="flex items-center gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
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

      {tab === 'customers' ? (
        <CustomersSection workspaceId={workspaceId} />
      ) : (
        <SegmentsSection workspaceId={workspaceId} />
      )}
    </PageShell>
  );
}

// ── Customers ──
function CustomersSection({ workspaceId }) {
  // null (list) | 'new' | { mode: 'detail'|'edit', customer }
  const [route, setRoute] = useState(null);
  const createCustomer = useCreateCustomer(workspaceId);
  const updateCustomer = useUpdateCustomer(workspaceId);
  const deleteCustomer = useDeleteCustomer(workspaceId);

  const handleSave = async (values) => {
    try {
      if (route?.mode === 'edit') {
        await updateCustomer.mutateAsync({ id: route.customer.id, ...values });
        toast.success('Customer updated');
      } else {
        await createCustomer.mutateAsync(values);
        toast.success('Customer created');
      }
      setRoute(null);
    } catch (err) {
      toast.error(err.message || 'Failed to save customer');
    }
  };

  const handleDelete = async (customer) => {
    try {
      await deleteCustomer.mutateAsync(customer.id);
      toast.success('Customer deleted');
      setRoute(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete customer');
    }
  };

  if (route === 'new' || route?.mode === 'edit') {
    return (
      <div className="pt-4">
        <CustomerFormPage
          customer={route?.mode === 'edit' ? route.customer : null}
          onCancel={() => setRoute(null)}
          onSave={handleSave}
          saving={createCustomer.isPending || updateCustomer.isPending}
        />
      </div>
    );
  }

  if (route?.mode === 'detail') {
    return (
      <div className="pt-4">
        <CustomerDetail
          workspaceId={workspaceId}
          customer={route.customer}
          onBack={() => setRoute(null)}
          onEdit={(customer) => setRoute({ mode: 'edit', customer })}
          onDelete={handleDelete}
        />
      </div>
    );
  }

  return (
    <div className="pt-4 space-y-4">
      <div className="flex justify-end">
        <Button size="md" variant="primary" onClick={() => setRoute('new')}>
          <I.plus size={14} /> Add customer
        </Button>
      </div>
      <CustomersList
        workspaceId={workspaceId}
        onCreate={() => setRoute('new')}
        onOpen={(customer) => setRoute({ mode: 'detail', customer })}
      />
    </div>
  );
}

// ── Segments ──
function SegmentsSection({ workspaceId }) {
  // null (list) | 'new' | segment (edit)
  const [route, setRoute] = useState(null);
  const createSegment = useCreateSegment(workspaceId);
  const updateSegment = useUpdateSegment(workspaceId);
  const deleteSegment = useDeleteSegment(workspaceId);

  const handleSave = async (values) => {
    try {
      if (route && route !== 'new') {
        await updateSegment.mutateAsync({ id: route.id, ...values });
        toast.success('Segment updated');
      } else {
        const created = await createSegment.mutateAsync(values);
        toast.success('Segment created');
        // Jump straight into the created segment so static members can be added.
        setRoute(created?.data || null);
        return;
      }
      setRoute(null);
    } catch (err) {
      toast.error(err.message || 'Failed to save segment');
    }
  };

  if (route !== null) {
    return (
      <div className="pt-4">
        <SegmentEditor
          workspaceId={workspaceId}
          segment={route === 'new' ? null : route}
          onCancel={() => setRoute(null)}
          onSave={handleSave}
          saving={createSegment.isPending || updateSegment.isPending}
        />
        {route !== 'new' && (
          <div className="flex justify-end pt-3">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await deleteSegment.mutateAsync(route.id);
                  toast.success('Segment deleted');
                  setRoute(null);
                } catch (err) {
                  toast.error(err.message || 'Failed to delete segment');
                }
              }}
            >
              <I.trash size={13} /> Delete segment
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
          <I.plus size={14} /> Create segment
        </Button>
      </div>
      <SegmentsList
        workspaceId={workspaceId}
        onCreate={() => setRoute('new')}
        onOpen={(segment) => setRoute(segment)}
      />
    </div>
  );
}
