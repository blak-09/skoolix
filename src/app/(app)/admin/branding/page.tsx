"use client";

import { Check, ImageUp, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { OrgLogo } from "@/components/admin/org-logo";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { ProgressBar } from "@/components/ui/progress";
import { QueryView } from "@/components/ui/query-view";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import {
  ApiError,
  initialsOf,
  updateBranding,
  type Organisation,
} from "@/lib/api";
import { useApiMutation, useOrg } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";
import { useDemo } from "@/lib/demo/settings";
import { THEME_IDS, THEMES, type ThemeId } from "@/lib/theme/palette";

const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const LOGO_MAX_FILE = 2_000_000;
const LOGO_PX = 256;

/** Admin: organisation type, name, logo and school colour, with a live preview. */
export default function BrandingPage() {
  const t = useTranslations("admin.branding");
  const q = useOrg();
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <QueryView
        query={q}
        empty={{ title: "" }}
        loading={<LoadingCard lines={8} />}
      >
        {(org) => (
          <Form key={`${org.type}-${org.themeId}-${org.name}`} org={org} />
        )}
      </QueryView>
    </>
  );
}

function Form({ org }: { org: Organisation }) {
  const t = useTranslations("admin.branding");
  const setDemo = useDemo((s) => s.set);
  const [name, setName] = useState(org.name);
  const [city, setCity] = useState(org.city);
  const [themeId, setThemeId] = useState<ThemeId>(
    (THEME_IDS as string[]).includes(org.themeId)
      ? (org.themeId as ThemeId)
      : "skoolix",
  );
  const [logo, setLogo] = useState<string | undefined>(org.logo);
  const [errors, setErrors] = useState<{
    name?: string;
    city?: string;
    logo?: string;
  }>({});
  const file = useRef<HTMLInputElement>(null);
  const save = useApiMutation(updateBranding);
  const dirty =
    name !== org.name ||
    city !== org.city ||
    themeId !== org.themeId ||
    logo !== org.logo;

  async function pickLogo(f: File | undefined) {
    if (!f) return;
    if (!LOGO_TYPES.includes(f.type))
      return setErrors((e) => ({ ...e, logo: t("errors.logoType") }));
    if (f.size > LOGO_MAX_FILE)
      return setErrors((e) => ({ ...e, logo: t("errors.logoSize") }));
    try {
      setLogo(await shrink(f));
      setErrors((e) => ({ ...e, logo: undefined }));
    } catch {
      setErrors((e) => ({ ...e, logo: t("errors.logoRead") }));
    }
  }

  function submit() {
    const next: typeof errors = {};
    if (name.trim().length < 2) next.name = t("errors.name");
    if (city.trim().length < 2) next.city = t("errors.city");
    setErrors(next);
    if (next.name || next.city) return;
    save.mutate([{ name, city, themeId, logo: logo ?? null }], {
      onSuccess: () => {
        setDemo({ themeId });
        toast(t("saved"), { tone: "success" });
      },
      onError: (e) =>
        toast(
          t(
            e instanceof ApiError && e.code === "offline"
              ? "offline"
              : "failed",
          ),
          { tone: "warning" },
        ),
    });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-5">
        <Card>
          <CardHeader title={t("typeTitle")} description={t("typeBody")} />
          <CardBody>
            <Segmented
              label={t("typeTitle")}
              value={org.type}
              onChange={(v) => setDemo({ orgType: v })}
              options={[
                { value: "school", label: t("school") },
                { value: "coaching", label: t("coaching") },
              ]}
            />
            <p className="mt-3 text-sm text-muted">{t("typeDemo")}</p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={t("detailsTitle")} />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Field label={t("name")} error={errors.name} required>
              <Input
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label={t("city")} error={errors.city} required>
              <Input
                value={city}
                maxLength={60}
                onChange={(e) => setCity(e.target.value)}
              />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={t("logoTitle")} description={t("logoBody")} />
          <CardBody className="flex flex-wrap items-center gap-4">
            <OrgLogo
              org={{ logo, initials: initialsOf(name) || org.initials }}
              size="lg"
            />
            <input
              ref={file}
              type="file"
              accept={LOGO_TYPES.join(",")}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => void pickLogo(e.target.files?.[0])}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                icon={<ImageUp aria-hidden />}
                onClick={() => file.current?.click()}
              >
                {logo ? t("logoChange") : t("logoUpload")}
              </Button>
              {logo && (
                <Button
                  variant="ghost"
                  icon={<Trash2 aria-hidden />}
                  onClick={() => setLogo(undefined)}
                >
                  {t("logoRemove")}
                </Button>
              )}
            </div>
            {errors.logo && (
              <p role="alert" className="w-full font-medium text-danger">
                {errors.logo}
              </p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={t("colourTitle")} description={t("colourBody")} />
          <CardBody>
            <div
              role="radiogroup"
              aria-label={t("colourTitle")}
              className="grid grid-cols-2 gap-2 sm:grid-cols-3"
            >
              {THEME_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={themeId === id}
                  onClick={() => setThemeId(id)}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-[var(--radius-md)] border border-line-strong bg-surface px-3 text-left font-medium text-ink hover:border-brand-300",
                    themeId === id && "border-navy ring-2 ring-navy",
                  )}
                >
                  <span
                    aria-hidden
                    className="grid size-7 shrink-0 place-items-center rounded-full text-white"
                    style={{ backgroundColor: THEMES[id].base }}
                  >
                    {themeId === id && <Check className="size-4" />}
                  </span>
                  {t(`themes.${id}`)}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-muted">{t("contrast")}</p>
          </CardBody>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="lg"
            loading={save.isPending}
            disabled={!dirty}
            onClick={submit}
          >
            {t("save")}
          </Button>
          {!dirty && <span className="text-body">{t("noChanges")}</span>}
        </div>
      </div>

      <Preview
        name={name}
        city={city}
        logo={logo}
        initials={initialsOf(name) || org.initials}
        themeId={themeId}
      />
    </div>
  );
}

