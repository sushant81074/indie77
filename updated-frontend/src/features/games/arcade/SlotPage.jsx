import { SlotMachine } from "@/features/games/slots/SlotMachine";

// The slot machines share one screen; each brings its own look and symbols.
export default function SlotPage({ gameKey }) {
  return <SlotMachine gameKey={gameKey} />;
}
