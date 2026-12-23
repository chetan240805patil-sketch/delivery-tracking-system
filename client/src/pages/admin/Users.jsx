// Admin user and agent directories with account activation and agent creation.
import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../api/axios.js';
import Button from '../../components/Button.jsx';
import Card from '../../components/Card.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import Input from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import OrderPagination from '../../components/OrderPagination.jsx';
import Spinner from '../../components/Spinner.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useToast } from '../../hooks/useToast.js';
import { formatDate } from '../../utils/format.js';

function Users() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [accountTarget, setAccountTarget] = useState(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountError, setAccountError] = useState('');
  const [addAgentOpen, setAddAgentOpen] = useState(false);

  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const request = tab === 'users'
      ? api.get('/api/admin/users', {
        params: { page, limit: 10, ...(role ? { role } : {}) },
        signal: controller.signal,
      }).then((response) => {
        setUsers(response.data.users || []);
        setTotalPages(response.data.totalPages || 1);
      })
      : api.get('/api/admin/agents', { signal: controller.signal }).then((response) => {
        setAgents(response.data.agents || []);
      });

    request.catch((requestError) => {
      if (!controller.signal.aborted) setError(getErrorMessage(requestError));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [page, revision, role, tab]);

  function chooseTab(nextTab) {
    setTab(nextTab);
    setPage(1);
    setRole('');
  }

  async function confirmAccountStatus() {
    if (!accountTarget) return;
    setAccountLoading(true);
    setAccountError('');
    try {
      await api.patch(`/api/admin/users/${accountTarget._id}/active`, { isActive: !accountTarget.isActive });
      setAccountTarget(null);
      showToast(`${accountTarget.name}'s account ${accountTarget.isActive ? 'deactivated' : 'activated'}.`, 'success');
      refresh();
    } catch (requestError) {
      setAccountError(getErrorMessage(requestError));
    } finally {
      setAccountLoading(false);
    }
  }

  function agentCreated(agent) {
    setAddAgentOpen(false);
    showToast(`${agent.name} was added as an agent.`, 'success');
    setTab('agents');
    refresh();
  }

  const rows = tab === 'users' ? users : agents;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-blue-700">Directory</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Users and agents</h1>
        </div>
        {tab === 'agents' && <Button onClick={() => setAddAgentOpen(true)}>Add agent</Button>}
      </header>

      <div className="flex gap-2 border-b border-slate-200" role="tablist" aria-label="Directory type">
        {['users', 'agents'].map((value) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => chooseTab(value)} className={`min-h-11 border-b-2 px-4 text-sm font-semibold capitalize ${tab === value ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            {value}
          </button>
        ))}
        {tab === 'users' && (
          <label className="ml-auto flex items-center gap-2 pb-1 text-sm text-slate-600">
            Role
            <select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }} className="min-h-10 rounded-lg border border-slate-200 bg-white px-2">
              <option value="">All</option><option value="user">User</option><option value="agent">Agent</option><option value="admin">Admin</option>
            </select>
          </label>
        )}
      </div>

      {error ? (
        <div className="space-y-3"><ErrorMessage message={error} /><Button variant="secondary" onClick={refresh}>Retry</Button></div>
      ) : loading ? (
        <div className="grid min-h-56 place-items-center"><Spinner label={`Loading ${tab}`} /></div>
      ) : rows.length === 0 ? (
        <EmptyState title={tab === 'users' ? 'No users found' : 'No agents yet'} description={tab === 'agents' ? 'Create an agent account to start assigning deliveries.' : 'Try a different role filter.'} />
      ) : tab === 'users' ? (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white md:block">
            <table className="min-w-[900px] w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email / phone</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Account</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{users.map((entry) => <UserRow key={entry._id} entry={entry} currentUser={currentUser} onToggle={setAccountTarget} />)}</tbody>
            </table>
          </div>
          <div className="space-y-3 md:hidden">{users.map((entry) => <UserCard key={entry._id} entry={entry} currentUser={currentUser} onToggle={setAccountTarget} />)}</div>
          <OrderPagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {agents.map((entry) => (
            <Card key={entry._id} className="space-y-4 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h2 className="truncate font-bold text-slate-900">{entry.name}</h2><p className="mt-1 text-sm text-slate-600">{entry.phone || 'No phone listed'}</p></div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${entry.isAvailable ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{entry.isAvailable ? 'Available' : 'Unavailable'}</span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <div><p className="text-xs text-slate-500">Active orders</p><p className="font-bold text-slate-900">{entry.activeOrders || 0}</p></div>
                <AccountSwitch entry={entry} currentUser={currentUser} onToggle={setAccountTarget} />
              </div>
            </Card>
          ))}
        </div>
      )}

      {accountTarget && (
        <Modal open title={`${accountTarget.isActive ? 'Deactivate' : 'Activate'} account`} onClose={() => setAccountTarget(null)}>
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Are you sure you want to {accountTarget.isActive ? 'deactivate' : 'activate'} <strong>{accountTarget.name}</strong>?</p>
            {accountError && <ErrorMessage message={accountError} />}
            <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <Button variant="secondary" onClick={() => setAccountTarget(null)}>Cancel</Button>
              <Button loading={accountLoading} className={accountTarget.isActive ? 'bg-red-600 hover:bg-red-700 focus-visible:ring-red-500' : ''} onClick={confirmAccountStatus}>
                {accountTarget.isActive ? 'Deactivate account' : 'Activate account'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {addAgentOpen && <AddAgentModal onClose={() => setAddAgentOpen(false)} onCreated={agentCreated} />}
    </div>
  );
}

function UserRow({ entry, currentUser, onToggle }) {
  return (
    <tr>
      <td className="px-4 py-4 font-semibold text-slate-900">{entry.name}</td>
      <td className="px-4 py-4"><p>{entry.email}</p><p className="text-xs text-slate-500">{entry.phone || '—'}</p></td>
      <td className="px-4 py-4"><RoleBadge role={entry.role} /></td>
      <td className="px-4 py-4"><ActiveBadge active={entry.isActive} /></td>
      <td className="whitespace-nowrap px-4 py-4 text-slate-600">{formatDate(entry.createdAt)}</td>
      <td className="px-4 py-4"><AccountSwitch entry={entry} currentUser={currentUser} onToggle={onToggle} /></td>
    </tr>
  );
}

function UserCard({ entry, currentUser, onToggle }) {
  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="truncate font-bold text-slate-900">{entry.name}</h2><p className="break-all text-sm text-slate-600">{entry.email}</p><p className="text-sm text-slate-500">{entry.phone || '—'}</p></div><RoleBadge role={entry.role} /></div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3"><div className="space-y-1"><ActiveBadge active={entry.isActive} /><p className="text-xs text-slate-500">Joined {formatDate(entry.createdAt)}</p></div><AccountSwitch entry={entry} currentUser={currentUser} onToggle={onToggle} /></div>
    </Card>
  );
}

function RoleBadge({ role }) {
  return <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold capitalize text-blue-700">{role}</span>;
}

function ActiveBadge({ active }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{active ? 'Active' : 'Inactive'}</span>;
}

function AccountSwitch({ entry, currentUser, onToggle }) {
  const isSelf = String(entry._id) === String(currentUser?._id || currentUser?.id);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(entry.isActive)}
      aria-label={`${entry.isActive ? 'Deactivate' : 'Activate'} ${entry.name}`}
      disabled={isSelf}
      title={isSelf ? 'You cannot deactivate your own account' : undefined}
      onClick={() => onToggle(entry)}
      className={`relative inline-flex min-h-10 items-center rounded-full px-3 text-xs font-semibold ${entry.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'} disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {entry.isActive ? 'Deactivate' : 'Activate'}
    </button>
  );
}

function AddAgentModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  function change(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
    setServerError('');
  }

  async function submit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (!form.phone.trim()) nextErrors.phone = 'Phone is required.';
    if (form.password.length < 6) nextErrors.password = 'Use at least 6 characters.';
    if (form.confirmPassword !== form.password) nextErrors.confirmPassword = 'Passwords do not match.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    setServerError('');
    try {
      const response = await api.post('/api/admin/agents', {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      onCreated(response.data.agent || response.data);
    } catch (requestError) {
      setServerError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open title="Add agent" onClose={onClose}>
      <form className="space-y-3" onSubmit={submit} noValidate>
        {serverError && <ErrorMessage message={serverError} />}
        <Input id="agent-name" label="Name" value={form.name} error={errors.name} onChange={(event) => change('name', event.target.value)} autoComplete="name" />
        <Input id="agent-email" label="Email" type="email" value={form.email} error={errors.email} onChange={(event) => change('email', event.target.value)} autoComplete="email" />
        <Input id="agent-phone" label="Phone" type="tel" value={form.phone} error={errors.phone} onChange={(event) => change('phone', event.target.value)} autoComplete="tel" />
        <Input id="agent-password" label="Password" type="password" value={form.password} error={errors.password} onChange={(event) => change('password', event.target.value)} autoComplete="new-password" />
        <Input id="agent-confirm-password" label="Confirm password" type="password" value={form.confirmPassword} error={errors.confirmPassword} onChange={(event) => change('confirmPassword', event.target.value)} autoComplete="new-password" />
        <div className="flex flex-col-reverse justify-end gap-2 pt-2 sm:flex-row">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Create agent</Button>
        </div>
      </form>
    </Modal>
  );
}

export default Users;
