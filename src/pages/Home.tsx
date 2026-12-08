import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function Home() {
  return (
    <main className="container flex min-h-svh flex-col items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-xl">Resume Tailor</CardTitle>
          <CardDescription>
            Welcome. Open settings to configure placeholders and preferences.
          </CardDescription>
        </CardHeader>
        <div className="px-6 pb-6">
          <Button nativeButton={false} className="w-full" render={<Link to="/settings" />}>
            Settings
          </Button>
        </div>
      </Card>
    </main>
  );
}
