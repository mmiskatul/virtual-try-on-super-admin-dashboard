'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Cpu,
  EyeOff,
  XCircle,
} from 'lucide-react';
import { AiInfrastructure } from '../../components/modules/AiInfrastructure';
import { usePlatformStore } from '../../stores/usePlatformStore';
import { notify } from '../../lib/notify';
import { useMounted } from '../../hooks/useMounted';
import { usePermissions } from '../../hooks/usePermissions';
import {
  AdminPageHeader,
  AdminPermissionGate,
  EmptyPanel,
  InlineAlert,
  MetricCard,
  ComingSoon,
  SectionPanel,
  StatusPill,
  TabBar,
} from '../../components/shared/AdminUi';
import { Button } from '../../components/ui/button';

export type AiOrTryOnTab =
  | 'ai-overview'
  | 'providers'
  | 'models'
  | 'configuration'
  | 'costs'
  | 'jobs'
  | 'queue'
  | 'failed'
  | 'quality';

export function AiOperationsView({
  initialTab = 'ai-overview',
  modelId,
  jobId,
}: {
  initialTab?: AiOrTryOnTab;
  modelId?: string;
  jobId?: string;
}) {
  const mounted = useMounted();
  const { can } = usePermissions();
  const tenants = usePlatformStore((s) => s.tenants);
  const aiModels = usePlatformStore((s) => s.aiModels);
  const aiRouting = usePlatformStore((s) => s.aiRouting);
  const tryOnJobs = usePlatformStore((s) => s.tryOnJobs);
  const creditLedger = usePlatformStore((s) => s.creditLedger);

  const adjustTenantCredits = usePlatformStore((s) => s.adjustTenantCredits);


  const tab = initialTab;
  const [pickedCreditTenantId, setCreditTenantId] = useState('');
  // follow the first loaded tenant until the admin picks one
  const creditTenantId = pickedCreditTenantId || tenants[0]?.id || '';
  const [creditDelta, setCreditDelta] = useState('500');
  const [creditType, setCreditType] = useState<'GRANT_PROMO' | 'ADMIN_ADJUSTMENT'>('GRANT_PROMO');
  const [creditReason, setCreditReason] = useState('');

  const canConfigAi = can('ai', 'configure');
  const safeJobs = mounted ? tryOnJobs : [];
  const safeModels = mounted ? aiModels : [];
  const safeProviders = React.useMemo(() => {
    const byProvider = new Map<string, { id: string; models: string[]; active: number }>();
    for (const m of safeModels) {
      const row = byProvider.get(m.providerId) || { id: m.providerId, models: [], active: 0 };
      row.models.push(m.name);
      if (m.active) row.active += 1;
      byProvider.set(m.providerId, row);
    }
    // keep the currently routed providers selectable even if they have no registered model
    for (const id of [aiRouting.primaryProvider, aiRouting.secondaryProvider]) {
      if (id && !byProvider.has(id)) byProvider.set(id, { id, models: [], active: 0 });
    }
    return Array.from(byProvider.values());
  }, [safeModels, aiRouting.primaryProvider, aiRouting.secondaryProvider]);
  const safeLedger = mounted ? creditLedger : [];
  const safeTenants = mounted ? tenants : [];

  if (modelId) {
    const model = safeModels.find((m) => m.id === modelId);
    return (
      <AdminPermissionGate module="ai" action="view">
        <div className="space-y-6">
          <AdminPageHeader
            eyebrow="AI Model Registry"
            title={model ? model.name : `Model ${modelId}`}
            actions={
              <Link href="/admin/ai/models">
                <Button variant="outline" size="sm">Back to Models</Button>
              </Link>
            }
          />
          {!model ? (
            <EmptyPanel title="Model not found" description="No AI model ID matched." />
          ) : (
            <SectionPanel title={`${model.id} (${model.version})`} right={<StatusPill status={model.active ? 'ACTIVE' : 'DISABLED'} />}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div><span className="text-slate-400">Provider</span><p className="font-bold uppercase">{model.providerId}</p></div>
                <div><span className="text-slate-400">Category</span><p className="font-semibold">{model.category}</p></div>
                <div><span className="text-slate-400">Resolution</span><p className="font-mono">{model.resolution}</p></div>
                <div><span className="text-slate-400">Est. Cost / Run</span><p className="font-bold">${model.estCostUsd.toFixed(3)}</p></div>
                <div><span className="text-slate-400">Required Entitlement</span><p className="font-mono">{model.requiredEntitlement}</p></div>
                <div><span className="text-slate-400">Garments</span><p>{model.supportedGarments.join(', ')}</p></div>
              </div>
              <ComingSoon>Turning models on or off does not change which model runs try-ons yet.</ComingSoon>
            </SectionPanel>
          )}
        </div>
      </AdminPermissionGate>
    );
  }

  if (jobId) {
    const job = safeJobs.find((j) => j.id === jobId);
    return (
      <AdminPermissionGate module="tryon" action="view">
        <div className="space-y-6">
          <AdminPageHeader
            eyebrow="Virtual Try-On Job Telemetry"
            title={job ? `Job ${job.id}` : `Job ${jobId}`}
            subtitle="Job status and details. Customer photographs are not shown here."
            actions={
              <Link href="/admin/try-on/jobs">
                <Button variant="outline" size="sm">Back to Jobs</Button>
              </Link>
            }
          />
          {!job ? (
            <EmptyPanel title="Generation job not found" description="No try-on generation record matched this ID." />
          ) : (
            <SectionPanel title={`${job.tenantName} — ${job.productName}`} right={<StatusPill status={job.status} />}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div><span className="text-slate-400">Tenant ID</span><p className="font-mono">{job.tenantId}</p></div>
                <div><span className="text-slate-400">Created</span><p>{job.createdAt || '—'}</p></div>
                {job.errorMessage && (
                  <div className="col-span-2"><span className="text-slate-400">Failure Reason</span><p className="font-bold text-rose-700">{job.errorMessage}</p></div>
                )}
              </div>

              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex items-center gap-3 text-xs text-slate-700">
                <EyeOff className="w-5 h-5 text-slate-500 shrink-0" />
                <div>
                  <p className="font-bold text-slate-900">Customer Photograph Hidden</p>
                  <p>Customer uploads and try-on results cannot be viewed from this console.</p>
                </div>
              </div>

              <ComingSoon>Retrying and cancelling jobs from this console is not available.</ComingSoon>
            </SectionPanel>
          )}
        </div>
      </AdminPermissionGate>
    );
  }

  const failedJobs = safeJobs.filter((j) => j.status === 'FAILED');
  const queueJobs = safeJobs.filter((j) => j.status === 'QUEUED' || j.status === 'PROCESSING');

  return (
    <AdminPermissionGate module={['jobs', 'queue', 'failed', 'quality'].includes(tab) ? 'tryon' : 'ai'} action="view">
      <div className="space-y-6">
        <AdminPageHeader
          eyebrow="AI Infrastructure & Virtual Try-On Ops"
          title="AI Providers, Routing, Queues & Credit Ledger"
          subtitle="Govern multi-provider image generation APIs, GPU fallback policies, generation job failure triage, and tenant credit balances."
        />

        <TabBar
          active={tab}
          tabs={[
            ['ai-overview', 'AI Overview', '/admin/ai'],
            ['providers', 'Live AI Keys & Providers', '/admin/ai/providers'],
            ['models', 'Model Registry', '/admin/ai/models'],
            ['configuration', 'Routing Policy', '/admin/ai/configuration'],
            ['costs', 'Costs & Credits', '/admin/ai/costs'],
            ['jobs', 'Try-On Jobs', '/admin/try-on/jobs'],
            ['queue', `Queue (${queueJobs.length})`, '/admin/try-on/queue'],
            ['failed', `Failures (${failedJobs.length})`, '/admin/try-on/failed'],
            ['quality', 'Quality & Privacy', '/admin/try-on/quality'],
          ]}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <MetricCard label="Active AI Models" value={safeModels.filter((m) => m.active).length} icon={<Cpu className="w-4 h-4 text-indigo-600" />} />
          <MetricCard label="Queue Backlog" value={queueJobs.length} icon={<Activity className="w-4 h-4 text-amber-600" />} />
          <MetricCard label="Failed Jobs Logged" value={failedJobs.length} icon={<XCircle className="w-4 h-4 text-rose-600" />} />
        </div>

        {/* Live Backend AI Key & Engine Configuration Component (Existing backend-connected panel) */}
        {tab === 'providers' && !canConfigAi && (
          <InlineAlert tone="info">
            <span>Provider keys and engine settings can only be viewed and changed by roles with the ai:manage permission.</span>
          </InlineAlert>
        )}
        {tab === 'providers' && canConfigAi && (
          <SectionPanel title="Live Backend AI Engine Secrets & Connectivity (:4000 -> :8000)" subtitle="Stores masked Gemini, Fal, and Cloudinary keys on the backend and runs live endpoint checks.">
            <AiInfrastructure />
          </SectionPanel>
        )}

        {tab === 'ai-overview' && (
          <SectionPanel title="Inference Providers" subtitle="Derived from the model registry. Key status and connectivity are on the Live AI Keys & Providers tab.">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {safeProviders.map((pr) => (
                <div key={pr.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-slate-900">{pr.id}</p>
                    <StatusPill status={pr.active > 0 ? 'ACTIVE' : 'DISABLED'} />
                  </div>
                  <p className="text-slate-600">{pr.active} of {pr.models.length} registered models active</p>
                  <p className="text-[11px] text-slate-500 font-mono">Models: {pr.models.join(', ') || '—'}</p>
                </div>
              ))}
            </div>
          </SectionPanel>
        )}

        {(tab === 'ai-overview' || tab === 'models') && (
          <SectionPanel title="Platform Model Registry" subtitle="Brand owners cannot bypass model restrictions enforced per subscription entitlement.">
            <div className="sm:hidden space-y-2.5 text-xs">
              {safeModels.map((m) => (
                <div key={m.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/admin/ai/models/${m.id}`} className="font-bold text-slate-900 hover:text-indigo-600 block truncate">
                        {m.name} {m.isDefault && '(DEFAULT)'}
                      </Link>
                      <p className="text-[11px] font-mono text-slate-400 break-all">{m.id} • {m.version}</p>
                    </div>
                    <StatusPill status={m.active ? 'ACTIVE' : 'DISABLED'} />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                    <span className="uppercase font-semibold">{m.providerId}</span>
                    <span>•</span>
                    <span>{m.category} ({m.resolution})</span>
                    <span>•</span>
                    <span className="font-mono text-indigo-700">{m.requiredEntitlement}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="font-bold text-slate-900 tabular-nums">${m.estCostUsd.toFixed(3)} / run</span>
                    <Button variant="outline" size="sm" disabled title="Coming soon" className="h-7 px-3 text-[11px]">
                        {m.active ? 'Disable' : 'Enable'} (soon)
                      </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase text-[10px]">
                    <th className="py-2 pr-4">Model</th>
                    <th className="py-2 pr-4">Provider</th>
                    <th className="py-2 pr-4">Category & Res</th>
                    <th className="py-2 pr-4">Entitlement Gate</th>
                    <th className="py-2 pr-4">Est Cost</th>
                    <th className="py-2 pr-4">State</th>
                    <th className="py-2 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {safeModels.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 pr-4">
                        <Link href={`/admin/ai/models/${m.id}`} className="font-bold text-slate-900 hover:text-indigo-600">
                          {m.name} {m.isDefault && '(DEFAULT)'}
                        </Link>
                        <p className="text-[11px] font-mono text-slate-400">{m.id} • {m.version}</p>
                      </td>
                      <td className="py-2.5 pr-4 uppercase font-semibold">{m.providerId}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{m.category} • {m.resolution}</td>
                      <td className="py-2.5 pr-4 font-mono text-indigo-700">{m.requiredEntitlement}</td>
                      <td className="py-2.5 pr-4 font-bold">${m.estCostUsd.toFixed(3)}</td>
                      <td className="py-2.5 pr-4"><StatusPill status={m.active ? 'ACTIVE' : 'DISABLED'} /></td>
                      <td className="py-2.5 text-right">
                        <Button variant="outline" size="sm" disabled title="Coming soon" className="h-7 px-2.5 text-[11px]">
                        {m.active ? 'Disable' : 'Enable'} (soon)
                      </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionPanel>
        )}

        {tab === 'configuration' && (
          <SectionPanel title="AI Fallback Routing Policy" subtitle="The routing policy stored on the backend.">
            <ComingSoon>The try-on engine does not read this policy yet, so it cannot be changed here.</ComingSoon>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Primary Provider</span>
                <select
                  value={aiRouting.primaryProvider}
                  disabled
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white"
                >
                  {safeProviders.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Secondary Provider</span>
                <select
                  value={aiRouting.secondaryProvider}
                  disabled
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white"
                >
                  {safeProviders.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Request Timeout (Seconds)</span>
                <input
                  type="number"
                  value={aiRouting.timeoutSeconds}
                  disabled
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                />
              </label>
            </div>
            <Button size="sm" disabled>
              Deploy Routing Policy (coming soon)
            </Button>
          </SectionPanel>
        )}

        {tab === 'costs' && (
          <div className="space-y-6">
            <InlineAlert tone="info">
              <span>
                <strong>Cost Accounting Notice:</strong> Provider BDT figures reflect estimated internal per-run pricing rates, NOT audited supplier billing invoices. Margin = Subscription Revenue - Estimated AI Costs.
              </span>
            </InlineAlert>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <SectionPanel className="lg:col-span-7" title="AI Credit Ledger" subtitle="Extra credits granted or removed by admins.">
                <div className="space-y-2 text-xs max-h-96 overflow-y-auto">
                  {safeLedger.map((c) => (
                    <div key={c.id} className="p-3 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 break-words">{c.tenantName} — {c.type}</p>
                        <p className="text-slate-500 break-words">{c.reason} • Ref: <code className="break-all">{c.referenceId}</code></p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <p className={`font-bold ${c.delta >= 0 ? 'text-emerald-700' : 'text-slate-900'}`}>
                          {c.delta >= 0 ? `+${c.delta}` : c.delta} credits
                        </p>
                        <p className="text-[11px] text-slate-400">Bal: {c.balanceAfter}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </SectionPanel>

              <SectionPanel className="lg:col-span-5" title="Grant or Remove Extra Credits" subtitle="Used after the monthly allowance runs out. They do not expire, and plan changes keep them.">
                <form
                  className="space-y-3 text-xs"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!creditReason.trim()) return;
                    if (await adjustTenantCredits(creditTenantId, Number(creditDelta) || 0, creditReason.trim(), creditType)) {
                      notify('Updated extra credits.');
                      setCreditReason('');
                    }
                  }}
                >
                  <select
                    value={creditTenantId}
                    onChange={(e) => setCreditTenantId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white"
                  >
                    {safeTenants.map((t) => (
                      <option key={t.id} value={t.id}>{t.name} (Allowance used: {t.tryOnUsed}/{t.tryOnQuota} • Extra: {t.tryOnExtra})</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
                    <select
                      value={creditType}
                      onChange={(e) => setCreditType(e.target.value as any)}
                      className="rounded-lg border border-slate-200 px-3 py-2 bg-white"
                    >
                      <option value="GRANT_PROMO">Promotional Grant</option>
                      <option value="ADMIN_ADJUSTMENT">Adjustment (negative removes)</option>
                    </select>
                    <input
                      type="number"
                      value={creditDelta}
                      onChange={(e) => setCreditDelta(e.target.value)}
                      className="rounded-lg border border-slate-200 px-3 py-2"
                    />
                  </div>
                  <input
                    required
                    value={creditReason}
                    onChange={(e) => setCreditReason(e.target.value)}
                    placeholder="Mandatory audit reason..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                  <Button type="submit" disabled={!canConfigAi} size="sm" className="w-full">
                    Update Extra Credits
                  </Button>
                </form>
              </SectionPanel>
            </div>
          </div>
        )}

        {(tab === 'jobs' || tab === 'queue' || tab === 'failed') && (
          <SectionPanel
            title={tab === 'failed' ? 'Failed Generation Triage' : tab === 'queue' ? 'Active Generation Queue' : 'Virtual Try-On Operations'}
            subtitle="Customer uploaded images are redacted by default. Only operational metadata and failure codes display here."
          >
            <div className="sm:hidden space-y-2.5 text-xs">
              {(tab === 'failed' ? failedJobs : tab === 'queue' ? queueJobs : safeJobs).map((j) => (
                <div key={j.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/admin/try-on/jobs/${j.id}`} className="font-mono font-bold text-indigo-700 hover:underline break-all">
                        {j.id}
                      </Link>
                      <p className="font-bold text-slate-900 truncate">{j.tenantName}</p>
                      <p className="text-[11px] text-slate-500 truncate">{j.productName}</p>
                    </div>
                    <StatusPill status={j.status} />
                  </div>
                  {j.errorMessage && (
                    <p className="text-[11px] font-medium text-rose-700 break-words">{j.errorMessage}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
                    <Link href={`/admin/try-on/jobs/${j.id}`}>
                      <Button variant="outline" size="sm" className="h-7 px-2.5 text-[11px]">Inspect</Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase text-[10px]">
                    <th className="py-2 pr-4">Job ID</th>
                    <th className="py-2 pr-4">Tenant / Garment</th>
                    <th className="py-2 pr-4">Created</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(tab === 'failed' ? failedJobs : tab === 'queue' ? queueJobs : safeJobs).map((j) => (
                    <tr key={j.id}>
                      <td className="py-2.5 pr-4 font-mono font-bold text-slate-900">
                        <Link href={`/admin/try-on/jobs/${j.id}`} className="hover:underline text-indigo-700">
                          {j.id}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4">
                        <p className="font-bold text-slate-900">{j.tenantName}</p>
                        <p className="text-[11px] text-slate-500">{j.productName}</p>
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">{j.createdAt}</td>
                      <td className="py-2.5 pr-4">
                        <StatusPill status={j.status} />
                        {j.errorMessage && <span className="ml-1.5 text-[11px] text-rose-700">{j.errorMessage}</span>}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Link href={`/admin/try-on/jobs/${j.id}`}>
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px]">Inspect</Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionPanel>
        )}

        {tab === 'quality' && (
          <SectionPanel title="AI Output Quality & Privacy">
            <ComingSoon>Output quality and shopper retry rates are not measured yet.</ComingSoon>
            <p className="text-xs text-slate-600">Each brand sets how long customer photos are kept (30 days by default).</p>
          </SectionPanel>
        )}
      </div>
    </AdminPermissionGate>
  );
}

