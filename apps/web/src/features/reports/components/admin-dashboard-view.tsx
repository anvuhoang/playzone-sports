import { Card } from '@/components/ui/card';

export function AdminDashboardView() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="text-2xl font-bold text-slate-900">Complex Administration &amp; Analytics</h1>
      <p className="mt-1 text-sm text-slate-600">
        Configure sports, facilities, maintenance windows, dynamic pricing, tournaments, and revenue
        reports.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <Card>
          <h2 className="font-semibold text-slate-900">Facilities &amp; Dynamic Pricing</h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage courts, pool capacities, maintenance blocks, and peak/weekend rates.
          </p>
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">Tournaments &amp; Promotions</h2>
          <p className="mt-1 text-sm text-slate-600">
            Bulk-block tournament facilities, configure membership tiers, and issue vouchers.
          </p>
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">Revenue &amp; Utilization Reports</h2>
          <p className="mt-1 text-sm text-slate-600">
            Inspect occupancy charts by sport/period and export PDF, Excel, or CSV reports.
          </p>
        </Card>
      </div>
    </div>
  );
}
