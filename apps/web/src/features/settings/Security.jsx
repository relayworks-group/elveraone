import { PageShell } from '@/components/ui/page-shell';
import { MfaSettings } from './MfaSettings';

export function Security() {
  return (
    <PageShell title="Security" subtitle="Manage your account security settings.">
      <div className="max-w-3xl">
        <MfaSettings />
      </div>
    </PageShell>
  );
}
