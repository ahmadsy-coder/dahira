import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, setToken, fcfa, type Me, type Member, type Contribution } from './api';

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Erreur inconnue');

function Login({ onLogged }: { onLogged: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try { const r = await api<{ accessToken: string }>('/auth/login', { method: 'POST', body: { email, password } }); setToken(r.accessToken); onLogged(); }
    catch (err) { setError(msg(err)); }
  };
  return (
    <form className="card" onSubmit={submit}>
      <h2>Connexion</h2>
      <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input type="password" placeholder="Mot de passe" value={password} onChange={(e) => setPassword(e.target.value)} required />
      <button type="submit">Se connecter</button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}

function Members({ me }: { me: Me }) {
  const [list, setList] = useState<Member[]>([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'MEMBER' });
  const load = useCallback(() => api<Member[]>('/members').then(setList).catch((e) => setError(msg(e))), []);
  useEffect(() => { load(); }, [load]);
  const create = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    try { await api('/members', { method: 'POST', body: form }); setForm({ fullName: '', email: '', password: '', role: 'MEMBER' }); load(); }
    catch (err) { setError(msg(err)); }
  };
  const toggleGrant = async (m: Member, granted: boolean) => {
    try { await api(`/members/${m.id}/finance-access`, { method: 'PATCH', body: { granted } }); load(); } catch (err) { setError(msg(err)); }
  };
  return (
    <section>
      <h2>Membres</h2>
      {error && <p className="error">{error}</p>}
      <table>
        <thead><tr><th>N°</th><th>Nom</th><th>Rôle</th><th>Cotisations</th><th>Dû</th><th>Payé</th><th /></tr></thead>
        <tbody>
          {list.map((m) => (
            <tr key={m.id}>
              <td>{m.memberNumber}</td><td>{m.fullName}</td><td>{m.role}</td><td>{m.contributionStatus}</td>
              <td>{fcfa(m.totalDue)}</td><td>{fcfa(m.totalPaid)}</td>
              <td>{me.permissions.canGrantFinanceAccess && m.role === 'VICE_PRESIDENT' && (
                <><button onClick={() => toggleGrant(m, true)}>Accorder accès financier</button><button onClick={() => toggleGrant(m, false)}>Retirer</button></>
              )}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {me.permissions.canCreateMember && (
        <form className="card" onSubmit={create}>
          <h3>Ajouter un membre</h3>
          <input placeholder="Nom complet" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
          <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <input type="password" placeholder="Mot de passe initial (10+)" minLength={10} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            {me.permissions.assignableRoles.map((r) => <option key={r}>{r}</option>)}
          </select>
          <button type="submit">Créer</button>
        </form>
      )}
    </section>
  );
}

function Contributions({ me }: { me: Me }) {
  const [list, setList] = useState<Contribution[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(() => api<Contribution[]>('/contributions').then(setList).catch((e) => setError(msg(e))), []);
  useEffect(() => { load(); }, [load]);
  const pay = async (c: Contribution) => {
    const amount = Number(prompt('Montant encaissé (XOF, entier) ?'));
    if (!Number.isInteger(amount) || amount <= 0) return;
    try {
      // La référence sert de clé d'idempotence : un double clic ne crée pas un second paiement.
      await api(`/contributions/${c.id}/payments`, { method: 'POST', body: { amount, method: 'CASH', reference: crypto.randomUUID() } });
      load();
    } catch (err) { setError(msg(err)); }
  };
  return (
    <section>
      <h2>Cotisations</h2>
      {error && <p className="error">{error}</p>}
      <table>
        <thead><tr><th>Membre</th><th>Intitulé</th><th>Échéance</th><th>Statut</th><th>Dû</th><th>Payé</th><th /></tr></thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.id}>
              <td>{c.memberName}</td><td>{c.title}</td><td>{new Date(c.dueDate).toLocaleDateString('fr-FR')}</td><td>{c.status}</td>
              <td>{fcfa(c.amountDue)}</td><td>{fcfa(c.amountPaid)}</td>
              <td>{me.permissions.canRecordPayments && c.status !== 'PAID' && c.status !== 'CANCELLED' && <button onClick={() => pay(c)}>Encaisser</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [tab, setTab] = useState<'members' | 'contributions'>('members');
  const loadMe = () => api<Me>('/auth/me').then(setMe).catch(() => setMe(null));
  const logout = () => { setToken(null); setMe(null); };
  return (
    <main>
      <header>
        <h1>Plateforme Dahira</h1>
        {me && <div>{me.fullName} ({me.role}) <button onClick={logout}>Déconnexion</button></div>}
      </header>
      {!me ? <Login onLogged={loadMe} /> : (
        <>
          <nav><button onClick={() => setTab('members')}>Membres</button><button onClick={() => setTab('contributions')}>Cotisations</button></nav>
          {tab === 'members' ? <Members me={me} /> : <Contributions me={me} />}
        </>
      )}
    </main>
  );
}
