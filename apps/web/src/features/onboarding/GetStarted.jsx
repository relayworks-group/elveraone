import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowRight, ArrowRightLeft, Check, Package, Store, FileText, Building2,
  Users, Sparkles, Upload, CheckCircle2, Landmark, PlayCircle, ExternalLink,
  ArrowLeft,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';

// ─── Step 0: Welcome ───

function StepWelcome({ userName, onChoose }) {
  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-slate-900">
          Welcome{userName ? `, ${userName}` : ''}!
        </h1>
        <p className="text-slate-500 mt-2 text-lg">
          Let's get your books set up. It only takes a few minutes.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card
          className="border-2 border-transparent hover:border-blue-400 cursor-pointer transition-all hover:shadow-lg group"
          onClick={() => onChoose('scratch')}
        >
          <CardContent className="p-6 flex flex-col gap-4 h-full">
            <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center group-hover:bg-blue-200 transition-colors">
              <Sparkles className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Start Fresh</h2>
              <p className="text-slate-500 mt-1 text-sm">
                Brand new to accounting software? We'll guide you step by step — no accounting knowledge needed.
              </p>
            </div>
            <ul className="space-y-2 text-sm text-slate-600 flex-1">
              {['Set up your accounts list', 'Connect your bank', "You're good to go!"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
            <Button className="w-full bg-blue-600 hover:bg-blue-700">
              Start Fresh
            </Button>
          </CardContent>
        </Card>

        <Card
          className="border-2 border-transparent hover:border-purple-400 cursor-pointer transition-all hover:shadow-lg group"
          onClick={() => onChoose('migrate')}
        >
          <CardContent className="p-6 flex flex-col gap-4 h-full">
            <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center group-hover:bg-purple-200 transition-colors">
              <ArrowRightLeft className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Switching Systems</h2>
              <p className="text-slate-500 mt-1 text-sm">
                Coming from Xero, QuickBooks, MYOB or another tool? We'll help you bring your balances across.
              </p>
            </div>
            <ul className="space-y-2 text-sm text-slate-600 flex-1">
              {['Export your trial balance', 'Import opening balances', 'Continue from where you left off'].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
            <Button className="w-full bg-purple-600 hover:bg-purple-700">
              I'm Switching Systems
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Resources */}
      <div>
        <h2 className="text-lg font-bold text-slate-900 mb-4">Learning Resources</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { title: 'Getting Started with ElveraOne', type: 'Video · 4 min' },
            { title: 'Setting Up Your Online Store', type: 'Video · 6 min' },
            { title: 'Bank Reconciliation Basics', type: 'Video · 5 min' },
            { title: 'Creating Invoices & Getting Paid', type: 'Video · 4 min' },
          ].map((r) => (
            <a key={r.title} href="#" className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-white hover:shadow-sm hover:border-slate-300 transition-all group">
              <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 group-hover:bg-slate-200 transition-colors">
                <PlayCircle className="w-5 h-5 text-slate-400 group-hover:text-blue-500 transition-colors" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800 truncate">{r.title}</p>
                <p className="text-xs text-slate-400">{r.type}</p>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 shrink-0" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Step 1a: Accounts (scratch) ───

const DEFAULT_ACCOUNTS = [
  { type: 'Assets', color: 'bg-blue-100 text-blue-700', accounts: ['Cash on Hand', 'Accounts Receivable', 'Inventory'] },
  { type: 'Liabilities', color: 'bg-red-100 text-red-700', accounts: ['Accounts Payable', 'GST Payable'] },
  { type: 'Equity', color: 'bg-purple-100 text-purple-700', accounts: ['Retained Earnings', "Owner's Equity"] },
  { type: 'Revenue', color: 'bg-green-100 text-green-700', accounts: ['Sales'] },
  { type: 'Expenses', color: 'bg-amber-100 text-amber-700', accounts: ['Cost of Goods Sold', 'Office Supplies', 'Utilities', 'Marketing', 'Software', 'Travel', 'Rent', 'Wages'] },
];

function StepAccounts({ onNext, onSkip, onBack }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Your Accounts</h2>
        <p className="text-slate-500 mt-1">We've created a standard chart of accounts for you. You can customise these later from Settings.</p>
      </div>

      <div className="space-y-4">
        {DEFAULT_ACCOUNTS.map((group) => (
          <Card key={group.type}>
            <CardContent className="p-4">
              <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded ${group.color} mb-3`}>{group.type}</span>
              <div className="space-y-1.5">
                {group.accounts.map((name) => (
                  <div key={name} className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-lg text-sm text-slate-700">
                    <Check className="w-3.5 h-3.5 text-green-500 shrink-0" /> {name}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="p-4">
          <p className="text-sm text-blue-700">
            💡 Not sure what to keep? That's fine — keep everything for now. You can always delete or rename accounts later from <strong>Settings → Chart of Accounts</strong>.
          </p>
        </CardContent>
      </Card>

      <div className="flex justify-between pt-2">
        <Button variant="ghost" onClick={onBack}><ArrowLeft className="w-4 h-4" /> Back</Button>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onSkip}>Skip setup</Button>
          <Button onClick={onNext}>Save & Continue <ArrowRight className="w-4 h-4" /></Button>
        </div>
      </div>
    </div>
  );
}

// ─── Step 2a: Banking (scratch) ───

function StepBanking({ onFinish, onSkip, onBack }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Connect Your Bank</h2>
        <p className="text-slate-500 mt-1">Import transactions automatically and reconcile in one click.</p>
      </div>

      <Card>
        <CardContent className="p-5 space-y-4">
          {[
            { n: '1', t: 'Click "Connect Bank" below' },
            { n: '2', t: 'Choose your bank and log in securely' },
            { n: '3', t: 'Approve read-only access to your transactions' },
            { n: '4', t: 'Transactions appear automatically every day' },
          ].map((s) => (
            <div key={s.n} className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0">{s.n}</div>
              <p className="text-sm text-slate-700 pt-1">{s.text || s.t}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="border-slate-200 bg-slate-50">
        <CardContent className="p-4">
          <p className="text-sm text-slate-600">
            🔒 <strong>Your security matters.</strong> We use bank-grade encryption via Basiq. We never store your bank password. Access is read-only — we can only view transactions, never move money.
          </p>
        </CardContent>
      </Card>

      <div className="flex justify-between pt-2">
        <Button variant="ghost" onClick={onBack}><ArrowLeft className="w-4 h-4" /> Back</Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onFinish}>Skip, go to Dashboard</Button>
          <Button onClick={onFinish}><Landmark className="w-4 h-4" /> Connect Bank</Button>
        </div>
      </div>
    </div>
  );
}

// ─── Step 1b: Migration ───

function StepMigration({ onFinish, onSkip, onBack }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Import Your Data</h2>
        <p className="text-slate-500 mt-1">Select your current software to see export instructions, then upload your trial balance.</p>
      </div>

      <div className="space-y-2">
        {[
          { name: 'Xero', desc: 'Reports → Trial Balance → Export' },
          { name: 'QuickBooks', desc: 'Reports → Balance Sheet → Export to Excel' },
          { name: 'MYOB', desc: 'Reports → Trial Balance → Export' },
          { name: 'Other', desc: 'Export a trial balance CSV from your software' },
        ].map((v) => (
          <Card key={v.name} className="hover:shadow-sm hover:border-slate-300 cursor-pointer transition-all">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900">{v.name}</p>
                <p className="text-xs text-slate-500">{v.desc}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:bg-slate-50 transition-colors cursor-pointer">
        <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
        <p className="text-sm font-medium text-slate-700">Upload trial balance</p>
        <p className="text-xs text-slate-400 mt-1">CSV or Excel (.xlsx) file</p>
      </div>

      <div className="flex justify-between pt-2">
        <Button variant="ghost" onClick={onBack}><ArrowLeft className="w-4 h-4" /> Back</Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onFinish}>Skip, go to Dashboard</Button>
          <Button onClick={onFinish}>Continue <ArrowRight className="w-4 h-4" /></Button>
        </div>
      </div>
    </div>
  );
}

// ─── Progress indicator ───

function StepProgress({ step, path }) {
  const labels = path === 'migrate' ? ['Import Data'] : ['Your Accounts', 'Bank Connection'];
  return (
    <div className="flex items-center gap-2 mb-8">
      {labels.map((label, i) => (
        <div key={label} className="flex items-center gap-2 flex-1">
          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold transition-colors ${
            step - 1 > i ? 'bg-green-500 text-white' : step - 1 === i ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'
          }`}>
            {step - 1 > i ? <Check className="w-4 h-4" /> : i + 1}
          </div>
          <span className={`text-sm font-medium ${step - 1 === i ? 'text-blue-700' : 'text-slate-400'}`}>{label}</span>
          {i < labels.length - 1 && (
            <div className={`flex-1 h-1 rounded ${step - 1 > i ? 'bg-green-400' : 'bg-slate-200'}`} />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Main ───

export function GetStarted() {
  const navigate = useNavigate();
  const { user, hasWorkspace } = useAuth();
  const [path, setPath] = useState(null);
  const [step, setStep] = useState(0);
  const userName = user?.name?.split(' ')[0] || '';

  if (!hasWorkspace) { navigate('/onboarding', { replace: true }); return null; }

  const handleChoose = (p) => { setPath(p); setStep(1); };
  const handleFinish = () => navigate('/');
  const handleBack = () => { if (step === 1) { setStep(0); setPath(null); } else { setStep(step - 1); } };

  return (
    <div className="max-w-2xl mx-auto px-6 py-10">
      {step > 0 && <StepProgress step={step} path={path} />}

      {step === 0 && <StepWelcome userName={userName} onChoose={handleChoose} />}
      {step === 1 && path === 'scratch' && <StepAccounts onNext={() => setStep(2)} onSkip={handleFinish} onBack={handleBack} />}
      {step === 2 && path === 'scratch' && <StepBanking onFinish={handleFinish} onSkip={handleFinish} onBack={handleBack} />}
      {step === 1 && path === 'migrate' && <StepMigration onFinish={handleFinish} onSkip={handleFinish} onBack={handleBack} />}
    </div>
  );
}
