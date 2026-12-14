"use client";

import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import type { MyClass } from "@/lib/api";

/** Pick one of the teacher's own classes or batches. Big chips, one tap. */
export function GroupPicker({
  classes,
  value,
  onChange,
  label,
}: {
  classes: MyClass[];
  value: string;
  onChange: (groupId: string) => void;
  label?: string;
}) {
  const t = useTranslations("teacher");
  if (classes.length < 2) return null;
  return (
    <fieldset>
      <legend className="mb-2 font-medium text-ink">
        {label ?? t("pickGroup")}
      </legend>
      <div className="flex flex-wrap gap-2">
        {classes.map((c) => (
          <Chip
            key={c.group.id}
            selected={c.group.id === value}
            onClick={() => onChange(c.group.id)}
          >
            {c.group.name}
            {c.isClassTeacher && (
              <span className="font-normal">· {t("yourClass")}</span>
            )}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}
