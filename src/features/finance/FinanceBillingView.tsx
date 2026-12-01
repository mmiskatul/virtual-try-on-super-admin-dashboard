'use client';

import { useState } from 'react';
import {
  AlertCircle,
  CreditCard,
  DollarSign,
  Download,
  RotateCcw,
} from 'lucide-react';
import { usePlatformStore } from '../../stores/usePlatformStore';
import { notify } from '../../lib/notify';
import { useMounted } from '../../hooks/useMounted';
import { usePermissions } from '../../hooks/usePermissions';
import {
  AdminPageHeader,
  AdminPermissionGate,
  ConfirmActionDialog,
  InlineAlert,
  MetricCard,
  ComingSoon,
  SectionPanel,
  StatusPill,
  TabBar,
} from '../../components/shared/AdminUi';
import { Button } from '../../components/ui/button';

export type FinanceTab =
  | 'overview'
  | 'transactions'
  | 'invoices'
  | 'refunds'
  | 'failed-payments';

export function FinanceBillingView({
  initialTab = 'overview',
}: {
  initialTab?: FinanceTab;
}) {
  const mounted = useMounted();
  const { can } = usePermissions();
  const transactions = usePlatformStore((s) => s.transactions);
  const invoices = usePlatformStore((s) => s.invoices);
  const refunds = usePlatformStore((s) => s.refunds);
  const updateRefundStatus = usePlatformStore((s) => s.updateRefundStatus);

  const tab = initialTab;
  const [confirmRefund, setConfirmRefund] = useState<{ id: string; amount: number } | null>(null);

  const canRefund = can('finance', 'refund');
  const safeTx = mounted ? transactions : [];
  const safeInv = mounted ? invoices : [];
  const safeRefunds = mounted ? refunds : [];

  const gross = safeTx.filter((t) => t.status === 'SUCCEEDED').reduce((s, t) => s + t.amount, 0);
  const refundedSum = safeRefunds
    .filter((r) => r.status === 'COMPLETED_BY_PROVIDER')
    .reduce((s, r) => s + r.amount, 0);
  const net = gross - refundedSum;
  const pendingRefunds = safeRefunds.filter((r) => r.status === 'REQUESTED').length;

  return (
    <AdminPermissionGate module="finance" action="view">
      <div className="space-y-6">
        <AdminPageHeader
          eyebrow="Billing & Financial Operations"
          title="Revenue, Transactions & Refunds"
          subtitle="Subscription invoices the platform has issued, and refund requests."
        />

        <TabBar
          active={tab}
          tabs={[
            ['overview', 'Financial Overview', '/admin/finance'],
            ['transactions', 'Transactions', '/admin/finance/transactions'],
            ['invoices', 'Invoices', '/admin/finance/invoices'],
            ['refunds', 'Refunds', '/admin/finance/refunds'],
            ['failed-payments', 'Failed Payments', '/admin/finance/failed-payments'],
          ]}
        />

        <InlineAlert tone="info">
          <span>
            <strong>No payment provider is connected yet.</strong> Transactions come from subscription invoices, failed payments are not recorded, and approving a refund does not send any money.
          </span>
        </InlineAlert>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <MetricCard label="Paid Invoice Revenue" value={`৳${gross.toFixed(2)}`} icon={<DollarSign className="w-4 h-4 text-emerald-600" />} />
          <MetricCard label="Net Settled" value={`৳${net.toFixed(2)}`} icon={<CreditCard className="w-4 h-4 text-indigo-600" />} />
          <MetricCard label="Failed Payments" value="Not tracked" icon={<AlertCircle className="w-4 h-4 text-rose-600" />} />
          <MetricCard label="Refunds Awaiting Approval" value={pendingRefunds} icon={<RotateCcw className="w-4 h-4 text-amber-600" />} />
        </div>

        {(tab === 'overview' || tab === 'transactions' || tab === 'failed-payments') && (
          <SectionPanel title={tab === 'failed-payments' ? 'Failed Payments' : 'Payment Transactions'}>
            {tab === 'failed-payments' && <ComingSoon>Failed payments will appear here once a payment provider is connected.</ComingSoon>}
            <div className="sm:hidden space-y-2.5 text-xs">
              {(tab === 'failed-payments' ? safeTx.filter((t) => t.status === 'FAILED') : safeTx).map((t) => (
                <div key={t.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-slate-900 break-all">{t.id}</p>
                      <p className="font-bold text-slate-800 truncate">{t.tenantName}</p>
                    </div>
                    <span className="font-extrabold text-slate-950 tabular-nums shrink-0">৳{t.amount.toFixed(2)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span>{t.type.replace('_', ' ')}</span>
                    <span>•</span>
                    <span className="font-mono break-all">{t.provider} • {t.providerRef}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                    <StatusPill status={t.status} />
                    <span className="text-[11px] text-slate-500">{t.createdAt}</span>
                  </div>
                  {t.failureReason && (
                    <p className="text-[11px] text-rose-700 font-medium break-words">{t.failureReason}</p>
                  )}
                </div>
              ))}
            </div>
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase text-[10px]">
                    <th className="py-2 pr-4">Transaction ID</th>
                    <th className="py-2 pr-4">Tenant</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Provider Ref</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(tab === 'failed-payments' ? safeTx.filter((t) => t.status === 'FAILED') : safeTx).map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-4 font-mono font-bold text-slate-900">{t.id}</td>
                      <td className="py-2.5 pr-4 font-bold">{t.tenantName}</td>
                      <td className="py-2.5 pr-4">{t.type.replace('_', ' ')}</td>
                      <td className="py-2.5 pr-4 font-mono text-slate-500">{t.provider} • {t.providerRef}</td>
                      <td className="py-2.5 pr-4 font-bold">৳{t.amount.toFixed(2)}</td>
                      <td className="py-2.5 pr-4">
                        <StatusPill status={t.status} />
                        {t.failureReason && <span className="ml-1.5 text-[11px] text-rose-700">{t.failureReason}</span>}
                      </td>
                      <td className="py-2.5 text-right text-slate-500">{t.createdAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionPanel>
        )}

        {(tab === 'overview' || tab === 'invoices') && (
          <SectionPanel title="Platform Subscription Invoices">
            <div className="space-y-2 text-xs">
              {safeInv.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 p-3 rounded-lg border border-slate-200">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono font-bold text-slate-900 break-words">{inv.id} — {inv.tenantName}</p>
                    <p className="text-slate-500 break-words">Period: {inv.period} • Tax: ${inv.taxAmount} • Due {inv.dueDate}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
                    <span className="font-bold text-slate-900">৳{inv.total.toFixed(2)} {inv.currency}</span>
                    <StatusPill status={inv.status} />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const blob = new Blob([`Invoice ${inv.id}\nTenant: ${inv.tenantName}\nTotal: ৳${inv.total}\nStatus: ${inv.status}`], { type: 'text/plain' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${inv.id}.txt`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="h-7 px-2 text-xs gap-1"
                    >
                      <Download className="w-3 h-3" /> Receipt
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </SectionPanel>
        )}

        {(tab === 'overview' || tab === 'refunds') && (
          <SectionPanel title="Refund Requests" subtitle="Approving records your decision. Send the money through your payment channel yourself.">
            <div className="space-y-2 text-xs">
              {safeRefunds.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 p-3 rounded-lg border border-slate-200">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 break-words">{r.id} ({r.transactionId}) — {r.tenantName}</p>
                    <p className="text-slate-500 break-words">{r.reason} • Requested by {r.requestedBy}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="font-bold text-slate-900">৳{r.amount.toFixed(2)}</span>
                    <StatusPill status={r.status} />
                    {r.status === 'REQUESTED' && (
                      <Button
                        size="sm"
                        disabled={!canRefund}
                        onClick={() => setConfirmRefund({ id: r.id, amount: r.amount })}
                        className="h-7 px-2.5 text-[11px]"
                      >
                        Approve Refund
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </SectionPanel>
        )}

        <ConfirmActionDialog
          open={Boolean(confirmRefund)}
          title={`Approve Refund (৳${confirmRefund?.amount.toFixed(2)})?`}
          description="Marks the refund as approved. No money is sent, because no payment provider is connected."
          requireReason
          confirmLabel="Approve Refund"
          onConfirm={async (reason) => {
            const target = confirmRefund;
            setConfirmRefund(null);
            if (target && (await updateRefundStatus(target.id, 'APPROVED_PENDING_PROVIDER', reason))) {
              notify(`Approved refund ${target.id}.`);
            }
          }}
          onCancel={() => setConfirmRefund(null)}
        />
      </div>
    </AdminPermissionGate>
  );
}

