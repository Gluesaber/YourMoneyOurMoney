import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  buildTransactionQueryString,
  exportTransactionsCsvUrl,
  getAccounts,
  getTransactionList,
  type Transaction,
  type TransactionFilters,
  type TransactionKind,
  type TransactionSort,
} from "../api/finance.js";
import { Amount, ErrorAlert, Loading, todayLocal, useLoad } from "../components/Feedback.js";
import { FavoriteToggle } from "../components/FavoriteToggle.js";
import { TransactionFilterBar } from "../components/TransactionFilterBar.js";
import { toDuplicateDraft } from "../lib/duplicate.js";
import { accountTypesOf, transferLabel } from "../lib/transactions.js";

export const KIND_LABEL = { PAYMENT: "Payment", RECEIVE: "Money received" } as const;

// F-05 §5, F-09 §5 & F-10 §5 History — filters stay synced with URL query params so reload/back preserves them.
export function TransactionsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const filters: TransactionFilters = {
    startDate: searchParams.get("startDate") ?? "",
    endDate: searchParams.get("endDate") ?? "",
    accountId: searchParams.get("accountId") ?? "",
    kind: (searchParams.get("kind") as TransactionKind | null) ?? "",
    q: searchParams.get("q") ?? "",
    sort: (searchParams.get("sort") as TransactionSort | null) ?? "date_desc",
    favorite: searchParams.get("favorite") === "true",
    includeVoided: searchParams.get("includeVoided") === "true",
  };

  const queryString = buildTransactionQueryString(filters);
  const { data, error } = useLoad(() => getTransactionList(filters), [queryString]);
  const [rows, setRows] = useState<Transaction[] | undefined>(undefined);
  const [favoriteError, setFavoriteError] = useState<unknown>(null);

  useEffect(() => {
    setRows(data?.transactions);
  }, [data]);

  // F-07 / F-09: account types label transfers and populate Account filter options.
  const { data: accounts } = useLoad(getAccounts);
  const types = accountTypesOf(accounts);

  const transactions = rows;
  const isLoading = !transactions && !error;
  const hasActiveFilters = queryString.length > 0;
  const exportCsvHref = exportTransactionsCsvUrl(filters);

  function updateFilters(next: TransactionFilters) {
    setSearchParams(new URLSearchParams(buildTransactionQueryString(next)));
  }

  function clearFilters() {
    setSearchParams(new URLSearchParams());
  }

  function handleToggled(updated: Transaction) {
    setRows((prev) =>
      prev
        ?.map((item) => (item.id === updated.id ? updated : item))
        .filter((item) => !filters.favorite || item.isFavorite),
    );
  }

  return (
    <section>
      <div className="ymom-page-header">
        <h1 className="h3 mb-0">History</h1>
        <div className="d-flex flex-wrap gap-2">
          <a
            href={exportCsvHref}
            download
            className={`btn btn-outline-primary btn-sm${isLoading ? " disabled" : ""}`}
            aria-disabled={isLoading ? "true" : undefined}
            tabIndex={isLoading ? -1 : undefined}
            onClick={isLoading ? (e) => e.preventDefault() : undefined}
          >
            Export CSV
          </a>
          <Link to="/dashboard" className="btn btn-outline-secondary btn-sm">
            Back to the dashboard
          </Link>
        </div>
      </div>
      <TransactionFilterBar
        filters={filters}
        accounts={accounts}
        onChange={updateFilters}
        onClear={clearFilters}
      />
      <ErrorAlert error={error ?? favoriteError} />
      {!transactions && !error && <Loading />}
      {data?.truncated && (
        <div className="alert ymom-callout">
          Showing the first 500 matching transactions. Narrow the filters to see more.
        </div>
      )}
      {transactions?.length === 0 && !hasActiveFilters && (
        <p className="ymom-empty-state">No transactions yet.</p>
      )}
      {transactions?.length === 0 && hasActiveFilters && (
        <p className="ymom-empty-state">
          No transactions match these filters.{" "}
          <button type="button" className="btn btn-link p-0 align-baseline" onClick={clearFilters}>
            Clear
          </button>
        </p>
      )}
      {transactions && transactions.length > 0 && (
        // position-relative keeps the visually-hidden header inside the scroll box, so only the table
        // scrolls sideways on a phone, never the whole page.
        <div className="card">
          <div className="table-responsive position-relative">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Account</th>
                  <th scope="col">Allocated to</th>
                  <th scope="col" className="text-end">
                    Total
                  </th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id} className={t.voidedAt ? "text-body-secondary ymom-row-muted" : undefined}>
                    <td>{t.date}</td>
                    <td>
                      {transferLabel(t, types) ?? KIND_LABEL[t.kind]}
                      {t.voidedAt && <span className="badge text-bg-secondary ms-2">Voided</span>}
                    </td>
                    <td>{t.source.name}</td>
                    <td>{t.lines.map((l) => l.name).join(", ")}</td>
                    <td className="text-end">
                      <Amount satang={t.totalAmount} />
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex align-items-center gap-2">
                        {/* F-12 R6: a voided transaction cannot be starred. */}
                        {!t.voidedAt && (
                          <FavoriteToggle
                            transactionId={t.id}
                            isFavorite={t.isFavorite}
                            onToggled={handleToggled}
                            onError={setFavoriteError}
                          />
                        )}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() =>
                            navigate(`/transactions/new?kind=${t.kind}`, {
                              state: { draft: toDuplicateDraft(t, todayLocal()) },
                            })
                          }
                        >
                          Duplicate
                        </button>
                        <Link to={`/transactions/${t.id}`}>Details</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
