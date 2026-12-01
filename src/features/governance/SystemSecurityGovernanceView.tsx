'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Database,
  Download,
  RefreshCw,
  Server,
} from 'lucide-react';
import { InfrastructureConfig } from '../../components/modules/InfrastructureConfig';
import { usePlatformStore } from '../../stores/usePlatformStore';
import { notify } from '../../lib/notify';
import { useMounted } from '../../hooks/useMounted';
import { usePlatformSync } from '../../hooks/usePlatformSync';
import { usePermissions } from '../../hooks/usePermissions';
import {
  AdminPageHeader,
  AdminPermissionGate,
  ConfirmActionDialog,
  MetricCard,
  ComingSoon,
  SectionPanel,
  StatusPill,
} from '../../components/shared/AdminUi';
import { Button } from '../../components/ui/button';

export type GovernanceAreaTab =
  | 'health'
  | 'audit'
  | 'requests'
  | 'webhooks'
  | 'features'
  | 'configuration';

export function SystemSecurityGovernanceView({
  initialTab = 'health',
}: {
  initialTab?: GovernanceAreaTab;
}) {
  const mounted = useMounted();
  const { syncNow } = usePlatformSync();
  const isLiveBackend = usePlatformStore((s) => s.isLiveBackend);
  const backendHealth = usePlatformStore((s) => s.backendHealth);
  const backendLatencyMs = usePlatformStore((s) => s.backendLatencyMs);
  const { can } = usePermissions();

  const auditEvents = usePlatformStore((s) => s.auditEvents);
  const dataRequests = usePlatformStore((s) => s.dataRequests);
  const featureFlags = usePlatformStore((s) => s.featureFlags);
  const webhooks = usePlatformStore((s) => s.webhooks);

  const updateDataRequest = usePlatformStore((s) => s.updateDataRequest);


  const tab = initialTab;
  const [confirmRequest, setConfirmRequest] = useState<string | null>(null);

  const canInfra = can('system', 'configure');
  const safeAudit = mounted ? auditEvents : [];
  const safeGov = mounted ? dataRequests : [];
  const safeFlags = mounted ? featureFlags : [];
  const safeHooks = mounted ? webhooks : [];

  const gateModule = tab === 'audit'
    ? 'security'
    : tab === 'requests'
    ? 'governance'
    : tab === 'webhooks'
    ? 'integrations'
    : tab === 'health'
    ? 'system'
    : 'configuration';

  return (
    <AdminPermissionGate module={gateModule} action="view">
      <div className="space-y-6">
        <AdminPageHeader
          eyebrow={`Control Plane / ${gateModule.toUpperCase()}`}
          title={
            gateModule === 'system'
              ? 'System Health & Infrastructure'
              : gateModule === 'security'
              ? 'Platform Audit Logs'
              : gateModule === 'governance'
              ? 'Data Governance & Privacy Requests'
              : gateModule === 'integrations'
              ? 'Service Integrations & Webhooks'
              : 'Feature Flags & Global Platform Settings'
          }
          subtitle="System status, email and database settings, audit logs and platform controls."
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await syncNow();
                notify('Refreshed live backend probe.');
              }}
              className="gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Probe :4000 Now
            </Button>
          }
        />

        {/* Quick Context Tabs */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap text-xs">
          {[
            ['Health & Email/DB', '/admin/system/health'],
            ['Audit Logs', '/admin/security/audit'],
            ['Privacy Requests', '/admin/governance/requests'],
            ['Webhooks', '/admin/integrations/webhooks'],
            ['Feature Flags', '/admin/features'],
            ['Settings', '/admin/configuration'],
          ].map(([lbl, href]) => (
            <Link
              key={href}
              href={href}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 whitespace-nowrap shrink-0"
            >
              {lbl}
            </Link>
          ))}
        </div>

        {/* SYSTEM OPERATIONS & LIVE DB/EMAIL INFRASTRUCTURE */}
        {gateModule === 'system' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <MetricCard label="Backend :4000 Probe" value={isLiveBackend ? 'HEALTHY' : 'UNREACHABLE / NOT SIGNED IN'} icon={<Server className="w-4 h-4 text-emerald-600" />} />
              <MetricCard label="Probe Latency" value={backendLatencyMs != null ? `${backendLatencyMs} ms` : 'Unprobed'} icon={<Activity className="w-4 h-4" />} />
              <MetricCard label="Persistence Layer" value={backendHealth?.persistence || 'Unknown'} icon={<Database className="w-4 h-4 text-indigo-600" />} />
            </div>

            {tab === 'health' && (
              <SectionPanel title="Live Resend Email & Supabase / PostgreSQL Infrastructure Configuration" subtitle="Direct connection to /api/v1/admin/infrastructure/*">
                {canInfra ? (
                  <InfrastructureConfig />
                ) : (
                  <p className="text-xs text-slate-600">Database and email settings contain secrets and can only be viewed and changed by a Super Admin.</p>
                )}
              </SectionPanel>
            )}

            {tab === 'health' && (
              <SectionPanel title="Platform Maintenance Mode">
                <ComingSoon>Maintenance mode does not block the storefront, marketplace or try-on yet.</ComingSoon>
                <Button size="sm" variant="outline" disabled>
                  Enable Maintenance Mode (coming soon)
                </Button>
              </SectionPanel>
            )}
          </div>
        )}

        {/* SECURITY & IMMUTABLE AUDIT LOGS */}
        {gateModule === 'security' && (
          <div className="space-y-6">
            <SectionPanel
              title="Append-Only Platform Audit Trail"
              subtitle="Secrets, passwords, payment PANs, and tokens are strictly excluded from audit records."
              right={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const csv = [
                      ['ID', 'Action', 'Actor', 'Role', 'Target', 'Tenant', 'Correlation', 'Timestamp'].join(','),
                      ...safeAudit.map((a) =>
                        [a.id, a.action, a.actor, a.actorRole, a.target, a.tenantContext || '', a.correlationId, a.timestamp]
                          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                          .join(',')
                      ),
                    ].join('\n');
                    const blob = new Blob([csv], { type: 'text/csv' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = 'platform-audit-log.csv';
                    link.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Export Audit CSV
                </Button>
              }
            >
              <div className="space-y-2 text-xs max-h-96 overflow-y-auto">
                {safeAudit.map((a) => (
                  <div key={a.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-slate-900 break-all">{a.action}</span>
                      <span className="text-slate-500"> &rarr; {a.target}</span>
                      <p className="text-slate-600 mt-0.5 break-words">{a.details} {a.reason && `(Reason: ${a.reason})`}</p>
                    </div>
                    <div className="text-left sm:text-right text-[11px] text-slate-400 shrink-0">
                      <p className="font-semibold text-slate-700">{a.actor} ({a.actorRole})</p>
                      <p className="font-mono break-all">{a.correlationId} • {a.timestamp}</p>
                    </div>
                  </div>
                ))}
              </div>
            </SectionPanel>
          </div>
        )}

        {/* DATA GOVERNANCE & PRIVACY */}
        {gateModule === 'governance' && (
          <SectionPanel title="GDPR / Privacy Data Exports, Retention & Deletion Queue">
            <ComingSoon>No data is exported or deleted automatically. Do the work yourself first, then mark the request completed.</ComingSoon>
            <div className="space-y-2 text-xs pt-2">
              {safeGov.map((r) => (
                <div key={r.id} className="p-3 sm:p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 break-words">{r.id} — {r.type.replace('_', ' ')} ({r.tenantName})</p>
                    <p className="text-slate-500 break-words">Requester: {r.requester} • Retention Deadline: {r.retentionDeadline}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <StatusPill status={r.status} />
                    {r.status !== 'COMPLETED' && (
                      <Button size="sm" variant="outline" onClick={() => setConfirmRequest(r.id)}>
                        Mark Completed
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </SectionPanel>
        )}

        {/* INTEGRATIONS & WEBHOOKS */}
        {gateModule === 'integrations' && (
          <div className="space-y-6">
            <SectionPanel title="Platform Event Webhooks & Retry Monitor">
              <ComingSoon>Events are not delivered to webhooks yet, so new endpoints cannot be added.</ComingSoon>
              <div className="space-y-2 text-xs">
                {safeHooks.map((w) => (
                  <div key={w.id} className="p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono font-bold text-slate-900 break-all">{w.url}</p>
                      <p className="text-slate-500 break-words">{w.events.join(', ')}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <StatusPill status="NOT DELIVERED" />
                    </div>
                  </div>
                ))}
              </div>
            </SectionPanel>
          </div>
        )}

        {/* FEATURE FLAGS & GLOBAL CONFIGURATION */}
        {gateModule === 'configuration' && (
          <div className="space-y-6">
            <SectionPanel title="Platform Feature Flags & Staged Rollout" subtitle="Flags stored on the backend.">
              <ComingSoon>No app reads these flags yet, so they cannot be changed here.</ComingSoon>
              <div className="space-y-3 text-xs">
                {safeFlags.map((fl) => (
                  <div key={fl.key} className="p-3.5 sm:p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-slate-900">{fl.name}</p>
                        <code className="text-[11px] bg-slate-100 px-1.5 py-0.5 rounded break-all">{fl.key}</code>
                      </div>
                      <p className="text-slate-500 mt-0.5 break-words">{fl.description} • Owner: {fl.owner} • Rollout: {fl.rolloutPct}%</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <StatusPill status={fl.globalEnabled ? 'ENABLED' : 'DISABLED'} />
                      <Button size="sm" variant="outline" disabled title="Coming soon">
                        {fl.globalEnabled ? 'Disable' : 'Enable'} (soon)
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </SectionPanel>

            <SectionPanel title="Global Platform Defaults">
              <ComingSoon>Platform-wide upload size, photo retention and cancellation grace settings are not applied yet.</ComingSoon>
            </SectionPanel>
          </div>
        )}

        <ConfirmActionDialog
          open={Boolean(confirmRequest)}
          title="Mark this privacy request completed?"
          description="This only changes the request status. It does not export or delete any data."
          destructive={false}
          confirmLabel="Mark Completed"
          onConfirm={async () => {
            const id = confirmRequest;
            setConfirmRequest(null);
            if (id && (await updateDataRequest(id, 'COMPLETED'))) notify(`Marked ${id} completed.`);
          }}
          onCancel={() => setConfirmRequest(null)}
        />
      </div>
    </AdminPermissionGate>
  );
}

