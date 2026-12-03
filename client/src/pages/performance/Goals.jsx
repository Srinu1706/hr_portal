import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
<<<<<<< HEAD
import { CalendarClock, Eye, Pencil, Plus, RefreshCw, Target, TrendingUp } from 'lucide-react';
=======
import { CalendarClock, Eye, Filter, Pencil, Plus, RefreshCw, Target, TrendingUp } from 'lucide-react';
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, fmtDate } from '../../lib/api';
import {
  Avatar,
  Button,
  Card,
  Input,
  LoadingBlock,
  Pagination,
  Progress,
  SearchInput,
  Select,
  EmployeePicker,
} from '../../components/ui';
import {
  GoalDetailsModal,
  GoalForm,
  GoalProgressModal,
  GoalStatusBadge,
  GoalSummaryCards,
  GOAL_STATUS,
  PRIORITY,
  EmptyGoals,
  PriorityBadge,
  goalStatusOf,
  progressTone,
} from './performance-ui';

const EMPTY_FILTERS = {
  search: '',
  status: '',
  priority: '',
  departmentId: '',
  employeeId: '',
  from: '',
  to: '',
  sort: 'created',
};

export default function Goals() {
  const toast = useToast();
  const { can, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManage = can('performance.goals.manage');
  const canAll = can(['performance.goals.view', 'performance.goals.manage']);
  const canSelf = can('performance.goals.self');

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState([]);
  const [stats, setStats] = useState({});
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);

  const [employees, setEmployees] = useState([]);
  const [filterEmployees, setFilterEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editGoal, setEditGoal] = useState(null);
  const [detailsId, setDetailsId] = useState(null);
  const [progressGoal, setProgressGoal] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search), 300);
    return () => clearTimeout(timer);
  }, [filters.search]);

  useEffect(() => {
    if (can('employees.view')) {
      api.get('/employees/options').then((res) => setEmployees(res.data || [])).catch(() => {});
      api.get('/employees/options?includeInactive=1').then((res) => setFilterEmployees(res.data || [])).catch(() => {});
    }
    if (can('departments.view')) {
      api.get('/departments').then((res) => setDepartments(res.data || [])).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page: String(page), limit: '10', sort: filters.sort });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (filters.status) params.set('status', filters.status);
      if (filters.priority) params.set('priority', filters.priority);
      if (filters.departmentId) params.set('departmentId', filters.departmentId);
      if (filters.employeeId) params.set('employeeId', filters.employeeId);
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      const res = await api.get(`/performance/goals?${params}`);
      setData(res.data || []);
      setStats(res.stats || {});
      setTotal(res.total || 0);
      setPages(res.pages || 0);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, filters, debouncedSearch, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const goalParam = searchParams.get('goal');
    const newParam = searchParams.get('new');
    if (goalParam) {
      setDetailsId(Number(goalParam));
      setSearchParams({}, { replace: true });
    } else if (newParam && canManage) {
      setFormOpen(true);
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const setFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const activeFilters = useMemo(
    () =>
      Object.entries(filters).filter(([key, value]) => key !== 'sort' && key !== 'search' && value).length +
      (filters.search ? 1 : 0),
    [filters]
  );

  const canProgressGoal = (goal) => canManage || (canSelf && goal.employee_id === user?.employeeId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">Performance</p>
          <h1 className="mt-1 font-display text-[24px] font-extrabold tracking-tight text-ink-900">
            {canAll ? 'Goal management' : 'My goals'}
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {canAll ? 'Assign clear goals, set priorities and keep every deadline visible.' : 'Everything you are working towards, in one place.'}
          </p>
        </div>
        {canManage && (
          <Button variant="primary" icon={Plus} onClick={() => { setEditGoal(null); setFormOpen(true); }}>Assign goal</Button>
        )}
      </div>

      <GoalSummaryCards stats={stats} loading={loading} />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4">
<<<<<<< HEAD
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.1fr)]">
            <SearchInput value={filters.search} onChange={(v) => setFilter('search', v)} placeholder="Search goals or employees…" className="h-10 w-full min-w-0 sm:col-span-2 lg:col-span-1" />
            <Select value={filters.status} onChange={(e) => setFilter('status', e.target.value)} className="h-10 w-full min-w-0 py-2 text-[12.5px]">
              <option value="">All statuses</option>
              {Object.entries(GOAL_STATUS).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
            </Select>
            <Select value={filters.priority} onChange={(e) => setFilter('priority', e.target.value)} className="h-10 w-full min-w-0 py-2 text-[12.5px]">
=======
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={filters.search} onChange={(v) => setFilter('search', v)} placeholder="Search goals or employees…" className="w-full sm:w-64" />
            <Select value={filters.status} onChange={(e) => setFilter('status', e.target.value)} className="w-auto min-w-[132px] py-2 text-[12.5px]">
              <option value="">All statuses</option>
              {Object.entries(GOAL_STATUS).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
            </Select>
            <Select value={filters.priority} onChange={(e) => setFilter('priority', e.target.value)} className="w-auto min-w-[120px] py-2 text-[12.5px]">
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
              <option value="">All priorities</option>
              {Object.entries(PRIORITY).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
            </Select>
            {canAll && (
<<<<<<< HEAD
              <Select value={filters.departmentId} onChange={(e) => setFilter('departmentId', e.target.value)} className="h-10 w-full min-w-0 py-2 text-[12.5px]">
=======
              <Select value={filters.departmentId} onChange={(e) => setFilter('departmentId', e.target.value)} className="w-auto min-w-[140px] py-2 text-[12.5px]">
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
                <option value="">All departments</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            )}
            {canAll && (
              <EmployeePicker
                label=""
                value={filters.employeeId}
                onChange={(value) => setFilter('employeeId', value)}
                employees={filterEmployees}
                clearable
                placeholder="All employees"
              />
            )}
<<<<<<< HEAD
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(180px,220px)_minmax(0,1fr)_auto] lg:items-end">
            <div className="flex min-w-0 gap-2">
              <Select value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} wrapperClass="min-w-0 flex-1" className="h-10 w-full min-w-0 py-2 text-[12.5px]">
                <option value="created">Newest first</option>
                <option value="target">Target date</option>
                <option value="progress">Progress</option>
                <option value="employee">Employee name</option>
              </Select>
              {activeFilters > 0 && (
                <button onClick={() => { setFilters(EMPTY_FILTERS); setPage(1); }} className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[11.5px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-ink-800">
                  <RefreshCw size={13} /> Reset
                </button>
              )}
            </div>
            <div className="min-w-0 sm:col-span-2 lg:col-span-1">
              <div className="grid grid-cols-2 gap-3">
                <label htmlFor="goal-filter-from" className="min-w-0 text-[10px] font-medium text-slate-400">
                  From
                  <input id="goal-filter-from" name="from" aria-label="Target date from" type="date" className="input mt-1 h-10 w-full min-w-0 text-[12px]" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} />
                </label>
                <label htmlFor="goal-filter-to" className="min-w-0 text-[10px] font-medium text-slate-400">
                  To
                  <input id="goal-filter-to" name="to" aria-label="Target date to" type="date" className="input mt-1 h-10 w-full min-w-0 text-[12px]" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} />
                </label>
              </div>
            </div>
            <span className="whitespace-nowrap text-right text-[11px] text-slate-400 lg:pb-2">{total} goal{total === 1 ? '' : 's'}</span>
=======
            <Select value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} className="w-auto min-w-[130px] py-2 text-[12.5px]">
              <option value="created">Newest first</option>
              <option value="target">Target date</option>
              <option value="progress">Progress</option>
              <option value="employee">Employee name</option>
            </Select>
            {(activeFilters > 0) && (
              <button onClick={() => { setFilters(EMPTY_FILTERS); setPage(1); }} className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11.5px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-ink-800">
                <RefreshCw size={13} /> Reset
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="min-w-0 sm:max-w-md">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400"><Filter size={12} />Target date</p>
              <div className="mt-1 grid grid-cols-2 gap-3">
                <label htmlFor="goal-filter-from" className="min-w-0 text-[10px] font-medium text-slate-400">
                  From
                  <input id="goal-filter-from" name="from" aria-label="Target date from" type="date" className="input mt-1 w-full min-w-0 py-1.5 text-[12px]" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} />
                </label>
                <label htmlFor="goal-filter-to" className="min-w-0 text-[10px] font-medium text-slate-400">
                  To
                  <input id="goal-filter-to" name="to" aria-label="Target date to" type="date" className="input mt-1 w-full min-w-0 py-1.5 text-[12px]" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} />
                </label>
              </div>
            </div>
            <span className="text-right text-[11px] text-slate-400 sm:pb-2">{total} goal{total === 1 ? '' : 's'}</span>
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
          </div>
        </div>

        {loading ? (
          <LoadingBlock label="Loading goals…" />
        ) : data.length === 0 ? (
          <EmptyGoals
            title={activeFilters ? 'No goals match these filters' : 'No goals yet'}
            description={activeFilters ? 'Try a different status, priority or date range.' : canManage ? 'Assign the first goal to get started.' : 'Goals assigned to you will appear here.'}
            action={canManage ? <Button variant="primary" icon={Plus} onClick={() => setFormOpen(true)}>Assign goal</Button> : null}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left">
                <thead className="bg-slate-50/80 text-[10.5px] uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Goal</th>
                    <th className="px-4 py-3 font-semibold">Employee</th>
                    <th className="px-4 py-3 font-semibold">Department</th>
                    <th className="px-4 py-3 font-semibold">Priority</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Progress</th>
                    <th className="px-4 py-3 font-semibold">Target</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.map((goal) => {
                    const status = goalStatusOf(goal);
                    return (
                      <tr key={goal.id} className="transition hover:bg-slate-50/60">
                        <td className="max-w-[280px] px-5 py-3">
                          <button onClick={() => setDetailsId(goal.id)} className="block max-w-full text-left">
                            <p className="truncate text-[12.5px] font-semibold text-ink-900 hover:text-brand-600">{goal.title}</p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-slate-400">
                              <span className="font-mono">{goal.goal_code}</span>
                              {goal.attachment_count > 0 && <span>· {goal.attachment_count} file{Number(goal.attachment_count) === 1 ? '' : 's'}</span>}
                              {goal.update_count > 0 && <span>· {goal.update_count} update{Number(goal.update_count) === 1 ? '' : 's'}</span>}
                            </p>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Avatar name={goal.employee_name} color={goal.avatar_color || 'indigo'} size="xs" />
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-medium text-ink-800">{goal.employee_name}</p>
                              <p className="text-[10px] text-slate-400">{goal.employee_code}</p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[11.5px] text-slate-500">{goal.department_name || '—'}</td>
                        <td className="px-4 py-3"><PriorityBadge priority={goal.priority} /></td>
                        <td className="px-4 py-3"><GoalStatusBadge status={status} /></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Progress value={Number(goal.progress_percentage)} tone={progressTone(status)} height="h-1.5" className="w-20" />
                            <span className="text-[11px] font-semibold text-slate-500">{Number(goal.progress_percentage)}%</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[11.5px] text-slate-500">
                          <span className={clsx(status === 'overdue' && 'font-semibold text-rose-600')}>{fmtDate(goal.target_date)}</span>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {canProgressGoal(goal) && goal.status !== 'cancelled' && (
                              <button onClick={() => setProgressGoal(goal)} className="icon-btn h-8 w-8 text-brand-500 hover:bg-brand-50" title="Update progress"><TrendingUp size={15} /></button>
                            )}
                            {canManage && goal.status !== 'cancelled' && (
                              <button onClick={() => { setEditGoal(goal); setFormOpen(true); }} className="icon-btn h-8 w-8" title="Edit goal"><Pencil size={14} /></button>
                            )}
                            <button onClick={() => setDetailsId(goal.id)} className="icon-btn h-8 w-8" title="View goal"><Eye size={15} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-100 px-5 py-3">
              <Pagination page={page} pages={pages} total={total} limit={10} onChange={setPage} />
            </div>
          </>
        )}
      </Card>

      <GoalForm
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditGoal(null); }}
        onSaved={() => load()}
        goal={editGoal}
        employees={employees}
        departments={departments}
      />

      <GoalProgressModal
        open={Boolean(progressGoal)}
        onClose={() => setProgressGoal(null)}
        goal={progressGoal}
        onSaved={() => load()}
      />

      <GoalDetailsModal
        open={Boolean(detailsId)}
        onClose={() => setDetailsId(null)}
        goalId={detailsId}
        canManage={canManage}
        canProgress={canSelf}
        employeeId={user?.employeeId}
        onEdit={(goal) => { setDetailsId(null); setEditGoal(goal); setFormOpen(true); }}
        onProgress={(goal) => { setDetailsId(null); setProgressGoal(goal); }}
        onChanged={() => load()}
      />
    </div>
  );
}
