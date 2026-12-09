import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ApiError } from "../api/client.js";
import {
  LINE_TYPES,
  SOURCE_TYPES,
  createTransaction,
  getAccounts,
  getTransaction,
  updateTransaction,
  type Account,
  type AccountType,
  type Transaction,
  type TransactionKind,
} from "../api/finance.js";
import { ErrorAlert, Loading, fieldErrorsOf, todayLocal, useLoad } from "../components/Feedback.js";
import type { DuplicateDraft } from "../lib/duplicate.js";
import { formatBaht, toSatang } from "../lib/money.js";

// F-04 §5 Payment / Receive form — docs/sprints/sprint-1/F-04-transactions.md.
// F-12 §5 edit mode (/transactions/:id/edit): pre-filled from the stored transaction, kind fixed, saved with PUT.
// The form only offers accounts the server will accept (BR-09, BR-10, BR-11) and only enables Save when
// the lines add up exactly (BR-01); the server still checks everything.

const TEXT: Record<TransactionKind, { title: string; source: string; lines: string }> = {
  PAYMENT: { title: "Record payment", source: "Paid from", lines: "Paid for" },
  RECEIVE: { title: "Record money received", source: "Received into", lines: "Received from" },
};

const TYPE_LABEL: Record<AccountType, string> = {
  CASH: "Cash and bank",
  LOAN_TAKEN: "Money you owe",
  LOAN_GIVEN: "Money owed to you",
  INCOME: "Income",
  EXPENSE: "Expense",
};

const MAX_LINES = 20;

interface Line {
  key: number;
  accountId: string;
  amount: string;
}

export function TransactionFormPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const draft = (location.state as { draft?: DuplicateDraft } | null)?.draft;
  const kind: TransactionKind = draft ? draft.kind : params.get("kind") === "RECEIVE" ? "RECEIVE" : "PAYMENT";
  const { data: accounts, error } = useLoad(getAccounts);

  if (error) return <ErrorAlert error={error} />;
  if (!accounts) return <Loading />;
  // `key` resets the form when switching between Payment, Receive, or a duplicated transaction draft.
  return (
    <TransactionForm
      key={`${kind}-${draft?.fromId ?? "new"}`}
      kind={kind}
      accounts={accounts}
      draft={draft}
    />
  );
}

// F-12 §5: edit a stored transaction. A voided one cannot be edited (BR-17).
export function EditTransactionPage() {
  const { id = "" } = useParams();
  const { data: accounts, error } = useLoad(getAccounts);
  const { data: transaction, error: loadError } = useLoad(() => getTransaction(id), [id]);

  if (loadError instanceof ApiError && loadError.status === 404) {
    return (
      <section className="card ymom-form-card ymom-form-card--narrow">
        <div className="card-header">
          <h1 className="h4 mb-0">Transaction not found</h1>
        </div>
        <div className="card-body">
          <Link to="/transactions" className="btn btn-outline-secondary">
            Back to history
          </Link>
        </div>
      </section>
    );
  }
  if (error || loadError) return <ErrorAlert error={error ?? loadError} />;
  if (!accounts || !transaction) return <Loading />;
  if (transaction.voidedAt) {
    return (
      <section className="card ymom-form-card ymom-form-card--narrow">
        <div className="card-header">
          <h1 className="h4 mb-0">Transaction #{transaction.id} is voided</h1>
        </div>
        <div className="card-body">
          <p>A voided transaction cannot be edited. Record a new one instead.</p>
          <Link to={`/transactions/${transaction.id}`} className="btn btn-outline-secondary">
            Back to the transaction
          </Link>
        </div>
      </section>
    );
  }
  return (
    <TransactionForm
      key={`edit-${transaction.id}`}
      kind={transaction.kind}
      accounts={accounts}
      editing={transaction}
    />
  );
}

// Edit mode starts from the stored values exactly; accounts it already uses stay selectable even if archived.
function resolveEdit(tx: Transaction) {
  const lines = tx.lines.map((l, idx) => ({
    key: idx + 1,
    accountId: String(l.accountId),
    amount: formatBaht(l.amount),
  }));
  return {
    sourceId: String(tx.source.id),
    date: tx.date,
    total: formatBaht(tx.totalAmount),
    note: tx.note ?? "",
    lines,
    nextKey: lines.length + 1,
    notices: [] as string[],
  };
}

