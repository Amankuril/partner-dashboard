import { useState } from 'react';
import toast from 'react-hot-toast';
import { Building2, Landmark, Lock, User } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useVocab } from '../../lib/vocab';
import { date } from '../../lib/format';
import { KIND } from '../../lib/validate';
import { Avatar, Badge, Button, Card, CardHeader, Field, KeyValue, Label, Modal, PageHeader, Segmented } from '../../components/ui';
import { ImageUpload } from '../../components/ui/ImageUpload';

function BankModal({ open, onClose }) {
  const { partner, setPartner } = useAuth();
  const [f, setF] = useState({ accountHolderName: partner.bank.accountHolderName, bankName: partner.bank.bankName, accountNumber: '', confirmAccountNumber: '', ifscCode: partner.bank.ifscCode, accountType: partner.bank.accountType, upiId: partner.bank.upiId });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k, x) => { setF(p => ({ ...p, [k]: x })); setErrors(p => ({ ...p, [k]: undefined })); };
  const save = async () => {
    setBusy(true);
    try {
      const d = await api('/profile/bank', { method: 'PUT', body: f });
      setPartner(d.partner);
      toast.success('Bank account updated');
      onClose();
    } catch (e) { if (e.fields) setErrors(e.fields); toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Change bank account" subtitle="The next payout goes to this account." size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save bank account</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Account holder name" required value={f.accountHolderName} onChange={x => set('accountHolderName', x)} error={errors.accountHolderName} />
        <Field label="Bank name" required value={f.bankName} onChange={x => set('bankName', x)} error={errors.bankName} />
        <Field label="Account number" required value={f.accountNumber} filter={KIND.account} onChange={x => set('accountNumber', x)} error={errors.accountNumber} />
        <Field label="Confirm account number" required value={f.confirmAccountNumber} filter={KIND.account} onChange={x => set('confirmAccountNumber', x)} error={errors.confirmAccountNumber} onPaste={e => e.preventDefault()} />
        <Field label="IFSC code" required value={f.ifscCode} filter={KIND.ifsc} onChange={x => set('ifscCode', x)} error={errors.ifscCode} />
        <div><Label>Account type</Label><Segmented value={f.accountType} onChange={x => set('accountType', x)} options={[{ value: 'savings', label: 'Savings' }, { value: 'current', label: 'Current' }]} /></div>
        <Field label="UPI ID" hint="Optional" value={f.upiId} onChange={x => set('upiId', x.trim())} error={errors.upiId} />
      </div>
    </Modal>
  );
}

/** The business, its owner and the payout account. */
export default function Profile() {
  const v = useVocab();
  const { partner, setPartner } = useAuth();
  const [f, setF] = useState(() => ({ businessName: partner.businessName, description: partner.description, logo: partner.logo, ownerName: partner.ownerName, ownerEmail: partner.ownerEmail, primaryContactNumber: partner.primaryContactNumber, ownerImage: partner.ownerImage }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [bank, setBank] = useState(false);
  const dirty = Object.keys(f).some(k => f[k] !== partner[k]);
  const set = (k, x) => { setF(p => ({ ...p, [k]: x })); setErrors(p => ({ ...p, [k]: undefined })); };
  const save = async () => {
    setBusy(true);
    try {
      const d = await api('/profile', { method: 'PUT', body: f });
      setPartner(d.partner);
      toast.success('Profile saved');
    } catch (e) { if (e.fields) setErrors(e.fields); toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Business Profile" subtitle="Your business details, the owner and where we pay you." actions={<Button loading={busy} disabled={!dirty} onClick={save}>Save changes</Button>} />
      <Card className="relative mb-5 overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
        <div className="relative flex flex-wrap items-center gap-5">
          <Avatar src={partner.logo} name={partner.businessName} size={72} rounded="rounded-2xl" />
          <div className="min-w-0 flex-1">
            <p className="text-xl font-bold text-ink">{partner.businessName}</p>
            <p className="text-sm text-ink-3">{v.partner} partner · Joined {date(partner.createdAt)}</p>
            <div className="mt-2 flex flex-wrap gap-1.5"><Badge tone="success" dot>Approved</Badge><Badge>+91 {partner.phone}</Badge>{partner.referralCode && <Badge tone="brand">Referral code {partner.referralCode}</Badge>}</div>
          </div>
        </div>
      </Card>
      <div className="space-y-5">
        <Card>
          <CardHeader icon={Building2} title="Business" subtitle="The name and logo customers see." />
          <div className="grid gap-5 md:grid-cols-[150px_1fr]">
            <ImageUpload label="Logo" required value={f.logo} onChange={x => set('logo', x)} aspect="aspect-square" />
            <div className="grid content-start gap-4">
              <Field label="Business name" required value={f.businessName} onChange={x => set('businessName', x)} error={errors.businessName} />
              <Field label="Description" multiline value={f.description} onChange={x => set('description', x.slice(0, 500))} hint={`${f.description.length}/500`} error={errors.description} />
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader icon={User} title="Owner" subtitle="We contact this person about the account." />
          <div className="grid gap-5 md:grid-cols-[150px_1fr]">
            <ImageUpload label="Photo" hint="Optional" value={f.ownerImage} onChange={x => set('ownerImage', x)} aspect="aspect-square" />
            <div className="grid content-start gap-4 sm:grid-cols-2">
              <Field label="Owner name" required value={f.ownerName} onChange={x => set('ownerName', x)} error={errors.ownerName} />
              <Field label="Email" required type="email" value={f.ownerEmail} onChange={x => set('ownerEmail', x)} error={errors.ownerEmail} />
              <Field label="Login mobile" value={`+91 ${partner.phone}`} disabled help={<span className="inline-flex items-center gap-1"><Lock className="size-3" />Your sign-in number cannot be changed here.</span>} />
              <Field label="Business contact number" required prefix="+91" value={f.primaryContactNumber} filter={KIND.phone} onChange={x => set('primaryContactNumber', x)} error={errors.primaryContactNumber} />
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader icon={Landmark} title="Bank account" subtitle={partner.bank.updatedAt ? `Updated ${date(partner.bank.updatedAt)}` : 'Where your payouts go.'} action={<Button size="sm" variant="secondary" onClick={() => setBank(true)}>Change</Button>} />
          <KeyValue className="lg:grid-cols-3" items={[
            ['Account holder', partner.bank.accountHolderName], ['Bank', partner.bank.bankName], ['Account number', <span key="acc" className="font-mono">{partner.bank.accountNumberMasked}</span>],
            ['IFSC', <span key="ifsc" className="font-mono">{partner.bank.ifscCode}</span>], ['Type', partner.bank.accountType === 'current' ? 'Current' : 'Savings'], ['UPI', partner.bank.upiId],
          ]} />
        </Card>
      </div>
      {bank && <BankModal open onClose={() => setBank(false)} />}
    </div>
  );
}