/** A small phone screen in the chosen colour, so the admin sees the result before saving. */
function Preview({
  name,
  city,
  logo,
  initials,
  themeId,
}: {
  name: string;
  city: string;
  logo?: string;
  initials: string;
  themeId: ThemeId;
}) {
  const t = useTranslations("admin.branding");
  return (
    <section
      aria-labelledby="preview-title"
      className="lg:sticky lg:top-6 lg:self-start"
    >
      <h2 id="preview-title" className="mb-3 text-lg font-semibold">
        {t("preview")}
      </h2>
      <div
        data-theme={themeId}
        className="mx-auto w-full max-w-[20rem] overflow-hidden rounded-[2rem] border-8 border-navy bg-paper shadow-raised"
      >
        <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3">
          <OrgLogo org={{ logo, initials }} />
          <div className="min-w-0">
            <p className="truncate font-display font-bold text-navy">
              {name || "—"}
            </p>
            <p className="truncate text-xs text-muted">{city}</p>
          </div>
        </div>
        <div className="space-y-3 p-4" aria-hidden>
          <p className="font-display text-lg font-bold text-navy">
            {t("previewHello")}
          </p>
          <div className="rounded-[var(--radius-md)] border border-line bg-surface p-3">
            <p className="text-sm font-semibold text-ink">{t("previewCard")}</p>
            <ProgressBar
              label={t("previewProgress")}
              value={82}
              className="mt-2"
            />
          </div>
          <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700">
            {t("previewChip")}
          </span>
          <span className="flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-brand-600 font-semibold text-white">
            {t("previewButton")}
          </span>
        </div>
      </div>
    </section>
  );
}

/** Draw the logo onto a small canvas and save it as PNG: small, and nothing hidden in the file survives. */
async function shrink(f: File): Promise<string> {
  const bmp = await createImageBitmap(f);
  const scale = Math.min(1, LOGO_PX / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/png");
}