function resolveDraft(kind: TransactionKind, accounts: Account[], draft?: DuplicateDraft) {
  if (!draft) {
    return {
      sourceId: "",
      date: todayLocal(),
      total: "",
      note: "",
      lines: [{ key: 1, accountId: "", amount: "" }],
      nextKey: 2,
      notices: [] as string[],
    };
  }
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const active = accounts.filter((a) => !a.archived);
  const sources = active.filter((a) => SOURCE_TYPES[kind].includes(a.type));
  const noticeFor = (accountId: number) => {
    const acc = byId.get(accountId);
    if (!acc)
      return "An account in the original transaction is no longer available — choose another account.";
    if (acc.archived) return `${acc.name} is archived — choose another account.`;
    return `${acc.name} cannot be used here — choose another account.`;
  };

  const notices: string[] = [];
  const sourceAllowed = sources.some((a) => a.id === draft.sourceAccountId);
  const sourceId = sourceAllowed ? String(draft.sourceAccountId) : "";
  if (!sourceAllowed) notices.push(noticeFor(draft.sourceAccountId));

  const lineAllowedIds = new Set(
    active.filter((a) => LINE_TYPES[kind].includes(a.type) && String(a.id) !== sourceId).map((a) => a.id),
  );
  const lines = draft.lines.map((l, idx) => {
    const ok = lineAllowedIds.has(l.accountId);
    if (!ok) notices.push(noticeFor(l.accountId));
    return { key: idx + 1, accountId: ok ? String(l.accountId) : "", amount: formatBaht(l.amount) };
  });

  return {
    sourceId,
    date: draft.date,
    total: formatBaht(draft.totalAmount),
    note: draft.note,
    lines,
    nextKey: lines.length + 1,
    notices: [...new Set(notices)],
  };
}

