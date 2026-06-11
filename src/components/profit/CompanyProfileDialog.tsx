import { useEffect, useRef, useState } from 'react';
import { useCompanyProfile } from '@/state';
import type { CompanyProfile } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Building2, Upload, X } from 'lucide-react';

interface CompanyProfileDialogProps {
  trigger?: React.ReactNode;
}

export function CompanyProfileDialog({ trigger }: CompanyProfileDialogProps) {
  const { profile, saveProfile } = useCompanyProfile();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<CompanyProfile>(profile);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setDraft(profile);
  }, [open, profile]);

  const set = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const handleLogo = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => set('logoDataUrl', String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    saveProfile(draft);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm">
            <Building2 className="w-4 h-4 mr-2" />
            Company Details
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Company Details</DialogTitle>
          <DialogDescription>
            Used as branding on every quotation. Stored locally on this device.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded border bg-muted">
              {draft.logoDataUrl ? (
                <img src={draft.logoDataUrl} alt="Logo" className="h-full w-full object-contain" />
              ) : (
                <Building2 className="h-6 w-6 text-muted-foreground" />
              )}
            </div>
            <div className="flex gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleLogo(e.target.files?.[0])}
              />
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="w-4 h-4 mr-2" />
                Upload Logo
              </Button>
              {draft.logoDataUrl && (
                <Button variant="ghost" size="sm" onClick={() => set('logoDataUrl', null)}>
                  <X className="w-4 h-4 mr-2" />
                  Remove
                </Button>
              )}
            </div>
          </div>

          <div>
            <Label>Company Name</Label>
            <Input value={draft.name} onChange={(e) => set('name', e.target.value)} />
          </div>

          <div>
            <Label>Address</Label>
            <Textarea
              rows={2}
              placeholder="One line per row"
              value={draft.addressLines.join('\n')}
              onChange={(e) =>
                set('addressLines', e.target.value.split('\n').map((l) => l.trim()).filter(Boolean))
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Phone</Label>
              <Input value={draft.phone} onChange={(e) => set('phone', e.target.value)} />
            </div>
            <div>
              <Label>Email</Label>
              <Input value={draft.email} onChange={(e) => set('email', e.target.value)} />
            </div>
            <div>
              <Label>Website</Label>
              <Input value={draft.website} onChange={(e) => set('website', e.target.value)} />
            </div>
            <div>
              <Label>Registration No.</Label>
              <Input
                value={draft.registrationNumber}
                onChange={(e) => set('registrationNumber', e.target.value)}
              />
            </div>
            <div>
              <Label>VAT Number</Label>
              <Input value={draft.vatNumber} onChange={(e) => set('vatNumber', e.target.value)} />
            </div>
            <div>
              <Label>Currency</Label>
              <Select value={draft.currency} onValueChange={(v) => set('currency', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ZAR">ZAR (R)</SelectItem>
                  <SelectItem value="USD">USD ($)</SelectItem>
                  <SelectItem value="EUR">EUR (€)</SelectItem>
                  <SelectItem value="GBP">GBP (£)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>VAT Rate (%)</Label>
              <Input
                type="number"
                value={draft.vatRatePct}
                onChange={(e) => set('vatRatePct', Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <Label>Quote Validity (days)</Label>
              <Input
                type="number"
                value={draft.validityDays}
                onChange={(e) => set('validityDays', Number(e.target.value) || 0)}
              />
            </div>
          </div>

          <div>
            <Label>Terms &amp; Conditions</Label>
            <Textarea rows={3} value={draft.terms} onChange={(e) => set('terms', e.target.value)} />
          </div>

          <div>
            <Label>Banking Details</Label>
            <Textarea
              rows={2}
              value={draft.bankDetails}
              onChange={(e) => set('bankDetails', e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
