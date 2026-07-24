import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { useDeleteCampaign, useSendCampaign } from '@/lib/queries/campaign';
import { PageShell } from '@/components/ui/page-shell';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { CampaignsList } from './CampaignsList';
import { CampaignComposer } from './CampaignComposer';
import { CampaignSendResults } from './CampaignSendResults';

const EDITABLE = ['draft', 'scheduled', 'failed'];

export function Campaigns() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  // null (list) | 'new' | { mode: 'edit'|'results', campaign }
  const [route, setRoute] = useState(null);
  const deleteCampaign = useDeleteCampaign(workspaceId);
  const sendCampaign = useSendCampaign(workspaceId);

  const handleDelete = async (campaign) => {
    try {
      await deleteCampaign.mutateAsync(campaign.id);
      toast.success('Campaign deleted');
      setRoute(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete campaign');
    }
  };

  const handleResend = async (campaign) => {
    try {
      await sendCampaign.mutateAsync({ id: campaign.id });
      toast.success('Campaign re-queued');
    } catch (err) {
      toast.error(err.message || 'Failed to re-send campaign');
    }
  };

  const openCampaign = (campaign) => {
    // Editable campaigns open the composer; the rest show their send results.
    if (EDITABLE.includes(campaign.status)) setRoute({ mode: 'edit', campaign });
    else setRoute({ mode: 'results', campaign });
  };

  let content;
  if (route === 'new' || route?.mode === 'edit') {
    content = (
      <CampaignComposer
        workspaceId={workspaceId}
        campaign={route === 'new' ? null : route.campaign}
        onDone={() => setRoute(null)}
      />
    );
  } else if (route?.mode === 'results') {
    content = (
      <CampaignSendResults
        workspaceId={workspaceId}
        campaign={route.campaign}
        onBack={() => setRoute(null)}
        onDelete={handleDelete}
        onResend={handleResend}
        resending={sendCampaign.isPending}
      />
    );
  } else {
    content = (
      <div className="space-y-4">
        <div className="flex justify-end">
          <Button size="md" variant="primary" onClick={() => setRoute('new')}>
            <I.plus size={14} /> Create campaign
          </Button>
        </div>
        <CampaignsList workspaceId={workspaceId} onCreate={() => setRoute('new')} onOpen={openCampaign} />
      </div>
    );
  }

  return (
    <PageShell
      title="Email & SMS"
      subtitle="Broadcast campaigns to your customer segments, and track delivery."
    >
      {content}
    </PageShell>
  );
}
