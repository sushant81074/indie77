import { EmptyState } from "@/ui/empty-state";
import { Pager } from "@/ui/pager";
import { LoadingOverlay } from "@/ui/spinner-overlay";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs";

export const RECORD_TABS = { GAME: "game", MINE: "mine" };

export function RecordsTable({ columns, rows, renderRow, loading }) {
  return (
    <LoadingOverlay loading={loading} className="min-h-40">
      {rows.length === 0 && !loading ? (
        <EmptyState />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column}>{column}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>{rows.map(renderRow)}</TableBody>
        </Table>
      )}
    </LoadingOverlay>
  );
}

// "Game History" (every round) / "My History" (the player's bets) with paging.
export function RecordsPanel({ tab, onTabChange, pager, children }) {
  return (
    <section className="surface-panel flex min-w-0 flex-col p-4">
      <Tabs value={tab} onValueChange={onTabChange}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value={RECORD_TABS.GAME}>Game History</TabsTrigger>
          <TabsTrigger value={RECORD_TABS.MINE}>My History</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mt-4 min-w-0 flex-1">{children}</div>
      {pager && <Pager className="mt-3" {...pager} />}
    </section>
  );
}
