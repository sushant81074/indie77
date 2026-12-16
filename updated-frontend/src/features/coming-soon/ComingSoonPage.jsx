import { Hourglass } from "lucide-react";
import { Link } from "react-router-dom";

import comingSoonArt from "@assets/common/coming-soon.png";
import { Button } from "@/ui/button";

export default function ComingSoonPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="surface-panel flex max-w-md flex-col items-center gap-5 p-10 text-center">
        <img src={comingSoonArt} alt="" className="w-48" />
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Hourglass className="size-5 text-primary" /> Coming soon
        </h2>
        <p className="text-sm text-muted-foreground">This game isn&apos;t available yet. Check back shortly.</p>
        <Button asChild>
          <Link to="/">Back to lobby</Link>
        </Button>
      </div>
    </div>
  );
}
