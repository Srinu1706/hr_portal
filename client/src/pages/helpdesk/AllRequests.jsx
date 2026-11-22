import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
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
  StatCard,
  Tabs,
} from '../../components/ui';
import { TicketDetailModal, TicketFormModal, TicketTable, formatHours } from './helpdesk-ui';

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">Employee Helpdesk</p>
          <h1 className="mt-1 font-display text-[24px] font-extrabold tracking-tight text-ink-900">All requests</h1>
          <p className="mt-1 text-[13px] text-slate-500">Every employee HR request with priority, ownership, workflow status and response history.</p>
        </div>
        {can('helpdesk.self') && (
          <Button variant="primary" icon={Plus} onClick={() => setFormOpen(true)}>New request</Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total requests" value={summary.total} icon={Inbox} tone="indigo" loading={loading && !data.data.length} />
        <StatCard label="Open" value={summary.open} icon={Clock3} tone="sky" loading={loading && !data.data.length} />
        <StatCard label="In progress" value={summary.in_progress} icon={Timer} tone="violet" loading={loading && !data.data.length} />
        <StatCard label="Needs attention" value={summary.unresolved} icon={UserCheck} tone="amber" loading={loading && !data.data.length} />
        <StatCard label="Overdue" value={summary.overdue} icon={AlertTriangle} tone="rose" loading={loading && !data.data.length} />
        <StatCard label="Avg resolution" value={formatHours(summary.avg_resolution_hours)} icon={CheckCircle2} tone="emerald" loading={loading && !data.data.length} />
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs items={tabs} value={filters.status} onChange={(value) => setFilter({ status: value })} />
          <div className="ml-auto w-full min-w-[210px] sm:w-auto">
            <SearchInput value={filters.search} onChange={(value) => setFilter({ search: value })} placeholder="Search ticket, subject, employee…" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <Select label="Category" value={filters.categoryId} onChange={(e) => setFilter({ categoryId: e.target.value })} wrapperClass="w-full sm:w-[185px]">
            <option value="">All categories</option>
            {(meta?.categories || []).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </Select>
          <Select label="Priority" value={filters.priority} onChange={(e) => setFilter({ priority: e.target.value })} wrapperClass="w-full sm:w-[140px]">
            <option value="">All priorities</option>
            {(meta?.priorities || []).map((priority) => <option key={priority.key} value={priority.key}>{priority.label}</option>)}
          </Select>
          <Select label="Type" value={filters.requestType} onChange={(e) => setFilter({ requestType: e.target.value })} wrapperClass="w-full sm:w-[140px]">
            <option value="">All types</option>
            {(meta?.requestTypes || []).map((type) => <option key={type.key} value={type.key}>{type.label}</option>)}
          </Select>
          <Select label="Assigned to" value={filters.assignedTo} onChange={(e) => setFilter({ assignedTo: e.target.value })} wrapperClass="w-full sm:w-[180px]">
            <option value="">Anyone</option>
            <option value="unassigned">Unassigned</option>
            {(meta?.agents || []).map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
          </Select>
          {departments.length > 0 && (
            <Select label="Department" value={filters.departmentId} onChange={(e) => setFilter({ departmentId: e.target.value })} wrapperClass="w-full sm:w-[170px]">
              <option value="">All departments</option>
              {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </Select>
          )}
          <div className="w-full sm:w-[145px]">
            <label className="label">From</label>
            <input type="date" className="input" value={filters.dateFrom} onChange={(e) => setFilter({ dateFrom: e.target.value })} />
          </div>
          <div className="w-full sm:w-[145px]">
            <label className="label">To</label>
            <input type="date" className="input" value={filters.dateTo} onChange={(e) => setFilter({ dateTo: e.target.value })} />
          </div>
          {activeFilters > 0 && (
            <Button size="sm" variant="ghost" icon={RotateCcw} onClick={clearFilters}>Clear {activeFilters}</Button>
          )}
        </div>
      </Card>

      {loading && !data.data.length ? (
        <Card className="p-5"><div className="skeleton h-64 w-full" /></Card>
      ) : data.data.length ? (
        <Card className="overflow-hidden p-0">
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
