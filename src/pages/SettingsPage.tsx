import React, { useState } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  ShieldAlert,
  Sun,
  Moon,
  History,
} from 'lucide-react';
import { useCatalogStore } from '@/store/useCatalogStore';
import { useToastStore } from '@/store/useToastStore';
import { PERMISSIONS_MATRIX, ROLE_META } from '@/constants/config';
import type { AppSettings, ModuleKey, UserRole } from '@/types/models';
import { downloadJSON } from '@/utils/exports';
import { formatAppDateTime } from '@/utils/formatters';
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/Primitives';

export function SettingsPage() {
  const {
    settings,
    branches,
    teamMembers,
    activities,
    activeRole,
    setActiveRole,
    lastBackupAt,
    updateSettings,
    updateLastBackupAt,
    restoreFromBackup,
    resetDemoData,
    products,
    attributes,
    copyDrafts,
    collections,
    qualityChecks,
    exports: exportJobs,
    categories,
    schemaVersion,
  } = useCatalogStore();
  const toast = useToastStore((s) => s.push);

  const [draft, setDraft] = useState<AppSettings>({
    ...settings,
    referenceFormats: { ...settings.referenceFormats },
  });
  const [resetOpen, setResetOpen] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(draft);
    toast({ title: 'Settings saved', description: 'Business profile and workspace preferences updated locally.', variant: 'success' });
  };

  const handleBackupDownload = () => {
    const payload = {
      schemaVersion,
      exportedAt: new Date().toISOString(),
      products,
      attributes,
      copyDrafts,
      collections,
      qualityChecks,
      exports: exportJobs,
      categories,
      branches,
      teamMembers,
      settings,
    };
    downloadJSON(`leo-catalogai-backup-${new Date().toISOString().slice(0, 10)}`, payload);
    updateLastBackupAt();
    toast({ title: 'JSON backup downloaded', description: 'Saved locally to your downloads folder.', variant: 'success' });
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = restoreFromBackup(parsed);
        toast({
          title: res.ok ? 'Backup restored' : 'Restore failed',
          description: res.message,
          variant: res.ok ? 'success' : 'error',
        });
      } catch {
        toast({ title: 'Invalid JSON', description: 'Could not parse backup file.', variant: 'error' });
      }
    };
    reader.readAsText(file);
  };

  const modules: ModuleKey[] = ['dashboard', 'products', 'attributes', 'copy_studio', 'collections', 'quality', 'exports', 'reports', 'settings'];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Administration"
        description="Configure business profile, reference number formats, appearance, simulated roles, backups, and demo reset."
        demoBadge="Frontend-only demo controls"
      />

      <form onSubmit={handleSave} className="space-y-5">
        {/* Business Profile */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-ink">Business Profile (Printed on Catalogues & PDFs)</h2>
              <p className="text-xs text-ink-muted">Changes immediately apply to PDF exports, print previews, and header text.</p>
            </div>
            <Button type="submit" size="sm">
              <Save className="h-3.5 w-3.5" /> Save Settings
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Business Name">
              <Input value={draft.businessName} onChange={(e) => setDraft({ ...draft, businessName: e.target.value })} />
            </Field>
            <Field label="Tagline">
              <Input value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} />
            </Field>
            <Field label="Demo GSTIN">
              <Input value={draft.gstinDemo} onChange={(e) => setDraft({ ...draft, gstinDemo: e.target.value })} />
            </Field>
            <Field label="Contact Email">
              <Input value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            </Field>
            <Field label="Phone">
              <Input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
            </Field>
            <Field label="Website">
              <Input value={draft.website} onChange={(e) => setDraft({ ...draft, website: e.target.value })} />
            </Field>
          </div>
          <Field label="Registered Address">
            <Input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Operating Hours">
              <Input value={draft.operatingHours} onChange={(e) => setDraft({ ...draft, operatingHours: e.target.value })} />
            </Field>
            <Field label="Date Display Format">
              <Select
                value={draft.dateFormat}
                onChange={(e) => setDraft({ ...draft, dateFormat: e.target.value as AppSettings['dateFormat'] })}
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY (India)</option>
                <option value="DD MMM YYYY">DD MMM YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </Select>
            </Field>
            <Field label="Default GST Rate (%)">
              <Select
                value={draft.defaultGstRate}
                onChange={(e) => setDraft({ ...draft, defaultGstRate: Number(e.target.value) })}
              >
                <option value={0}>0%</option>
                <option value={5}>5%</option>
                <option value={12}>12%</option>
                <option value={18}>18%</option>
              </Select>
            </Field>
          </div>
          <Field label="Holiday / Seasonal Calendar Note">
            <Textarea value={draft.holidayNote} onChange={(e) => setDraft({ ...draft, holidayNote: e.target.value })} className="min-h-[60px]" />
          </Field>
        </Card>

        {/* Reference Formats & Appearance */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="p-5 space-y-4">
            <h2 className="font-display text-sm font-bold text-ink">Reference Number Prefixes</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {([
                ['productPrefix', 'Products'],
                ['attributePrefix', 'Attributes'],
                ['copyPrefix', 'Copy Drafts'],
                ['collectionPrefix', 'Collections'],
                ['qualityPrefix', 'Quality Queue'],
                ['exportPrefix', 'Exports'],
              ] as Array<[keyof AppSettings['referenceFormats'], string]>).map(([k, label]) => (
                <Field key={k} label={label}>
                  <Input
                    value={draft.referenceFormats[k]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        referenceFormats: { ...draft.referenceFormats, [k]: e.target.value.toUpperCase() },
                      })
                    }
                    className="font-mono"
                  />
                </Field>
              ))}
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="font-display text-sm font-bold text-ink">Appearance & Alerts</h2>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={draft.theme === 'light' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setDraft({ ...draft, theme: 'light' });
                  updateSettings({ theme: 'light' });
                }}
              >
                <Sun className="h-3.5 w-3.5" /> Light Theme
              </Button>
              <Button
                type="button"
                variant={draft.theme === 'dark' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setDraft({ ...draft, theme: 'dark' });
                  updateSettings({ theme: 'dark' });
                }}
              >
                <Moon className="h-3.5 w-3.5" /> Dark Theme
              </Button>
            </div>
            <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enableLowCompletenessAlerts}
                onChange={(e) => setDraft({ ...draft, enableLowCompletenessAlerts: e.target.checked })}
                className="rounded border-line-strong text-magenta-500"
              />
              Enable low-completeness alerts on dashboard
            </label>
            <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enableApprovalReminders}
                onChange={(e) => setDraft({ ...draft, enableApprovalReminders: e.target.checked })}
                className="rounded border-line-strong text-magenta-500"
              />
              Enable pending approval queue reminders
            </label>
          </Card>
        </div>
      </form>

      {/* Roles & Permissions Matrix (Simulated) */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-magenta-500" />
              <h2 className="font-display text-sm font-bold text-ink">Demo Roles & Permissions Matrix</h2>
            </div>
            <p className="text-xs text-ink-muted">
              Simulated frontend role-based visibility only — not production-grade security or authentication.
            </p>
          </div>
          <Select value={activeRole} onChange={(e) => setActiveRole(e.target.value as UserRole)} className="h-9 w-auto text-xs">
            {(Object.keys(ROLE_META) as UserRole[]).map((r) => (
              <option key={r} value={r}>Active Role: {ROLE_META[r].label}</option>
            ))}
          </Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-line bg-canvas-subtle/60 text-[11px] font-semibold uppercase text-ink-muted">
              <tr>
                <th className="px-3 py-2.5">Module</th>
                {(Object.keys(ROLE_META) as UserRole[]).map((r) => (
                  <th key={r} className="px-3 py-2.5">{ROLE_META[r].label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {modules.map((mod) => (
                <tr key={mod}>
                  <td className="px-3 py-2 font-semibold capitalize text-ink">{mod.replace('_', ' ')}</td>
                  {(Object.keys(ROLE_META) as UserRole[]).map((r) => (
                    <td key={r} className="px-3 py-2 text-[11px] text-ink-secondary">
                      {PERMISSIONS_MATRIX[r][mod].join(', ')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Branches + Backup & Reset */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-sm font-bold text-ink">Demo Branches (Tamil Nadu)</h2>
          <div className="space-y-2.5">
            {branches.map((b) => (
              <div key={b.id} className="rounded-lg border border-line bg-canvas-subtle/40 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">{b.name}</span>
                  <span className="font-mono text-[10px] text-magenta-600">{b.code}</span>
                </div>
                <div className="text-ink-muted mt-0.5">{b.address}</div>
                <div className="text-ink-muted">{b.phone}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div>
            <h2 className="font-display text-sm font-bold text-ink">Local Backup, Restore & Reset</h2>
            <p className="text-xs text-ink-muted">
              All data is stored in browser LocalStorage (schema v{schemaVersion}).
              {lastBackupAt && ` Last backup: ${formatAppDateTime(lastBackupAt)}.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={handleBackupDownload}>
              <Download className="h-3.5 w-3.5" /> Download JSON Backup
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-canvas-card px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas-subtle">
              <Upload className="h-3.5 w-3.5" /> Restore JSON Backup
              <input type="file" accept=".json,application/json" className="hidden" onChange={handleRestoreFile} />
            </label>
            <Button variant="danger" size="sm" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </Button>
          </div>
          <div className="rounded-lg border border-line bg-canvas-subtle/50 p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink mb-2">
              <History className="h-3.5 w-3.5 text-ink-muted" /> Latest Audit Log Entries
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto text-[11px] text-ink-secondary">
              {activities.slice(0, 6).map((a) => (
                <div key={a.id} className="flex justify-between gap-2">
                  <span className="truncate"><strong className="text-ink">{a.action}:</strong> {a.description}</span>
                  <span className="shrink-0 font-mono text-[10px] text-ink-muted">{a.entityRef}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset All Demo Data?"
        description="This will replace your current browser edits with the original realistic Tamil Nadu / INR demo dataset (14 SKUs, 12 attributes, 10 copy drafts, 6 collections, 8 quality checks, 6 exports). This cannot be undone unless you downloaded a JSON backup."
        confirmLabel="Reset Demo Data"
        onConfirm={() => {
          resetDemoData();
          toast({ title: 'Demo data restored', description: 'Initial seed dataset loaded cleanly.', variant: 'success' });
        }}
      />
    </div>
  );
}
