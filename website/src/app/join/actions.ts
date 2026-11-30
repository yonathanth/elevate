"use server";

import { PHONE_RE } from "@/lib/form";
import { submitRegistration } from "@/lib/api";

export type JoinState = {
  status: "idle" | "success" | "error";
  errors?: Partial<Record<"name" | "phone" | "form", string>>;
  values?: { name?: string; phone?: string; interests?: string[] };
};

export async function requestMembership(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const values = {
    name: String(formData.get("name") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    interests: formData.getAll("interests").map(String),
  };

  const errors: JoinState["errors"] = {};
  if (values.name.length < 2) errors.name = "Please enter your name.";
  if (!PHONE_RE.test(values.phone)) errors.phone = "Please enter a valid phone number.";

  if (Object.keys(errors).length > 0) return { status: "error", errors, values };

  // Lands in the management app's Potential Customers, and in the gym app's leads.
  const ok = await submitRegistration({
    fullName: values.name,
    phoneNumber: values.phone,
    notes: values.interests.length ? `Interested in: ${[...new Set(values.interests)].join(", ")}` : undefined,
  });
  if (!ok) {
    return {
      status: "error",
      errors: { form: "We couldn't send that just now. Please try again, or call us." },
      values,
    };
  }

  return { status: "success" };
}
