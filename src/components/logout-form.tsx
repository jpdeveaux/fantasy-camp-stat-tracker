import { LogOut } from "lucide-react";
import { logout } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function LogoutForm() {
  return (
    <form action={logout}>
      <Button type="submit" variant="ghost" size="sm">
        <LogOut size={14} aria-hidden /> Leave
      </Button>
    </form>
  );
}
