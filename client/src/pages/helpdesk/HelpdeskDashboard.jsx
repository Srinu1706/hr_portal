import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Headphones,
  Inbox,
  Plus,
  RotateCcw,
  Timer,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { Button, Card, EmptyState, LoadingBlock, Progress, SectionTitle } from '../../components/ui';
import { HelpdeskMetricStrip, HelpdeskPageHeader, PriorityPill, StatusPill, TicketDetailModal, TicketFormModal, fmtDateTime, formatHours, isOverdue, priorityColor } from './helpdesk-ui';

export default function HelpdeskDashboard() {
  const toast = useToast();
  const { can } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.get('/helpdesk/dashboard'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) return <LoadingBlock label="Loading helpdesk overview…" />;
  if (!data) return <EmptyState icon={Headphones} title="Helpdesk overview unavailable" description="Please refresh the page or try again shortly." />;

  const summary = data.summary || {};
  const mine = data.scope === 'mine';
  const priorityData = (data.byPriority || []).map((row) => ({ name: row.name, value: row.count }));
  const statusData = (data.byStatus || []).map((row) => ({ name: row.name, value: row.count }));
  const total = Number(summary.total) || 0;
  const resolvedShare = total ? Math.round((Number(summary.completed || 0) / total) * 100) : 0;
  const metrics = mine
    ? [
        { label: 'Total requests', value: summary.total || 0, icon: Inbox, tone: 'indigo' },
        { label: 'Still open', value: summary.unresolved || 0, icon: Clock3, tone: 'sky' },
        { label: 'Waiting for you', value: summary.waiting_for_employee || 0, icon: UserCheck, tone: 'amber' },
        { label: 'Resolved', value: summary.completed || 0, icon: CheckCircle2, tone: 'emerald' },
      ]
    : [
        { label: 'Total requests', value: summary.total || 0, icon: Inbox, tone: 'indigo' },
        { label: 'Open', value: summary.open || 0, icon: Clock3, tone: 'sky' },
        { label: 'In progress', value: summary.in_progress || 0, icon: TrendingUp, tone: 'violet' },
        { label: 'Waiting for employee', value: summary.waiting_for_employee || 0, icon: UserCheck, tone: 'amber' },
        { label: 'Resolved', value: summary.resolved || 0, icon: CheckCircle2, tone: 'emerald' },
        { label: 'Closed', value: summary.closed || 0, icon: CheckCircle2, tone: 'slate' },
      ];

  return (
    <div className="space-y-6">
      <HelpdeskPageHeader
        title={mine ? 'My helpdesk overview' : 'Helpdesk dashboard'}
        description={mine
          ? 'Your HR requests, responses and resolution progress in one place.'
          : 'Request volumes, priorities, ageing and resolution performance across the organisation.'}
      >
        {can('helpdesk.reports') && <Link to="/helpdesk/reports" className="btn-secondary px-3.5 py-2 text-[12.5px]">Open reports</Link>}
        {can('helpdesk.self') && <Link to="/helpdesk/my" className="btn-secondary px-3.5 py-2 text-[12.5px]">My requests</Link>}
        {can('helpdesk.self') && <Button variant="primary" icon={Plus} onClick={() => setFormOpen(true)}>New request</Button>}
      </HelpdeskPageHeader>

      {data.needsProfile ? (
        <EmptyState
          icon={Headphones}
          title="Your account is not linked to an employee record"
          description="Ask a Super Admin to link your login to your employee profile before raising an HR request."
        />
      ) : (
        <>
          <HelpdeskMetricStrip items={metrics} columns={mine ? 4 : 6} loading={loading} />

          <details className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 transition hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><TrendingUp size={17} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink-900">Explore request insights</span>
                <span className="mt-0.5 block text-xs text-slate-500">Category, priority, resolution and monthly trends</span>
              </span>
              <ChevronDown size={17} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
            </summary>
            <div className="space-y-5 border-t border-slate-100 p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <Card className="p-5 sm:p-6 xl:col-span-2">
              <SectionTitle title="Requests by category" description={mine ? 'Your requests across HR categories' : 'Where employees need the most help'} />
              <div className="mt-4 h-[285px]">
                {(data.byCategory || []).length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.byCategory.slice(0, 10)} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={145} tick={{ fontSize: 10.5, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                      <Bar dataKey="count" name="Requests" fill="#8b5cf6" radius={[0, 6, 6, 0]} maxBarSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <EmptyState icon={Inbox} title="No requests yet" description="Raise a request to start the conversation." className="py-10" />}
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <SectionTitle title="Priority mix" description="Urgent and high requests need attention first" />
              <div className="mx-auto mt-2 h-[185px] w-[185px]">
                {priorityData.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={priorityData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                        {priorityData.map((entry) => <Cell key={entry.name} fill={priorityColor(entry.name)} />)}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <div className="grid h-full place-items-center text-[11.5px] text-slate-400">No priority data</div>}
              </div>
              <div className="mt-2 space-y-1.5">
                {priorityData.map((entry) => (
                  <div key={entry.name} className="flex items-center justify-between text-[11.5px]">
                    <span className="flex items-center gap-2 text-slate-500"><span className="h-2 w-2 rounded-full" style={{ background: priorityColor(entry.name) }} />{entry.name}</span>
                    <span className="font-semibold text-ink-800">{entry.value}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <Card className="p-5 sm:p-6">
              <SectionTitle title="Resolution performance" description={mine ? 'Across your requests' : 'Across all helpdesk requests'} />
              <div className="mt-4 flex items-baseline gap-2">
                <p className="font-display text-[30px] font-extrabold text-ink-900">{formatHours(summary.avg_resolution_hours)}</p>
                <span className="text-[11.5px] text-slate-400">average resolution time</span>
              </div>
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-[11.5px]"><span className="text-slate-500">Resolved or closed</span><span className="font-semibold text-emerald-600">{summary.completed || 0}</span></div>
                <Progress value={resolvedShare} tone="emerald" />
                <div className="flex items-center justify-between text-[11.5px]"><span className="text-slate-500">Unresolved</span><span className="font-semibold text-amber-600">{summary.unresolved || 0}</span></div>
                <div className="flex items-center justify-between text-[11.5px]"><span className="text-slate-500">Overdue (3+ days)</span><span className="font-semibold text-rose-600">{summary.overdue || 0}</span></div>
                <div className="flex items-center justify-between text-[11.5px]"><span className="text-slate-500">Reopened</span><span className="font-semibold text-rose-600">{summary.reopened || 0}</span></div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: 'Open', value: summary.open || 0, tone: 'bg-sky-50 text-sky-700' },
                  { label: 'Waiting', value: summary.waiting_for_employee || 0, tone: 'bg-amber-50 text-amber-700' },
                  { label: 'Done', value: summary.completed || 0, tone: 'bg-emerald-50 text-emerald-700' },
                ].map((item) => (
                  <div key={item.label} className={`rounded-lg px-2.5 py-2 ${item.tone}`}>
                    <p className="text-[9.5px] font-semibold uppercase tracking-wide opacity-70">{item.label}</p>
                    <p className="text-[16px] font-extrabold">{item.value}</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5 sm:p-6 xl:col-span-2">
              <SectionTitle title="Monthly request trend" description="New requests received over the last six months" />
              <div className="mt-4 h-[250px]">
                {(data.monthly || []).length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.monthly} margin={{ top: 5, right: 10, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10.5, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                      <Line type="monotone" dataKey="count" name="Requests" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3, fill: '#6366f1' }} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <div className="grid h-full place-items-center text-[11.5px] text-slate-400">No trend data yet</div>}
              </div>
            </Card>
          </div>
            </div>
          </details>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <Card className="p-5 sm:p-6 xl:col-span-2">
              <SectionTitle
                title={mine ? 'My recent requests' : 'Recent requests'}
                description={mine ? 'The latest updates to your HR requests' : 'Latest activity across the helpdesk'}
                action={<Link to={mine ? '/helpdesk/my' : '/helpdesk/requests'} className="text-[11.5px] font-semibold text-brand-600 hover:text-brand-700">View all</Link>}
              />
              <div className="mt-4 space-y-2">
                {(data.recent || []).length ? data.recent.map((ticket) => (
                  <div key={ticket.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 px-3.5 py-3 transition-colors hover:border-brand-200 hover:bg-brand-50/20 sm:flex-nowrap">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-brand-600 truncate">{ticket.ticket_number}</span>
                        <span className="truncate text-[12.5px] font-semibold text-ink-900">{ticket.subject}</span>
                        {isOverdue(ticket) && <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-rose-600"><Clock3 size={9} /> Overdue</span>}
                      </span>
                      <p className="mt-0.5 text-[10.5px] text-slate-500">
                        {mine
                          ? `${ticket.category_name} · updated ${fmtDateTime(ticket.updated_at)}`
                          : `${ticket.employee_name} · ${ticket.category_name} · updated ${fmtDateTime(ticket.updated_at)}`}
                      </p>
                    </span>
                    <span className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <PriorityPill priority={ticket.priority} />
                      <StatusPill status={ticket.status} />
                    </span>
                  </div>
                )) : (
                  <div className="py-8 text-center text-slate-500">
                    <Headphones className="mx-auto mb-3 size-12" /> No requests yet
                  </div>
                )}
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <SectionTitle title={mine ? 'Waiting on HR' : 'Needs HR attention'} description={mine ? 'Requests currently waiting for a people team response' : 'Unassigned, open or reopened requests'} />
              <div className="mt-4 space-y-2">
                {(data.pending || []).length ? data.pending.map((ticket) => (
                  <div key={ticket.id} className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 transition hover:border-amber-200 hover:bg-amber-50/40">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-100/70">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-brand-600">{ticket.ticket_number}</p>
                      <p className="truncate text-[12px] font-semibold text-ink-900">{ticket.subject}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">{mine ? `Updated ${fmtDateTime(ticket.updated_at)}` : `${ticket.employee_name} · ${ticket.assigned_name || 'Unassigned'}`}</p>
                    </div>
                  </div>
                )) : (
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-4 text-[11.5px] text-emerald-700">
                    <CheckCircle2 size={14} /> Nothing waiting on HR.
                  </div>
                )}
              </div>
            </Card>
          </div>

          {(data.overdue || []).length > 0 && (
            <Card className="p-5 sm:p-6">
              <SectionTitle title="Overdue requests" description="Open for more than three days without resolution" />
              <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                {data.overdue.map((ticket) => (
                  <button key={ticket.id} onClick={() => setSelected(ticket.id)} className="rounded-xl border border-rose-100 bg-rose-50/40 px-3.5 py-3 text-left transition hover:border-rose-200">
                    <p className="flex items-center justify-between gap-2"><span className="text-[11px] font-bold text-rose-600">{ticket.ticket_number}</span><AlertTriangle size={13} className="text-rose-500" /></p>
                    <p className="mt-1 truncate text-[12px] font-semibold text-ink-900">{ticket.subject}</p>
                    <p className="mt-0.5 text-[10.5px] text-slate-500">{ticket.employee_name} · {fmtDateTime(ticket.created_at)}</p>
                  </button>
                ))}
              </div>
            </Card>
          )}

          {!mine && <Card className="flex flex-wrap items-center gap-3 p-4">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600"><Timer size={16} /></span>
            <p className="flex-1 text-[11.5px] text-slate-500">
              {statusData.length ? `${statusData.map((row) => `${row.value} ${row.name}`).join(' · ')}` : 'Status breakdown will appear as requests are raised.'}
            </p>
            <Link to="/helpdesk/my" className="text-[11.5px] font-semibold text-brand-600 hover:text-brand-700">My requests →</Link>
          </Card>}
        </>
      )}

      <TicketFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={(ticket) => { load(); if (ticket?.id) setSelected(ticket.id); }}
      />
      <TicketDetailModal
        open={Boolean(selected)}
        id={selected}
        onClose={() => setSelected(null)}
        onChanged={load}
      />
    </div>
  );
}
