import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';

const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform);
const mod = isMac ? '⌘' : 'Ctrl';

const SHORTCUTS = [
  {
    group: 'Global',
    items: [
      { label: 'Open command palette', keys: [mod, 'K'] },
      { label: 'Close any dialog', keys: ['Esc'] },
    ],
  },
  {
    group: 'Create (from command palette)',
    items: [
      { label: 'New invoice', keys: [mod, 'I'] },
      { label: 'New expense', keys: [mod, 'E'] },
      { label: 'New customer', keys: [mod, 'C'] },
      { label: 'New product', keys: [mod, 'P'] },
    ],
  },
  {
    group: 'Command palette',
    items: [
      { label: 'Move down / up', keys: ['↓', '↑'] },
      { label: 'Open highlighted', keys: ['↵'] },
    ],
  },
];

function Key({ children }) {
  return (
    <kbd className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
      {children}
    </kbd>
  );
}

export function KeyboardShortcutsModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="Move around the app without leaving the keyboard."
      icon={<I.keyboard size={18} />}
      tone="blue"
      size="lg"
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-5">
        {SHORTCUTS.map((section) => (
          <div key={section.group}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              {section.group}
            </p>
            <ul className="space-y-1.5">
              {section.items.map((s) => (
                <li key={s.label} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-700">{s.label}</span>
                  <span className="flex items-center gap-1.5">
                    {s.keys.map((k, idx) => (
                      <span key={idx} className="flex items-center gap-1">
                        {idx > 0 && <span className="text-[10px] text-slate-400">then</span>}
                        <Key>{k}</Key>
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
