"use client";

import { useState } from "react";

import { deleteAccount } from "./auth-actions";

/**
 * State and action for the delete-account dialog. On success it reloads onto `/`,
 * replacing history, so every bit of in-memory auth and client state is gone and
 * the app starts as a first visit.
 */
export function useDeleteAccount() {
  const [open, setOpen] = useState(false);
  const onConfirm = async () => {
    const deleted = await deleteAccount();
    if (deleted) window.location.replace("/");
    return deleted;
  };
  return { open, setOpen, onConfirm };
}
