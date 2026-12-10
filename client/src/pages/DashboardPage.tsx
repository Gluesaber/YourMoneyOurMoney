import { Link } from "react-router-dom";
import { exportBackupJsonUrl, getSummary, type Summary } from "../api/finance.js";
import { FavoritesCard } from "../components/FavoritesCard.js";
import { Amount, ErrorAlert, Loading, useLoad } from "../components/Feedback.js";

// F-05 §5 Dashboard — docs/sprints/sprint-1/F-05-summary-history.md. Numbers come straight from
// GET /api/summary; the page never computes a balance itself.
export function DashboardPage() {
  const { data: summary, error } = useLoad(getSummary);

  return (
    <section>
      <div className="ymom-page-header">
        <div>
          <h1 className="h3 mb-0">Dashboard</h1>
          <p className="small text-body-secondary mb-0">Personal ledger summary in Thai Baht (THB)</p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="d-flex flex-wrap gap-2">
            <Link className="btn btn-primary" to="/transactions/new?kind=PAYMENT">
              Record payment
            </Link>
            <Link className="btn btn-outline-primary" to="/transactions/new?kind=RECEIVE">
              Record money received
            </Link>
            {/* F-07 §5: a transfer needs two active cash accounts (summary.cash lists exactly those). */}
            {summary && summary.cash.length >= 2 && (
              <Link className="btn btn-outline-primary" to="/transfers/new">
                Transfer
              </Link>
            )}
          </div>
          <span className="ymom-toolbar-divider" aria-hidden="true" />
          <div className="d-flex flex-wrap gap-2">
            <Link className="btn btn-outline-secondary" to="/accounts">
              Accounts
            </Link>
            <Link className="btn btn-outline-secondary" to="/loans">
              Loans
            </Link>
            <Link className="btn btn-outline-secondary" to="/transactions">
              History
            </Link>
            <Link className="btn btn-outline-secondary" to="/reports">
              Reports
            </Link>
            <a className="btn btn-outline-secondary" href={exportBackupJsonUrl()} download>
              Download backup (JSON)
            </a>
          </div>
        </div>
      </div>

      {summary && summary.cash.length === 1 && (
        <p className="small text-body-secondary">
          Add a second cash account to transfer between them (<Link to="/accounts/new">new account</Link>).
        </p>
      )}
      <ErrorAlert error={error} />
      {!summary && !error && <Loading />}
      {summary && <SummaryView summary={summary} />}
      {summary && <FavoritesCard />}
    </section>
  );
}

function SummaryView({ summary }: { summary: Summary }) {
  const allZero =
    summary.totals.income === 0 &&
    summary.totals.expense === 0 &&
    [...summary.cash.map((e) => e.balance), ...summary.loansTaken.map((e) => e.outstanding)].every(
      (v) => v === 0,
    );
  const cashTotal = summary.cash.reduce((sum, e) => sum + e.balance, 0);
  const debtTotal = summary.loansTaken.reduce((sum, e) => sum + e.outstanding, 0);

  return (
    <>
      {allZero && (
        <div className="alert ymom-callout mb-4">
          Welcome! First, set the opening balance of your bank account and credit card.
        </div>
      )}

      <div className="ymom-kpi-grid">
        <div className="ymom-kpi-card">
          <div className="ymom-kpi-label">Cash balance</div>
          <div className="ymom-kpi-value">
            <Amount satang={cashTotal} />
          </div>
          <div className="ymom-kpi-meta">
            {summary.cash.length} active cash {summary.cash.length === 1 ? "account" : "accounts"}
          </div>
        </div>
        <div className="ymom-kpi-card">
          <div className="ymom-kpi-label">Debt outstanding</div>
          <div className="ymom-kpi-value ymom-kpi-debt">
            <Amount satang={debtTotal} />
          </div>
          <div className="ymom-kpi-meta">Credit card &amp; loans taken</div>
        </div>
        <div className="ymom-kpi-card">
          <div className="ymom-kpi-label">Income</div>
          <div className="ymom-kpi-value ymom-kpi-income">
            <Amount satang={summary.totals.income} />
          </div>
          <div className="ymom-kpi-meta">All income categories</div>
        </div>
        <div className="ymom-kpi-card">
          <div className="ymom-kpi-label">Expenses</div>
          <div className="ymom-kpi-value ymom-kpi-expense">
            <Amount satang={summary.totals.expense} />
          </div>
          <div className="ymom-kpi-meta">All expense categories</div>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-header d-flex align-items-center justify-content-between">
              <h2 className="h5 mb-0">Accounts</h2>
              <span className="badge text-bg-secondary">THB</span>
            </div>
            <AccountTable
              caption="Money you hold"
              amountHeader="Balance"
              rows={summary.cash.map((e) => ({ ...e, amount: e.balance }))}
            />
            <AccountTable
              caption="Money you owe"
              amountHeader="Outstanding"
              rows={summary.loansTaken.map((e) => ({ ...e, amount: e.outstanding }))}
            />
            {summary.loansGiven.length > 0 && (
              <AccountTable
                caption="Money owed to you"
                amountHeader="Outstanding"
                rows={summary.loansGiven.map((e) => ({ ...e, amount: e.outstanding }))}
              />
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-header d-flex align-items-center justify-content-between">
              <h2 className="h5 mb-0">Income and expense</h2>
              <span className="badge text-bg-secondary">THB</span>
            </div>
            <table className="table table-sm table-hover align-middle mb-0">
              <tbody>
                <tr>
                  <th scope="row">Total income</th>
                  <td className="text-end fw-semibold ymom-kpi-income">
                    <Amount satang={summary.totals.income} />
                  </td>
                </tr>
                <tr>
                  <th scope="row">Total expense</th>
                  <td className="text-end fw-semibold ymom-kpi-expense">
                    <Amount satang={summary.totals.expense} />
                  </td>
                </tr>
              </tbody>
            </table>
            <CategoryTable caption="Income by category" rows={summary.income} />
            <CategoryTable caption="Expense by category" rows={summary.expense} />
          </div>
        </div>
      </div>
    </>
  );
}

function AccountTable(props: {
  caption: string;
  amountHeader: string;
  rows: { accountId: number; name: string; amount: number }[];
}) {
  return (
    <table className="table table-sm table-hover align-middle caption-top mb-0">
      <caption>{props.caption}</caption>
      <thead>
        <tr>
          <th scope="col">Account</th>
          <th scope="col" className="text-end">
            {props.amountHeader}
          </th>
        </tr>
      </thead>
      <tbody>
        {/* Two columns only, so the table fits a 360px phone without sideways scrolling. */}
        {props.rows.map((r) => (
          <tr key={r.accountId}>
            <th scope="row" className="ymom-wrap-cell">
              {r.name}
              <div>
                <Link
                  to={`/accounts/${r.accountId}/opening-balance`}
                  className="small fw-normal"
                  aria-label={`Set opening balance for ${r.name}`}
                >
                  Set opening balance
                </Link>
              </div>
            </th>
            <td className="text-end fw-semibold">
              <Amount satang={r.amount} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CategoryTable(props: {
  caption: string;
  rows: { accountId: number; name: string; total: number }[];
}) {
  return (
    <table className="table table-sm table-hover align-middle caption-top mb-0">
      <caption>{props.caption}</caption>
      <tbody>
        {props.rows.map((r) => (
          <tr key={r.accountId}>
            <th scope="row" className="fw-normal ymom-wrap-cell">
              {r.name}
            </th>
            <td className="text-end">
              <Amount satang={r.total} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
