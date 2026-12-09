import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError } from "../api/client.js";
import { getAccounts, getTransaction, voidTransaction, type Transaction } from "../api/finance.js";
import { Amount, ErrorAlert, Loading, todayLocal, useLoad } from "../components/Feedback.js";
import { FavoriteToggle } from "../components/FavoriteToggle.js";
import { toDuplicateDraft } from "../lib/duplicate.js";
import { accountTypesOf, transferLabel } from "../lib/transactions.js";
import { KIND_LABEL } from "./TransactionsPage.js";

// F-05 §5 & F-10 §5 Transaction detail — docs/sprints/sprint-1/F-05-summary-history.md.
// F-12 §5: Edit and Void (with confirmation); a voided transaction shows a badge and can only be duplicated.
export function TransactionDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { data: loaded, error } = useLoad(() => getTransaction(id), [id]);
  const [tx, setTx] = useState<Transaction | undefined>(undefined);
  const [favoriteError, setFavoriteError] = useState<unknown>(null);
  const [confirmingVoid, setConfirmingVoid] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [voidError, setVoidError] = useState<unknown>(null);

  // Moving to another transaction keeps this page mounted, so every per-transaction state is reset with it (#98).
  useEffect(() => {
    setTx(loaded);
    setFavoriteError(null);
    setConfirmingVoid(false);
    setVoidError(null);
  }, [loaded]);

  async function confirmVoid() {
    if (!tx) return;
    setVoiding(true);
    setVoidError(null);
    try {
      setTx(await voidTransaction(tx.id));
      setConfirmingVoid(false);
    } catch (err) {
      setVoidError(err);
    } finally {
      setVoiding(false);
    }
  }

  // F-07: a transfer is headed "Transfer: From → To"; without account types it falls back to the kind.
  const { data: accounts } = useLoad(getAccounts);

  if (error instanceof ApiError && error.status === 404) {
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
  if (error) return <ErrorAlert error={error} />;
  if (!tx) return <Loading />;

  const voided = tx.voidedAt !== null;

  return (
    <section style={{ maxWidth: 680 }} className={`card mx-auto${voided ? " text-body-secondary" : ""}`}>
      <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
        <h1 className="h4 mb-0">{transferLabel(tx, accountTypesOf(accounts)) ?? KIND_LABEL[tx.kind]}</h1>
        <div className="d-flex flex-wrap gap-2">
          {!voided && (
            <>
              <FavoriteToggle
                transactionId={tx.id}
                isFavorite={tx.isFavorite}
                onToggled={setTx}
                onError={setFavoriteError}
              />
              <Link to={`/transactions/${tx.id}/edit`} className="btn btn-sm btn-outline-primary">
                Edit
              </Link>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                disabled={confirmingVoid}
                onClick={() => {
                  setVoidError(null);
                  setConfirmingVoid(true);
                }}
              >
                Void
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={() =>
              navigate(`/transactions/new?kind=${tx.kind}`, {
                state: { draft: toDuplicateDraft(tx, todayLocal()) },
              })
            }
          >
            Duplicate
          </button>
        </div>
      </div>
      <div className="card-body">
        {voided && (
          <p>
            <span className="badge text-bg-secondary">
              Voided on {new Date(tx.voidedAt!).toLocaleString()}
            </span>
          </p>
        )}
        {confirmingVoid && (
          <div className="alert alert-warning" role="group" aria-label="Confirm void">
            <p className="mb-2">This removes it from all balances. This cannot be undone.</p>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-sm btn-danger"
                disabled={voiding}
                onClick={() => void confirmVoid()}
              >
                Confirm void
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={voiding}
                onClick={() => {
                  setConfirmingVoid(false);
                  setVoidError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
        <ErrorAlert error={favoriteError ?? voidError} />
        <dl className="row">
          <dt className="col-sm-4">Date</dt>
          <dd className="col-sm-8">{tx.date}</dd>
          <dt className="col-sm-4">{tx.kind === "PAYMENT" ? "Paid from" : "Received into"}</dt>
          <dd className="col-sm-8">{tx.source.name}</dd>
          {tx.note && (
            <>
              <dt className="col-sm-4">Note</dt>
              <dd className="col-sm-8 text-break">{tx.note}</dd>
            </>
          )}
        </dl>

        <table className="table table-hover align-middle">
          <thead>
            <tr>
              <th scope="col">{tx.kind === "PAYMENT" ? "Paid for" : "Received from"}</th>
              <th scope="col" className="text-end">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {tx.lines.map((l, i) => (
              <tr key={i}>
                <th scope="row" className="fw-normal">
                  {l.name}
                </th>
                <td className="text-end">
                  <Amount satang={l.amount} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="text-end fw-semibold">
                <Amount satang={tx.totalAmount} />
              </td>
            </tr>
          </tfoot>
        </table>

        <div className="d-flex gap-2">
          <Link to="/transactions" className="btn btn-outline-secondary">
            Back to history
          </Link>
          <Link to="/dashboard" className="btn btn-outline-secondary">
            Dashboard
          </Link>
        </div>
      </div>
    </section>
  );
}
