"use client"

import { EditLinkRequestForm } from "@/components/edit-link-request-form";

export function AffiliationProfileEditor() {
  return (
    <EditLinkRequestForm
      endpoint="send-affiliation-edit-link"
      getSuccessMessage={(email) => `If the email address (${email}) is a contact email of a registered affiliation, you will receive a link to edit the affiliation shortly.`}
    />
  );
}
