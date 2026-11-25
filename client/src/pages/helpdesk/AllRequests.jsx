import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownUp,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Headphones,
  Inbox,
  Plus,
  RotateCcw,
  Timer,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import {
  Button,
  Card,
  EmptyState,
  Pagination,
  SearchInput,
  Select,
  Tabs,
} from '../../components/ui';
import { HelpdeskMetricStrip, HelpdeskPageHeader, TicketDetailModal, TicketFormModal, TicketTable, formatHours } from './helpdesk-ui';

const EMPTY_SUMMARY = {
  total: 0, open: 0, in_progress: 0, waiting_for_employee: 0, resolved: 0, closed: 0,
  reopened: 0, completed: 0, unresolved: 0, overdue: 0, avg_resolution_hours: 0,
};

const SORT_KEYS = {
  ticket: 'ticket',
  ticket_number: 'ticket',
  employee: 'employee',
  subject: 'subject',
  category: 'category',
  priority: 'priority',
  status: 'status',
  assigned: 'assigned',
  created: 'created',
  created_at: 'created',
  updated: 'updated',
  updated_at: 'updated',
};

export default function AllRequests() {
  const toast = useToast();
  const { can } = useAuth();
  const [params] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [data, setData] = useState({ data: [], summary: EMPTY_SUMMARY, pagination: { page: 1, pages: 1, total: 0, limit: 15 } });
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({
    search: params.get('search') || '',
    status: params.get('status') || '',
    priority: '',
    categoryId: '',
    requestType: '',
    assignedTo: '',
    departmentId: '',
    dateFrom: '',
    dateTo: '',
    page: 1,
    limit: 15,
    sort: 'updated',
    dir: 'desc',
  });

  const setFilter = (patch) => setFilters((prev) => ({ ...prev, ...patch, page: patch.page || 1 }));

  useEffect(() => {
    api.get('/helpdesk/meta').then(setMeta).catch(() => setMeta(null));
    if (can('departments.view')) {
      api.get('/departments').then((res) => setDepartments(res.data || [])).catch(() => setDepartments([]));
    }
  }, [can]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== '' && value != null) query.set(key, value);
      });
      const res = await api.get(`/helpdesk/tickets?${query.toString()}`);
      setData({
        data: res.data || [],
        summary: { ...EMPTY_SUMMARY, ...(res.summary || {}) },
        pagination: res.pagination || { page: 1, pages: 1, total: 0, limit: 15 },
      });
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
  const tabs = useMemo(() => ([
    { key: '', label: 'All', count: summary.total },
    { key: 'open', label: 'Open', count: summary.open },
    { key: 'in_progress', label: 'In progress', count: summary.in_progress },
    { key: 'waiting_for_employee', label: 'Waiting', count: summary.waiting_for_employee },
    { key: 'reopened', label: 'Reopened', count: summary.reopened },
    { key: 'resolved', label: 'Resolved', count: summary.resolved },
    { key: 'closed', label: 'Closed', count: summary.closed },
  ]), [summary]);

  const onSort = (key) => {
    const serverKey = SORT_KEYS[key] || key;
    setFilters((prev) => ({
      ...prev,
      sort: serverKey,
      dir: prev.sort === serverKey && prev.dir === 'desc' ? 'asc' : 'desc',
      page: 1,
    }));
  };

  const clearFilters = () => setFilters({
    search: '', status: '', priority: '', categoryId: '', requestType: '', assignedTo: '',
    departmentId: '', dateFrom: '', dateTo: '', page: 1, limit: 15, sort: 'updated', dir: 'desc',
  });

  const activeFilters = ['search', 'priority', 'categoryId', 'requestType', 'assignedTo', 'departmentId', 'dateFrom', 'dateTo']
    .filter((key) => filters[key]).length;
  const advancedFilterCount = ['priority', 'categoryId', 'requestType', 'assignedTo', 'departmentId', 'dateFrom', 'dateTo']
    .filter((key) => filters[key]).length;

  return (
    <div className="space-y-6">
      <HelpdeskPageHeader title="All requests" description="Review employee requests, ownership, priority and workflow status.">
        {can('helpdesk.self') && (
          <Button variant="primary" icon={Plus} onClick={() => setFormOpen(true)}>New request</Button>
        )}
      </HelpdeskPageHeader>

      <HelpdeskMetricStrip
        columns={6}
        items={[
          { label: 'Total requests', value: summary.total, icon: Inbox, tone: 'indigo' },
          { label: 'Open', value: summary.open, icon: Clock3, tone: 'sky' },
          { label: 'In progress', value: summary.in_progress, icon: Timer, tone: 'violet' },
          { label: 'Needs attention', value: summary.unresolved, icon: UserCheck, tone: 'amber' },
          { label: 'Overdue', value: summary.overdue, icon: AlertTriangle, tone: 'rose' },
          { label: 'Avg resolution', value: formatHours(summary.avg_resolution_hours), icon: CheckCircle2, tone: 'emerald' },
        ]}
        loading={loading && !data.data.length}
      />

      <Card className="overflow-hidden p-0">
        <div className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-ink-900">Request inbox</h2>
              <p className="mt-0.5 text-xs text-slate-500">Choose a status or search the inbox to find a request.</p>
            </div>
            <div className="flex w-full items-end gap-2 sm:max-w-lg">
              <div className="min-w-0 flex-1">
              <label className="label" htmlFor="helpdesk-all-search">Search requests</label>
              <SearchInput id="helpdesk-all-search" value={filters.search} onChange={(value) => setFilter({ search: value })} placeholder="Ticket, subject or employee…" />
              </div>
              {activeFilters > 0 && <Button size="sm" variant="ghost" icon={RotateCcw} onClick={clearFilters}>Clear</Button>}
            </div>
          </div>
          <div className="mt-4">
            <Tabs items={tabs} value={filters.status} onChange={(value) => setFilter({ status: value })} />
          </div>
        </div>

        <details className="group border-t border-slate-100">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
            <span>More filters</span>
            {advancedFilterCount > 0 && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">{advancedFilterCount} active</span>}
            <ChevronDown size={16} className="ml-auto text-slate-400 transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 bg-slate-50/50 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 sm:p-5">
            <Select label="Category" value={filters.categoryId} onChange={(e) => setFilter({ categoryId: e.target.value })}>
              <option value="">All categories</option>
              {(meta?.categories || []).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </Select>
            <Select label="Priority" value={filters.priority} onChange={(e) => setFilter({ priority: e.target.value })}>
              <option value="">All priorities</option>
              {(meta?.priorities || []).map((priority) => <option key={priority.key} value={priority.key}>{priority.label}</option>)}
            </Select>
            <Select label="Type" value={filters.requestType} onChange={(e) => setFilter({ requestType: e.target.value })}>
              <option value="">All types</option>
              {(meta?.requestTypes || []).map((type) => <option key={type.key} value={type.key}>{type.label}</option>)}
            </Select>
            <Select label="Assigned to" value={filters.assignedTo} onChange={(e) => setFilter({ assignedTo: e.target.value })}>
              <option value="">Anyone</option>
              <option value="unassigned">Unassigned</option>
              {(meta?.agents || []).map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
            </Select>
            {departments.length > 0 && (
              <Select label="Department" value={filters.departmentId} onChange={(e) => setFilter({ departmentId: e.target.value })}>
                <option value="">All departments</option>
                {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
              </Select>
            )}
            <div>
              <label className="label">From</label>
              <input type="date" className="input" value={filters.dateFrom} onChange={(e) => setFilter({ dateFrom: e.target.value })} />
            </div>
            <div>
              <label className="label">To</label>
              <input type="date" className="input" value={filters.dateTo} onChange={(e) => setFilter({ dateTo: e.target.value })} />
            </div>
          </div>
        </details>
      </Card>

      {loading && !data.data.length ? (
        <Card className="p-5"><div className="skeleton h-64 w-full" /></Card>
      ) : data.data.length ? (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
            <div>
              <h2 className="font-display text-sm font-bold text-ink-900">Requests</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Showing {data.data.length} of {data.pagination.total} requests
              </p>
            </div>
            <div className="flex items-end gap-2">
              <Select
                label="Sort by"
                wrapperClass="w-full sm:w-44"
                className="h-9 py-1.5 text-xs"
                value={filters.sort}
                onChange={(e) => {
                  const sort = e.target.value;
                  setFilters((prev) => ({ ...prev, sort, dir: prev.sort === sort ? prev.dir : 'desc', page: 1 }));
                }}
              >
                <option value="ticket">Ticket ID</option>
                <option value="employee">Employee</option>
                <option value="subject">Subject</option>
                <option value="category">Category</option>
                <option value="priority">Priority</option>
                <option value="assigned">Assigned to</option>
                <option value="status">Status</option>
                <option value="created">Created</option>
                <option value="updated">Updated</option>
              </Select>
              <Button
                size="sm"
                variant="secondary"
                icon={ArrowDownUp}
                aria-label={`Sort ${filters.dir === 'desc' ? 'ascending' : 'descending'}`}
                title={`Sort ${filters.dir === 'desc' ? 'ascending' : 'descending'}`}
                onClick={() => setFilters((prev) => ({ ...prev, dir: prev.dir === 'desc' ? 'asc' : 'desc', page: 1 }))}
              >
                {filters.dir === 'desc' ? 'Descending' : 'Ascending'}
              </Button>
            </div>
          </div>
          <TicketTable
            rows={data.data}
            showEmployee
            onOpen={(row) => setSelected(row.id)}
            sort={filters.sort}
            dir={filters.dir}
            onSort={onSort}
          />
          <div className="border-t border-slate-100 px-4 py-3">
            <Pagination
              page={data.pagination.page}
              pages={data.pagination.pages}
              total={data.pagination.total}
              limit={data.pagination.limit}
              onChange={(page) => setFilters((prev) => ({ ...prev, page }))}
            />
          </div>
        </Card>
      ) : (
        <EmptyState
          icon={Headphones}
          title="No requests match these filters"
          description={activeFilters || filters.status ? 'Adjust the filters to find the request you need.' : 'Employee HR requests will appear here once they are raised.'}
          action={activeFilters || filters.status ? <Button variant="secondary" icon={RotateCcw} onClick={clearFilters}>Clear filters</Button> : null}
        />
      )}

      <TicketFormModal open={formOpen} onClose={() => setFormOpen(false)} meta={meta} onSaved={() => load()} />
      <TicketDetailModal open={Boolean(selected)} id={selected} onClose={() => setSelected(null)} onChanged={load} />
    </div>
  );
}
