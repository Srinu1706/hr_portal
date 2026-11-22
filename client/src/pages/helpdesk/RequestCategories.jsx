import { useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  CheckCircle2,
  ClipboardList,
  Edit3,
  FolderOpen,
  Inbox,
  Plus,
  Power,
  RotateCcw,
  Search,
  Tag,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingBlock,
  Modal,
  SearchInput,
  StatCard,
  Textarea,
} from '../../components/ui';

const emptyForm = { name: '', description: '', sortOrder: 0, active: true, isSensitive: false };

export default function RequestCategories() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/helpdesk/categories?all=1');
      setRows(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((category) => {
      if (!showInactive && !Number(category.active)) return false;
      if (!query) return true;
      return [category.name, category.description].filter(Boolean).some((field) => String(field).toLowerCase().includes(query));
    });
  }, [rows, search, showInactive]);

  const activeCount = rows.filter((category) => Number(category.active)).length;
  const totalRequests = rows.reduce((sum, category) => sum + Number(category.ticket_count || 0), 0);
  const openRequests = rows.reduce((sum, category) => sum + Number(category.open_count || 0), 0);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, sortOrder: (rows.reduce((max, row) => Math.max(max, Number(row.sort_order) || 0), 0) || 0) + 10 });
    setError('');
    setFormOpen(true);
  };

  const openEdit = (category) => {
    setEditing(category);
    setForm({
      name: category.name || '',
      description: category.description || '',
      sortOrder: Number(category.sort_order) || 0,
      active: Boolean(Number(category.active)),
      isSensitive: Boolean(Number(category.is_sensitive)),
    });
    setError('');
    setFormOpen(true);
  };

  const submit = async () => {
    setError('');
    if (form.name.trim().length < 2) return setError('Category name must be at least 2 characters.');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        sortOrder: Number(form.sortOrder) || 0,
        active: form.active,
        isSensitive: form.isSensitive,
      };
      const res = editing
        ? await api.patch(`/helpdesk/categories/${editing.id}`, payload)
        : await api.post('/helpdesk/categories', payload);
      toast.success(res.message || 'Category saved.');
      setFormOpen(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (category) => {
    setBusyId(category.id);
    try {
      const res = await api.patch(`/helpdesk/categories/${category.id}/active`, { active: !Number(category.active) });
      toast.success(res.message || 'Category updated.');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">Employee Helpdesk</p>
          <h1 className="mt-1 font-display text-[24px] font-extrabold tracking-tight text-ink-900">Request categories</h1>
          <p className="mt-1 text-[13px] text-slate-500">Organise the topics employees choose from. Categories are deactivated, never deleted, so history stays intact.</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={openCreate}>New category</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total categories" value={rows.length} icon={ClipboardList} tone="indigo" loading={loading && !rows.length} />
        <StatCard label="Active" value={activeCount} icon={CheckCircle2} tone="emerald" loading={loading && !rows.length} sub="Available on new requests" />
        <StatCard label="Inactive" value={rows.length - activeCount} icon={Power} tone="slate" loading={loading && !rows.length} sub="Hidden from employees" />
        <StatCard label="Requests logged" value={totalRequests} icon={Inbox} tone="sky" loading={loading && !rows.length} sub={`${openRequests} currently open`} />
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full min-w-[200px] flex-1 sm:max-w-sm">
            <SearchInput value={search} onChange={setSearch} placeholder="Search categories…" />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-medium text-slate-600">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500/20"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
            />
            Show inactive categories
          </label>
          {search && (
            <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setSearch('')}>Clear</Button>
          )}
        </div>
      </Card>

      {loading && !rows.length ? (
        <LoadingBlock label="Loading categories…" />
      ) : filtered.length ? (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[10.5px] uppercase tracking-wide text-slate-400">
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Requests</th>
                  <th className="px-4 py-3 font-semibold">Open</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((category) => {
                  const active = Boolean(Number(category.active));
                  return (
                    <tr key={category.id} className={clsx('border-b border-slate-50 text-[12.5px] transition hover:bg-slate-50/60', !active && 'opacity-65')}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600"><Tag size={14} /></span>
                          <span className="font-semibold text-ink-800">{category.name}</span>
                          {Number(category.is_sensitive) ? (
                            <Badge tone="amber">Restricted</Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="max-w-[330px] px-4 py-3 text-slate-500">
                        <span className="line-clamp-2">{category.description || <span className="text-slate-400">No description</span>}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{category.sort_order ?? 0}</td>
                      <td className="px-4 py-3 font-semibold text-ink-800">{category.ticket_count ?? 0}</td>
                      <td className="px-4 py-3">
                        {Number(category.open_count) > 0
                          ? <Badge status="pending">{category.open_count} open</Badge>
                          : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge status={active ? 'active' : 'inactive'}>{active ? 'Active' : 'Inactive'}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button size="sm" variant="ghost" icon={Edit3} onClick={() => openEdit(category)}>Edit</Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={Power}
                            loading={busyId === category.id}
                            onClick={() => toggle(category)}
                          >
                            {active ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <EmptyState
          icon={FolderOpen}
          title={search ? 'No categories match your search' : 'No categories yet'}
          description={search ? 'Try a different name or clear the search.' : 'Create the first request category so employees can raise HR requests.'}
          action={search
            ? <Button variant="secondary" icon={Search} onClick={() => setSearch('')}>Clear search</Button>
            : <Button variant="primary" icon={Plus} onClick={openCreate}>New category</Button>}
        />
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit category' : 'New category'}
        subtitle="Employees see active categories in the order below when raising a request."
        icon={Tag}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={submit}>{editing ? 'Save changes' : 'Create category'}</Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-[12px] text-rose-700">{error}</div>}
          <Input
            label="Category name"
            required
            maxLength={100}
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="e.g. Payroll & Salary"
          />
          <Textarea
            label="Description"
            rows={3}
            maxLength={500}
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Explain what employees should use this category for."
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Sort order"
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
              hint="Lower numbers appear first."
            />
            <div className="flex flex-col justify-end gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-[12.5px] font-medium text-slate-600">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500/20"
                  checked={form.active}
                  onChange={(e) => setForm((prev) => ({ ...prev, active: e.target.checked }))}
                />
                Active and available to employees
              </label>
              <label className="inline-flex cursor-pointer items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/50 px-3 py-2.5 text-[12px] font-medium text-amber-800">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500/20"
                  checked={form.isSensitive}
                  onChange={(e) => setForm((prev) => ({ ...prev, isSensitive: e.target.checked }))}
                />
                <span>
                  Sensitive category
                  <span className="mt-0.5 block text-[10.5px] font-normal text-amber-700/80">Only HR representatives with internal-note access can view these requests across the organisation.</span>
                </span>
              </label>
            </div>
          </div>
          {editing && Number(editing.ticket_count) > 0 && (
            <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[11.5px] text-amber-700">
              This category is used by {editing.ticket_count} request{Number(editing.ticket_count) === 1 ? '' : 's'}. Deactivating hides it from new requests but keeps all history intact.
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
