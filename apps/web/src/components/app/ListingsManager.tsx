import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { appApi } from '../../lib/appApi.ts';
import { ErrorBox, Spinner, formatAedShort } from '../ui.tsx';

export default function ListingsManager() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['listings'], queryFn: appApi.listings });
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['listings'] });

  const upload = useMutation({
    mutationFn: async (file: File) => appApi.importListings(await file.text()),
    onSuccess: async (r) => {
      setNotice(`Imported ${r.imported} listings.`);
      await refresh();
    },
  });
  const toggle = useMutation({
    mutationFn: (l: { id: string; active: boolean }) =>
      appApi.updateListing(l.id, { active: l.active }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: appApi.deleteListing, onSuccess: refresh });

  const listings = q.data?.listings ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-2xl bg-light p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="font-medium">Upload your listings as a CSV</p>
          <p className="mt-1 text-sm text-muted">
            Columns: ref, title, purpose (sale/rent), area, property_type, beds (0 = studio),
            price_aed, url. Extra columns (size, view, parking…) are kept as details the AI can
            mention. Re-uploading updates listings by ref.
          </p>
          <a
            href="/listings-template.csv"
            download
            className="mt-2 inline-block text-sm font-medium text-accent hover:underline"
          >
            Download the template
          </a>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload.mutate(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          className="btn-primary"
          disabled={upload.isPending}
          onClick={() => fileRef.current?.click()}
        >
          {upload.isPending ? 'Importing…' : 'Upload CSV'}
        </button>
      </div>
      {upload.isError && <ErrorBox>{upload.error.message}</ErrorBox>}
      {notice && !upload.isError && <p className="text-sm text-accent-dark">{notice}</p>}

      {q.isLoading ? (
        <Spinner />
      ) : listings.length ? (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-ink/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-light text-xs tracking-wide text-muted uppercase">
              <tr>
                <th className="px-4 py-2.5">Ref</th>
                <th className="px-4 py-2.5">Listing</th>
                <th className="px-4 py-2.5">Area</th>
                <th className="px-4 py-2.5">Beds</th>
                <th className="px-4 py-2.5">Price</th>
                <th className="px-4 py-2.5">Active</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {listings.map((l) => (
                <tr key={l.id} className={l.active ? '' : 'opacity-50'}>
                  <td className="px-4 py-2.5 font-mono text-xs">{l.ref}</td>
                  <td className="px-4 py-2.5">
                    {l.title}
                    <span className="ml-2 text-xs text-muted">{l.purpose}</span>
                  </td>
                  <td className="px-4 py-2.5">{l.area}</td>
                  <td className="px-4 py-2.5">{l.beds === 0 ? 'Studio' : l.beds}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {formatAedShort(l.priceAed)}
                    {l.purpose === 'rent' ? '/yr' : ''}
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="checkbox"
                      aria-label={`${l.ref} active`}
                      checked={l.active}
                      onChange={(e) => toggle.mutate({ id: l.id, active: e.target.checked })}
                      className="h-4 w-4 accent-[#0e7a5c]"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      className="text-red-600 hover:underline"
                      onClick={() => confirm(`Delete ${l.ref}?`) && remove.mutate(l.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-2xl bg-light p-4 text-sm text-muted">
          No listings yet. Without listings the AI still qualifies leads, but it can’t suggest
          properties.
        </p>
      )}
    </div>
  );
}
