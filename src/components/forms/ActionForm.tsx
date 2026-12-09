"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult, FieldErrors, FormState } from "@/lib/action-result";

export type FormAction<T = unknown> = (prev: FormState<T>, formData: FormData) => Promise<ActionResult<T>>;

interface FormContextValue {
  fieldErrors: FieldErrors;
  pending: boolean;
}

const FormContext = createContext<FormContextValue>({ fieldErrors: {}, pending: false });

export function useFormContext() {
  return useContext(FormContext);
}

interface ActionFormProps<T> {
  action: FormAction<T>;
  children: ReactNode | ((state: FormState<T>, pending: boolean) => ReactNode);
  className?: string;
  /** Reset native inputs after a successful submit. */
  resetOnSuccess?: boolean;
  /** Suppress the success toast (e.g. when the page shows the result inline). */
  silentSuccess?: boolean;
  onSuccess?: (data: T | undefined) => void;
  encType?: "multipart/form-data";
  id?: string;
}

/**
 * Wraps a Server Action with useActionState: shows a toast for the result,
 * exposes field errors to <Field>, and follows `data.redirectTo` if present.
 */
export function ActionForm<T>({ action, children, className, resetOnSuccess, silentSuccess, onSuccess, id }: ActionFormProps<T>) {
  const [state, formAction, pending] = useActionState<FormState<T>, FormData>(action, null);
  const toast = useToast();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const handled = useRef<FormState<T>>(null);

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;

    if (process.env.NODE_ENV === "development") {
      console.group("[DEV] Server Action Response");
      console.log("Form:", id ?? formRef.current?.getAttribute("aria-label") ?? "(form)");
      console.log("Response:", state);
      console.groupEnd();
    }

    if (state.ok) {
      if (!silentSuccess) toast.show(state.message, "success");
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.(state.data);
      const redirectTo = (state.data as { redirectTo?: string } | undefined)?.redirectTo;
      if (redirectTo) router.push(redirectTo);
    } else {
      toast.show(state.message, "error");
    }
  }, [state, toast, router, resetOnSuccess, silentSuccess, onSuccess, id]);

  const fieldErrors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  // Submit through a transition instead of <form action> so React 19 does not
  // auto-reset the inputs when validation fails (users keep what they typed).
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => formAction(fd));
  };

  return (
    <FormContext value={{ fieldErrors, pending }}>
      <form ref={formRef} onSubmit={onSubmit} className={className} id={id} noValidate>
        {typeof children === "function" ? children(state, pending) : children}
      </form>
    </FormContext>
  );
}