function TransactionForm({
  kind,
  accounts,
  draft,
  editing,
}: {
  kind: TransactionKind;
  accounts: Account[];
  draft?: DuplicateDraft;
  editing?: Transaction;
}) {
  const navigate = useNavigate();
  const text = TEXT[kind];
  const initial = editing ? resolveEdit(editing) : resolveDraft(kind, accounts, draft);
  // F-12 §2: an edit may keep an archived account the transaction already uses, but not add a new one.
  const kept = new Set(editing ? [editing.source.id, ...editing.lines.map((l) => l.accountId)] : []);
  const [sourceId, setSourceId] = useState(initial.sourceId);
  const [date, setDate] = useState(initial.date);
  const [total, setTotal] = useState(initial.total);
  const [note, setNote] = useState(initial.note);
  const [lines, setLines] = useState<Line[]>(initial.lines);
  const [nextKey, setNextKey] = useState(initial.nextKey);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // F-06 R7: archived accounts take no new transactions, so they are not offered.
  const active = accounts.filter((a) => !a.archived || kept.has(a.id));
  const sources = active.filter((a) => SOURCE_TYPES[kind].includes(a.type));
  const lineAccounts = active.filter((a) => LINE_TYPES[kind].includes(a.type) && String(a.id) !== sourceId);

  // The server checks the 2000–2099 range; its field message is shown under the Date input (#60).
  const dateError = fieldErrorsOf(error).date?.[0];

  const totalSatang = toSatang(total);
  const lineSatang = lines.map((l) => toSatang(l.amount));
  const remaining =
    totalSatang !== null && lineSatang.every((s) => s !== null)
      ? totalSatang - lineSatang.reduce<number>((sum, s) => sum + (s ?? 0), 0)
      : null;

  const complete =
    sourceId !== "" &&
    date !== "" &&
    totalSatang !== null &&
    totalSatang > 0 &&
    lines.every((l, i) => l.accountId !== "" && lineSatang[i] !== null && lineSatang[i]! > 0) &&
    remaining === 0;

  function updateLine(key: number, change: Partial<Line>) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...change } : l)));
  }

  function changeSource(id: string) {
    setSourceId(id);
    // A line cannot use the source account (BR-11).
    setLines((ls) => ls.map((l) => (l.accountId === id ? { ...l, accountId: "" } : l)));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!complete) return;
    setSaving(true);
    setError(null);
    try {
      const input = {
        kind,
        sourceAccountId: Number(sourceId),
        date,
        totalAmount: totalSatang!,
        note: note.trim() || null,
        lines: lines.map((l, i) => ({ accountId: Number(l.accountId), amount: lineSatang[i]! })),
      };
      const saved = editing ? await updateTransaction(editing.id, input) : await createTransaction(input);
      navigate(`/transactions/${saved.id}`);
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <section className="card ymom-form-card">
      <div className="card-header">
        <h1 className="h4 mb-0">
          {editing ? `Edit transaction #${editing.id}` : draft ? `Duplicate of #${draft.fromId}` : text.title}
        </h1>
      </div>
      <div className="card-body">
        {initial.notices.length > 0 && (
          <div className="alert alert-warning" role="status">
            {initial.notices.map((msg) => (
              <div key={msg}>{msg}</div>
            ))}
          </div>
        )}
        <ErrorAlert error={error} />
        <form onSubmit={onSubmit} noValidate>
          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label htmlFor="tx-source" className="form-label">
                {text.source}
              </label>
              <select
                id="tx-source"
                className="form-select"
                value={sourceId}
                onChange={(e) => changeSource(e.target.value)}
              >
                <option value="">Choose an account</option>
                <AccountOptions accounts={sources} />
              </select>
            </div>
            <div className="col-sm-6">
              <label htmlFor="tx-date" className="form-label">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                className={`form-control ${dateError ? "is-invalid" : ""}`}
                min="2000-01-01"
                max="2099-12-31"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-invalid={Boolean(dateError)}
                aria-describedby="tx-date-error"
              />
              {dateError && (
                <div id="tx-date-error" className="invalid-feedback">
                  {dateError}
                </div>
              )}
            </div>
            <div className="col-sm-6">
              <MoneyInput id="tx-total" label="Total (THB)" value={total} onChange={setTotal} />
            </div>
            <div className="col-sm-6">
              <label htmlFor="tx-note" className="form-label">
                Note (optional)
              </label>
              <input
                id="tx-note"
                className="form-control"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          <fieldset className="ymom-lines-box mb-3">
            <legend className="h6 mb-2">{text.lines}</legend>
            {lines.map((line, i) => (
              <div className="row g-2 align-items-end mb-2" key={line.key}>
                <div className="col-sm-6">
                  <label htmlFor={`line-account-${line.key}`} className="form-label small">
                    Account for line {i + 1}
                  </label>
                  <select
                    id={`line-account-${line.key}`}
                    className="form-select"
                    value={line.accountId}
                    onChange={(e) => updateLine(line.key, { accountId: e.target.value })}
                  >
                    <option value="">Choose an account</option>
                    <AccountOptions accounts={lineAccounts} />
                  </select>
                </div>
                <div className="col-sm-4">
                  <MoneyInput
                    id={`line-amount-${line.key}`}
                    label={`Amount for line ${i + 1}`}
                    small
                    value={line.amount}
                    onChange={(amount) => updateLine(line.key, { amount })}
                  />
                </div>
                <div className="col-sm-2">
                  {lines.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-outline-danger w-100"
                      aria-label={`Remove line ${i + 1}`}
                      onClick={() => setLines((ls) => ls.filter((l) => l.key !== line.key))}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm mt-1"
              disabled={lines.length >= MAX_LINES}
              onClick={() => {
                setLines((ls) => [...ls, { key: nextKey, accountId: "", amount: "" }]);
                setNextKey((k) => k + 1);
              }}
            >
              Add line
            </button>
          </fieldset>

          <p
            aria-live="polite"
            className={`ymom-status-pill ymom-tabular mb-3 ${
              remaining === null
                ? "ymom-status-neutral"
                : remaining === 0
                  ? "ymom-status-ready"
                  : "ymom-status-pending"
            }`}
          >
            Remaining to allocate:{" "}
            <strong
              className={remaining === null ? undefined : remaining === 0 ? "text-success" : "text-danger"}
            >
              {remaining === null ? "—" : formatBaht(remaining)}
            </strong>
          </p>

          <div className="d-flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={!complete || saving}>
              Save
            </button>
            <Link
              to={editing ? `/transactions/${editing.id}` : "/dashboard"}
              className="btn btn-outline-secondary"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </section>
  );
}

// Options grouped by account type, in the order the server lists accounts.
function AccountOptions({ accounts }: { accounts: Account[] }) {
  const types = [...new Set(accounts.map((a) => a.type))];
  return (
    <>
      {types.map((type) => (
        <optgroup key={type} label={TYPE_LABEL[type]}>
          {accounts
            .filter((a) => a.type === type)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
                {/* Only an edit offers archived accounts (the ones it already uses); labelled as in History (#98). */}
                {a.archived ? " (Archived)" : ""}
              </option>
            ))}
        </optgroup>
      ))}
    </>
  );
}

function MoneyInput(props: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  small?: boolean;
}) {
  const invalid = props.value.trim() !== "" && toSatang(props.value) === null;
  return (
    <>
      <label htmlFor={props.id} className={`form-label ${props.small ? "small" : ""}`}>
        {props.label}
      </label>
      <input
        id={props.id}
        className={`form-control text-end ${invalid ? "is-invalid" : ""}`}
        inputMode="decimal"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        aria-invalid={invalid}
      />
      {invalid && <div className="invalid-feedback">Enter an amount like 1,500.00.</div>}
    </>
  );
}
