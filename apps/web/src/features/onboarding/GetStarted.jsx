import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowLeft, Loader2, CheckCircle2, Sparkles, ArrowRightLeft, Landmark, BookOpen, Check } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

// ─── Step indicator ───

function StepProgress({ step, totalSteps }) {
  return (
    <div className="flex items-center gap-1.5 mb-6">
      {Array.from({ length: totalSteps }, (_, i) => (
        <div
          key={i}
          className={`h-1.5 flex-1 rounded-full transition-colors ${
            i <= step ? 'bg-slate-900' : 'bg-slate-200'
          }`}
        />
      ))}
    </div>
  );
}

// ─── Step 0: Welcome / Path selection ───

function StepWelcome({ userName, onSelect }) {
  return (
    <div>
      <h2 className="text-xl font-bold text-slate-900">Welcome{userName ? `, ${userName}` : ''}!</h2>
      <p className="text-sm text-slate-500 mt-1 mb-6">How would you like to get started?</p>

      <div className="space-y-3">
        <button
          onClick={() => onSelect('scratch')}
          className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all group"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-900">Start fresh</p>
              <p className="text-xs text-slate-500 mt-0.5">New to accounting software — set up your chart of accounts and connect your bank</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 mt-1 transition-colors" />
          </div>
        </button>

        <button
          onClick={() => onSelect('migrate')}
          className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all group"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center flex-shrink-0">
              <ArrowRightLeft className="w-5 h-5 text-purple-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-900">Switching systems</p>
              <p className="text-xs text-slate-500 mt-0.5">Coming from Xero, QuickBooks, or MYOB — import your trial balance to continue where you left off</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 mt-1 transition-colors" />
          </div>
        </button>
      </div>
    </div>
  );
}

// ─── Step 1 (scratch): Accounts setup ───

const DEFAULT_ACCOUNTS = [
  { type: 'Assets', accounts: ['Cash on Hand', 'Accounts Receivable', 'Inventory'] },
  { type: 'Liabilities', accounts: ['Accounts Payable', 'GST Payable'] },
  { type: 'Equity', accounts: ['Retained Earnings', "Owner's Equity"] },
  { type: 'Revenue', accounts: ['Sales'] },
  { type: 'Expenses', accounts: ['Cost of Goods Sold', 'Office Supplies', 'Utilities', 'Marketing', 'Software', 'Travel', 'Rent', 'Wages'] },
];

const TYPE_COLORS = {
  Assets: 'bg-blue-50 text-blue-700',
  Liabilities: 'bg-red-50 text-red-700',
  Equity: 'bg-purple-50 text-purple-700',
  Revenue: 'bg-green-50 text-green-700',
  Expenses: 'bg-amber-50 text-amber-700',
};

