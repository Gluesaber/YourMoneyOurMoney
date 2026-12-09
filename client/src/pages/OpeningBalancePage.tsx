import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { OPENING_BALANCE_TYPES, getAccounts, setOpeningBalance, type Account } from "../api/finance.js";
import { ErrorAlert, Loading, fieldErrorsOf, todayLocal, useLoad } from "../components/Feedback.js";
import { formatBaht, toSatang } from "../lib/money.js";

// F-03 §5 Opening balance form — docs/sprints/sprint-1/F-03-accounts.md.
export function OpeningBalancePage() {
  const { id } = useParams();
  const { data: accounts, error } = useLoad(getAccounts);
  const account = accounts?.find((a) => String(a.id) === id);

  if (error) return <ErrorAlert error={error} />;
  if (!accounts) return <Loading />;
  if (!account || !OPENING_BALANCE_TYPES.includes(account.type)) {
    return (
      <section className="card ymom-form-card ymom-form-card--narrow">
        <div className="card-header">
          <h1 className="h4 mb-0">Opening balance</h1>
        </div>
        <div className="card-body">
          <p>This account cannot have an opening balance.</p>
          <Link to="/dashboard" className="btn btn-outline-secondary">
            Back to the dashboard
          </Link>
        </div>
      </section>
    );
  }
  return <OpeningBalanceForm account={account} />;
}

function OpeningBalanceForm({ account }: { account: Account }) {
  const navigate = useNavigate();
  const [amount, setAmount] = useState(formatBaht(account.openingBalance));
  const [date, setDate] = useState(account.openingDate ?? todayLocal());
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const satang = toSatang(amount);
  const amountInvalid = showErrors && satang === null;
  // The server checks the 2000–2099 range; its field message is shown under the Date input (#60).
  const serverDateError = fieldErrorsOf(error).openingDate?.[0];
  const dateMessage = showErrors && !date ? "Choose a date." : serverDateError;
  const dateInvalid = Boolean(dateMessage);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setShowErrors(true);
    if (satang === null || !date) return;
    setSaving(true);
    setError(null);
    try {
      await setOpeningBalance(account.id, satang, date);
      navigate("/dashboard");
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <section className="card ymom-form-card ymom-form-card--narrow">
      <div className="card-header">
        <h1 className="h4 mb-0">Opening balance: {account.name}</h1>
      </div>
      <div className="card-body">
        <p className="text-body-secondary small">
          What the account held (or owed) on the date you start recording. It never counts as income or
          expense.
        </p>
        <ErrorAlert error={error} />
        <form onSubmit={onSubmit} noValidate>
          <div className="mb-3">
            <label htmlFor="ob-amount" className="form-label">
              Amount (THB)
            </label>
            <input
              id="ob-amount"
              className={`form-control text-end ${amountInvalid ? "is-invalid" : ""}`}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={amountInvalid}
              aria-describedby="ob-amount-error"
            />
            {amountInvalid && (
              <div id="ob-amount-error" className="invalid-feedback">
                Enter an amount like 1,500.00 (zero or more, at most two decimals).
              </div>
            )}
          </div>
          <div className="mb-3">
            <label htmlFor="ob-date" className="form-label">
              Date
            </label>
            <input
              id="ob-date"
              type="date"
              className={`form-control ${dateInvalid ? "is-invalid" : ""}`}
              min="2000-01-01"
              max="2099-12-31"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={dateInvalid}
              aria-describedby="ob-date-error"
            />
            {dateInvalid && (
              <div id="ob-date-error" className="invalid-feedback">
                {dateMessage}
              </div>
            )}
          </div>
          <div className="d-flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              Save
            </button>
            <Link to="/dashboard" className="btn btn-outline-secondary">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </section>
  );
}
