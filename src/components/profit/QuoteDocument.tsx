import type { QuoteDocument } from '@/types/quote';

interface QuoteDocumentViewProps {
  doc: QuoteDocument;
  className?: string;
}

function currencySymbol(currency: string): string {
  switch (currency) {
    case 'ZAR':
      return 'R';
    case 'USD':
      return '$';
    case 'EUR':
      return '\u20AC';
    case 'GBP':
      return '\u00A3';
    default:
      return `${currency} `;
  }
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function QuoteDocumentView({ doc, className }: QuoteDocumentViewProps) {
  const sym = currencySymbol(doc.currency);
  const money = (value: number) =>
    `${sym}${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const { company } = doc;

  return (
    <div
      className={`quote-print-root bg-white text-slate-900 rounded-lg border shadow-sm p-8 ${className ?? ''}`}
    >
      <header className="flex items-start justify-between gap-6 border-b border-slate-200 pb-6">
        <div className="flex items-start gap-4">
          {company.logoDataUrl ? (
            <img
              src={company.logoDataUrl}
              alt={`${company.name} logo`}
              className="h-16 w-16 object-contain"
            />
          ) : null}
          <div>
            <h1 className="text-xl font-bold leading-tight">{company.name}</h1>
            {company.addressLines.map((line, i) => (
              <p key={i} className="text-xs text-slate-500 leading-snug">
                {line}
              </p>
            ))}
            <div className="mt-1 text-xs text-slate-500 leading-snug">
              {company.phone && <span>{company.phone}</span>}
              {company.phone && company.email && <span> &middot; </span>}
              {company.email && <span>{company.email}</span>}
            </div>
            {company.website && (
              <p className="text-xs text-slate-500 leading-snug">{company.website}</p>
            )}
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold tracking-tight text-slate-800">QUOTATION</p>
          <p className="text-sm font-medium text-slate-600">{doc.quoteNumber}</p>
          <p className="mt-2 text-xs text-slate-500">Issued: {formatDate(doc.issueDateIso)}</p>
          <p className="text-xs text-slate-500">Valid until: {formatDate(doc.validUntilIso)}</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-6 py-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Prepared for</p>
          <p className="mt-1 text-sm font-medium text-slate-800">{doc.clientName}</p>
          <p className="text-sm text-slate-600">{doc.projectName}</p>
          {doc.roomLocation && <p className="text-sm text-slate-500">{doc.roomLocation}</p>}
        </div>
        {(company.registrationNumber || company.vatNumber) && (
          <div className="text-right">
            {company.registrationNumber && (
              <p className="text-xs text-slate-500">Reg: {company.registrationNumber}</p>
            )}
            {company.vatNumber && (
              <p className="text-xs text-slate-500">VAT: {company.vatNumber}</p>
            )}
          </div>
        )}
      </section>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-300 text-left text-slate-500">
            <th className="py-2 font-semibold">Description</th>
            <th className="py-2 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {doc.lineItems.map((item, i) => (
            <tr key={i} className="border-b border-slate-100">
              <td className="py-2.5 text-slate-700">{item.description}</td>
              <td className="py-2.5 text-right text-slate-700">{money(item.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex justify-end">
        <div className="w-64 space-y-1 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{money(doc.subtotal)}</span>
          </div>
          {doc.vatRatePct > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>VAT ({doc.vatRatePct}%)</span>
              <span>{money(doc.vatAmount)}</span>
            </div>
          )}
          <div className="mt-1 flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-slate-900">
            <span>Total</span>
            <span>{money(doc.total)}</span>
          </div>
        </div>
      </div>

      {(company.terms || company.bankDetails) && (
        <footer className="mt-8 space-y-3 border-t border-slate-200 pt-4 text-xs text-slate-500">
          {company.terms && (
            <div>
              <p className="font-semibold text-slate-600">Terms &amp; Conditions</p>
              <p className="whitespace-pre-line">{company.terms}</p>
            </div>
          )}
          {company.bankDetails && (
            <div>
              <p className="font-semibold text-slate-600">Banking Details</p>
              <p className="whitespace-pre-line">{company.bankDetails}</p>
            </div>
          )}
        </footer>
      )}
    </div>
  );
}
