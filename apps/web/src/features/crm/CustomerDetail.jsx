import { useState } from 'react';
import { toast } from 'sonner';
import {
  useInteractions,
  useCreateInteraction,
  flattenInteractions,
} from '@/lib/queries/customer-interaction';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';

const TYPE_ICONS = { note: 'edit', email: 'mail', sms: 'smartphone', call: 'phone' };

function money(v) {
  return `$${(Number(v) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtWhen(d) {
  if (!d) return '';
  const dt = new Date(d);
  return Number.isNaN(dt.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium', timeStyle: 'short' }).format(dt);
}

export function CustomerDetail({ workspaceId, customer, onBack, onEdit, onDelete }) {
  const query = useInteractions(workspaceId, customer.id);
  const interactions = flattenInteractions(query);
  const createInteraction = useCreateInteraction(workspaceId, customer.id);

  const [type, setType] = useState('note');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const addInteraction = async (e) => {
    e.preventDefault();
    if (!subject.trim() && !body.trim()) {
      toast.error('Add a subject or a note');
      return;
    }
    try {
      await createInteraction.mutateAsync({
        type,
        subject: subject.trim() || null,
        body: body.trim() || null,
      });
      setSubject('');
      setBody('');
      toast.success('Interaction logged');
    } catch (err) {
      toast.error(err.message || 'Failed to log interaction');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900"
        >
          <I.arrowLeft size={15} /> Back
        </button>
        <div className="flex items-center gap-2">
          <Button size="md" variant="outline" onClick={() => onEdit(customer)}>
            <I.edit size={14} /> Edit
          </Button>
          <Button size="md" variant="outline" onClick={() => onDelete(customer)}>
            <I.trash size={14} /> Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Profile */}
        <Card className="p-5 space-y-3 lg:col-span-1">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{customer.name || 'Unnamed customer'}</h2>
            {customer.company && <p className="text-sm text-slate-500">{customer.company}</p>}
          </div>
          <div className="space-y-1.5 text-sm">
            {customer.email && (
              <p className="flex items-center gap-2 text-slate-700">
                <I.mail size={13} className="text-slate-400" /> {customer.email}
              </p>
            )}
            {customer.phone && (
              <p className="flex items-center gap-2 text-slate-700">
                <I.phone size={13} className="text-slate-400" /> {customer.phone}
              </p>
            )}
          </div>
          <div className="flex gap-4 pt-2 border-t border-slate-100">
            <div>
              <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Orders</p>
              <p className="text-base font-bold text-slate-900 tabular-nums">{customer.orders_count || 0}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Spent</p>
              <p className="text-base font-bold text-slate-900 tabular-nums">{money(customer.total_spent)}</p>
            </div>
          </div>
          {Array.isArray(customer.tags) && customer.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {customer.tags.map((t) => (
                <Badge key={t} tone="blue" size="xs">
                  {t}
                </Badge>
              ))}
            </div>
          )}
          <div className="pt-1">
            {customer.unsubscribed_at ? (
              <Badge tone="slate" size="sm">
                Email unsubscribed
              </Badge>
            ) : (
              <Badge tone="green" size="sm">
                Subscribed
              </Badge>
            )}
          </div>
          {customer.notes && (
            <div className="pt-2 border-t border-slate-100">
              <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold mb-1">Notes</p>
              <p className="text-sm text-slate-600 whitespace-pre-wrap">{customer.notes}</p>
            </div>
          )}
        </Card>

        {/* Interactions */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Log an interaction</h3>
            <form onSubmit={addInteraction} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <NativeSelect value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="note">Note</option>
                  <option value="email">Email</option>
                  <option value="sms">SMS</option>
                  <option value="call">Call</option>
                </NativeSelect>
                <div className="sm:col-span-2">
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject (optional)"
                  />
                </div>
              </div>
              <Textarea
                rows={2}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="What happened?"
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" variant="primary" disabled={createInteraction.isPending}>
                  <I.plus size={13} /> {createInteraction.isPending ? 'Saving…' : 'Log interaction'}
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Activity</h3>
            {query.isLoading ? (
              <div className="flex justify-center py-8 text-slate-400">
                <I.refresh size={18} className="animate-spin" />
              </div>
            ) : interactions.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">No interactions logged yet.</p>
            ) : (
              <ul className="space-y-3">
                {interactions.map((it) => {
                  const icon = I[TYPE_ICONS[it.type] || 'edit'];
                  return (
                    <li key={it.id} className="flex gap-3">
                      <div className="mt-0.5 w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                        {icon ? icon({ size: 13 }) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge tone="slate" size="xs">
                            {it.type}
                          </Badge>
                          {it.subject && (
                            <span className="text-sm font-medium text-slate-900">{it.subject}</span>
                          )}
                          <span className="text-[11px] text-slate-400">
                            {fmtWhen(it.occurred_at || it.created_at)}
                          </span>
                        </div>
                        {it.body && (
                          <p className="text-sm text-slate-600 mt-0.5 whitespace-pre-wrap">{it.body}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {query.hasNextPage && (
              <div className="flex justify-center pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => query.fetchNextPage()}
                  disabled={query.isFetchingNextPage}
                >
                  {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
