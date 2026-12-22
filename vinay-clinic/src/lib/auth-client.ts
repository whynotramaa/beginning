"use client";

import { inferAdditionalFields, twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [
    twoFactorClient(),
    inferAdditionalFields({
      user: {
        phone: { type: "string", required: false },
        language: { type: "string", required: false },
        emailUpdates: { type: "boolean", required: false },
      },
    }),
  ],
});
