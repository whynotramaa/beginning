"use client";

import { LogOut } from "runeicons-react";
import { authClient } from "@/lib/auth-client";

export const SignOut = ({ label }: { label: string }) => (
  <button
    type="button"
    className="nav-item w-full"
    onClick={async () => {
      await authClient.signOut();
      location.assign("/");
    }}
  >
    <span>
      <LogOut size={20} />
    </span>
    {label}
  </button>
);
