'use client';

import { ReactNode } from 'react';
import { useT } from '@/i18n/locale-provider';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  /** Right-aligns a column of numbers. */
  numeric?: boolean;
}

interface TableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyText?: string;
}

const align = (numeric?: boolean) => (numeric ? 'text-right tabular-nums' : 'text-left');

export function Table<T>({ columns, rows, rowKey, emptyText }: TableProps<T>) {
  const t = useT();

  return (
    <div className="overflow-x-auto border border-line bg-white">
      <table className="w-full text-sm">
        <thead className="border-b-2 border-ink text-xs uppercase tracking-widest text-muted">
          <tr>
            {columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className={`px-4 py-3 font-bold ${align(column.numeric)}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-4 py-6 text-center text-muted">
                {emptyText ?? t.common.noData}
              </td>
            </tr>
          )}
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-t border-line first:border-t-0">
              {columns.map((column) => (
                <td key={column.header} className={`px-4 py-3 ${align(column.numeric)}`}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
