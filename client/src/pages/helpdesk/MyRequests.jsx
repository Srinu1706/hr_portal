import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CalendarClock, CheckCircle2, ChevronRight, Clock3, Headphones, Inbox, Plus, RotateCcw, Tag, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { Button, Card, EmptyState, Pagination, SearchInput, Select, Tabs } from '../../components/ui';
import { HelpdeskMetricStrip, HelpdeskPageHeader, PriorityPill, StatusPill, TicketDetailModal, TicketFormModal, fmtDateTime } from './helpdesk-ui';

const EMPTY_SUMMARY = {
  total: 0, open: 0, in_progress: 0, waiting_for_employee: 0, resolved: 0, closed: 0,
  reopened: 0, completed: 0, unresolved: 0, overdue: 0, avg_resolution_hours: 0,
};

export default function MyRequests() {
  const toast = useToast();
  const { can } = useAuth();
  const [meta, setMeta] = useState(null);
  const [data, setData] = useState({ data: [], summary: EMPTY_SUMMARY, pagination: { page: 1, pages: 1, total: 0, limit: 15 } });
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    categoryId: '',
    dateFrom: '',
    dateTo: '',
    page: 1,
    sort: 'updated',
    dir: 'desc',
  });

  const setFilter = (patch) => setFilters((prev) => ({ ...prev, ...patch, page: patch.page || 1 }));

  useEffect(() => {
    api.get('/helpdesk/meta').then(setMeta).catch(() => setMeta(null));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.status) params.set('status', filters.status);
      if (filters.categoryId) params.set('categoryId', filters.categoryId);
      if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.set('dateTo', filters.dateTo);
      params.set('page', filters.page);
      params.set('limit', '15');
      params.set('sort', filters.sort);
      params.set('dir', filters.dir);
      const res = await api.get(`/helpdesk/my-tickets?${params.toString()}`);
      setData({
        data: res.data || [],
        summary: { ...EMPTY_SUMMARY, ...(res.summary || {}) },
        pagination: res.pagination || { page: 1, pages: 1, total: 0, limit: 15 },
      });
      setNeedsProfile(Boolean(res.needsProfile));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    const timer = setTimeout(load, filters.search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, filters.search]);

  const summary = data.summary;
  const categories = meta?.categories || [];

  const tabs = useMemo(() => ([
    { key: '', label: 'All', count: summary.total },
    { key: 'open', label: 'Open', count: summary.open },
    { key: 'in_progress', label: 'In progress', count: summary.in_progress },
    { key: 'waiting_for_employee', label: 'Waiting for you', count: summary.waiting_for_employee },
    { key: 'resolved', label: 'Resolved', count: summary.resolved },
    { key: 'closed', label: 'Closed', count: summary.closed },
  ]), [summary]);

  const clearFilters = () => setFilters({ search: '', status: '', categoryId: '', dateFrom: '', dateTo: '', page: 1, sort: 'updated', dir: 'desc' });
  const activeFilters = [filters.search, filters.status, filters.categoryId, filters.dateFrom, filters.dateTo].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <HelpdeskPageHeader title="My requests" description="Keep track of your HR requests and any replies from the people team.">
        {can('helpdesk.self') && <Button variant="primary" icon={Plus} onClick={() => setFormOpen(true)}>New request</Button>}
      </HelpdeskPageHeader>

      {needsProfile ? (
        <EmptyState
          icon={Headphones}
          title="Your account is not linked to an employee record"
          description="Ask a Super Admin to link your login to your employee profile before raising an HR request."
        />
      ) : (
        <>
          <HelpdeskMetricStrip
            items={[
              { label: 'Total requests', value: summary.total, icon: Inbox, tone: 'indigo' },
              { label: 'Still open', value: summary.unresolved, icon: Clock3, tone: 'sky' },
              { label: 'Waiting for you', value: summary.waiting_for_employee, icon: Headphones, tone: 'amber' },
              { label: 'Resolved', value: summary.completed, icon: CheckCircle2, tone: 'emerald' },
            ]}
            loading={loading && !data.data.length}
          />

          <Card className="overflow-hidden p-0">
            <div className="border-b border-slate-100 p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-ink-900">Find a request</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Search or narrow the list by status, category or date.</p>
                </div>
                {activeFilters > 0 && (
                  <Button size="sm" variant="ghost" icon={RotateCcw} onClick={clearFilters}>Clear filters</Button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_170px_145px_145px_250px]">
                <div>
                  <label className="label" htmlFor="helpdesk-request-search">Search</label>
                  <SearchInput id="helpdesk-request-search" value={filters.search} onChange={(value) => setFilter({ search: value })} placeholder="Ticket number or subject…" />
                </div>
                <Select label="Category" value={filters.categoryId} onChange={(e) => setFilter({ categoryId: e.target.value })}>
                  <option value="">All categories</option>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </Select>
                <div>
                  <label className="label">From</label>
                  <input type="date" className="input" value={filters.dateFrom} onChange={(e) => setFilter({ dateFrom: e.target.value })} />
                </div>
                <div>
                  <label className="label">To</label>
                  <input type="date" className="input" value={filters.dateTo} onChange={(e) => setFilter({ dateTo: e.target.value })} />
                </div>
                <div className="flex items-end gap-2">
                  <Select label="Sort by" value={filters.sort} onChange={(e) => setFilters((prev) => ({ ...prev, sort: e.target.value, page: 1 }))} wrapperClass="min-w-0 flex-1">
                    <option value="ticket">Ticket number</option>
                    <option value="subject">Subject</option>
                    <option value="category">Category</option>
                    <option value="priority">Priority</option>
                    <option value="assigned">Assigned to</option>
                    <option value="status">Status</option>
                    <option value="created">Created</option>
                    <option value="updated">Last updated</option>
                  </Select>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={filters.dir === 'desc' ? ArrowDown : ArrowUp}
                    title={`Sort ${filters.dir === 'desc' ? 'descending' : 'ascending'}`}
                    aria-label={`Sort ${filters.dir === 'desc' ? 'descending' : 'ascending'}`}
                    onClick={() => setFilters((prev) => ({ ...prev, dir: prev.dir === 'desc' ? 'asc' : 'desc', page: 1 }))}
                  />
                </div>
              </div>
            </div>
            <div className="bg-slate-50/60 px-4 py-3 sm:px-5">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Filter by status</p>
              <Tabs items={tabs} value={filters.status} onChange={(value) => setFilters((prev) => ({ ...prev, status: value, page: 1 }))} />
            </div>
          </Card>

          {loading && !data.data.length ? (
            <Card className="space-y-3 p-4 sm:p-5">
              <div className="skeleton h-24 w-full" />
              <div className="skeleton h-24 w-full" />
              <div className="skeleton h-24 w-full" />
            </Card>
          ) : data.data.length ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-base font-bold text-ink-900">Your requests</h2>
                <span className="text-xs text-slate-500">{data.pagination.total} total</span>
              </div>
              {data.data.map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => setSelected(ticket.id)}
                  aria-label={`View request ${ticket.ticket_number}: ${ticket.subject}`}
                  className="group w-full rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-brand-200 hover:shadow-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/15 sm:p-5"
                >
                  <div className="flex items-center gap-4">
                    <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 sm:grid">
                      <Inbox size={19} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-brand-600">{ticket.ticket_number}</span>
                        <StatusPill status={ticket.status} label={ticket.status_label} />
                        <PriorityPill priority={ticket.priority} label={ticket.priority_label} />
                      </span>
                      <span className="mt-1.5 block truncate text-sm font-semibold text-ink-900 group-hover:text-brand-700">{ticket.subject}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5"><Tag size={13} />{ticket.category_name}</span>
                        <span className="inline-flex items-center gap-1.5"><UserCheck size={13} />{ticket.assigned_name || 'Unassigned'}</span>
                        <span className="inline-flex items-center gap-1.5"><CalendarClock size={13} />Submitted {fmtDateTime(ticket.created_at)}</span>
                      </span>
                    </span>
                    <span className="hidden shrink-0 items-center gap-2 text-right text-xs text-slate-400 md:flex">
                      <span>Updated<br />{fmtDateTime(ticket.updated_at)}</span>
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
                  </div>
                </button>
              ))}
              <Card className="px-4 py-3">
                <Pagination page={data.pagination.page} pages={data.pagination.pages} total={data.pagination.total} limit={data.pagination.limit} onChange={(page) => setFilters((prev) => ({ ...prev, page }))} />
              </Card>
            </div>
          ) : (
            <EmptyState
              icon={Headphones}
              title="No requests match this view"
              description={activeFilters ? 'Try another status or clear your filters.' : 'Raise your first HR request and the people team will respond here.'}
              action={can('helpdesk.self') ? <Button variant="primary" icon={Plus} onClick={() => setFormOpen(true)}>New request</Button> : null}
            />
          )}
        </>
      )}

      <TicketFormModal open={formOpen} onClose={() => setFormOpen(false)} meta={meta} onSaved={() => load()} />
      <TicketDetailModal open={Boolean(selected)} id={selected} onClose={() => setSelected(null)} onChanged={load} />
    </div>
  );
}
