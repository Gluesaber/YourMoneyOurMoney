import { Link } from "react-router-dom";
import { getAccounts, getSummary, type Account } from "../api/finance.js";
import { Amount, ErrorAlert, Loading, useLoad } from "../components/Feedback.js";

// F-08 §5 Loans page — docs/sprints/sprint-2/F-08-loans.md.
export function LoansPage() {
  const { data, error } = useLoad(() => Promise.all([getSummary(), getAccounts()]));

  if (error) return <ErrorAlert error={error} />;
  if (!data) return <Loading />;

  const [summary, accounts] = data;
  const accountsById = new Map(accounts.map((a) => [a.id, a]));

  return (
    <section>
      <div className="ymom-page-header">
        <div>
          <h1 className="h3 mb-0">Loans</h1>
          <p className="small text-body-secondary mb-0">Track money you lent and money you owe</p>
        </div>
        <div className="d-flex gap-2">
          <Link className="btn btn-primary" to="/accounts/new?type=LOAN_GIVEN">
            Add a loan account
          </Link>
          <Link className="btn btn-outline-secondary" to="/dashboard">
            Back to dashboard
          </Link>
        </div>
      </div>

      <LoanSection
        title="Money you lent"
        kind="GIVEN"
        emptyType="LOAN_GIVEN"
        emptyText="No money lent yet."
        rows={summary.loansGiven}
        accountsById={accountsById}
      />

      <LoanSection
        title="Money you owe"
        kind="TAKEN"
        emptyType="LOAN_TAKEN"
        emptyText="No loan or credit card debt accounts."
        rows={summary.loansTaken}
        accountsById={accountsById}
      />
    </section>
  );
}

function LoanSection(props: {
  title: string;
  kind: "GIVEN" | "TAKEN";
  emptyType: "LOAN_GIVEN" | "LOAN_TAKEN";
  emptyText: string;
  rows: { accountId: number; name: string; outstanding: number }[];
  accountsById: Map<number, Account>;
}) {
  return (
    <div className="card mb-4">
      <div className="card-header d-flex align-items-center justify-content-between">
        <h2 className="h5 mb-0">{props.title}</h2>
        <span className="badge text-bg-secondary">{props.rows.length}</span>
      </div>
      {props.rows.length === 0 ? (
        <div className="card-body">
          <p className="ymom-empty-state mb-0">
            {props.emptyText} <Link to={`/accounts/new?type=${props.emptyType}`}>Add a loan account</Link>
          </p>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col" className="text-end">
                  Outstanding
                </th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {props.rows.map((r) => {
                const account = props.accountsById.get(r.accountId);
                const archived = Boolean(account?.archived);
                const isCard = account?.subtype === "CREDIT_CARD";
                return (
                  <tr
                    key={r.accountId}
                    className={archived ? "text-body-secondary ymom-row-muted" : undefined}
                  >
                    <th scope="row" className="ymom-wrap-cell">
                      {r.name}
                      {isCard && <span className="badge text-bg-secondary ms-2">Credit card</span>}
                      {archived && <span className="badge text-bg-secondary ms-2">Archived</span>}
                      {r.outstanding < 0 && (
                        <span className="badge text-bg-warning ms-2">
                          {props.kind === "TAKEN" ? "owes you · you overpaid" : "overpaid you · you owe them"}
                        </span>
                      )}
                    </th>
                    <td className="text-end">
                      <Amount satang={r.outstanding} />
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-2">
                        {!archived &&
                          (props.kind === "GIVEN" ? (
                            <>
                              <Link
                                className="btn btn-sm btn-outline-primary"
                                to={`/loans/${r.accountId}/lend`}
                              >
                                Lend more
                              </Link>
                              <Link
                                className="btn btn-sm btn-outline-secondary"
                                to={`/loans/${r.accountId}/repaid`}
                              >
                                Get repaid
                              </Link>
                            </>
                          ) : (
                            <>
                              <Link
                                className="btn btn-sm btn-outline-primary"
                                to={`/loans/${r.accountId}/borrow`}
                              >
                                Borrow more
                              </Link>
                              <Link
                                className="btn btn-sm btn-outline-secondary"
                                to={`/loans/${r.accountId}/repay`}
                              >
                                Repay
                              </Link>
                            </>
                          ))}
                        <Link
                          className="btn btn-sm btn-outline-secondary"
                          to={`/transactions?accountId=${r.accountId}`}
                        >
                          History
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
