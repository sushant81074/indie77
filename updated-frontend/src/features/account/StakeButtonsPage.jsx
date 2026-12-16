import { useState } from "react";

import { notifyError, notifySuccess } from "@/lib/notify";
import { DEFAULT_STAKE_BUTTONS, useStakeButtons } from "@/stores/stake-buttons";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";

// "Set Button Values": the ten quick-stake buttons on the bet slip, each a label
// and the amount it adds to the stake.
export default function StakeButtonsPage() {
  const { buttons, save } = useStakeButtons();
  const [rows, setRows] = useState(() => buttons.map((b) => ({ label: b.label, value: String(b.value) })));
  const set = (i, field) => (event) => setRows((list) => list.map((row, k) => (k === i ? { ...row, [field]: event.target.value } : row)));

  const update = () => {
    const next = rows.map((row) => ({ label: row.label.trim(), value: Math.round(Number(row.value)) }));
    if (next.some((b) => !b.label || !(b.value > 0))) return notifyError("Every button needs a label and an amount above zero.");
    save(next);
    notifySuccess("Button values updated.");
  };

  return (
    <div className="max-w-xl">
      <table className="w-full border border-[#dee2e6] bg-table text-sm">
        <thead>
          <tr className="border-b border-[#dee2e6]">
            <th className="w-1/2 px-2 py-1.5 text-left font-bold">Price Label</th>
            <th className="w-1/2 px-2 py-1.5 text-left font-bold">Price Value</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-[#dee2e6]">
              <td className="px-2 py-1">
                <Input value={row.label} onChange={set(i, "label")} maxLength={10} aria-label={`Button ${i + 1} label`} className="h-8" />
              </td>
              <td className="px-2 py-1">
                <Input type="number" min="1" value={row.value} onChange={set(i, "value")} aria-label={`Button ${i + 1} value`} className="h-8" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex gap-2">
        <Button onClick={update}>Update</Button>
        <Button variant="secondary" onClick={() => setRows(DEFAULT_STAKE_BUTTONS.map((b) => ({ label: b.label, value: String(b.value) })))}>
          Reset
        </Button>
      </div>
    </div>
  );
}
