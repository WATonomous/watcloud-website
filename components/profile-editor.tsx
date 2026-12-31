"use client"

import { EditLinkRequestForm } from "@/components/edit-link-request-form";

export function ProfileEditor() {
  return (
    <EditLinkRequestForm
      endpoint="send-edit-link"
      getSuccessMessage={(email) => `If an account with the email address (${email}) exists, you will receive a link to edit your profile shortly.`}
    />
  );
}
