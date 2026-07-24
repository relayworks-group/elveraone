import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';

const RESOURCES = [
  {
    title: 'Documentation',
    desc: 'Setup guides, integrations, and API reference.',
    icon: I.file,
    href: 'https://docs.elveraone.com',
  },
  {
    title: 'Video tutorials',
    desc: 'Short walkthroughs of every module.',
    icon: I.play,
    href: 'https://elveraone.com/learn',
  },
  {
    title: 'Contact support',
    desc: 'Get a reply within one business day.',
    icon: I.mail,
    href: 'mailto:support@elveraone.com',
  },
  {
    title: 'Status & uptime',
    desc: 'Live status of every Elvera service.',
    icon: I.shieldCheck,
    href: 'https://status.elveraone.com',
  },
];

export function HelpModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Help & docs"
      description="Find guides, watch tutorials, or reach out for support."
      icon={<I.help size={18} />}
      tone="blue"
      size="lg"
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {RESOURCES.map((r) => {
          const Icon = r.icon;
          return (
            <a
              key={r.title}
              href={r.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Icon size={16} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{r.title}</p>
                <p className="text-xs text-slate-500">{r.desc}</p>
              </div>
              <I.external size={14} className="text-slate-300 shrink-0 mt-1" />
            </a>
          );
        })}
      </div>
    </Modal>
  );
}
