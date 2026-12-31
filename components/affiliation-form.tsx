"use client"

import affiliationSchemaJSON from "@/build/fixtures/affiliation.schema.json";
import affiliationSchemaValidate from "@/build/fixtures/affiliation.schema.validate";
import RJSFFields from "@/components/rjsf-fields";
import RJSFTemplates from "@/components/rjsf-templates";
import RJSFWidgets from "./rjsf-widgets";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getDayjsRelative, isSlug, slugify } from "@/lib/utils";
import { EXPIRES_AT_QUERY_PARAM, INITIAL_FORM_DATA_QUERY_PARAM } from "@/lib/onboarding-form";
import { SearchParamsProps, withSearchParams } from "@/components/with-search-params";
import { CopyableCode } from "@/components/ui/copy-button";
import { Toaster } from "@/components/ui/sonner";
import Form from "@rjsf/core"; // Or whatever theme you use
import {
  createPrecompiledValidator,
} from "@rjsf/validator-ajv8";
import { decode as b64Decode } from "js-base64";
import { JSONSchema7 } from "json-schema";
import { Loader2 } from "lucide-react";
import React from "react";
import { createRef, useEffect, useState } from "react";
import { toast } from "sonner";

const SLUG_QUERY_PARAM = "slug";
const EDIT_UI_SCHEMA = { name: { "ui:disabled": true } };

const dayjs = getDayjsRelative();

const validator = createPrecompiledValidator(
  affiliationSchemaValidate,
  affiliationSchemaJSON as JSONSchema7
);

const formRef = createRef<Form>()

// The slug is the name of the affiliation's file, which can differ from the slug of its name.
type ExistingAffiliation = { slug: string; formData: Record<string, unknown> };

function parseExistingAffiliation(slug: string | null, formDataB64: string): ExistingAffiliation {
  if (!slug || !isSlug(slug)) {
    throw new Error(`Invalid slug: ${slug}`);
  }
  return { slug, formData: JSON.parse(b64Decode(formDataB64)) };
}

function AffiliationFormImpl({ searchParams }: SearchParamsProps) {
  const slugFromParam = searchParams?.get(SLUG_QUERY_PARAM) ?? null;
  const formDataB64FromParam = searchParams?.get(INITIAL_FORM_DATA_QUERY_PARAM) ?? null;
  const expiresAtFromParam = searchParams?.get(EXPIRES_AT_QUERY_PARAM) ?? null;

  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertDescription, setAlertDescription] = useState("");
  const [alertBody, setAlertBody] = useState(null as React.JSX.Element | null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [existingAffiliation, setExistingAffiliation] = useState<ExistingAffiliation | null>(null);

  useEffect(() => {
    if (!formDataB64FromParam) {
      return;
    }

    if (expiresAtFromParam && Date.parse(expiresAtFromParam) < Date.now()) {
      toast.warning(`This edit link is too old (expired ${dayjs().to(expiresAtFromParam)}). Not using it. You can request a new link using the affiliation profile editor.`, { duration: 10000 });
      return;
    }

    try {
      setExistingAffiliation(parseExistingAffiliation(slugFromParam, formDataB64FromParam));
      toast.success("Successfully loaded the affiliation from the edit link.");
    } catch (e) {
      console.error("Failed to load the edit link", e);
      toast.error("This edit link is invalid. You can request a new link using the affiliation profile editor.", { duration: 10000 });
    }
  }, [slugFromParam, formDataB64FromParam, expiresAtFromParam]);

  async function onSubmit({ formData: data }: any) {
    setIsAlertOpen(true);
    setAlertTitle("Submitting");
    setAlertDescription("Please wait while we submit your request...");
    setAlertBody(null);
    setIsSubmitting(true);

    const { name } = data;
    const slug = existingAffiliation ? existingAffiliation.slug : slugify(name);
    const requestType = existingAffiliation ? "edit" : "registration";

    try {
      const res = await fetch("https://repo-ingestion.watonomous.ca/ingest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          repo: "watonomous/infra-config",
          branch_suffix: `affiliation-${slug}`,
          files: [
            {
              path: `directory/affiliations/data/${slug}.yml`,
              content: JSON.stringify(data),
              transforms: [{ type: "json2yaml" }],
            },
          ],
        }),
      });

      if (res.status === 200) {
        const resJson = await res.json();
        const requestID = resJson.pr_url;
        setAlertTitle("Success!");
        setAlertDescription("");
        setAlertBody(
          <div className="my-4">
            <p>
              Successfully submitted {requestType} request for &quot;{name}&quot;!
              We will review your request and get back to you shortly.
              Your request ID is:
            </p>
            <CopyableCode>{requestID}</CopyableCode>
            <p>Please send this to your WATcloud contact for approval and deployment.</p>
          </div>
        );
        setExistingAffiliation(null);
        if (!formRef.current) {
          console.error(`Form ref is not set! formRef: ${formRef}, formRef.current: ${formRef.current}`);
        } else {
          formRef.current.reset();
        }
      } else {
        setAlertTitle("Error");
        setAlertDescription(
          `Something went wrong! Error code: ${
            res.status
          }. Error message: "${await res.text()}".`
        );
      }
    } catch (e) {
      setAlertTitle("Error");
      setAlertDescription(
        `Something went wrong! Network request failed with error "${e}".`
      );
    }
    setIsSubmitting(false);
  }

  return (
    <div className="my-8">
      <Form
        schema={affiliationSchemaJSON as JSONSchema7}
        uiSchema={existingAffiliation ? EDIT_UI_SCHEMA : undefined}
        formData={existingAffiliation?.formData}
        validator={validator}
        noHtml5Validate
        onSubmit={onSubmit}
        ref={formRef}
        showErrorList={"bottom"}
        focusOnFirstError={true}
        formContext={{ showAdvancedFields: false }}
        templates={RJSFTemplates}
        fields={RJSFFields}
        widgets={RJSFWidgets}
      />
      <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{alertTitle}</AlertDialogTitle>
            <AlertDialogDescription>{alertDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          {alertBody}
          <AlertDialogFooter>
            {isSubmitting ? (
              <AlertDialogAction disabled>
                <Loader2 className="animate-spin" />
              </AlertDialogAction>
            ) : (
              <AlertDialogAction>OK</AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Toaster />
    </div>
  );
}

const AffiliationForm = withSearchParams(AffiliationFormImpl);
export default AffiliationForm;