function StepAccounts({ onNext, onBack }) {
  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Your Chart of Accounts</h2>
      <p className="text-sm text-slate-500 mt-1 mb-5">We've created a standard set of accounts for you. You can customise these later in Settings.</p>

      <div className="space-y-4 mb-5">
        {DEFAULT_ACCOUNTS.map((group) => (
          <div key={group.type}>
            <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-md mb-2 ${TYPE_COLORS[group.type]}`}>
              {group.type}
            </span>
            <div className="space-y-1">
              {group.accounts.map((name) => (
                <div key={name} className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-lg text-sm text-slate-700">
                  <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                  {name}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 mb-5">
        <p className="text-xs text-blue-700">Not sure what to keep? That's fine — keep everything for now. You can always delete or rename accounts later from Settings.</p>
      </div>

      <div className="flex gap-3">
        <Button variant="outline" onClick={onBack} className="flex-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        <Button onClick={onNext} className="flex-1">
          Save &amp; Continue <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Step 2 (scratch): Banking ───

function StepBanking({ onNext, onBack }) {
  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Connect Your Bank</h2>
      <p className="text-sm text-slate-500 mt-1 mb-5">Import transactions automatically and reconcile in one click.</p>

      <div className="space-y-3 mb-5">
        {[
          { num: '1', text: 'Click "Connect Bank" below' },
          { num: '2', text: 'Choose your bank and log in securely' },
          { num: '3', text: 'Approve read-only access' },
          { num: '4', text: 'Transactions appear automatically' },
        ].map((step) => (
          <div key={step.num} className="flex items-start gap-3">
            <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-semibold flex-shrink-0">
              {step.num}
            </div>
            <p className="text-sm text-slate-700 pt-1">{step.text}</p>
          </div>
        ))}
      </div>

      <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 mb-5">
        <p className="text-xs text-slate-600">
          <strong>Your security matters.</strong> We never store your bank password. Access is read-only — we can only view transactions, never move money.
        </p>
      </div>

      <div className="flex gap-3">
        <Button variant="outline" onClick={onBack} className="flex-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        <Button onClick={onNext} className="flex-1">
          <Landmark className="w-4 h-4" /> Connect Bank
        </Button>
      </div>

      <button onClick={onNext} className="w-full text-center text-sm text-slate-400 hover:text-slate-600 mt-3 transition-colors">
        Skip for now
      </button>
    </div>
  );
}

// ─── Step 1 (migrate): Migration placeholder ───

function StepMigration({ onNext, onBack }) {
  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Import Your Data</h2>
      <p className="text-sm text-slate-500 mt-1 mb-5">Export a trial balance from your current software and upload it here.</p>

      <div className="space-y-3 mb-5">
        {['Xero', 'QuickBooks', 'MYOB', 'Other'].map((vendor) => (
          <button
            key={vendor}
            className="w-full text-left px-4 py-3 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all text-sm font-medium text-slate-700"
          >
            {vendor}
          </button>
        ))}
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 mb-5">
        <p className="text-xs text-blue-700">
          Select your current accounting software and we'll walk you through exporting your trial balance.
        </p>
      </div>

      <div className="flex gap-3">
        <Button variant="outline" onClick={onBack} className="flex-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        <Button onClick={onNext} className="flex-1">
          Continue <ArrowRight className="w-4 h-4" />
        </Button>
      </div>

      <button onClick={onNext} className="w-full text-center text-sm text-slate-400 hover:text-slate-600 mt-3 transition-colors">
        Skip for now
      </button>
    </div>
  );
}

// ─── Done step ───

function StepDone() {
  const navigate = useNavigate();

  return (
    <div className="text-center">
      <div className="mx-auto w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-4">
        <CheckCircle2 className="w-6 h-6 text-green-600" />
      </div>
      <h2 className="text-xl font-bold text-slate-900">You're good to go!</h2>
      <p className="text-sm text-slate-500 mt-1 mb-6">
        Your workspace is set up and ready. We've sent you a welcome email with tips to help you get started.
      </p>
      <Button onClick={() => navigate('/')} className="w-full" size="lg">
        Go to Dashboard <ArrowRight className="w-4 h-4" />
      </Button>
    </div>
  );
}

// ─── Main wizard ───

export function GetStarted() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState('');
  const [path, setPath] = useState(null); // 'scratch' | 'migrate'
  const [step, setStep] = useState(0);

  useEffect(() => {
    api('/auth/me')
      .then((res) => {
        if (res.data.memberships.length === 0) { navigate('/onboarding'); return; }
        setUserName(res.data.user.name?.split(' ')[0] || '');
        setLoading(false);
      })
      .catch(() => navigate('/login'));
  }, [navigate]);

  const handleSelectPath = (p) => {
    setPath(p);
    setStep(1);
  };

  const totalSteps = path === 'scratch' ? 4 : 3; // welcome + accounts + banking + done  OR  welcome + migrate + done
  const isDone = (path === 'scratch' && step === 3) || (path === 'migrate' && step === 2);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-gradient-to-br from-black via-slate-900 to-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-black via-slate-900 to-black overflow-y-auto">
      <div className="flex items-center justify-center min-h-full p-6">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="flex items-center justify-center gap-3 mb-8">
            <img src="/logo.jpg" alt="ElveraOne Logo" className="w-12 h-12 rounded-xl shadow-lg object-cover" />
            <span className="text-3xl font-bold text-white">ElveraOne</span>
          </div>

          <Card className="shadow-[0_8px_30px_rgba(0,0,0,.12)]">
            <CardContent className="p-6">
              {step > 0 && <StepProgress step={step - 1} totalSteps={totalSteps - 1} />}

              {step === 0 && (
                <StepWelcome userName={userName} onSelect={handleSelectPath} />
              )}

              {step === 1 && path === 'scratch' && (
                <StepAccounts onNext={() => setStep(2)} onBack={() => { setStep(0); setPath(null); }} />
              )}

              {step === 2 && path === 'scratch' && (
                <StepBanking onNext={() => setStep(3)} onBack={() => setStep(1)} />
              )}

              {step === 1 && path === 'migrate' && (
                <StepMigration onNext={() => setStep(2)} onBack={() => { setStep(0); setPath(null); }} />
              )}

              {isDone && <StepDone />}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
